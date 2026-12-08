#!/usr/bin/env node
/** Export the upstream storage API without executing the Maker CLI/MCP entry. */
import { build } from 'esbuild';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outfile = path.join(root, 'packages/dsh-maker/vendor/maker/runtime/storage.js');
await build({
  entryPoints: [path.join(root, 'src/maker/storage.ts')],
  outfile,
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  packages: 'external',
  sourcemap: false,
});
console.log(`Built official Maker storage API: ${outfile}`);
