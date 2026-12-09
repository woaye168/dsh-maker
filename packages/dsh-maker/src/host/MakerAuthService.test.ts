import assert from 'node:assert/strict';
import { test, type TestContext } from 'node:test';
import { Context } from '@deepseek-ai/cordis';
import { remoteMethods } from '@deepseek-ai/dsh-typert-protocol';
const { apply, MAKER_AUTH_CREDENTIAL_KEY, MakerAuthError } = await import(
  '../../dist/host/index.js'
);
import type {
  MakerAuthErrorCode,
  MakerAuthService,
  MakerAuthServiceOptions,
  MakerCliPat,
  MakerCredentialKey,
  MakerCredentialRecord,
  MakerCredentialRecordInfo,
  MakerCredentials,
  MakerOfficialStorageBridge,
} from './index.ts';

const NOW = new Date('2026-12-08T12:00:00.000Z');
const FUTURE = '2026-12-09T12:00:00.000Z';
const PAST = '2026-12-07T12:00:00.000Z';
const TOKEN_A = 'unit-test-pat-A';
const TOKEN_B = 'unit-test-pat-B';

class MemoryCredentials implements MakerCredentials {
  record: MakerCredentialRecord | undefined;
  writable = true;
  modifyCalls = 0;
  deleteCalls = 0;
  readonly keys: string[] = [];

  async readRecord(key: MakerCredentialKey): Promise<MakerCredentialRecord | undefined> {
    this.keys.push(key);
    return this.record;
  }

  async describeRecord(key: MakerCredentialKey): Promise<MakerCredentialRecordInfo> {
    this.keys.push(key);
    return {
      configured: this.record !== undefined,
      ...(this.record ? { kind: this.record.kind } : {}),
      writable: this.writable,
    };
  }

  async modifyRecord(
    key: MakerCredentialKey,
    mutate: (
      current: MakerCredentialRecord | undefined
    ) => Promise<MakerCredentialRecord | undefined>
  ): Promise<MakerCredentialRecord | undefined> {
    this.keys.push(key);
    this.modifyCalls++;
    const next = await mutate(this.record);
    if (next !== undefined) this.record = next;
    return this.record;
  }

  async deleteRecord(key: MakerCredentialKey): Promise<void> {
    this.keys.push(key);
    this.deleteCalls++;
    this.record = undefined;
  }
}

class MemoryOfficialStorage implements MakerOfficialStorageBridge {
  pat: MakerCliPat | null;
  saveCalls = 0;
  clearCalls = 0;
  failWrites = false;

  constructor(pat: MakerCliPat | null = null) {
    this.pat = pat;
  }

  async readPat(): Promise<MakerCliPat | null> {
    return this.pat;
  }

  async savePat(pat: MakerCliPat): Promise<void> {
    this.saveCalls++;
    if (this.failWrites) throw new Error('synthetic upstream detail must not escape');
    this.pat = pat;
  }

  async clearPat(): Promise<void> {
    this.clearCalls++;
    if (this.failWrites) throw new Error('synthetic upstream detail must not escape');
    this.pat = null;
  }
}

async function setup(
  t: TestContext,
  options: MakerAuthServiceOptions = {},
  withBridge = true
): Promise<{
  service: MakerAuthService;
  credentials: MemoryCredentials;
  bridge: MemoryOfficialStorage | undefined;
}> {
  const ctx = new Context();
  const credentials = new MemoryCredentials();
  const bridge = withBridge ? new MemoryOfficialStorage() : undefined;
  ctx.provide('credentials', credentials);
  ctx.provide('typert', { register: async () => {} });
  t.after(async () => {
    await ctx.fiber.dispose();
  });
  await apply(ctx, {
    env: {},
    now: () => new Date(NOW),
    ...options,
    ...(options.officialStorage === undefined && bridge ? { officialStorage: bridge } : {}),
    ...(!withBridge ? { officialStorage: undefined } : {}),
  });
  const service = ctx.get('makerAuth');
  assert(service);
  return { service, credentials, bridge };
}

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

function expectAuthError(code: MakerAuthErrorCode): (error: unknown) => boolean {
  return (error) => {
    assert(error instanceof MakerAuthError);
    assert.equal(error.code, code);
    assert(!error.message.includes('synthetic upstream'));
    return true;
  };
}

test('registers ctx.makerAuth and returns a safe empty snapshot without checking', async (t) => {
  let fetchCalls = 0;
  const { service, credentials } = await setup(t, {
    fetchImpl: async () => {
      fetchCalls++;
      return jsonResponse(200, {});
    },
  });

  const status = await service.getStatus();
  assert.equal(service.typertRemote.serviceKey, 'makerAuth');
  assert.equal(service.typertRemote.namespace, 'makerAuth');
  assert.deepEqual(
    remoteMethods(service).map((marker) => [marker.method, marker.invocation.kind]),
    [
      ['getStatus', 'direct'],
      ['saveToken', 'direct'],
      ['clearToken', 'direct'],
      ['startLogin', 'direct'],
      ['cancelLogin', 'direct'],
      ['checkNow', 'direct'],
    ]
  );
  assert.deepEqual(status, {
    configuration: 'missing',
    configured: false,
    writable: true,
    source: 'none',
    scheduledExpiresAt: null,
    lastCheckedAt: null,
    actualStatus: 'unconfigured',
    login: null,
    loginError: null,
    check: null,
    officialCli: { bridgeAvailable: true, configured: false, sync: 'empty' },
  });
  assert.equal(fetchCalls, 0);
  assert(credentials.keys.every((key) => key === MAKER_AUTH_CREDENTIAL_KEY));
});

test('save, replace and clear use modifyRecord/deleteRecord plus the official bridge', async (t) => {
  const { service, credentials, bridge } = await setup(t);

  const saved = await service.saveToken({ token: `  ${TOKEN_A}  `, expiresAt: FUTURE });
  assert.equal(saved.configured, true);
  assert.equal(saved.source, 'dsh-record');
  assert.equal(saved.scheduledExpiresAt, FUTURE);
  assert.equal(saved.actualStatus, 'unknown');
  assert.equal(saved.officialCli.sync, 'synchronized');
  assert.equal(credentials.modifyCalls, 1);
  assert.equal(bridge?.saveCalls, 1);
  assert(!JSON.stringify(saved).includes(TOKEN_A));

  const replaced = await service.saveToken({ token: TOKEN_B });
  assert.equal(replaced.scheduledExpiresAt, null);
  assert.equal(replaced.actualStatus, 'unknown');
  assert.equal(bridge?.pat?.token, TOKEN_B);
  assert.equal(credentials.modifyCalls, 2);

  const cleared = await service.clearToken();
  assert.equal(cleared.configured, false);
  assert.equal(cleared.source, 'none');
  assert.equal(cleared.officialCli.sync, 'empty');
  assert.equal(credentials.deleteCalls, 1);
  assert.equal(bridge?.clearCalls, 1);
  assert(!JSON.stringify(cleared).includes(TOKEN_B));
});

test('save and clear fail closed when the official bridge is absent', async (t) => {
  const { service, credentials } = await setup(t, {}, false);

  const status = await service.getStatus();
  assert.equal(status.writable, false);
  assert.equal(status.officialCli.bridgeAvailable, false);
  assert.equal(status.officialCli.sync, 'unavailable');
  await assert.rejects(
    service.saveToken({ token: TOKEN_A }),
    expectAuthError('storage-bridge-unavailable')
  );
  await assert.rejects(service.clearToken(), expectAuthError('storage-bridge-unavailable'));
  assert.equal(credentials.modifyCalls, 0);
  assert.equal(credentials.deleteCalls, 0);
});

test('a known official bridge failure aborts save before the DSH record changes', async (t) => {
  const bridge = new MemoryOfficialStorage();
  bridge.failWrites = true;
  const { service, credentials } = await setup(t, { officialStorage: bridge });

  await assert.rejects(
    service.saveToken({ token: TOKEN_A }),
    expectAuthError('official-store-write-failed')
  );
  assert.equal(credentials.record, undefined);
  assert.equal(credentials.modifyCalls, 1);
});

test('reads official CLI storage and preserves MAKER_PAT/PAT override semantics', async (t) => {
  const bridge = new MemoryOfficialStorage({ token: TOKEN_A, expires_at: FUTURE });
  const officialOnly = await setup(t, { officialStorage: bridge });
  const cliStatus = await officialOnly.service.getStatus();
  assert.equal(cliStatus.source, 'maker-cli');
  assert.equal(cliStatus.scheduledExpiresAt, FUTURE);
  assert.equal(cliStatus.officialCli.sync, 'cli-only');

  const withEnvironment = await setup(t, {
    officialStorage: new MemoryOfficialStorage({ token: TOKEN_A }),
    env: { MAKER_PAT: 'unit-environment-pat' },
  });
  const beforeClear = await withEnvironment.service.getStatus();
  assert.equal(beforeClear.source, 'environment');
  assert.equal(beforeClear.environmentVariable, 'MAKER_PAT');
  assert.equal(beforeClear.scheduledExpiresAt, null);
  const afterClear = await withEnvironment.service.clearToken();
  assert.equal(afterClear.configured, true);
  assert.equal(afterClear.source, 'environment');
  assert(!JSON.stringify(afterClear).includes('unit-environment-pat'));
});

test('checkNow performs one authenticated exchange and returns only a safe valid result', async (t) => {
  let fetchCalls = 0;
  let requestUrl = '';
  let requestInit: RequestInit | undefined;
  const { service } = await setup(t, {
    fetchImpl: async (input, init) => {
      fetchCalls++;
      requestUrl = String(input);
      requestInit = init;
      return jsonResponse(200, {
        data: { kid: 'unit-kid', mac_key: 'unit-mac-secret' },
      });
    },
  });
  await service.saveToken({ token: TOKEN_A });
  assert.equal(fetchCalls, 0);

  const status = await service.checkNow();
  assert.equal(fetchCalls, 1);
  assert.equal(requestUrl, 'https://maker.taptap.cn/api/v1/user/taptap-token');
  assert.equal(requestInit?.method, 'GET');
  assert.equal(requestInit?.redirect, 'error');
  assert.equal(requestInit?.credentials, 'omit');
  assert.equal((requestInit?.headers as Record<string, string>).Authorization, `Bearer ${TOKEN_A}`);
  assert.equal(status.actualStatus, 'valid');
  assert.equal(status.lastCheckedAt, NOW.toISOString());
  assert.deepEqual(status.check, {
    checkedAt: NOW.toISOString(),
    status: 'valid',
    code: 'valid',
  });
  assert(!JSON.stringify(status).includes(TOKEN_A));
  assert(!JSON.stringify(status).includes('unit-mac-secret'));
});

test('known planned expiry is expired without network I/O', async (t) => {
  let fetchCalls = 0;
  const { service } = await setup(t, {
    fetchImpl: async () => {
      fetchCalls++;
      return jsonResponse(200, {});
    },
  });
  await service.saveToken({ token: TOKEN_A, expiresAt: PAST });

  const status = await service.checkNow();
  assert.equal(fetchCalls, 0);
  assert.equal(status.actualStatus, 'expired');
  assert.equal(status.check?.code, 'local-expiry');
});

test('classifies invalid, expired, forbidden, service and protocol responses', async (t) => {
  const cases = [
    { http: 401, body: {}, status: 'invalid', code: 'http-401' },
    { http: 401, body: { error: 'token expired' }, status: 'expired', code: 'remote-expired' },
    { http: 400, body: {}, status: 'invalid', code: 'http-400' },
    { http: 403, body: {}, status: 'forbidden', code: 'http-403' },
    { http: 406, body: { code: 'BLACKLISTED' }, status: 'forbidden', code: 'blacklisted' },
    { http: 429, body: {}, status: 'service-error', code: 'rate-limited' },
    { http: 503, body: {}, status: 'service-error', code: 'http-5xx' },
    { http: 200, body: { unexpected: true }, status: 'protocol-error', code: 'invalid-response' },
  ] as const;

  for (const item of cases) {
    await t.test(`${item.http} ${item.code}`, async (child) => {
      const { service } = await setup(child, {
        fetchImpl: async () => jsonResponse(item.http, item.body),
      });
      await service.saveToken({ token: TOKEN_A });
      const status = await service.checkNow();
      assert.equal(status.actualStatus, item.status);
      assert.equal(status.check?.code, item.code);
      assert(!JSON.stringify(status).includes(TOKEN_A));
    });
  }
});

test('network failure and timeout are distinct from credential rejection', async (t) => {
  const network = await setup(t, {
    fetchImpl: async () => {
      throw new Error('synthetic socket detail must not escape');
    },
  });
  await network.service.saveToken({ token: TOKEN_A });
  const failed = await network.service.checkNow();
  assert.equal(failed.actualStatus, 'network-error');
  assert.equal(failed.check?.code, 'network');
  assert(!JSON.stringify(failed).includes('socket'));

  const timeout = await setup(t, {
    requestTimeoutMs: 5,
    fetchImpl: async (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => reject(new Error('aborted')), { once: true });
      }),
  });
  await timeout.service.saveToken({ token: TOKEN_A });
  const timedOut = await timeout.service.checkNow();
  assert.equal(timedOut.actualStatus, 'network-error');
  assert.equal(timedOut.check?.code, 'timeout');
});

test('an in-flight result never becomes the status of a replacement token', async (t) => {
  let respond!: (response: Response) => void;
  let markStarted!: () => void;
  const started = new Promise<void>((resolve) => {
    markStarted = resolve;
  });
  const response = new Promise<Response>((resolve) => {
    respond = resolve;
  });
  const { service, bridge } = await setup(t, {
    fetchImpl: async () => {
      markStarted();
      return response;
    },
  });
  await service.saveToken({ token: TOKEN_A });
  const checking = service.checkNow();
  await started;
  await service.saveToken({ token: TOKEN_B });
  respond(jsonResponse(200, { kid: 'unit-kid', mac_key: 'unit-mac-secret' }));

  const status = await checking;
  assert.equal(bridge?.pat?.token, TOKEN_B);
  assert.equal(status.actualStatus, 'unknown');
  assert.equal(status.check, null);
  assert.equal(status.lastCheckedAt, null);
});

test('a malformed DSH record is explicit and never falls through to another identity', async (t) => {
  const bridge = new MemoryOfficialStorage({ token: TOKEN_B });
  const { service, credentials } = await setup(t, { officialStorage: bridge });
  credentials.record = {
    kind: 'grant',
    payload: { version: 1, token: TOKEN_A, savedAt: 'not-a-date' },
  };

  const status = await service.getStatus();
  assert.equal(status.configuration, 'invalid');
  assert.equal(status.configured, false);
  assert.equal(status.source, 'dsh-record');
  assert.equal(status.actualStatus, 'unconfigured');
  assert.equal(status.officialCli.sync, 'unknown');
  assert(!JSON.stringify(status).includes(TOKEN_A));
  assert(!JSON.stringify(status).includes(TOKEN_B));
});

test('browser login returns a recoverable attempt and only its matching id can cancel it', async (t) => {
  let rejectLogin!: (error: Error) => void;
  const result = new Promise<MakerCliPat>((_resolve, reject) => {
    rejectLogin = reject;
  });
  const { service, bridge } = await setup(t, {
    officialLogin: {
      start: ({ signal }) => {
        signal.addEventListener('abort', () => rejectLogin(new Error('cancelled by user')), {
          once: true,
        });
        return {
          attemptId: 'test-attempt-id',
          authorizeUrl: 'https://maker.taptap.cn/pat-tokens?code=test-attempt-id',
          expiresAt: FUTURE,
          result,
        };
      },
    },
  });

  const waiting = await service.startLogin();
  assert.equal(waiting.login?.attemptId, 'test-attempt-id');
  assert.equal(waiting.loginError, null);
  assert.equal(bridge?.pat, null);
  await service.cancelLogin({ attemptId: 'old-attempt-id' });
  assert.equal((await service.getStatus()).login?.attemptId, 'test-attempt-id');
  await service.cancelLogin({ attemptId: 'test-attempt-id' });
  await result.catch(() => undefined);
  const settled = await service.getStatus();
  assert.equal(settled.login, null);
  assert.equal(settled.loginError, 'login-cancelled');
  assert.equal(settled.configured, false);
  assert(!JSON.stringify(settled).includes('Token'));
});
