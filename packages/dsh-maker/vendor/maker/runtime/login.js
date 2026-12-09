// src/maker/auth/cliLogin.ts
import { spawnSync } from "node:child_process";
import crypto from "node:crypto";

// src/maker/config.ts
import fs from "node:fs";
import path2 from "node:path";

// src/shared/env.ts
import * as path from "node:path";
import * as os from "node:os";
import process2 from "node:process";
var ENVIRONMENT_ENDPOINTS = {
  production: {
    apiHost: "agent.tapapis.cn",
    apiBaseUrl: "https://agent.tapapis.cn",
    authHost: "accounts.tapapis.cn",
    qrcodeBaseUrl: "https://www.taptap.cn/tap-qrcode?scene=mcp_auth&code="
  },
  rnd: {
    apiHost: "agent.api.xdrnd.cn",
    apiBaseUrl: "https://agent.api.xdrnd.cn",
    authHost: "oauth.api.xdrnd.cn",
    qrcodeBaseUrl: "https://www-beta.xdrnd.cn/tap-qrcode?scene=mcp_auth&code="
  }
};
var EnvConfig = class {
  // --------------------------------------------------------------------------
  // 认证配置
  // --------------------------------------------------------------------------
  /** MAC Token（用户认证令牌） */
  static get macToken() {
    return getEnv("TAPTAP_MCP_MAC_TOKEN");
  }
  /** Client ID（应用标识） */
  static get clientId() {
    return getEnv("TAPTAP_MCP_CLIENT_ID");
  }
  /** Client Secret（应用密钥） */
  static get clientSecret() {
    return getEnv("TAPTAP_MCP_CLIENT_SECRET");
  }
  // --------------------------------------------------------------------------
  // 环境配置
  // --------------------------------------------------------------------------
  /** 运行环境（production 或 rnd） */
  static get environment() {
    const env = getEnv("TAPTAP_MCP_ENV", "production");
    return env === "rnd" ? "rnd" : "production";
  }
  /**
   * 当前游戏 DC 接口基础 URL（可选）
   *
   * 仅覆盖当前游戏 DC 能力的 host，路径仍保持 `/mcp/v1/current-app/...`。
   */
  static get dcCurrentAppBaseUrl() {
    return getEnv("TAPTAP_MCP_DC_CURRENT_APP_BASE_URL");
  }
  /**
   * 环境端点配置（API 和 OAuth 端点）
   *
   * @example
   * const apiUrl = EnvConfig.endpoints.apiBaseUrl;
   * const authHost = EnvConfig.endpoints.authHost;
   */
  static get endpoints() {
    return ENVIRONMENT_ENDPOINTS[this.environment] || ENVIRONMENT_ENDPOINTS.production;
  }
  /**
   * 获取指定环境的端点配置
   *
   * @param environment - 环境名称（不传则使用当前环境）
   */
  static getEndpoints(environment) {
    const env = environment || this.environment;
    return ENVIRONMENT_ENDPOINTS[env] || ENVIRONMENT_ENDPOINTS.production;
  }
  // --------------------------------------------------------------------------
  // 传输配置
  // --------------------------------------------------------------------------
  /** 传输协议（stdio/sse/http） */
  static get transport() {
    const transport = getEnv("TAPTAP_MCP_TRANSPORT", "stdio").toLowerCase();
    if (["stdio", "sse", "http"].includes(transport)) {
      return transport;
    }
    return "stdio";
  }
  /** 服务器端口 */
  static get port() {
    return getEnvInt("TAPTAP_MCP_PORT", 3e3);
  }
  /** 是否启用详细日志 */
  static get isVerbose() {
    return getEnvBoolean("TAPTAP_MCP_VERBOSE");
  }
  /** 是否暴露 raw JSON tools（默认关闭） */
  static get rawToolsEnabled() {
    return getEnvBoolean("TAPTAP_MCP_ENABLE_RAW_TOOLS", false);
  }
  // --------------------------------------------------------------------------
  // 路径配置
  // --------------------------------------------------------------------------
  /** 缓存目录 */
  static get cacheDir() {
    return getEnv("TAPTAP_MCP_CACHE_DIR", path.join(os.tmpdir(), "taptap-mcp", "cache"));
  }
  /** 临时文件目录 */
  static get tempDir() {
    return getEnv("TAPTAP_MCP_TEMP_DIR", path.join(os.tmpdir(), "taptap-mcp", "temp"));
  }
  /** 工作区根目录 */
  static get workspaceRoot() {
    return getEnv("TAPTAP_MCP_WORKSPACE_ROOT", process2.cwd());
  }
  // --------------------------------------------------------------------------
  // 日志配置
  // --------------------------------------------------------------------------
  /**
   * 日志根目录
   * 默认: /tmp/taptap-mcp/logs
   *
   * Server 日志实际路径:
   * - stdio 模式: {logRoot}/server/{workspace_hash}/
   * - SSE/HTTP 模式: {logRoot}/server/
   */
  static get logRoot() {
    return getEnv("TAPTAP_MCP_LOG_ROOT", "/tmp/taptap-mcp/logs");
  }
  /**
   * 是否启用文件日志
   * 默认: false（不影响现有用户）
   */
  static get logFileEnabled() {
    return getEnvBoolean("TAPTAP_MCP_LOG_FILE", false);
  }
  /**
   * 文件日志级别（RFC 5424 标准）
   * 默认: info
   *
   * 支持的级别（按严重程度递减）：
   * emergency, alert, critical, error, warning, notice, info, debug
   *
   * 注意: 当 verbose=true 时，日志级别自动变为 debug
   */
  static get logLevel() {
    if (this.isVerbose) {
      return "debug";
    }
    const level = getEnv("TAPTAP_MCP_LOG_LEVEL", "info").toLowerCase();
    const validLevels = [
      "emergency",
      "alert",
      "critical",
      "error",
      "warning",
      "notice",
      "info",
      "debug"
    ];
    if (validLevels.includes(level)) {
      return level;
    }
    return "info";
  }
  /**
   * 日志保留天数
   * 默认: 7
   */
  static get logMaxDays() {
    return getEnvInt("TAPTAP_MCP_LOG_MAX_DAYS", 7);
  }
  // --------------------------------------------------------------------------
  // 其他配置
  // --------------------------------------------------------------------------
  /** 代理配置路径 */
  static get proxyConfig() {
    return getEnv("TAPTAP_MCP_PROXY_CONFIG");
  }
};
var ENV_MAPPINGS = [
  { new: "TAPTAP_MCP_MAC_TOKEN", old: "TDS_MCP_MAC_TOKEN", description: "MAC Token" },
  { new: "TAPTAP_MCP_CLIENT_ID", old: "TDS_MCP_CLIENT_ID", description: "Client ID" },
  { new: "TAPTAP_MCP_CLIENT_SECRET", old: "TDS_MCP_CLIENT_TOKEN", description: "Client Secret" },
  { new: "TAPTAP_MCP_ENV", old: "TDS_MCP_ENV", description: "Environment" },
  { new: "TAPTAP_MCP_TRANSPORT", old: "TDS_MCP_TRANSPORT", description: "Transport Protocol" },
  { new: "TAPTAP_MCP_PORT", old: "TDS_MCP_PORT", description: "Server Port" },
  { new: "TAPTAP_MCP_VERBOSE", old: "TDS_MCP_VERBOSE", description: "Verbose Logging" },
  { new: "TAPTAP_MCP_CACHE_DIR", old: "TDS_MCP_CACHE_DIR", description: "Cache Directory" },
  { new: "TAPTAP_MCP_TEMP_DIR", old: "TDS_MCP_TEMP_DIR", description: "Temp Directory" },
  { new: "TAPTAP_MCP_WORKSPACE_ROOT", old: "WORKSPACE_ROOT", description: "Workspace Root" },
  { new: "TAPTAP_MCP_PROXY_CONFIG", old: "PROXY_CONFIG", description: "Proxy Config" }
];
var deprecationWarned = /* @__PURE__ */ new Set();
function getEnv(newKey, defaultValue) {
  const mapping = ENV_MAPPINGS.find((m) => m.new === newKey);
  if (!mapping) {
    return process2.env[newKey] ?? defaultValue;
  }
  const newValue = process2.env[mapping.new];
  const oldValue = process2.env[mapping.old];
  if (newValue !== void 0) {
    return newValue;
  }
  if (oldValue !== void 0) {
    if (!deprecationWarned.has(mapping.old)) {
      console.error(
        `[DEPRECATED] Environment variable "${mapping.old}" is deprecated. Please use "${mapping.new}" instead.`
      );
      deprecationWarned.add(mapping.old);
    }
    return oldValue;
  }
  return defaultValue;
}
function getEnvBoolean(newKey, defaultValue = false) {
  const value = getEnv(newKey);
  if (value === void 0) {
    return defaultValue;
  }
  return value === "true" || value === "1";
}
function getEnvInt(newKey, defaultValue = 0) {
  const value = getEnv(newKey);
  if (value === void 0) {
    return defaultValue;
  }
  const parsed = parseInt(value, 10);
  return isNaN(parsed) ? defaultValue : parsed;
}

// src/maker/config.ts
var MAKER_ENDPOINTS = {
  production: {
    webUrl: "https://maker.taptap.cn",
    apiBase: "https://maker.taptap.cn/api/v1",
    patUrl: "https://maker.taptap.cn/api/v1/user/pat-tokens",
    tapTokenUrl: "https://maker.taptap.cn/api/v1/user/taptap-token",
    gitBase: "https://maker.taptap.cn/git",
    remoteMcpServerUrl: "https://maker.taptap.cn/mcp/v1"
  },
  rnd: {
    webUrl: "https://fuping.agnt.xd.com",
    apiBase: "https://fuping.agnt.xd.com/api/v1",
    patUrl: "https://fuping.agnt.xd.com/api/v1/user/pat-tokens",
    tapTokenUrl: "https://fuping.agnt.xd.com/api/v1/user/taptap-token",
    gitBase: "https://fuping.agnt.xd.com/git",
    remoteMcpServerUrl: "https://fuping.agnt.xd.com/mcp/v1"
  }
};
var MAKER_PROJECT_ENV_CONFIG_FILE = path2.join(".maker", "taptap-maker.local.json");
var makerEnvironmentOverride;
var MAKER_ENV_OVERRIDES = {
  apiBase: {
    current: "TAPTAP_MAKER_API_BASE",
    legacy: "MAKER_API_BASE"
  },
  patUrl: {
    current: "TAPTAP_MAKER_PAT_URL",
    legacy: "MAKER_PAT_URL"
  },
  tapTokenUrl: {
    current: "TAPTAP_MAKER_TAP_TOKEN_URL",
    legacy: "MAKER_TAP_TOKEN_URL"
  },
  gitBase: {
    current: "TAPTAP_MAKER_GIT_BASE",
    legacy: "MAKER_GIT_BASE"
  },
  remoteMcpServerUrl: {
    current: "TAPTAP_MAKER_REMOTE_MCP_SERVER_URL",
    legacy: "TAPTAP_REMOTE_MCP_SERVER_URL"
  },
  webUrl: {
    current: "TAPTAP_MAKER_WEB_URL",
    legacy: "MAKER_WEB_URL"
  }
};
function getMakerEnvironment(environment, cwd = process.cwd()) {
  if (environment) {
    return environment;
  }
  if (makerEnvironmentOverride) {
    return makerEnvironmentOverride;
  }
  const envValue = process.env.TAPTAP_MCP_ENV;
  if (envValue === "rnd" || envValue === "production") {
    return envValue;
  }
  return getProjectLocalEnvironment(cwd) || EnvConfig.environment;
}
function getMakerEndpoints(environment) {
  const env = getMakerEnvironment(environment);
  const endpoints = MAKER_ENDPOINTS[env] || {};
  return {
    apiBase: getOverride(MAKER_ENV_OVERRIDES.apiBase) || endpoints.apiBase,
    patUrl: getOverride(MAKER_ENV_OVERRIDES.patUrl) || endpoints.patUrl,
    tapTokenUrl: getOverride(MAKER_ENV_OVERRIDES.tapTokenUrl) || endpoints.tapTokenUrl,
    gitBase: getOverride(MAKER_ENV_OVERRIDES.gitBase) || endpoints.gitBase,
    remoteMcpServerUrl: getOverride(MAKER_ENV_OVERRIDES.remoteMcpServerUrl) || endpoints.remoteMcpServerUrl,
    webUrl: getOverride(MAKER_ENV_OVERRIDES.webUrl) || endpoints.webUrl
  };
}
function getMakerWebUrl(environment) {
  const endpoints = getMakerEndpoints(environment);
  return requireMakerEndpoint("webUrl", endpoints.webUrl, environment).replace(/\/$/, "");
}
function getMakerApiBaseUrl(environment) {
  const endpoints = getMakerEndpoints(environment);
  return requireMakerEndpoint("apiBase", endpoints.apiBase, environment).replace(/\/$/, "");
}
function getMakerProjectEnvironmentConfigPath(cwd = process.cwd()) {
  let current = path2.resolve(cwd);
  for (; ; ) {
    const candidate = path2.join(current, MAKER_PROJECT_ENV_CONFIG_FILE);
    if (fs.existsSync(candidate)) {
      return candidate;
    }
    const parent = path2.dirname(current);
    if (parent === current) {
      return void 0;
    }
    current = parent;
  }
}
function requireMakerEndpoint(name, value, environment) {
  if (!value) {
    const env = getMakerEnvironment(environment);
    const override = MAKER_ENV_OVERRIDES[name];
    throw new Error(
      [
        `Maker endpoint "${name}" is not configured for ${env}.`,
        "Update src/maker/config.ts for this environment,",
        `or override it with ${override.current}.`,
        `${override.legacy} is also accepted for backward compatibility.`
      ].join(" ")
    );
  }
  return value;
}
function getOverride(envNames) {
  return process.env[envNames.current] || process.env[envNames.legacy];
}
function getProjectLocalEnvironment(cwd) {
  const configPath = getMakerProjectEnvironmentConfigPath(cwd);
  if (!configPath) {
    return void 0;
  }
  try {
    const raw = fs.readFileSync(configPath, "utf8");
    const data = JSON.parse(raw);
    const env = data.env || data.environment;
    return env === "rnd" || env === "production" ? env : void 0;
  } catch {
    return void 0;
  }
}

// src/maker/fetchTimeout.ts
var DEFAULT_SHORT_FETCH_TIMEOUT_MS = 10 * 1e3;
var DEFAULT_DOWNLOAD_FETCH_TIMEOUT_MS = 10 * 60 * 1e3;
async function fetchWithTimeout(fetchImpl, url, init, timeoutMs, label) {
  const controller = new AbortController();
  const timer = setTimeout(() => {
    controller.abort();
  }, timeoutMs);
  const signal = init.signal ? AbortSignal.any([controller.signal, init.signal]) : controller.signal;
  try {
    return await fetchImpl(url, {
      ...init,
      signal
    });
  } catch (error) {
    if (controller.signal.aborted) {
      throw new Error(`${label} timed out after ${timeoutMs}ms`);
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

// src/maker/auth/cliLogin.ts
var DEFAULT_TIMEOUT_MS = 10 * 60 * 1e3;
var DEFAULT_POLL_INTERVAL_MS = 1e3;
function createCliLoginCode() {
  return crypto.randomBytes(24).toString("base64url");
}
function getMakerCliLoginUrl(code, env) {
  const url = new URL("/pat-tokens", getMakerWebUrl(env));
  url.searchParams.set("code", code);
  return url.toString();
}
function getMakerCliLoginResultUrl(code, env) {
  const url = new URL("cli-auth/result", `${getMakerApiBaseUrl(env)}/`);
  url.searchParams.set("code", code);
  return url.toString();
}
async function loginWithCliAuthCode(options = {}) {
  const env = options.env || getMakerEnvironment();
  const code = createCliLoginCode();
  const authUrl = getMakerCliLoginUrl(code, env);
  options.onStatus?.(
    `Opening Maker PAT page: ${authUrl}
\u8BF7\u5728\u9875\u9762\u767B\u5F55\u5E76\u70B9\u51FB\u201C\u521B\u5EFA token\u201D\uFF0CCLI \u4F1A\u7EE7\u7EED\u7B49\u5F85\u6388\u6743\u7ED3\u679C\u3002`
  );
  if (options.openBrowser !== false) {
    openBrowser(authUrl);
  }
  const pat = await pollCliLoginResult(code, {
    ...options,
    env
  });
  return {
    ...pat,
    code,
    auth_url: authUrl
  };
}
async function pollCliLoginResult(code, options) {
  const fetchImpl = options.fetchImpl || fetch;
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const pollIntervalMs = options.pollIntervalMs ?? DEFAULT_POLL_INTERVAL_MS;
  const requestTimeoutMs = options.requestTimeoutMs ?? DEFAULT_SHORT_FETCH_TIMEOUT_MS;
  const deadline = Date.now() + timeoutMs;
  const resultUrl = getMakerCliLoginResultUrl(code, options.env);
  let lastPollError;
  for (; ; ) {
    throwIfAborted(options.signal);
    if (Date.now() >= deadline) {
      const suffix = lastPollError ? ` Last polling error: ${formatError(lastPollError)}` : "";
      throw new Error(
        `Maker CLI login timed out. Run \`taptap-maker login\` and try again.${suffix}`
      );
    }
    let response;
    try {
      response = await fetchWithTimeout(
        fetchImpl,
        resultUrl,
        {
          headers: {
            Accept: "application/json"
          },
          signal: options.signal
        },
        Math.min(requestTimeoutMs, Math.max(1, deadline - Date.now())),
        "Maker CLI login poll"
      );
    } catch (error) {
      throwIfAborted(options.signal);
      lastPollError = error;
      await delay(Math.min(pollIntervalMs, Math.max(0, deadline - Date.now())), options.signal);
      continue;
    }
    const json = await readJsonResponse(response);
    if (!response.ok) {
      throw new Error(
        `Maker CLI login poll failed: HTTP ${response.status} ${JSON.stringify(json)}`
      );
    }
    const normalized = normalizePollResponse(json);
    if (normalized.status === "authorized") {
      if (!normalized.token) {
        throw new Error("Maker CLI login result does not contain PAT token.");
      }
      return {
        token: normalized.token,
        expires_at: normalized.expires_at,
        raw: json
      };
    }
    if (normalized.status === "expired" || normalized.status === "consumed") {
      throw new Error(`Maker CLI login ${normalized.status}. Run \`taptap-maker login\` again.`);
    }
    await delay(Math.min(pollIntervalMs, Math.max(0, deadline - Date.now())), options.signal);
  }
}
function normalizePollResponse(data) {
  const source = data.data || data;
  const token = source.pat || source.token || source.access_token;
  return {
    status: source.status || data.status || (token ? "authorized" : "pending"),
    token,
    expires_at: source.expires_at
  };
}
async function readJsonResponse(response) {
  const text = await response.text();
  if (!text) {
    return {};
  }
  try {
    return JSON.parse(text);
  } catch {
    return { error: text };
  }
}
function openBrowser(url) {
  const command = process.platform === "darwin" ? "open" : process.platform === "win32" ? "cmd" : "xdg-open";
  const args = process.platform === "win32" ? ["/c", "start", "", url] : [url];
  const result = spawnSync(command, args, {
    stdio: "ignore",
    windowsHide: true
  });
  if (result.error || result.status !== 0) {
    process.stderr.write(
      `Open this Maker PAT URL in your browser, then log in and click "\u521B\u5EFA token":
${url}
`
    );
  }
}
function delay(ms, signal) {
  return new Promise((resolve, reject) => {
    const finish = () => {
      signal?.removeEventListener("abort", cancel);
      resolve();
    };
    const cancel = () => {
      clearTimeout(timer);
      signal?.removeEventListener("abort", cancel);
      reject(signal?.reason ?? new Error("Maker CLI login cancelled."));
    };
    const timer = setTimeout(finish, ms);
    if (signal?.aborted) cancel();
    else signal?.addEventListener("abort", cancel, { once: true });
  });
}
function throwIfAborted(signal) {
  if (signal?.aborted) throw signal.reason ?? new Error("Maker CLI login cancelled.");
}
function formatError(error) {
  return error instanceof Error ? error.message : String(error);
}
export {
  createCliLoginCode,
  getMakerCliLoginResultUrl,
  getMakerCliLoginUrl,
  loginWithCliAuthCode
};
