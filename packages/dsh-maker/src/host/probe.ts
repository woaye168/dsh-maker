import type {
  MakerAuthCheck,
  MakerAuthCheckCode,
  MakerAuthCheckStatus,
  MakerAuthServiceOptions,
} from './contracts.ts';

const ENDPOINTS = {
  production: 'https://maker.taptap.cn/api/v1/user/taptap-token',
  rnd: 'https://fuping.agnt.xd.com/api/v1/user/taptap-token',
} as const;

export const DEFAULT_MAKER_AUTH_TIMEOUT_MS = 10_000;

export function normalizeScheduledExpiry(value: string | undefined): string | undefined {
  if (value === undefined) return undefined;
  const time = Date.parse(value);
  if (!Number.isFinite(time)) throw new RangeError('Invalid expiry');
  return new Date(time).toISOString();
}

export function validStoredExpiry(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  try {
    return normalizeScheduledExpiry(value);
  } catch {
    return undefined;
  }
}

export function isExpired(expiresAt: string | null, now: Date): boolean {
  return expiresAt !== null && Date.parse(expiresAt) <= now.getTime();
}

export function resolveTapTokenUrl(options: MakerAuthServiceOptions): string {
  const env = options.env ?? process.env;
  const value =
    options.tapTokenUrl ??
    env.TAPTAP_MAKER_TAP_TOKEN_URL ??
    env.MAKER_TAP_TOKEN_URL ??
    ENDPOINTS[options.environment ?? 'production'];
  const url = new URL(value);
  const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  const protocolAllowed =
    url.protocol === 'https:' ||
    (url.protocol === 'http:' && options.allowLoopbackHttp === true && loopback);
  if (!protocolAllowed || url.username || url.password || url.search || url.hash) {
    throw new TypeError(
      'Maker token endpoint must be an HTTPS URL without credentials/query/fragment.'
    );
  }
  return url.href;
}

/** Probe the same PAT -> TapTap MAC exchange used by the official CLI, without retaining its response. */
export async function probeMakerPat(options: {
  readonly token: string;
  readonly url: string;
  readonly fetchImpl: typeof fetch;
  readonly timeoutMs: number;
  readonly now: Date;
  readonly lifetime: AbortSignal;
}): Promise<MakerAuthCheck> {
  const checkedAt = options.now.toISOString();
  const timeout = new AbortController();
  const timer = setTimeout(() => timeout.abort(), options.timeoutMs);
  const signal = AbortSignal.any([options.lifetime, timeout.signal]);
  try {
    const response = await options.fetchImpl(options.url, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${options.token}`,
        Accept: 'application/json',
      },
      cache: 'no-store',
      credentials: 'omit',
      redirect: 'error',
      referrerPolicy: 'no-referrer',
      signal,
    });
    const body = await readJsonBody(response);
    return classifyResponse(response.status, response.ok, body, checkedAt);
  } catch {
    return {
      checkedAt,
      status: 'network-error',
      code: timeout.signal.aborted ? 'timeout' : 'network',
    };
  } finally {
    clearTimeout(timer);
  }
}

function classifyResponse(
  httpStatus: number,
  ok: boolean,
  body: unknown,
  checkedAt: string
): MakerAuthCheck {
  const remoteCode = readResponseCode(body);
  if (!ok && remoteCode === 'BLACKLISTED') {
    return result(checkedAt, 'forbidden', 'blacklisted');
  }
  if (!ok && [400, 401].includes(httpStatus) && responseSaysExpired(body)) {
    return result(checkedAt, 'expired', 'remote-expired');
  }
  if (httpStatus === 400) return result(checkedAt, 'invalid', 'http-400');
  if (httpStatus === 401) return result(checkedAt, 'invalid', 'http-401');
  if (httpStatus === 403) return result(checkedAt, 'forbidden', 'http-403');
  if (httpStatus === 429) return result(checkedAt, 'service-error', 'rate-limited');
  if (httpStatus >= 500) return result(checkedAt, 'service-error', 'http-5xx');
  if (!ok) return result(checkedAt, 'protocol-error', 'http-error');
  if (isValidMacResponse(body)) return result(checkedAt, 'valid', 'valid');
  return result(checkedAt, 'protocol-error', 'invalid-response');
}

function result(
  checkedAt: string,
  status: MakerAuthCheckStatus,
  code: MakerAuthCheckCode
): MakerAuthCheck {
  return { checkedAt, status, code };
}

async function readJsonBody(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) return undefined;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return undefined;
  }
}

function isValidMacResponse(body: unknown): boolean {
  const direct = nestedObject(body);
  const source =
    direct?.data && typeof direct.data === 'object' ? nestedObject(direct.data) : direct;
  return (
    typeof source?.kid === 'string' &&
    source.kid.length > 0 &&
    typeof source.mac_key === 'string' &&
    source.mac_key.length > 0
  );
}

function readResponseCode(body: unknown): string | undefined {
  const direct = nestedObject(body);
  const nested =
    direct?.data && typeof direct.data === 'object' ? nestedObject(direct.data) : undefined;
  const code = direct?.code ?? nested?.code;
  return typeof code === 'string' ? code : undefined;
}

function responseSaysExpired(body: unknown): boolean {
  const source = nestedObject(body);
  const nested =
    source?.data && typeof source.data === 'object' ? nestedObject(source.data) : undefined;
  return [
    source?.code,
    source?.error,
    source?.message,
    nested?.code,
    nested?.error,
    nested?.message,
  ]
    .filter((value): value is string => typeof value === 'string')
    .some((value) => /expired|expiry|过期/i.test(value));
}

function nestedObject(value: unknown): Record<string, unknown> | undefined {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}
