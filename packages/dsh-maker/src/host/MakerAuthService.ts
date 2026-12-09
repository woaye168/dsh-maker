import { createHash } from 'node:crypto';
import { Context } from '@deepseek-ai/cordis';
import { Remote, TypertRemoteService } from '@deepseek-ai/dsh-typert-protocol';
import {
  MakerAuthError,
  type MakerAuthCheck,
  type MakerAuthErrorCode,
  type MakerAuthServiceOptions,
  type MakerAuthStatus,
  type MakerAuthSource,
  type MakerCliPat,
  type MakerCredentialKey,
  type MakerCredentialRecord,
  type MakerCredentials,
  type MakerOfficialStorageBridge,
  type MakerOfficialSync,
  type MakerSaveTokenInput,
} from './contracts.ts';
import {
  DEFAULT_MAKER_AUTH_TIMEOUT_MS,
  isExpired,
  normalizeScheduledExpiry,
  probeMakerPat,
  resolveTapTokenUrl,
  validStoredExpiry,
} from './probe.ts';

/** `credentialKey('taptap-maker', 'pat')`; the registered plugin name is the owning scope. */
export const MAKER_AUTH_CREDENTIAL_KEY = 'taptap-maker/pat' as MakerCredentialKey;

interface StoredMakerPat {
  readonly version: 1;
  readonly token: string;
  readonly savedAt: string;
  readonly expiresAt?: string;
}

interface SelectedPat {
  readonly token: string;
  readonly source: Exclude<MakerAuthSource, 'none'>;
  readonly environmentVariable?: 'MAKER_PAT' | 'PAT';
  readonly expiresAt: string | null;
}

interface Snapshot {
  readonly selected: SelectedPat | undefined;
  readonly source: MakerAuthSource;
  readonly invalidRecord: boolean;
  readonly stored: StoredMakerPat | undefined;
  readonly credentialWritable: boolean;
  readonly cli: MakerCliPat | null;
  readonly cliReadFailed: boolean;
  readonly bridge: MakerOfficialStorageBridge | undefined;
}

interface VolatileCheck {
  readonly tokenDigest: string;
  readonly check: MakerAuthCheck;
}

declare module '@deepseek-ai/cordis' {
  interface Context {
    makerAuth: MakerAuthService;
  }
}

/**
 * Owns exactly one Maker PAT record and its official-CLI synchronization.
 * Only the four explicitly decorated operations cross the UI boundary.
 */
export class MakerAuthService extends TypertRemoteService {
  static inject = ['credentials'];

  private readonly credentials: MakerCredentials;
  private readonly options: MakerAuthServiceOptions;
  private readonly tapTokenUrl: string;
  private readonly timeoutMs: number;
  private readonly fetchImpl: typeof fetch;
  private readonly lifetime = new AbortController();
  private loginAttempt:
    | {
        id: string;
        controller: AbortController;
        authorizeUrl: string;
        expiresAt: string;
      }
    | undefined;
  private loginError: MakerAuthErrorCode | null = null;
  private mutationTail: Promise<void> = Promise.resolve();
  private volatileCheck: VolatileCheck | undefined;
  private disposed = false;

  constructor(ctx: Context, options: MakerAuthServiceOptions = {}) {
    super(ctx, 'makerAuth', { namespace: 'makerAuth' });
    this.credentials = (ctx as unknown as { credentials: MakerCredentials }).credentials;
    this.options = options;
    this.tapTokenUrl = resolveTapTokenUrl(options);
    this.timeoutMs = options.requestTimeoutMs ?? DEFAULT_MAKER_AUTH_TIMEOUT_MS;
    if (!Number.isFinite(this.timeoutMs) || this.timeoutMs <= 0) {
      throw new TypeError('Maker auth requestTimeoutMs must be a positive finite number.');
    }
    this.fetchImpl = options.fetchImpl ?? fetch;
    ctx.effect(
      () => () => {
        this.disposed = true;
        this.lifetime.abort();
        this.loginAttempt?.controller.abort();
      },
      'maker-auth: request lifetime'
    );
  }

  /** Return configuration and the latest explicit check without performing network I/O. */
  @Remote
  async getStatus(): Promise<MakerAuthStatus> {
    this.assertActive();
    return this.statusFrom(await this.readSnapshot());
  }

  /** Replace both the DSH record and official CLI PAT. No automatic validity check is started. */
  @Remote
  async saveToken(input: MakerSaveTokenInput): Promise<MakerAuthStatus> {
    this.assertActive();
    const token = typeof input?.token === 'string' ? input.token.trim() : '';
    if (!token) throw new MakerAuthError('invalid-token-input');
    let expiresAt: string | undefined;
    try {
      expiresAt = normalizeScheduledExpiry(input?.expiresAt);
    } catch {
      throw new MakerAuthError('invalid-expiry-input');
    }
    const bridge = this.requireBridge();

    return this.serializeMutation(async () => {
      const savedAt = this.now().toISOString();
      try {
        const result = await this.credentials.modifyRecord(MAKER_AUTH_CREDENTIAL_KEY, async () => {
          // A known bridge failure aborts the callback before DSH commits its replacement.
          try {
            await bridge.savePat({ token, ...(expiresAt ? { expires_at: expiresAt } : {}) });
          } catch {
            throw new MakerAuthError('official-store-write-failed');
          }
          return {
            kind: 'grant',
            payload: {
              version: 1,
              token,
              savedAt,
              ...(expiresAt ? { expiresAt } : {}),
            } satisfies StoredMakerPat,
          };
        });
        if (!result || parseStoredRecord(result)?.token !== token) {
          throw new MakerAuthError('credential-store-write-failed');
        }
      } catch (error) {
        if (error instanceof MakerAuthError) throw error;
        throw new MakerAuthError('credential-store-write-failed');
      }
      this.volatileCheck = undefined;
      return this.statusFrom(await this.readSnapshot());
    });
  }

  /** Clear DSH and both official PAT locations. Process environment values remain visible as overrides. */
  @Remote
  async clearToken(): Promise<MakerAuthStatus> {
    this.assertActive();
    const bridge = this.requireBridge();
    return this.serializeMutation(async () => {
      try {
        await bridge.clearPat();
      } catch {
        throw new MakerAuthError('official-store-write-failed');
      }
      if (this.options.officialTapAuth) {
        try {
          await this.options.officialTapAuth.clear();
        } catch {
          throw new MakerAuthError('official-store-write-failed');
        }
      }
      try {
        await this.credentials.deleteRecord(MAKER_AUTH_CREDENTIAL_KEY);
      } catch {
        throw new MakerAuthError('credential-store-delete-failed');
      }
      this.volatileCheck = undefined;
      return this.statusFrom(await this.readSnapshot());
    });
  }

  /** Start a recoverable official browser attempt and return without waiting for the user. */
  @Remote
  async startLogin(): Promise<MakerAuthStatus> {
    this.assertActive();
    if (this.loginAttempt) return this.getStatus();
    const login = this.options.officialLogin;
    if (!login) throw new MakerAuthError('login-unavailable');
    const controller = new AbortController();
    const cancel = () => controller.abort(this.lifetime.signal.reason);
    this.lifetime.signal.addEventListener('abort', cancel, { once: true });
    let attempt: NonNullable<MakerAuthService['loginAttempt']>;
    try {
      const started = login.start({ signal: controller.signal });
      attempt = {
        id: started.attemptId,
        controller,
        authorizeUrl: started.authorizeUrl,
        expiresAt: started.expiresAt,
      };
      this.loginAttempt = attempt;
      this.loginError = null;
      void started.result
        .then(async (pat) => {
          this.assertActive();
          await this.saveToken({
            token: pat.token,
            ...(pat.expires_at ? { expiresAt: pat.expires_at } : {}),
          });
          await this.checkNow();
        })
        .catch((error) => {
          this.loginError = this.loginFailure(error, controller).code;
        })
        .finally(() => {
          this.lifetime.signal.removeEventListener('abort', cancel);
          if (this.loginAttempt?.id === attempt.id) this.loginAttempt = undefined;
        });
    } catch (error) {
      this.lifetime.signal.removeEventListener('abort', cancel);
      this.loginAttempt = undefined;
      throw this.loginFailure(error, controller);
    }
    return this.getStatus();
  }

  /** Cancel only the matching browser attempt. An old page cannot cancel a newer attempt. */
  @Remote
  async cancelLogin(input: { attemptId: string }): Promise<MakerAuthStatus> {
    this.assertActive();
    if (this.loginAttempt?.id === input?.attemptId) {
      this.loginAttempt.controller.abort();
      this.loginError = 'login-cancelled';
    }
    return this.getStatus();
  }

  private loginFailure(error: unknown, controller: AbortController): MakerAuthError {
    if (error instanceof MakerAuthError) return error;
    if (controller.signal.aborted || this.disposed) return new MakerAuthError('login-cancelled');
    const message = error instanceof Error ? error.message : String(error);
    if (/timed out/i.test(message)) return new MakerAuthError('login-timeout');
    if (/expired|consumed/i.test(message)) return new MakerAuthError('login-expired');
    return new MakerAuthError('login-failed');
  }

  /** Perform one PAT -> TapTap MAC exchange; no retry, interval or background scheduling. */
  @Remote
  async checkNow(): Promise<MakerAuthStatus> {
    this.assertActive();
    const snapshot = await this.readSnapshot();
    const selected = snapshot.selected;
    if (!selected) return this.statusFrom(snapshot);

    if (isExpired(selected.expiresAt, this.now())) {
      this.rememberCheck(selected.token, {
        checkedAt: this.now().toISOString(),
        status: 'expired',
        code: 'local-expiry',
      });
      return this.statusFrom(snapshot);
    }

    const check = await probeMakerPat({
      token: selected.token,
      url: this.tapTokenUrl,
      fetchImpl: this.fetchImpl,
      timeoutMs: this.timeoutMs,
      now: this.now(),
      lifetime: this.lifetime.signal,
    });
    if (this.disposed) throw new MakerAuthError('service-disposed');
    this.rememberCheck(selected.token, check);
    const status = this.statusFrom(await this.readSnapshot());
    if (status.actualStatus === 'valid' && this.options.officialTapAuth) {
      try {
        await this.options.officialTapAuth.refresh(selected.token);
      } catch {
        throw new MakerAuthError('login-failed');
      }
    }
    // Re-read after the request: a replacement during flight must not inherit the old token's result.
    return status;
  }

  private now(): Date {
    return this.options.now?.() ?? new Date();
  }

  private assertActive(): void {
    if (this.disposed) throw new MakerAuthError('service-disposed');
  }

  private requireBridge(): MakerOfficialStorageBridge {
    const bridge = this.options.officialStorage;
    if (!bridge) throw new MakerAuthError('storage-bridge-unavailable');
    return bridge;
  }

  private serializeMutation<T>(operation: () => Promise<T>): Promise<T> {
    const result = this.mutationTail.then(operation, operation);
    this.mutationTail = result.then(
      () => undefined,
      () => undefined
    );
    return result;
  }

  private async readSnapshot(): Promise<Snapshot> {
    const bridge = this.options.officialStorage;
    let record: MakerCredentialRecord | undefined;
    let credentialWritable = false;
    try {
      const [storedRecord, info] = await Promise.all([
        this.credentials.readRecord(MAKER_AUTH_CREDENTIAL_KEY),
        this.credentials.describeRecord(MAKER_AUTH_CREDENTIAL_KEY),
      ]);
      record = storedRecord;
      credentialWritable = info.writable;
    } catch {
      throw new MakerAuthError('credential-store-read-failed');
    }

    let cli: MakerCliPat | null = null;
    let cliReadFailed = false;
    if (bridge) {
      try {
        cli = await bridge.readPat();
        if (cli !== null && (typeof cli.token !== 'string' || !cli.token)) {
          cli = null;
          cliReadFailed = true;
        }
      } catch {
        cliReadFailed = true;
      }
    }

    const stored = parseStoredRecord(record);
    const invalidRecord = record !== undefined && stored === undefined;
    const selected = this.selectPat(stored, cli, invalidRecord);
    return {
      selected,
      source: selected?.source ?? (invalidRecord ? 'dsh-record' : 'none'),
      invalidRecord,
      stored,
      credentialWritable,
      cli,
      cliReadFailed,
      bridge,
    };
  }

  private selectPat(
    stored: StoredMakerPat | undefined,
    cli: MakerCliPat | null,
    invalidRecord: boolean
  ): SelectedPat | undefined {
    // Match requireMakerPat: exact ambient variables outrank every persisted location.
    const env = this.options.env ?? process.env;
    if (env.MAKER_PAT) {
      return {
        token: env.MAKER_PAT,
        source: 'environment',
        environmentVariable: 'MAKER_PAT',
        expiresAt: null,
      };
    }
    if (env.PAT) {
      return {
        token: env.PAT,
        source: 'environment',
        environmentVariable: 'PAT',
        expiresAt: null,
      };
    }
    if (stored) {
      return {
        token: stored.token,
        source: 'dsh-record',
        expiresAt: validStoredExpiry(stored.expiresAt) ?? null,
      };
    }
    // A malformed owner record is surfaced rather than silently authenticating as another identity.
    if (invalidRecord) return undefined;
    if (cli?.token) {
      return {
        token: cli.token,
        source: 'maker-cli',
        expiresAt: validStoredExpiry(cli.expires_at) ?? null,
      };
    }
    return undefined;
  }

  private statusFrom(snapshot: Snapshot): MakerAuthStatus {
    const selected = snapshot.selected;
    const check = selected ? this.checkFor(selected.token) : undefined;
    const scheduledExpiresAt = selected?.expiresAt ?? null;
    const actualStatus = !selected
      ? 'unconfigured'
      : isExpired(scheduledExpiresAt, this.now())
        ? 'expired'
        : (check?.status ?? 'unknown');
    return {
      configuration: selected ? 'ready' : snapshot.invalidRecord ? 'invalid' : 'missing',
      configured: selected !== undefined,
      writable:
        snapshot.credentialWritable &&
        snapshot.bridge !== undefined &&
        snapshot.source !== 'environment',
      source: snapshot.source,
      ...(selected?.environmentVariable
        ? { environmentVariable: selected.environmentVariable }
        : {}),
      scheduledExpiresAt,
      lastCheckedAt: check?.checkedAt ?? null,
      actualStatus,
      login: this.loginAttempt
        ? {
            attemptId: this.loginAttempt.id,
            authorizeUrl: this.loginAttempt.authorizeUrl,
            expiresAt: this.loginAttempt.expiresAt,
          }
        : null,
      loginError: this.loginError,
      check: check ?? null,
      officialCli: {
        bridgeAvailable: snapshot.bridge !== undefined,
        configured:
          snapshot.bridge === undefined || snapshot.cliReadFailed ? null : snapshot.cli !== null,
        sync: this.officialSync(snapshot),
      },
    };
  }

  private officialSync(snapshot: Snapshot): MakerOfficialSync {
    if (!snapshot.bridge) return 'unavailable';
    if (snapshot.cliReadFailed || snapshot.invalidRecord) return 'unknown';
    if (snapshot.stored && snapshot.cli) {
      return snapshot.stored.token === snapshot.cli.token ? 'synchronized' : 'diverged';
    }
    if (snapshot.stored) return 'dsh-only';
    if (snapshot.cli) return 'cli-only';
    return 'empty';
  }

  private checkFor(token: string): MakerAuthCheck | undefined {
    return this.volatileCheck?.tokenDigest === digestToken(token)
      ? this.volatileCheck.check
      : undefined;
  }

  private rememberCheck(token: string, check: MakerAuthCheck): void {
    this.volatileCheck = { tokenDigest: digestToken(token), check };
  }
}

function parseStoredRecord(record: MakerCredentialRecord | undefined): StoredMakerPat | undefined {
  if (record?.kind !== 'grant' || record.payload === null || typeof record.payload !== 'object') {
    return undefined;
  }
  const value = record.payload as Record<string, unknown>;
  if (
    value.version !== 1 ||
    typeof value.token !== 'string' ||
    !value.token ||
    typeof value.savedAt !== 'string' ||
    !Number.isFinite(Date.parse(value.savedAt))
  ) {
    return undefined;
  }
  if (value.expiresAt !== undefined && validStoredExpiry(value.expiresAt) === undefined) {
    return undefined;
  }
  return {
    version: 1,
    token: value.token,
    savedAt: value.savedAt,
    ...(typeof value.expiresAt === 'string' ? { expiresAt: value.expiresAt } : {}),
  };
}

/** In-memory association only; neither this digest nor the token crosses the Remote boundary. */
function digestToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export default MakerAuthService;
