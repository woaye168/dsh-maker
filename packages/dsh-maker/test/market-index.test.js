import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, stat } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  createMarketIndex,
  DEFAULT_MARKET_INDEX_URL,
  versionFromReleaseTag,
  writeMarketIndex,
} from '../scripts/build-market-index.mjs';

const packageRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const commit = 'a'.repeat(40);

async function fixture() {
  const readJson = async (relativePath) =>
    JSON.parse(await readFile(path.join(packageRoot, relativePath), 'utf8'));
  const [manifest, en, zh] = await Promise.all([
    readJson('package.json'),
    readJson('locale/en.json'),
    readJson('locale/zh.json'),
  ]);
  return { manifest, locales: { en, zh } };
}

test('builds a valid Git-backed market index for GitHub Pages', async () => {
  const { manifest, locales } = await fixture();
  const index = createMarketIndex({
    manifest,
    locales,
    releaseTag: `dsh-maker-v${manifest.version}`,
    commit,
    publishTimestamp: 1_800_000_000,
  });
  const outputDir = await mkdtemp(path.join(os.tmpdir(), 'dsh-maker-market-'));
  try {
    const { install, parsed } = await writeMarketIndex({ index, outputDir });
    assert.equal(parsed.plugins[0].icon, 'https://woaye168.github.io/dsh-maker/icon.png');
    assert.equal(parsed.plugins[0].versions[0].source.commit, commit);
    assert.equal(
      install.spec,
      `git+https://github.com/woaye168/dsh-maker.git#${commit}&path:/packages/dsh-maker`
    );
    const written = JSON.parse(await readFile(path.join(outputDir, 'index.json'), 'utf8'));
    assert.equal(written.plugins[0].versions[0].version, manifest.version);
    assert.ok((await stat(path.join(outputDir, 'icon.png'))).size > 0);
    assert.equal(await readFile(path.join(outputDir, '.nojekyll'), 'utf8'), '');
  } finally {
    await rm(outputDir, { recursive: true, force: true });
  }
});

test('requires the release tag and package version to match', async () => {
  const { manifest, locales } = await fixture();
  assert.throws(
    () =>
      createMarketIndex({
        manifest,
        locales,
        releaseTag: 'dsh-maker-v9.9.9',
        commit,
        publishTimestamp: 1_800_000_000,
      }),
    /does not match package version/
  );
  assert.equal(versionFromReleaseTag('dsh-maker-v0.2.0'), '0.2.0');
  assert.throws(() => versionFromReleaseTag('v0.2.0'), /Expected release tag/);
});
