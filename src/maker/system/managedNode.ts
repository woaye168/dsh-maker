import fs from 'node:fs';
import path from 'node:path';

/**
 * Resolve the ordinary Node executable for detached Maker CLI services.
 * Electron hosts must not pass their application executable as a background
 * Node runtime: Chromium may initialize a disk cache instead of running JS.
 * The default deliberately preserves the upstream behavior for ordinary hosts.
 */
export function resolveMakerManagedNodePath(env: NodeJS.ProcessEnv = process.env): string {
  const configured = env.TAPTAP_MAKER_NODE_BIN?.trim();
  if (!configured) return process.execPath;
  if (!path.isAbsolute(configured)) {
    throw new Error('TAPTAP_MAKER_NODE_BIN must be an absolute Node executable path.');
  }
  if (!fs.existsSync(configured) || !fs.statSync(configured).isFile()) {
    throw new Error('TAPTAP_MAKER_NODE_BIN must point to an existing Node executable.');
  }
  return path.resolve(configured);
}
