/**
 * bgd-tap-maker — DeepSeek Harness plugin for TapTap Maker.
 *
 * Mounts, at activation:
 *   1. The Maker skills (a host-plane `skill-filesystem` instance, the DSH
 *      "repository plugin" pattern) — always available, read-only from this
 *      package's `skills/` directory, HMR-live.
 *   2. The Maker MCP server (`@deepseek-ai/dsh-mcp-client`) — launched via the
 *      bundled `@taptap/maker` package's `dist/maker.js`, with DSH-safe defaults
 *      (1h tool timeout, no project cwd, explicit env, graceful reconnect).
 *   3. A `DSH_TAPTAP_MAKER_BIN` shell-env fact (`ctx.shellEnv`) pointing at the
 *      bundled `@taptap/maker` CLI, and `TAPTAP_MAKER_NODE_BIN` selecting an
 *      ordinary Node runtime for its detached console/preview/log services.
 *
 * `skills` / `tools` are resolved by the two child plugins themselves; this
 * plugin only declares `shellEnv` because it uses that service directly.
 */
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import * as mcpClient from '@deepseek-ai/dsh-mcp-client';
import * as skillFilesystem from '@deepseek-ai/dsh-skill-filesystem';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PACKAGE_ROOT = path.dirname(__dirname);

export const name = 'taptap-maker';
export const inject = ['shellEnv'];

/** Default per-call timeout for Maker MCP tools (1h; Maker builds/assets exceed the 60s default). */
const DEFAULT_TOOL_CALL_TIMEOUT_MS = 3600000;

/**
 * Resolve the vendored Maker MCP and CLI entry. This remains self-contained
 * for both registry and linked installations, without a second npm runtime,
 * an `npx` cold start, or a machine-specific profile path.
 */
function resolveMakerPaths() {
  const makerEntry = path.join(PACKAGE_ROOT, 'vendor', 'maker', 'runtime', 'maker.js');
  if (!existsSync(makerEntry)) {
    throw new Error(`bgd-tap-maker: vendored Maker runtime missing at "${makerEntry}"`);
  }
  return { mcpEntry: makerEntry, cliEntry: makerEntry };
}

/**
 * Normalize the plugin `config` surface. Only the `mcp` branch is meaningful;
 * the child mcp-client's own Config schema performs final validation and fills
 * any remaining defaults.
 */
function resolveMcpConfig(config, managedNode = resolveManagedNode(config)) {
  const mcp = config && typeof config.mcp === 'object' ? config.mcp : {};
  return {
    serverName: mcp.serverName ?? 'taptap-maker',
    toolCallTimeoutMs: mcp.toolCallTimeoutMs ?? DEFAULT_TOOL_CALL_TIMEOUT_MS,
    // Keep the Maker MCP child lenient on startup: this plugin also mounts the
    // skills, and a transient Maker startup failure must not dispose those
    // skills or fail the parent plugin's activation. The mcp-client logs the
    // failure and keeps reconnecting, so a broken server is loud without being fatal.
    failOnStartupError: mcp.failOnStartupError ?? false,
    env: {
      TAPTAP_MCP_CLIENT_IDE: 'dsh',
      TAPTAP_MAKER_DISTRIBUTION: 'dsh_plugin',
      ...(managedNode ? { TAPTAP_MAKER_NODE_BIN: managedNode } : {}),
      ...(mcp.env ?? {}),
    },
    cwd: mcp.cwd,
  };
}

/**
 * Prefer DSH's ordinary managed Node for detached services on Desktop. Users
 * can override it through mcp.env.TAPTAP_MAKER_NODE_BIN or their own config.
 */
export function resolveManagedNode(config, execPath = process.execPath) {
  const explicit = config?.mcp?.env?.TAPTAP_MAKER_NODE_BIN;
  if (explicit) return explicit;
  if (process.platform !== 'win32') return undefined;
  const filename = path.basename(execPath).toLowerCase();
  if (['node', 'node.exe', 'nodejs', 'nodejs.exe'].includes(filename)) return undefined;
  const root = process.env.DSH_INSTALL_DIR;
  if (!root) return undefined;
  const asarRoot = path.dirname(path.dirname(path.dirname(path.dirname(path.dirname(root)))));
  const candidate = path.resolve(
    asarRoot,
    'runtime',
    'primary-runtime',
    'dependencies',
    'node',
    'bin',
    'node.exe'
  );
  return existsSync(candidate) ? candidate : undefined;
}

export async function apply(ctx, config = {}) {
  const makerPaths = resolveMakerPaths();

  // 1. Skills — host-plane repository-plugin pattern. Isolated provider name and
  //    default-roots disabled so it only contributes this package's own guides,
  //    never double-scanning the project/user roots owned by the standard preset.
  ctx.plugin(skillFilesystem, {
    providerName: 'maker',
    includeDefaultRoots: false,
    bundledSkillDir: path.join(PACKAGE_ROOT, 'skills'),
  });

  // 2. CLI discoverability — expose the bundled `taptap-maker` CLI to the model
  //    shell so one-time init / agents update / report commands need no npx
  //    download or path guessing. The profile's node_modules/.bin is not on the
  //    shell PATH, so this DSH shell-env fact is the reliable channel.
  // Detached CLI services need ordinary Node, never Desktop's Electron entry.
  const managedNode = resolveManagedNode(config);
  ctx.shellEnv.register({
    name: 'taptap-maker',
    variables: {
      DSH_TAPTAP_MAKER_BIN: {
        description:
          'Absolute path to the vendored TapTap Maker CLI/MCP runtime. PowerShell: `& $env:DSH_NODE_EXECUTABLE $env:DSH_TAPTAP_MAKER_BIN <subcommand>`; Bash: `"$DSH_NODE_EXECUTABLE" "$DSH_TAPTAP_MAKER_BIN" <subcommand>`.',
      },
    },
    resolve() {
      return { DSH_TAPTAP_MAKER_BIN: makerPaths.cliEntry };
    },
  });

  // 3. Maker MCP — self-contained stdio bridge over the bundled @taptap/maker.
  const mcp = resolveMcpConfig(config);
  await ctx.plugin(mcpClient, {
    transport: 'stdio',
    command: process.execPath,
    args: [makerPaths.mcpEntry],
    serverName: mcp.serverName,
    env: mcp.env,
    toolCallTimeoutMs: mcp.toolCallTimeoutMs,
    failOnStartupError: mcp.failOnStartupError,
    ...(mcp.cwd ? { cwd: mcp.cwd } : {}),
  });
  // Register the independent Token service for the plugin detail page.
  const auth = await import('bgd-tap-maker/auth');
  await auth.apply(ctx, { officialTapAuth: auth.createOfficialTapAuth() });
}
