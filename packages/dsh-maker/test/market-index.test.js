import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, stat } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  createMarketIndex,
  versionFromReleaseTag,
  writeMarketIndex,
} from '../scripts/build-market-index.mjs';

const packageRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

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

test('builds a valid npm-backed BGD market index for GitHub Pages', async () => {
  const { manifest, locales } = await fixture();
  const index = createMarketIndex({
    manifest,
    locales,
    releaseTag: `dsh-maker-v${manifest.version}`,
    publishTimestamp: 1_800_000_000,
  });
  const outputDir = await mkdtemp(path.join(os.tmpdir(), 'dsh-maker-market-'));
  try {
    const { install, parsed } = await writeMarketIndex({ index, outputDir });
    assert.equal(parsed.title.zh, 'BGD插件中心');
    assert.equal(parsed.plugins[0].icon, 'https://woaye168.github.io/dsh-maker/icon.png');
    assert.deepEqual(parsed.plugins[0].versions[0].source, { type: 'npm' });
    assert.equal(install.spec, `${manifest.name}@${manifest.version}`);
    assert.equal(install.registry, undefined);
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
        publishTimestamp: 1_800_000_000,
      }),
    /does not match package version/
  );
  assert.equal(versionFromReleaseTag('dsh-maker-v0.2.1'), '0.2.1');
  assert.throws(() => versionFromReleaseTag('v0.2.1'), /Expected release tag/);
});
