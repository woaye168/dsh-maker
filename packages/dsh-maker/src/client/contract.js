/**
 * Client-side contract for Maker Token authentication.
 *
 * Host wiring (owned by the Host change, not this Client-only file):
 * - Register the Cordis Host service as `makerAuth`, extending TypertRemoteService.
 * - Expose getStatus(), saveToken({ token, expiresAt? }), clearToken(), and
 *   checkNow() as @Remote methods under namespace `makerAuth`.
 * - Return only MakerAuthStatus values; never return token/raw/masked/message.
 *
 * The Client apply() resolves an existing `makerAuth` Client service first.
 * Otherwise it uses the inspected DSH 0.2.2-rc.5 mechanism:
 *   await ctx.get('remote').$mount(TYPERT_REMOTE)
 *   ctx.get('remote.makerAuth')
 * Only the documented Remote mount path is used; no ad-hoc remote property,
 * dynamic Host dispatch, private HTTP API, or DSH Client package import is involved.
 */

export const PACKAGE_NAME = 'bgd-tap-maker';
export const CLIENT_SERVICE_KEY = 'makerAuth';
export const REMOTE_SERVICE_KEY = 'remote.makerAuth';
export const MAX_TOKEN_LENGTH = 16_384;

export const MAKER_AUTH_METHODS = Object.freeze([
  'getStatus',
  'startLogin',
  'cancelLogin',
  'saveToken',
  'clearToken',
  'checkNow',
]);

const ACTUAL_STATUSES = new Set([
  'unknown',
  'unconfigured',
  'valid',
  'expired',
  'invalid',
  'forbidden',
  'network-error',
  'service-error',
  'protocol-error',
]);
const CHECK_STATUSES = new Set(
  [...ACTUAL_STATUSES].filter((status) => status !== 'unknown' && status !== 'unconfigured')
);
const SOURCES = new Set(['environment', 'dsh-record', 'maker-cli', 'none']);
const CONFIGURATIONS = new Set(['ready', 'missing', 'invalid']);
const CHECK_CODES = new Set([
  'valid',
  'local-expiry',
  'remote-expired',
  'http-400',
  'http-401',
  'http-403',
  'blacklisted',
  'timeout',
  'network',
  'rate-limited',
  'http-5xx',
  'invalid-response',
  'http-error',
]);

function objectValue(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function codecFor(typeSymbol, parse = (value) => value) {
  return {
    mode: 'strict',
    typeSymbol: `${PACKAGE_NAME}#${typeSymbol}`,
    create: () => ({ parse }),
  };
}

function descriptor(method, parameters = []) {
  return {
    id: `${PACKAGE_NAME}#makerAuth/${method}`,
    service: CLIENT_SERVICE_KEY,
    namespace: CLIENT_SERVICE_KEY,
    method,
    description: `Maker Token authentication: ${method}`,
    invocation: { kind: 'direct' },
    parameters,
    result: codecFor(`makerAuth/${method}:result`),
  };
}

function jsonParameter(method, name, parse) {
  const codec = codecFor(`makerAuth/${method}:${name}`, parse);
  return {
    name,
    wire: name,
    source: 'json',
    codec,
    strictCodec: codec,
  };
}

/** Strict descriptors consumed by the official ClientRemote.$mount(). */
export const TYPERT_REMOTE = Object.freeze({
  package: PACKAGE_NAME,
  descriptors: [
    descriptor('getStatus'),
    descriptor('startLogin'),
    descriptor('cancelLogin', [
      jsonParameter('cancelLogin', 'input', (value) => {
        if (!objectValue(value) || typeof value.attemptId !== 'string' || !value.attemptId) {
          throw new MakerAuthClientError('invalid_response');
        }
        return { attemptId: value.attemptId };
      }),
    ]),
    descriptor('saveToken', [
      jsonParameter('saveToken', 'input', (value) => {
        if (!objectValue(value) || typeof value.token !== 'string') {
          throw new MakerAuthClientError('invalid_token');
        }
        const result = validateTokenDraft(value.token);
        if (!result.ok) throw new MakerAuthClientError('invalid_token');
        return { token: result.value };
      }),
    ]),
    descriptor('clearToken'),
    descriptor('checkNow'),
  ],
});

/** Fixed, non-secret error vocabulary; remote messages are never rendered. */
export class MakerAuthClientError extends Error {
  constructor(code = 'remote_error') {
    super(code);
    this.name = 'MakerAuthClientError';
    this.code = code;
  }
}

export function canonicalErrorCode(error) {
  if (error instanceof MakerAuthClientError) return error.code;
  const raw =
    typeof error === 'string'
      ? error
      : objectValue(error) && typeof error.code === 'string'
        ? error.code
        : '';
  const code = raw.toLowerCase();
  if (/login-timeout/.test(code)) return 'login_timeout';
  if (/login-failed/.test(code)) return 'login_failed';
  if (/login-cancelled/.test(code)) return 'login_cancelled';
  if (/login-in-progress/.test(code)) return 'login_in_progress';
  if (/login-unavailable/.test(code)) return 'login_unavailable';
  if (/login-expired/.test(code)) return 'login_expired';
  if (/storage-bridge-unavailable/.test(code)) return 'storage_bridge_unavailable';
  if (/store.*(?:read|write|delete)|storage.*(?:read|write|delete)/.test(code))
    return 'storage_failed';
  if (/service-disposed/.test(code)) return 'connection_failed';
  if (/read.?only|config_readonly/.test(code)) return 'read_only';
  if (/not.?configured|unconfigured|missing/.test(code)) return 'not_configured';
  if (/expired/.test(code)) return 'token_expired';
  if (/invalid.?token|token.?invalid/.test(code)) return 'invalid_token';
  if (/http-401|http-403|unauthorized|forbidden|blacklisted|permission/.test(code))
    return 'forbidden';
  if (/invalid.?response|protocol/.test(code)) return 'invalid_response';
  if (/timeout|network|offline|connection|carrier|gateway\/internal/.test(code))
    return 'connection_failed';
  return 'remote_error';
}

function timestamp(value) {
  if (value === null || value === undefined) return null;
  if (typeof value !== 'string' || !Number.isFinite(Date.parse(value))) {
    throw new MakerAuthClientError('invalid_response');
  }
  return value;
}

function checkCode(value) {
  // Host codes are fixed lowercase enum values. Never copy arbitrary messages.
  return CHECK_CODES.has(value) ? value : 'unknown';
}

/** Project Host data to a small safe view and drop every undeclared field. */
export function normalizeMakerAuthStatus(raw) {
  if (
    !objectValue(raw) ||
    !CONFIGURATIONS.has(raw.configuration) ||
    typeof raw.configured !== 'boolean' ||
    typeof raw.writable !== 'boolean' ||
    !objectValue(raw.officialCli) ||
    typeof raw.officialCli.bridgeAvailable !== 'boolean' ||
    !ACTUAL_STATUSES.has(raw.actualStatus)
  ) {
    throw new MakerAuthClientError('invalid_response');
  }
  let check = null;
  if (raw.check !== null && raw.check !== undefined) {
    if (!objectValue(raw.check) || !CHECK_STATUSES.has(raw.check.status)) {
      throw new MakerAuthClientError('invalid_response');
    }
    check = {
      checkedAt: timestamp(raw.check.checkedAt),
      status: raw.check.status,
      code: checkCode(raw.check.code),
    };
  }
  return {
    configuration: raw.configuration,
    configured: raw.configured,
    writable: raw.writable,
    bridgeAvailable: raw.officialCli.bridgeAvailable,
    source: SOURCES.has(raw.source) ? raw.source : 'none',
    environmentVariable:
      raw.environmentVariable === 'MAKER_PAT' || raw.environmentVariable === 'PAT'
        ? raw.environmentVariable
        : null,
    scheduledExpiresAt: timestamp(raw.scheduledExpiresAt),
    lastCheckedAt: timestamp(raw.lastCheckedAt),
    actualStatus: raw.actualStatus,
    login: normalizeLogin(raw.login),
    loginError: typeof raw.loginError === 'string' ? raw.loginError : null,
    check,
  };
}

function normalizeLogin(value) {
  if (value === null || value === undefined) return null;
  if (
    !objectValue(value) ||
    typeof value.attemptId !== 'string' ||
    !value.attemptId ||
    typeof value.authorizeUrl !== 'string' ||
    !/^https:\/\//u.test(value.authorizeUrl)
  ) {
    throw new MakerAuthClientError('invalid_response');
  }
  return {
    attemptId: value.attemptId,
    authorizeUrl: value.authorizeUrl,
    expiresAt: timestamp(value.expiresAt),
  };
}

export function hasMakerAuthContract(value) {
  return (
    objectValue(value) && MAKER_AUTH_METHODS.every((method) => typeof value[method] === 'function')
  );
}

/**
 * Resolve the optional Client service or mount this package's official Remote.
 * Mount ownership stays on ctx through ClientRemote.$mount's own effect.
 */
export async function resolveMakerAuthApi(ctx) {
  const direct = ctx.get(CLIENT_SERVICE_KEY);
  if (hasMakerAuthContract(direct)) return direct;

  const existing = ctx.get(REMOTE_SERVICE_KEY);
  if (existing !== undefined) return hasMakerAuthContract(existing) ? existing : null;

  const remote = ctx.get('remote');
  if (!remote || typeof remote.$mount !== 'function') return null;
  try {
    await remote.$mount(TYPERT_REMOTE);
    const mounted = ctx.get(REMOTE_SERVICE_KEY);
    return hasMakerAuthContract(mounted) ? mounted : null;
  } catch {
    return null;
  }
}

/** Share an in-flight resolution, but let a real retry recover an absent backend. */
export function createMakerAuthApiProvider(ctx) {
  let pending;
  return () => {
    if (!pending) {
      pending = resolveMakerAuthApi(ctx).then(
        (api) => {
          if (!api) pending = undefined;
          return api;
        },
        () => {
          pending = undefined;
          return null;
        }
      );
    }
    return pending;
  };
}

/** Accept a direct service result or an official RemoteResult envelope. */
export async function invokeMakerAuth(api, method, ...args) {
  if (!MAKER_AUTH_METHODS.includes(method) || !api || typeof api[method] !== 'function') {
    throw new MakerAuthClientError('backend_unavailable');
  }
  let result;
  try {
    result = await api[method](...args);
  } catch (error) {
    if (error instanceof MakerAuthClientError) throw error;
    throw new MakerAuthClientError(canonicalErrorCode(error));
  }
  if (objectValue(result) && typeof result.ok === 'boolean') {
    if (!result.ok) throw new MakerAuthClientError(canonicalErrorCode(result.error));
    return normalizeMakerAuthStatus(result.value);
  }
  return normalizeMakerAuthStatus(result);
}

/** One synchronous gate shared by submit handlers and their async operations. */
export function createExclusiveRunner(onChange = () => {}) {
  let active = '';
  return {
    get active() {
      return active;
    },
    async run(key, operation) {
      if (active) return false;
      active = key;
      onChange(active);
      try {
        await operation();
        return true;
      } finally {
        if (active === key) {
          active = '';
          onChange('');
        }
      }
    },
  };
}

export function validateTokenDraft(draft) {
  const token = typeof draft === 'string' ? draft.trim() : '';
  if (!token) return { ok: false, key: 'tokenRequired' };
  if (token.length > MAX_TOKEN_LENGTH) return { ok: false, key: 'tokenTooLong' };
  return { ok: true, value: token };
}

export function formatDateTime(value, locale = 'zh-CN') {
  if (!value) return null;
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return null;
  return new Intl.DateTimeFormat(locale, {
    dateStyle: 'medium',
    timeStyle: 'medium',
    hour12: false,
  }).format(date);
}
