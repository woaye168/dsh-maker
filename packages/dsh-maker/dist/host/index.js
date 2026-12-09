var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __knownSymbol = (name, symbol) => (symbol = Symbol[name]) ? symbol : Symbol.for("Symbol." + name);
var __typeError = (msg) => {
  throw TypeError(msg);
};
var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: true, configurable: true, writable: true, value }) : obj[key] = value;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });
var __esm = (fn, res) => function __init() {
  return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
};
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __decoratorStart = (base) => [, , , __create(base?.[__knownSymbol("metadata")] ?? null)];
var __decoratorStrings = ["class", "method", "getter", "setter", "accessor", "field", "value", "get", "set"];
var __expectFn = (fn) => fn !== void 0 && typeof fn !== "function" ? __typeError("Function expected") : fn;
var __decoratorContext = (kind, name, done, metadata, fns) => ({ kind: __decoratorStrings[kind], name, metadata, addInitializer: (fn) => done._ ? __typeError("Already initialized") : fns.push(__expectFn(fn || null)) });
var __decoratorMetadata = (array, target) => __defNormalProp(target, __knownSymbol("metadata"), array[3]);
var __runInitializers = (array, flags, self, value) => {
  for (var i = 0, fns = array[flags >> 1], n = fns && fns.length; i < n; i++) flags & 1 ? fns[i].call(self) : value = fns[i].call(self, value);
  return value;
};
var __decorateElement = (array, flags, name, decorators, target, extra) => {
  var fn, it, done, ctx, access, k = flags & 7, s = !!(flags & 8), p = !!(flags & 16);
  var j = k > 3 ? array.length + 1 : k ? s ? 1 : 2 : 0, key = __decoratorStrings[k + 5];
  var initializers = k > 3 && (array[j - 1] = []), extraInitializers = array[j] || (array[j] = []);
  var desc = k && (!p && !s && (target = target.prototype), k < 5 && (k > 3 || !p) && __getOwnPropDesc(k < 4 ? target : { get [name]() {
    return __privateGet(this, extra);
  }, set [name](x) {
    return __privateSet(this, extra, x);
  } }, name));
  k ? p && k < 4 && __name(extra, (k > 2 ? "set " : k > 1 ? "get " : "") + name) : __name(target, name);
  for (var i = decorators.length - 1; i >= 0; i--) {
    ctx = __decoratorContext(k, name, done = {}, array[3], extraInitializers);
    if (k) {
      ctx.static = s, ctx.private = p, access = ctx.access = { has: p ? (x) => __privateIn(target, x) : (x) => name in x };
      if (k ^ 3) access.get = p ? (x) => (k ^ 1 ? __privateGet : __privateMethod)(x, target, k ^ 4 ? extra : desc.get) : (x) => x[name];
      if (k > 2) access.set = p ? (x, y) => __privateSet(x, target, y, k ^ 4 ? extra : desc.set) : (x, y) => x[name] = y;
    }
    it = (0, decorators[i])(k ? k < 4 ? p ? extra : desc[key] : k > 4 ? void 0 : { get: desc.get, set: desc.set } : target, ctx), done._ = 1;
    if (k ^ 4 || it === void 0) __expectFn(it) && (k > 4 ? initializers.unshift(it) : k ? p ? extra = it : desc[key] = it : target = it);
    else if (typeof it !== "object" || it === null) __typeError("Object expected");
    else __expectFn(fn = it.get) && (desc.get = fn), __expectFn(fn = it.set) && (desc.set = fn), __expectFn(fn = it.init) && initializers.unshift(fn);
  }
  return k || __decoratorMetadata(array, target), desc && __defProp(target, name, desc), p ? k ^ 4 ? extra : desc : target;
};
var __publicField = (obj, key, value) => __defNormalProp(obj, typeof key !== "symbol" ? key + "" : key, value);
var __accessCheck = (obj, member, msg) => member.has(obj) || __typeError("Cannot " + msg);
var __privateIn = (member, obj) => Object(obj) !== obj ? __typeError('Cannot use the "in" operator on this value') : member.has(obj);
var __privateGet = (obj, member, getter) => (__accessCheck(obj, member, "read from private field"), getter ? getter.call(obj) : member.get(obj));
var __privateSet = (obj, member, value, setter) => (__accessCheck(obj, member, "write to private field"), setter ? setter.call(obj, value) : member.set(obj, value), value);
var __privateMethod = (obj, member, method) => (__accessCheck(obj, member, "access private method"), method);

// src/host/typert.ts
var typert_exports = {};
__export(typert_exports, {
  default: () => typert_default,
  invocations: () => invocations
});
import { z } from "zod";
function descriptor(name, parameters = []) {
  return {
    id: `@local/dsh-maker#makerAuth/${name}`,
    service: "makerAuth",
    namespace: "makerAuth",
    method: name,
    description: `Maker Token authentication: ${name}`,
    invocation: { kind: "direct" },
    parameters: parameters.map((parameter) => ({
      ...parameter,
      wire: parameter.name,
      source: "json",
      strictCodec: parameter.codec
    })),
    result: {
      mode: "strict",
      typeSymbol: `@local/dsh-maker#makerAuth/${name}:result`,
      create: () => status
    }
  };
}
var status, saveInput, invocations, typert_default;
var init_typert = __esm({
  "src/host/typert.ts"() {
    "use strict";
    status = z.object({
      configuration: z.enum(["ready", "missing", "invalid"]),
      configured: z.boolean(),
      writable: z.boolean(),
      source: z.enum(["environment", "dsh-record", "maker-cli", "none"]),
      environmentVariable: z.enum(["MAKER_PAT", "PAT"]).optional(),
      scheduledExpiresAt: z.string().nullable(),
      lastCheckedAt: z.string().nullable(),
      actualStatus: z.enum([
        "unknown",
        "unconfigured",
        "valid",
        "expired",
        "invalid",
        "forbidden",
        "network-error",
        "service-error",
        "protocol-error"
      ]),
      check: z.object({ checkedAt: z.string(), status: z.string(), code: z.string() }).nullable(),
      officialCli: z.object({
        bridgeAvailable: z.boolean(),
        configured: z.boolean().nullable(),
        sync: z.string()
      })
    }).strict();
    saveInput = {
      name: "input",
      codec: {
        mode: "strict",
        typeSymbol: "@local/dsh-maker#makerAuth/saveToken:input",
        create: () => z.object({
          token: z.string().min(1).max(16384),
          expiresAt: z.string().datetime().optional()
        }).strict()
      }
    };
    invocations = [
      descriptor("getStatus"),
      descriptor("saveToken", [saveInput]),
      descriptor("clearToken"),
      descriptor("checkNow")
    ];
    typert_default = {
      package: "@local/dsh-maker",
      face: "host",
      schemas: [],
      invocations,
      model: { services: [], events: [], objects: [] }
    };
  }
});

// vendor/maker/runtime/storage.js
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
var MAKER_HOME_ENV = "TAPTAP_MAKER_HOME";
var MAKER_DIR = ".taptap-maker";
function readJsonFile(filePath) {
  if (!fs.existsSync(filePath)) {
    return null;
  }
  try {
    return JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch {
    return null;
  }
}
function writeJsonFile(filePath, data) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), "utf8");
}
function getMakerHome() {
  return process.env[MAKER_HOME_ENV] || path.join(os.homedir(), MAKER_DIR);
}
function getPatPath() {
  return getMakerCredentialPath("pat.json");
}
function getLegacyPatPath() {
  return path.join(os.homedir(), ".maker-pat");
}
function loadPat() {
  const pat = readJsonFile(getPatPath());
  if (pat?.token) {
    return pat;
  }
  const legacyPatPath = getLegacyPatPath();
  if (fs.existsSync(legacyPatPath)) {
    const token = fs.readFileSync(legacyPatPath, "utf8").trim();
    if (token) {
      return { token };
    }
  }
  return null;
}
function savePat(pat) {
  writeJsonFile(getPatPath(), {
    ...pat,
    saved_at: (/* @__PURE__ */ new Date()).toISOString()
  });
}
function clearPat() {
  const patPath = getPatPath();
  if (fs.existsSync(patPath)) {
    fs.unlinkSync(patPath);
  }
  const legacyPatPath = getLegacyPatPath();
  if (fs.existsSync(legacyPatPath)) {
    fs.unlinkSync(legacyPatPath);
  }
}
function getMakerCredentialPath(fileName) {
  return path.join(getMakerHome(), fileName);
}

// src/host/officialStorage.ts
function createOfficialMakerStorage() {
  return {
    async readPat() {
      return loadPat();
    },
    async savePat(pat) {
      savePat(pat);
    },
    async clearPat() {
      clearPat();
    }
  };
}

// src/host/MakerAuthService.ts
import { createHash } from "node:crypto";
import { Remote, TypertRemoteService } from "@deepseek-ai/dsh-typert-protocol";

// src/host/contracts.ts
var ERROR_MESSAGES = {
  "invalid-token-input": "A non-empty Maker PAT is required.",
  "invalid-expiry-input": "expiresAt must be a valid date-time string.",
  "storage-bridge-unavailable": "Official Maker CLI storage synchronization is unavailable; no credential was changed.",
  "official-store-write-failed": "Official Maker CLI storage could not be updated.",
  "credential-store-read-failed": "The DSH credential record could not be read.",
  "credential-store-write-failed": "The DSH credential record could not be saved.",
  "credential-store-delete-failed": "The DSH credential record could not be removed.",
  "service-disposed": "The Maker authentication service is no longer active."
};
var MakerAuthError = class extends Error {
  code;
  constructor(code) {
    super(ERROR_MESSAGES[code]);
    this.name = "MakerAuthError";
    this.code = code;
  }
};

// src/host/probe.ts
var ENDPOINTS = {
  production: "https://maker.taptap.cn/api/v1/user/taptap-token",
  rnd: "https://fuping.agnt.xd.com/api/v1/user/taptap-token"
};
var DEFAULT_MAKER_AUTH_TIMEOUT_MS = 1e4;
function normalizeScheduledExpiry(value) {
  if (value === void 0) return void 0;
  const time = Date.parse(value);
  if (!Number.isFinite(time)) throw new RangeError("Invalid expiry");
  return new Date(time).toISOString();
}
function validStoredExpiry(value) {
  if (typeof value !== "string") return void 0;
  try {
    return normalizeScheduledExpiry(value);
  } catch {
    return void 0;
  }
}
function isExpired(expiresAt, now) {
  return expiresAt !== null && Date.parse(expiresAt) <= now.getTime();
}
function resolveTapTokenUrl(options) {
  const env = options.env ?? process.env;
  const value = options.tapTokenUrl ?? env.TAPTAP_MAKER_TAP_TOKEN_URL ?? env.MAKER_TAP_TOKEN_URL ?? ENDPOINTS[options.environment ?? "production"];
  const url = new URL(value);
  const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  const protocolAllowed = url.protocol === "https:" || url.protocol === "http:" && options.allowLoopbackHttp === true && loopback;
  if (!protocolAllowed || url.username || url.password || url.search || url.hash) {
    throw new TypeError(
      "Maker token endpoint must be an HTTPS URL without credentials/query/fragment."
    );
  }
  return url.href;
}
async function probeMakerPat(options) {
  const checkedAt = options.now.toISOString();
  const timeout = new AbortController();
  const timer = setTimeout(() => timeout.abort(), options.timeoutMs);
  const signal = AbortSignal.any([options.lifetime, timeout.signal]);
  try {
    const response = await options.fetchImpl(options.url, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${options.token}`,
        Accept: "application/json"
      },
      cache: "no-store",
      credentials: "omit",
      redirect: "error",
      referrerPolicy: "no-referrer",
      signal
    });
    const body = await readJsonBody(response);
    return classifyResponse(response.status, response.ok, body, checkedAt);
  } catch {
    return {
      checkedAt,
      status: "network-error",
      code: timeout.signal.aborted ? "timeout" : "network"
    };
  } finally {
    clearTimeout(timer);
  }
}
function classifyResponse(httpStatus, ok, body, checkedAt) {
  const remoteCode = readResponseCode(body);
  if (!ok && remoteCode === "BLACKLISTED") {
    return result(checkedAt, "forbidden", "blacklisted");
  }
  if (!ok && [400, 401].includes(httpStatus) && responseSaysExpired(body)) {
    return result(checkedAt, "expired", "remote-expired");
  }
  if (httpStatus === 400) return result(checkedAt, "invalid", "http-400");
  if (httpStatus === 401) return result(checkedAt, "invalid", "http-401");
  if (httpStatus === 403) return result(checkedAt, "forbidden", "http-403");
  if (httpStatus === 429) return result(checkedAt, "service-error", "rate-limited");
  if (httpStatus >= 500) return result(checkedAt, "service-error", "http-5xx");
  if (!ok) return result(checkedAt, "protocol-error", "http-error");
  if (isValidMacResponse(body)) return result(checkedAt, "valid", "valid");
  return result(checkedAt, "protocol-error", "invalid-response");
}
function result(checkedAt, status2, code) {
  return { checkedAt, status: status2, code };
}
async function readJsonBody(response) {
  const text = await response.text();
  if (!text) return void 0;
  try {
    return JSON.parse(text);
  } catch {
    return void 0;
  }
}
function isValidMacResponse(body) {
  const direct = nestedObject(body);
  const source = direct?.data && typeof direct.data === "object" ? nestedObject(direct.data) : direct;
  return typeof source?.kid === "string" && source.kid.length > 0 && typeof source.mac_key === "string" && source.mac_key.length > 0;
}
function readResponseCode(body) {
  const direct = nestedObject(body);
  const nested = direct?.data && typeof direct.data === "object" ? nestedObject(direct.data) : void 0;
  const code = direct?.code ?? nested?.code;
  return typeof code === "string" ? code : void 0;
}
function responseSaysExpired(body) {
  const source = nestedObject(body);
  const nested = source?.data && typeof source.data === "object" ? nestedObject(source.data) : void 0;
  return [
    source?.code,
    source?.error,
    source?.message,
    nested?.code,
    nested?.error,
    nested?.message
  ].filter((value) => typeof value === "string").some((value) => /expired|expiry|过期/i.test(value));
}
function nestedObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value) ? value : void 0;
}

// src/host/MakerAuthService.ts
var MAKER_AUTH_CREDENTIAL_KEY = "taptap-maker/pat";
var _checkNow_dec, _clearToken_dec, _saveToken_dec, _getStatus_dec, _a, _init;
var MakerAuthService = class extends (_a = TypertRemoteService, _getStatus_dec = [Remote], _saveToken_dec = [Remote], _clearToken_dec = [Remote], _checkNow_dec = [Remote], _a) {
  constructor(ctx, options = {}) {
    super(ctx, "makerAuth", { namespace: "makerAuth" });
    __runInitializers(_init, 5, this);
    __publicField(this, "credentials");
    __publicField(this, "options");
    __publicField(this, "tapTokenUrl");
    __publicField(this, "timeoutMs");
    __publicField(this, "fetchImpl");
    __publicField(this, "lifetime", new AbortController());
    __publicField(this, "mutationTail", Promise.resolve());
    __publicField(this, "volatileCheck");
    __publicField(this, "disposed", false);
    this.credentials = ctx.credentials;
    this.options = options;
    this.tapTokenUrl = resolveTapTokenUrl(options);
    this.timeoutMs = options.requestTimeoutMs ?? DEFAULT_MAKER_AUTH_TIMEOUT_MS;
    if (!Number.isFinite(this.timeoutMs) || this.timeoutMs <= 0) {
      throw new TypeError("Maker auth requestTimeoutMs must be a positive finite number.");
    }
    this.fetchImpl = options.fetchImpl ?? fetch;
    ctx.effect(
      () => () => {
        this.disposed = true;
        this.lifetime.abort();
      },
      "maker-auth: request lifetime"
    );
  }
  async getStatus() {
    this.assertActive();
    return this.statusFrom(await this.readSnapshot());
  }
  async saveToken(input) {
    this.assertActive();
    const token = typeof input?.token === "string" ? input.token.trim() : "";
    if (!token) throw new MakerAuthError("invalid-token-input");
    let expiresAt;
    try {
      expiresAt = normalizeScheduledExpiry(input?.expiresAt);
    } catch {
      throw new MakerAuthError("invalid-expiry-input");
    }
    const bridge = this.requireBridge();
    return this.serializeMutation(async () => {
      const savedAt = this.now().toISOString();
      try {
        const result2 = await this.credentials.modifyRecord(MAKER_AUTH_CREDENTIAL_KEY, async () => {
          try {
            await bridge.savePat({ token, ...expiresAt ? { expires_at: expiresAt } : {} });
          } catch {
            throw new MakerAuthError("official-store-write-failed");
          }
          return {
            kind: "grant",
            payload: {
              version: 1,
              token,
              savedAt,
              ...expiresAt ? { expiresAt } : {}
            }
          };
        });
        if (!result2 || parseStoredRecord(result2)?.token !== token) {
          throw new MakerAuthError("credential-store-write-failed");
        }
      } catch (error) {
        if (error instanceof MakerAuthError) throw error;
        throw new MakerAuthError("credential-store-write-failed");
      }
      this.volatileCheck = void 0;
      return this.statusFrom(await this.readSnapshot());
    });
  }
  async clearToken() {
    this.assertActive();
    const bridge = this.requireBridge();
    return this.serializeMutation(async () => {
      try {
        await bridge.clearPat();
      } catch {
        throw new MakerAuthError("official-store-write-failed");
      }
      try {
        await this.credentials.deleteRecord(MAKER_AUTH_CREDENTIAL_KEY);
      } catch {
        throw new MakerAuthError("credential-store-delete-failed");
      }
      this.volatileCheck = void 0;
      return this.statusFrom(await this.readSnapshot());
    });
  }
  async checkNow() {
    this.assertActive();
    const snapshot = await this.readSnapshot();
    const selected = snapshot.selected;
    if (!selected) return this.statusFrom(snapshot);
    if (isExpired(selected.expiresAt, this.now())) {
      this.rememberCheck(selected.token, {
        checkedAt: this.now().toISOString(),
        status: "expired",
        code: "local-expiry"
      });
      return this.statusFrom(snapshot);
    }
    const check = await probeMakerPat({
      token: selected.token,
      url: this.tapTokenUrl,
      fetchImpl: this.fetchImpl,
      timeoutMs: this.timeoutMs,
      now: this.now(),
      lifetime: this.lifetime.signal
    });
    if (this.disposed) throw new MakerAuthError("service-disposed");
    this.rememberCheck(selected.token, check);
    return this.statusFrom(await this.readSnapshot());
  }
  now() {
    return this.options.now?.() ?? /* @__PURE__ */ new Date();
  }
  assertActive() {
    if (this.disposed) throw new MakerAuthError("service-disposed");
  }
  requireBridge() {
    const bridge = this.options.officialStorage;
    if (!bridge) throw new MakerAuthError("storage-bridge-unavailable");
    return bridge;
  }
  serializeMutation(operation) {
    const result2 = this.mutationTail.then(operation, operation);
    this.mutationTail = result2.then(
      () => void 0,
      () => void 0
    );
    return result2;
  }
  async readSnapshot() {
    const bridge = this.options.officialStorage;
    let record;
    let credentialWritable = false;
    try {
      const [storedRecord, info] = await Promise.all([
        this.credentials.readRecord(MAKER_AUTH_CREDENTIAL_KEY),
        this.credentials.describeRecord(MAKER_AUTH_CREDENTIAL_KEY)
      ]);
      record = storedRecord;
      credentialWritable = info.writable;
    } catch {
      throw new MakerAuthError("credential-store-read-failed");
    }
    let cli = null;
    let cliReadFailed = false;
    if (bridge) {
      try {
        cli = await bridge.readPat();
        if (cli !== null && (typeof cli.token !== "string" || !cli.token)) {
          cli = null;
          cliReadFailed = true;
        }
      } catch {
        cliReadFailed = true;
      }
    }
    const stored = parseStoredRecord(record);
    const invalidRecord = record !== void 0 && stored === void 0;
    const selected = this.selectPat(stored, cli, invalidRecord);
    return {
      selected,
      source: selected?.source ?? (invalidRecord ? "dsh-record" : "none"),
      invalidRecord,
      stored,
      credentialWritable,
      cli,
      cliReadFailed,
      bridge
    };
  }
  selectPat(stored, cli, invalidRecord) {
    const env = this.options.env ?? process.env;
    if (env.MAKER_PAT) {
      return {
        token: env.MAKER_PAT,
        source: "environment",
        environmentVariable: "MAKER_PAT",
        expiresAt: null
      };
    }
    if (env.PAT) {
      return {
        token: env.PAT,
        source: "environment",
        environmentVariable: "PAT",
        expiresAt: null
      };
    }
    if (stored) {
      return {
        token: stored.token,
        source: "dsh-record",
        expiresAt: validStoredExpiry(stored.expiresAt) ?? null
      };
    }
    if (invalidRecord) return void 0;
    if (cli?.token) {
      return {
        token: cli.token,
        source: "maker-cli",
        expiresAt: validStoredExpiry(cli.expires_at) ?? null
      };
    }
    return void 0;
  }
  statusFrom(snapshot) {
    const selected = snapshot.selected;
    const check = selected ? this.checkFor(selected.token) : void 0;
    const scheduledExpiresAt = selected?.expiresAt ?? null;
    const actualStatus = !selected ? "unconfigured" : isExpired(scheduledExpiresAt, this.now()) ? "expired" : check?.status ?? "unknown";
    return {
      configuration: selected ? "ready" : snapshot.invalidRecord ? "invalid" : "missing",
      configured: selected !== void 0,
      writable: snapshot.credentialWritable && snapshot.bridge !== void 0,
      source: snapshot.source,
      ...selected?.environmentVariable ? { environmentVariable: selected.environmentVariable } : {},
      scheduledExpiresAt,
      lastCheckedAt: check?.checkedAt ?? null,
      actualStatus,
      check: check ?? null,
      officialCli: {
        bridgeAvailable: snapshot.bridge !== void 0,
        configured: snapshot.bridge === void 0 || snapshot.cliReadFailed ? null : snapshot.cli !== null,
        sync: this.officialSync(snapshot)
      }
    };
  }
  officialSync(snapshot) {
    if (!snapshot.bridge) return "unavailable";
    if (snapshot.cliReadFailed || snapshot.invalidRecord) return "unknown";
    if (snapshot.stored && snapshot.cli) {
      return snapshot.stored.token === snapshot.cli.token ? "synchronized" : "diverged";
    }
    if (snapshot.stored) return "dsh-only";
    if (snapshot.cli) return "cli-only";
    return "empty";
  }
  checkFor(token) {
    return this.volatileCheck?.tokenDigest === digestToken(token) ? this.volatileCheck.check : void 0;
  }
  rememberCheck(token, check) {
    this.volatileCheck = { tokenDigest: digestToken(token), check };
  }
};
_init = __decoratorStart(_a);
__decorateElement(_init, 1, "getStatus", _getStatus_dec, MakerAuthService);
__decorateElement(_init, 1, "saveToken", _saveToken_dec, MakerAuthService);
__decorateElement(_init, 1, "clearToken", _clearToken_dec, MakerAuthService);
__decorateElement(_init, 1, "checkNow", _checkNow_dec, MakerAuthService);
__decoratorMetadata(_init, MakerAuthService);
__publicField(MakerAuthService, "inject", ["credentials"]);
function parseStoredRecord(record) {
  if (record?.kind !== "grant" || record.payload === null || typeof record.payload !== "object") {
    return void 0;
  }
  const value = record.payload;
  if (value.version !== 1 || typeof value.token !== "string" || !value.token || typeof value.savedAt !== "string" || !Number.isFinite(Date.parse(value.savedAt))) {
    return void 0;
  }
  if (value.expiresAt !== void 0 && validStoredExpiry(value.expiresAt) === void 0) {
    return void 0;
  }
  return {
    version: 1,
    token: value.token,
    savedAt: value.savedAt,
    ...typeof value.expiresAt === "string" ? { expiresAt: value.expiresAt } : {}
  };
}
function digestToken(token) {
  return createHash("sha256").update(token).digest("hex");
}

// src/host/index.ts
var inject = ["credentials"];
async function apply(ctx, options = {}) {
  await ctx.plugin(MakerAuthService, {
    officialStorage: options.officialStorage ?? createOfficialMakerStorage(),
    ...options
  });
  const registry = ctx.get("typert");
  if (registry === void 0) {
    throw new Error("Maker authentication requires the Typert registry.");
  }
  const contribution = (await Promise.resolve().then(() => (init_typert(), typert_exports))).default;
  await registry.register(contribution);
}
export {
  MAKER_AUTH_CREDENTIAL_KEY,
  MakerAuthError,
  MakerAuthService,
  apply,
  inject
};
