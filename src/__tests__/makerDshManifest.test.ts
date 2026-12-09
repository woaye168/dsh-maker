import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const REPO_ROOT = process.cwd();
const DSH_SKILL_NAMES = [
  'taptap-maker-dsh',
  'taptap-ads',
  'taptap-cloud-save',
  'taptap-leaderboard',
];

function readJson(relativePath: string): Record<string, any> {
  return JSON.parse(readFileSync(join(REPO_ROOT, relativePath), 'utf8'));
}

function readText(relativePath: string): string {
  return readFileSync(join(REPO_ROOT, relativePath), 'utf8');
}

describe('bgd-tap-maker manifest and release contract', () => {
  it('declares the public npm DSH bundle shape', () => {
    const manifest = readJson('packages/dsh-maker/package.json');
    expect(manifest.name).toBe('bgd-tap-maker');
    expect(manifest.version).toBe('0.2.1');
    expect(manifest.type).toBe('module');
    expect(manifest.main).toBe('lib/index.js');
    expect(manifest.dsh.bundle.patch).toBe('./cordis.patch.yml');
    expect(manifest.publishConfig).toEqual({
      access: 'public',
      registry: 'https://registry.npmjs.org/',
    });
    expect(manifest.files).toEqual(
      expect.arrayContaining(['dist/host/', 'vendor/', 'CHANGELOG.md'])
    );
    expect(manifest.files).not.toContain('src/');
    expect(manifest.files).not.toContain('scripts/');
  });

  it('keeps the vendored runtime independent from the upstream npm package', () => {
    const manifest = readJson('packages/dsh-maker/package.json');
    const runtime = readJson('packages/dsh-maker/vendor/maker/package.json');
    const source = readText('packages/dsh-maker/lib/index.js');
    expect(manifest.dependencies['@taptap/maker']).toBeUndefined();
    expect(runtime.version).toBe('0.0.42-dsh.1');
    expect(source).toContain("path.join(PACKAGE_ROOT, 'vendor', 'maker', 'runtime', 'maker.js')");
  });

  it('uses npm and BGD Plugin Center in the installation guide', () => {
    const install = readText('packages/dsh-maker/INSTALL.md');
    expect(install).toContain('bgd-tap-maker');
    expect(install).toContain('BGD插件中心');
    expect(install).toContain('https://woaye168.github.io/dsh-maker/index.json');
    expect(install).toContain('@local/dsh-maker');
    expect(install).not.toContain('固定 Git commit');
  });

  it('declares the verified DSH rc.5 peer surface', () => {
    const manifest = readJson('packages/dsh-maker/package.json');
    expect(manifest.engines.dsh).toBe('0.2.2-rc.5');
    expect(manifest.peerDependencies['@deepseek-ai/cordis']).toBe('^4.0.1');
    for (const name of [
      '@deepseek-ai/dsh-mcp-client',
      '@deepseek-ai/dsh-skill-filesystem',
      '@deepseek-ai/dsh-shell-env',
    ]) {
      expect(manifest.peerDependencies[name]).toBe('^0.2.2-rc.5');
    }
  });

  it('ships every DSH skill with valid name and description frontmatter', () => {
    for (const skillName of DSH_SKILL_NAMES) {
      const content = readText(`packages/dsh-maker/skills/${skillName}/SKILL.md`);
      expect(skillName).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
      expect(content).toContain(`name: ${skillName}`);
      expect(content).toMatch(/^description: .+/m);
    }
  });

  it('resolves skills and runtime from the package root', () => {
    const source = readText('packages/dsh-maker/lib/index.js');
    expect(source).toMatch(/const __dirname = path\.dirname\(fileURLToPath\(import\.meta\.url\)\)/);
    expect(source).toMatch(/const PACKAGE_ROOT = path\.dirname\(__dirname\)/);
    expect(source).toMatch(/bundledSkillDir: path\.join\(PACKAGE_ROOT, 'skills'\)/);
  });

  it('registers only the documented DSH CLI environment variable', () => {
    const source = readText('packages/dsh-maker/lib/index.js');
    const registration = source.match(/ctx\.shellEnv\.register\(\{([\s\S]*?)\n\s{2}\}\);/)?.[1];
    expect(registration).toBeDefined();
    const keys = [...(registration || '').matchAll(/^\s{6}([A-Z][A-Z0-9_]+): \{/gm)].map(
      (match) => match[1]
    );
    expect(keys).toEqual(['DSH_TAPTAP_MAKER_BIN']);
  });

  it('keeps local and remote intent explicit in the DSH skill', () => {
    const skill = readText('packages/dsh-maker/skills/taptap-maker-dsh/SKILL.md').replace(
      /\r\n/g,
      '\n'
    );
    const table = skill.split('## 意图 → 工作流\n')[1].split('\n## ')[0].trim();
    const rows = table.split('\n').filter((line) => line.startsWith('|'));
    expect(rows.length).toBeGreaterThan(2);
    expect(skill).toContain('显式传当前工程的 `target_dir`');
    expect(skill).toContain('本地执行不提交或推送');
    expect(skill).toContain('BGD插件中心');
    expect(skill).toContain('agents update --target-dir');
  });

  it('requires changelog, upstream documentation, and stable maintenance hooks', () => {
    const changelog = readText('packages/dsh-maker/CHANGELOG.md');
    const upstream = readText('packages/dsh-maker/vendor/maker/UPSTREAM.md');
    const agents = readText('AGENTS.md');
    expect(changelog).toContain('## 0.2.1');
    expect(upstream).toContain('上游同步流程');
    expect(upstream).toContain('不要用 `npm install @taptap/maker`');
    expect(agents).toContain('### DSH Maker fork 维护边界');
  });

  it('does not describe the console as a tokenized remote session', () => {
    const consoleDocs = readText('docs/MAKER_CONSOLE.md');
    const agents = readText('AGENTS.md');
    expect(consoleDocs).toContain('控制台不使用访问 token');
    expect(agents).toContain('loopback 地址只用于本机');
    expect(agents).toContain('页面和 CLI 请求不携带 Bearer');
  });
});
