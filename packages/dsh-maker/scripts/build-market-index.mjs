import { execFile } from 'node:child_process';
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { marketInstallTarget, parseMarketIndex } from '@deepseek-ai/dsh-plugin-market-index';

const exec = promisify(execFile);
const packageRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const repositoryRoot = path.resolve(packageRoot, '..', '..');

export const DEFAULT_MARKET_INDEX_URL = 'https://woaye168.github.io/dsh-maker/index.json';
const RELEASE_TAG = /^dsh-maker-v(\d+\.\d+\.\d+(?:-[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?)$/;
const COMMIT = /^[0-9a-f]{40}$/;

export function versionFromReleaseTag(releaseTag) {
  const match = RELEASE_TAG.exec(releaseTag || '');
  if (!match) {
    throw new Error(
      `Expected release tag dsh-maker-v<semver>, received: ${releaseTag || '<empty>'}`
    );
  }
  return match[1];
}

function repositoryUrl(manifest) {
  const value = manifest.repository?.url;
  if (typeof value !== 'string') throw new Error('package.json repository.url is required');
  const url = value.replace(/^git\+/, '').replace(/\.git$/, '');
  if (!/^https:\/\/github\.com\/[^/]+\/[^/]+$/u.test(url)) {
    throw new Error(`Expected a canonical public GitHub repository URL, received: ${url}`);
  }
  return url;
}

function localized(locales, field) {
  const en = locales.en?.meta?.[field];
  const zh = locales.zh?.meta?.[field];
  if (!en || !zh) throw new Error(`locale en/zh meta.${field} is required`);
  return { en, zh };
}

export function createMarketIndex({ manifest, locales, releaseTag, commit, publishTimestamp }) {
  const version = versionFromReleaseTag(releaseTag);
  if (manifest.version !== version) {
    throw new Error(`Release tag ${releaseTag} does not match package version ${manifest.version}`);
  }
  if (!COMMIT.test(commit || ''))
    throw new Error('A lowercase 40-character commit SHA is required');
  if (!Number.isInteger(publishTimestamp) || publishTimestamp < 0) {
    throw new Error('publishTimestamp must be a non-negative integer number of Unix seconds');
  }

  const repository = repositoryUrl(manifest);
  const directory = manifest.repository?.directory || 'packages/dsh-maker';
  const title = localized(locales, 'title');
  const description = localized(locales, 'description');
  const engines = manifest.engines?.dsh ? { dsh: manifest.engines.dsh } : {};

  return {
    format: 1,
    title: { en: 'Woaye DSH plugins', zh: 'Woaye 的 DSH 插件' },
    description: {
      en: 'Community DeepSeek Harness plugins maintained by woaye168.',
      zh: '由 woaye168 维护的 DeepSeek Harness 社区插件。',
    },
    metadata: {
      categories: {
        'game-development': { title: { en: 'Game development', zh: '游戏开发' } },
      },
      labels: {
        taptap: { title: { en: 'TapTap', zh: 'TapTap' } },
      },
    },
    plugins: [
      {
        name: manifest.name,
        title,
        description,
        icon: './icon.png',
        author: 'woaye168',
        homepage: `${repository}/tree/${releaseTag}/${directory}`,
        repository: { url: repository, directory },
        metadata: {
          category: 'game-development',
          keywords: manifest.keywords || [],
          labels: ['taptap'],
        },
        versions: [
          {
            version,
            publishTimestamp,
            source: { type: 'git', url: repository, commit, path: directory },
            engines,
          },
        ],
      },
    ],
  };
}

export async function writeMarketIndex({ index, indexUrl = DEFAULT_MARKET_INDEX_URL, outputDir }) {
  const parsed = parseMarketIndex(index, indexUrl);
  const plugin = parsed.plugins.find((entry) => entry.name === index.plugins[0]?.name);
  if (!plugin) throw new Error('The generated index does not contain the Maker plugin');
  const install = marketInstallTarget(plugin.name, plugin.versions[0]);

  await mkdir(outputDir, { recursive: true });
  await Promise.all([
    writeFile(path.join(outputDir, 'index.json'), `${JSON.stringify(index, null, 2)}\n`, 'utf8'),
    copyFile(
      path.join(packageRoot, 'assets', 'taptap-maker.png'),
      path.join(outputDir, 'icon.png')
    ),
    writeFile(path.join(outputDir, '.nojekyll'), '', 'utf8'),
  ]);
  return { install, parsed };
}

async function readJson(filePath) {
  return JSON.parse(await readFile(filePath, 'utf8'));
}

async function git(...args) {
  const { stdout } = await exec('git', args, { cwd: repositoryRoot });
  return stdout.trim();
}

function parseArgs(argv) {
  const options = {
    outputDir: path.join(repositoryRoot, 'artifacts', 'dsh-maker-market'),
    indexUrl: DEFAULT_MARKET_INDEX_URL,
    releaseTag: process.env.RELEASE_TAG,
  };
  for (let index = 0; index < argv.length; index += 1) {
    const key = argv[index];
    const value = argv[index + 1];
    if (!['--output-dir', '--index-url', '--release-tag'].includes(key) || !value) {
      throw new Error(
        'Usage: node scripts/build-market-index.mjs [--output-dir <path>] [--index-url <url>] --release-tag <tag>'
      );
    }
    const optionName = {
      '--output-dir': 'outputDir',
      '--index-url': 'indexUrl',
      '--release-tag': 'releaseTag',
    }[key];
    options[optionName] = value;
    index += 1;
  }
  return options;
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  versionFromReleaseTag(options.releaseTag);
  const releaseTag = options.releaseTag;
  const commit = await git('rev-parse', 'HEAD');
  const publishTimestamp = Number(await git('show', '-s', '--format=%ct', commit));
  const [manifest, en, zh] = await Promise.all([
    readJson(path.join(packageRoot, 'package.json')),
    readJson(path.join(packageRoot, 'locale', 'en.json')),
    readJson(path.join(packageRoot, 'locale', 'zh.json')),
  ]);
  const index = createMarketIndex({
    manifest,
    locales: { en, zh },
    releaseTag,
    commit,
    publishTimestamp,
  });
  const { install } = await writeMarketIndex({
    index,
    indexUrl: options.indexUrl,
    outputDir: path.resolve(options.outputDir),
  });
  process.stdout.write(
    `${JSON.stringify({ indexUrl: options.indexUrl, install: install.spec })}\n`
  );
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
    process.exitCode = 1;
  });
}
