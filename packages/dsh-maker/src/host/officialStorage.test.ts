import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { createOfficialMakerStorage } from './officialStorage.ts';

test('official storage uses the upstream PAT file contract', async (t) => {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'dsh-maker-pat-'));
  const file = path.join(directory, 'pat.json');
  const previousHome = process.env.TAPTAP_MAKER_HOME;
  process.env.TAPTAP_MAKER_HOME = directory;
  t.after(() => {
    if (previousHome === undefined) delete process.env.TAPTAP_MAKER_HOME;
    else process.env.TAPTAP_MAKER_HOME = previousHome;
  });
  try {
    await writeFile(
      file,
      JSON.stringify({
        token: 'synthetic-existing',
        expires_at: '2026-12-31T00:00:00.000Z',
        user_name: 'fixture',
      })
    );
    const bridge = createOfficialMakerStorage();
    await bridge.savePat({ token: 'synthetic-replacement' });
    const value = await bridge.readPat();
    assert.equal(value.token, 'synthetic-replacement');
    assert.equal(value.expires_at, undefined);
    assert.equal(value.user_name, undefined);
    const saved = JSON.parse(await readFile(file, 'utf8'));
    assert.equal(saved.user_name, undefined);
    assert.equal(typeof saved.saved_at, 'string');
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
