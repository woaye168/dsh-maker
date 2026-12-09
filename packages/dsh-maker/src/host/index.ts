import type { Context } from '@deepseek-ai/cordis';
import { createOfficialMakerStorage } from './officialStorage.ts';
import { MakerAuthService } from './MakerAuthService.ts';
import { createOfficialMakerLogin } from './officialLogin.ts';

export { createOfficialTapAuth } from './officialTapAuth.ts';

import type { MakerAuthServiceOptions } from './contracts.ts';

export const inject = ['credentials'];

/** Mount the Host service as ctx.makerAuth; its Typert Remote namespace is makerAuth. */
export async function apply(ctx: Context, options: MakerAuthServiceOptions = {}): Promise<void> {
  await ctx.plugin(MakerAuthService, {
    officialStorage: options.officialStorage ?? createOfficialMakerStorage(),
    officialLogin: options.officialLogin ?? createOfficialMakerLogin(options.environment),
    ...options,
  });
  const registry = ctx.get('typert');
  if (registry === undefined) {
    throw new Error('Maker authentication requires the Typert registry.');
  }
  const contribution = (await import('./typert.ts')).default;
  await registry.register(contribution);
}

export { MAKER_AUTH_CREDENTIAL_KEY, MakerAuthService } from './MakerAuthService.ts';
export { MakerAuthError } from './contracts.ts';
export type {
  MakerAuthActualStatus,
  MakerAuthCheck,
  MakerAuthCheckCode,
  MakerAuthCheckStatus,
  MakerAuthConfiguration,
  MakerAuthErrorCode,
  MakerAuthServiceOptions,
  MakerAuthSource,
  MakerAuthStatus,
  MakerCliPat,
  MakerCredentialKey,
  MakerCredentialRecord,
  MakerCredentialRecordInfo,
  MakerCredentials,
  MakerOfficialStorageBridge,
  MakerOfficialLoginBridge,
  MakerOfficialTapAuthBridge,
  MakerLoginView,
  MakerOfficialSync,
  MakerSaveTokenInput,
} from './contracts.ts';
