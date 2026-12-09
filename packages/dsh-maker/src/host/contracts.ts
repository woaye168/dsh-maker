/** Host-only contracts for Maker PAT ownership. No contract contains a client-readable secret. */

export type MakerCredentialKey = string & { readonly __makerCredentialKey: 'CredentialKey' };

export interface MakerApiKeyRecord {
  readonly kind: 'api-key';
  readonly key?: string;
  readonly env?: Readonly<Record<string, string>>;
}

export interface MakerGrantRecord {
  readonly kind: 'grant';
  readonly payload: unknown;
}

export type MakerCredentialRecord = MakerApiKeyRecord | MakerGrantRecord;

export interface MakerCredentialRecordInfo {
  readonly configured: boolean;
  readonly kind?: MakerCredentialRecord['kind'];
  readonly writable: boolean;
}

/** The exact subset of the DSH 0.2.2-rc.5 credentials service used here. */
export interface MakerCredentials {
  readRecord(key: MakerCredentialKey): Promise<MakerCredentialRecord | undefined>;
  describeRecord(key: MakerCredentialKey): Promise<MakerCredentialRecordInfo>;
  modifyRecord(
    key: MakerCredentialKey,
    mutate: (
      current: MakerCredentialRecord | undefined
    ) => Promise<MakerCredentialRecord | undefined>
  ): Promise<MakerCredentialRecord | undefined>;
  deleteRecord(key: MakerCredentialKey): Promise<void>;
}

/** Official MakerPat fields retained by the storage bridge. */
export interface MakerCliPat {
  readonly token: string;
  readonly expires_at?: string;
}

/**
 * Host-only adapter implemented by the module that can import the official Maker storage API.
 * Its readPat/savePat/clearPat methods must delegate to loadPat/savePat/clearPat respectively.
 */
export interface MakerOfficialStorageBridge {
  readPat(): Promise<MakerCliPat | null>;
  savePat(pat: MakerCliPat): Promise<void>;
  clearPat(): Promise<void>;
}

/** Host-only official browser authorization flow. The result never crosses the Remote boundary. */
export interface MakerOfficialLoginBridge {
  start(options: { signal: AbortSignal }): {
    attemptId: string;
    authorizeUrl: string;
    expiresAt: string;
    result: Promise<MakerCliPat>;
  };
}

export interface MakerOfficialTapAuthBridge {
  refresh(token: string): Promise<void>;
  clear(): Promise<void>;
}

export interface MakerLoginView {
  readonly attemptId: string;
  readonly authorizeUrl: string;
  readonly expiresAt: string;
}

export type MakerAuthSource = 'environment' | 'dsh-record' | 'maker-cli' | 'none';
export type MakerAuthConfiguration = 'ready' | 'missing' | 'invalid';
export type MakerAuthActualStatus =
  | 'unknown'
  | 'unconfigured'
  | 'valid'
  | 'expired'
  | 'invalid'
  | 'forbidden'
  | 'network-error'
  | 'service-error'
  | 'protocol-error';

export type MakerAuthCheckStatus = Exclude<MakerAuthActualStatus, 'unknown' | 'unconfigured'>;

export type MakerAuthCheckCode =
  | 'valid'
  | 'local-expiry'
  | 'remote-expired'
  | 'http-400'
  | 'http-401'
  | 'http-403'
  | 'blacklisted'
  | 'timeout'
  | 'network'
  | 'rate-limited'
  | 'http-5xx'
  | 'invalid-response'
  | 'http-error';

export interface MakerAuthCheck {
  readonly checkedAt: string;
  readonly status: MakerAuthCheckStatus;
  readonly code: MakerAuthCheckCode;
}

export type MakerOfficialSync =
  | 'unavailable'
  | 'unknown'
  | 'empty'
  | 'synchronized'
  | 'diverged'
  | 'dsh-only'
  | 'cli-only';

/** Serializable, UI-safe snapshot. Never add token, masked token, raw responses or error text. */
export interface MakerAuthStatus {
  readonly configuration: MakerAuthConfiguration;
  readonly configured: boolean;
  readonly writable: boolean;
  readonly source: MakerAuthSource;
  readonly environmentVariable?: 'MAKER_PAT' | 'PAT';
  readonly scheduledExpiresAt: string | null;
  readonly lastCheckedAt: string | null;
  readonly actualStatus: MakerAuthActualStatus;
  /** Host-owned browser wait, so a reopened page can recover or cancel the same attempt. */
  readonly login: MakerLoginView | null;
  /** A fixed safe failure code from the latest completed attempt. */
  readonly loginError: MakerAuthErrorCode | null;
  readonly check: MakerAuthCheck | null;
  readonly officialCli: {
    readonly bridgeAvailable: boolean;
    readonly configured: boolean | null;
    readonly sync: MakerOfficialSync;
  };
}

export interface MakerSaveTokenInput {
  readonly token: string;
  /** Optional official expires_at value; it is normalized to ISO 8601. */
  readonly expiresAt?: string;
}

export interface MakerAuthServiceOptions {
  /** Required for saveToken and clearToken; read-only status/checks work without it. */
  readonly officialStorage?: MakerOfficialStorageBridge;
  /** Official browser authorization flow, opened on the Host and cancelled by the UI when requested. */
  readonly officialLogin?: MakerOfficialLoginBridge;
  /** Production-only official TapTap auth refresh; tests may omit it to keep checks offline. */
  readonly officialTapAuth?: MakerOfficialTapAuthBridge;
  readonly environment?: 'production' | 'rnd';
  /** Trusted Host deployment override. UI callers cannot change it. */
  readonly tapTokenUrl?: string;
  /** Allows HTTP only for a loopback test endpoint; HTTPS remains the default. */
  readonly allowLoopbackHttp?: boolean;
  readonly requestTimeoutMs?: number;
  readonly fetchImpl?: typeof fetch;
  /** Exact environment snapshot/reference used for MAKER_PAT/PAT and endpoint compatibility. */
  readonly env?: Readonly<Record<string, string | undefined>>;
  /** Test clock. Production callers use the system clock. */
  readonly now?: () => Date;
}

export type MakerAuthErrorCode =
  | 'invalid-token-input'
  | 'invalid-expiry-input'
  | 'storage-bridge-unavailable'
  | 'official-store-write-failed'
  | 'credential-store-read-failed'
  | 'credential-store-write-failed'
  | 'credential-store-delete-failed'
  | 'login-unavailable'
  | 'login-in-progress'
  | 'login-cancelled'
  | 'login-timeout'
  | 'login-expired'
  | 'login-failed'
  | 'service-disposed';

const ERROR_MESSAGES: Readonly<Record<MakerAuthErrorCode, string>> = {
  'invalid-token-input': 'A non-empty Maker PAT is required.',
  'invalid-expiry-input': 'expiresAt must be a valid date-time string.',
  'storage-bridge-unavailable':
    'Official Maker CLI storage synchronization is unavailable; no credential was changed.',
  'official-store-write-failed': 'Official Maker CLI storage could not be updated.',
  'credential-store-read-failed': 'The DSH credential record could not be read.',
  'credential-store-write-failed': 'The DSH credential record could not be saved.',
  'credential-store-delete-failed': 'The DSH credential record could not be removed.',
  'login-unavailable': 'Official Maker browser authorization is unavailable.',
  'login-in-progress': 'Maker browser authorization is already waiting for the user.',
  'login-cancelled': 'Maker browser authorization was cancelled.',
  'login-timeout': 'Maker browser authorization timed out.',
  'login-expired': 'Maker browser authorization expired or was already consumed.',
  'login-failed': 'Maker browser authorization could not be completed.',
  'service-disposed': 'The Maker authentication service is no longer active.',
};

/** Fixed safe failures: upstream errors and response bodies are deliberately not attached. */
export class MakerAuthError extends Error {
  readonly code: MakerAuthErrorCode;

  constructor(code: MakerAuthErrorCode) {
    super(ERROR_MESSAGES[code]);
    this.name = 'MakerAuthError';
    this.code = code;
  }
}
