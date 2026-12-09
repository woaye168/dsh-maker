import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { resolveMakerManagedNodePath } from '../maker/system/managedNode';

const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'maker-managed-node-'));
const node = path.join(temporary, 'node.exe');

afterAll(() => fs.rmSync(temporary, { recursive: true, force: true }));

test('managed services preserve the ordinary Node default', () => {
  expect(resolveMakerManagedNodePath({})).toBe(process.execPath);
  expect(resolveMakerManagedNodePath({ TAPTAP_MAKER_NODE_BIN: '  ' })).toBe(process.execPath);
});

test('managed services accept only an existing absolute configured Node', () => {
  fs.writeFileSync(node, '');
  expect(resolveMakerManagedNodePath({ TAPTAP_MAKER_NODE_BIN: node })).toBe(node);
  expect(() => resolveMakerManagedNodePath({ TAPTAP_MAKER_NODE_BIN: 'node' })).toThrow(/absolute/);
  expect(() =>
    resolveMakerManagedNodePath({ TAPTAP_MAKER_NODE_BIN: path.join(temporary, 'missing.exe') })
  ).toThrow(/existing/);
});
