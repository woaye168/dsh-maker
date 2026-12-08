import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const plugin = await import('../lib/index.js');
const asarRoot = path.resolve(
  process.env.DSH_INSTALL_DIR,
  '..', '..', '..', '..', '..'
);
const actualNode = path.resolve(
  asarRoot, 'runtime', 'primary-runtime', 'dependencies', 'node', 'bin', 'node.exe'
);
assert.equal(fs.existsSync(actualNode), true);
assert.equal(plugin.resolveManagedNode({}, path.join(asarRoot, '..', 'DeepSeek Harness.exe')), actualNode);
console.log(JSON.stringify({ resolvedDesktopManagedNode: actualNode }));
