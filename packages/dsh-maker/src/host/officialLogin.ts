import {
  createCliLoginCode,
  getMakerCliLoginUrl,
  loginWithCliAuthCode,
} from '../../vendor/maker/runtime/login.js';
import type { MakerOfficialLoginBridge } from './contracts.ts';

/** Reuse the official authorization-code flow without starting the Maker CLI or exposing its PAT. */
export function createOfficialMakerLogin(
  environment: 'production' | 'rnd' = 'production'
): MakerOfficialLoginBridge {
  return {
    start({ signal }) {
      const attemptId = createCliLoginCode();
      const authorizeUrl = getMakerCliLoginUrl(attemptId, environment);
      const timeoutMs = 10 * 60 * 1000;
      const result = loginWithCliAuthCode({
        code: attemptId,
        env: environment,
        signal,
        timeoutMs,
        pollIntervalMs: 2_000,
      }).then((pat) => ({
        token: pat.token,
        ...(pat.expires_at ? { expires_at: pat.expires_at } : {}),
      }));
      return {
        attemptId,
        authorizeUrl,
        expiresAt: new Date(Date.now() + timeoutMs).toISOString(),
        result,
      };
    },
  };
}
