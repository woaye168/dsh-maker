import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';

function readWorkflow(name: string) {
  return readFileSync(join(process.cwd(), '.github', 'workflows', name), 'utf8').replace(
    /\r\n/g,
    '\n'
  );
}

function readWorkflowDocument(name: string) {
  return parse(readWorkflow(name)) as {
    on?: {
      push?: { branches?: string[]; tags?: string[] };
      pull_request?: { branches?: string[] };
      workflow_dispatch?: { inputs?: Record<string, unknown> };
    };
    jobs?: Record<
      string,
      {
        environment?: string | { name?: string; url?: string };
        if?: string;
        needs?: string | string[];
        outputs?: Record<string, string>;
        permissions?: Record<string, string>;
        steps?: Array<{ name?: string; if?: string; run?: string }>;
      }
    >;
  };
}

function readRunScripts(name: string) {
  const workflow = readWorkflowDocument(name);
  return Object.values(workflow.jobs || {})
    .flatMap((job) => job.steps || [])
    .map((step) => step.run)
    .filter((run): run is string => typeof run === 'string');
}

describe('Maker plugin release workflows', () => {
  const prepare = readWorkflow('prepare-maker-plugin-release.yml');
  const publish = readWorkflow('publish-maker-plugin.yml');
  const publishDsh = readWorkflow('publish-dsh-maker-plugin.yml');

  it('fails normally when release inputs are missing instead of reporting a green no-op', () => {
    for (const workflow of [prepare, publish]) {
      expect(workflow).not.toContain('support_ready');
      expect(workflow).not.toContain('exit 0');
      expect(workflow).not.toContain('plugin support has not reached this branch');
      expect(workflow).toContain('name: Require plugin release support');
      expect(workflow).toContain('config/maker-plugin-version.json');
      expect(workflow).toContain('Merge the Maker client plugin implementation before publishing.');
    }
  });

  it('keeps an unpublished configured stable version and only increments a published one', () => {
    expect(prepare).toContain('refs/tags/maker-plugin-v$current_version');
    expect(prepare).toContain('const version=process.argv[1]');
    expect(prepare).toContain('scripts/resolve-maker-plugin-version.js');
    expect(prepare).toContain("title: 'chore(maker): prepare plugin");
  });

  it('publishes stable versions from main and manual prereleases from develop', () => {
    const publishDocument = readWorkflowDocument('publish-maker-plugin.yml');

    expect(publishDocument.on?.push?.branches).toEqual(['main']);
    expect(publish).toContain('Publish from main, or manually dispatch from develop.');
    expect(publish).toContain('EVENT_NAME: ${{ github.event_name }}');
    expect(publish).toContain('REF_NAME: ${{ github.ref_name }}');
    expect(publish).toContain('channel=stable');
    expect(publish).toContain('channel=dev');
    expect(publish).toContain('[[ "$base_version" =~ ^[0-9]+\\.[0-9]+\\.[0-9]+$ ]]');
    expect(publish).toContain('maker-plugin-v$base_version');
    expect(publish).toContain('refs/tags/maker-plugin-v$base_version');
    expect(publish).toContain('next_version');
    expect(publish).toContain('--prerelease');
    expect(publish).toContain('p.version=process.argv[1]');
    expect(publish).toContain("path='config/maker-plugin-version.json'");
    expect(publish).not.toContain("path='.agents/plugins/marketplace.json'");
    expect(publish).not.toContain("path='.codebuddy-plugin/marketplace.json'");
  });

  it('passes GitHub values to shell through environment variables', () => {
    for (const workflowName of [
      'prepare-maker-plugin-release.yml',
      'publish-maker-plugin.yml',
      'publish-dsh-maker-plugin.yml',
    ]) {
      for (const run of readRunScripts(workflowName)) {
        expect(run).not.toContain('${{');
      }
    }
  });

  it('runs the normal PR quality checks for develop changes', () => {
    const prCheck = readWorkflowDocument('pr.yml');
    const codeql = readWorkflowDocument('codeql.yml');
    expect(prCheck.on?.pull_request?.branches).toContain('develop');
    expect(codeql.on?.pull_request?.branches).toContain('develop');
  });

  it('pins actions that receive the release private key or token', () => {
    for (const workflow of [prepare, publish, publishDsh]) {
      expect(workflow).toContain('actions/checkout@11d5960a326750d5838078e36cf38b85af677262');
      expect(workflow).toContain('actions/setup-node@49933ea5288caeca8642d1e84afbd3f7d6820020');
      expect(workflow).not.toContain('actions/checkout@v4');
      expect(workflow).not.toContain('actions/setup-node@v4');
    }
    expect(prepare).toContain(
      'actions/create-github-app-token@fee1f7d63c2ff003460e3d139729b119787bc349'
    );
    expect(prepare).toContain(
      'peter-evans/create-pull-request@c5a7806660adbe173f04e3e038b0ccdcd758773c'
    );
    expect(prepare).not.toContain('actions/create-github-app-token@v2');
    expect(prepare).not.toContain('peter-evans/create-pull-request@v6');
  });

  it('grants write permissions only to jobs that publish repository state', () => {
    for (const workflow of [prepare, publish, publishDsh]) {
      expect(workflow).toContain('permissions:\n  contents: read');
    }
    expect(prepare).not.toContain('contents: write');
    expect(prepare).not.toContain('pull-requests: write');
    expect(publish).toContain('permissions:\n      contents: write');
    const dshWorkflow = readWorkflowDocument('publish-dsh-maker-plugin.yml');
    expect(dshWorkflow.jobs?.publish?.environment).toBe('dsh_npm_publish');
    expect(dshWorkflow.jobs?.publish?.permissions).toBeUndefined();
    expect(dshWorkflow.jobs?.publish?.permissions?.['id-token']).toBeUndefined();
    expect(dshWorkflow.jobs?.deploy?.permissions).toEqual({
      pages: 'write',
      'id-token': 'write',
    });
  });

  it('publishes DSH releases from version tags and offers manual recovery', () => {
    const workflow = readWorkflowDocument('publish-dsh-maker-plugin.yml');

    expect(workflow.on?.push?.tags).toEqual(['dsh-maker-v*']);
    expect(workflow.on?.workflow_dispatch?.inputs).toHaveProperty('release_tag');
    expect(workflow.on?.workflow_dispatch?.inputs?.release_tag).toEqual(
      expect.objectContaining({
        required: true,
        type: 'string',
      })
    );
    expect(workflow.on?.workflow_dispatch?.inputs).not.toHaveProperty('maker_version');
    expect(publishDsh).toContain('Validate release identity');
    expect(publishDsh).toContain('bgd-tap-maker');
    expect(publishDsh).toContain('CHANGELOG.md is missing release');
  });

  it('tests and publishes the exact npm artifact before deploying Pages', () => {
    const workflow = readWorkflowDocument('publish-dsh-maker-plugin.yml');
    const publishJob = workflow.jobs?.publish;
    const deployJob = workflow.jobs?.deploy;
    const packStep = publishJob?.steps?.find(
      (step) => step.name === 'Pack and inspect npm artifact'
    );
    const installStep = publishJob?.steps?.find(
      (step) => step.name === 'Verify clean package installation'
    );
    const npmPublishStep = publishJob?.steps?.find(
      (step) => step.name === 'Publish exact npm version'
    );
    const indexStep = publishJob?.steps?.find(
      (step) => step.name === 'Build and validate market index'
    );

    expect(publishJob?.outputs).toEqual(
      expect.objectContaining({
        version: '${{ steps.release.outputs.version }}',
        tarball: '${{ steps.release.outputs.tarball }}',
      })
    );
    expect(publishJob?.environment).toBe('dsh_npm_publish');
    expect(deployJob?.needs).toBe('publish');
    expect(deployJob?.permissions).toEqual({ pages: 'write', 'id-token': 'write' });
    expect(publishDsh).toContain('registry-url: https://registry.npmjs.org/');
    expect(installStep?.run).toContain('npm install --ignore-scripts');
    expect(installStep?.run).toContain('pathToFileURL');
    expect(npmPublishStep?.run).toContain(
      'npm publish "$TARBALL" --access public --tag "$npm_tag"'
    );
    expect(npmPublishStep?.run).toContain('npm view "$PACKAGE_NAME@$RELEASE_VERSION" dist.shasum');
    expect(npmPublishStep?.run).toContain('verified_shasum');
    expect(npmPublishStep?.run).toContain('for attempt in {1..18}');
    expect(npmPublishStep?.run).toContain('if [[ $attempt -lt 18 ]]; then sleep 10; fi');
    expect(npmPublishStep?.run).toContain('do not republish');
    expect(npmPublishStep?.run).not.toContain('NPM_CREATE_PKG_TOKEN');
    expect(publishDsh).toContain('NODE_AUTH_TOKEN: ${{ secrets.NPM_TOKEN }}');
    expect(indexStep?.run).toContain('scripts/build-market-index.mjs');

    for (const requiredPath of [
      'package/lib/index.js',
      'package/dist/host/index.js',
      'package/cordis.patch.yml',
      'package/skills/taptap-maker-dsh/SKILL.md',
      'package/vendor/maker/runtime/maker.js',
      'package/vendor/maker/runtime/storage.js',
      'package/assets/taptap-maker.png',
      'package/CHANGELOG.md',
    ]) {
      expect(packStep?.run).toContain(requiredPath);
    }
    expect(packStep?.run).toContain('Development-only files were included');
    expect(deployJob?.steps?.some((step) => step.name === 'Configure GitHub Pages')).toBe(true);
    expect(deployJob?.steps?.some((step) => step.name === 'Deploy Pages')).toBe(true);
  });

  it('detects tracked and untracked generated changes and uses one package entry point', () => {
    expect(publish).toContain('git status --porcelain');
    expect(prepare).toContain('npm run maker:plugins:package --');
    expect(publish).toContain('npm run maker:plugins:package --');
    expect(publish).not.toContain('node scripts/package-maker-client-plugins.js --output-dir');
  });
});
