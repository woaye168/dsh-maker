import { requestTapAuthWithPat } from '../../vendor/maker/runtime/tapAuth.js';
import { clearTapAuth } from '../../vendor/maker/runtime/storage.js';
import type { MakerOfficialTapAuthBridge } from './contracts.ts';

/** Refresh and clear the same tap-auth.json used by the official Maker CLI/MCP. */
export function createOfficialTapAuth(
  environment: 'production' | 'rnd' = 'production'
): MakerOfficialTapAuthBridge {
  return {
    async refresh(token) {
      await requestTapAuthWithPat(token, environment);
    },
    async clear() {
      clearTapAuth();
    },
  };
}
