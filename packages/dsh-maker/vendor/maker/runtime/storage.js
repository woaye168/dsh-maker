// src/maker/storage.ts
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
var MAKER_HOME_ENV = "TAPTAP_MAKER_HOME";
var MAKER_DIR = ".taptap-maker";
var PROJECT_DIR = ".maker-mcp";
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
function getJwtPath() {
  return getMakerCredentialPath("jwt.json");
}
function getPatPath() {
  return getMakerCredentialPath("pat.json");
}
function getTapDeviceSessionPath() {
  return getMakerCredentialPath("tap-device-session.json");
}
function getTapAuthPath() {
  return getMakerCredentialPath("tap-auth.json");
}
function getLegacyPatPath() {
  return path.join(os.homedir(), ".maker-pat");
}
function loadJwt() {
  const jwt = readJsonFile(getJwtPath());
  return jwt?.token ? jwt : null;
}
function saveJwt(jwt) {
  writeJsonFile(getJwtPath(), {
    ...jwt,
    saved_at: (/* @__PURE__ */ new Date()).toISOString()
  });
}
function clearJwt() {
  const jwtPath = getJwtPath();
  if (fs.existsSync(jwtPath)) {
    fs.unlinkSync(jwtPath);
  }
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
function loadTapDeviceSession() {
  const session = readJsonFile(getTapDeviceSessionPath());
  return session?.device_code ? session : null;
}
function saveTapDeviceSession(session) {
  writeJsonFile(getTapDeviceSessionPath(), {
    ...session,
    saved_at: (/* @__PURE__ */ new Date()).toISOString()
  });
}
function clearTapDeviceSession() {
  const sessionPath = getTapDeviceSessionPath();
  if (fs.existsSync(sessionPath)) {
    fs.unlinkSync(sessionPath);
  }
}
function loadTapAuth() {
  const auth = readJsonFile(getTapAuthPath());
  return auth?.kid && auth?.mac_key ? auth : null;
}
function saveTapAuth(auth) {
  writeJsonFile(getTapAuthPath(), {
    ...auth,
    saved_at: (/* @__PURE__ */ new Date()).toISOString()
  });
}
function clearTapAuth() {
  const authPath = getTapAuthPath();
  if (fs.existsSync(authPath)) {
    fs.unlinkSync(authPath);
  }
}
function getProjectConfigDir(projectRoot) {
  return path.join(projectRoot, PROJECT_DIR);
}
function getProjectConfigPath(projectRoot) {
  return path.join(getProjectConfigDir(projectRoot), "config.json");
}
function loadProjectConfig(projectRoot) {
  const config = readJsonFile(getProjectConfigPath(projectRoot));
  return config?.project_id ? config : null;
}
function saveProjectConfig(projectRoot, config) {
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const existing = loadProjectConfig(projectRoot);
  const nextConfig = {
    ...existing,
    ...config,
    created_at: existing?.created_at || config.created_at || now,
    updated_at: now
  };
  writeJsonFile(getProjectConfigPath(projectRoot), nextConfig);
  fs.writeFileSync(path.join(getProjectConfigDir(projectRoot), ".gitignore"), "*\n", "utf8");
}
function getProjectMarkerDirName() {
  return PROJECT_DIR;
}
function getMakerCredentialPath(fileName) {
  return path.join(getMakerHome(), fileName);
}
export {
  clearJwt,
  clearPat,
  clearTapAuth,
  clearTapDeviceSession,
  getJwtPath,
  getLegacyPatPath,
  getMakerHome,
  getPatPath,
  getProjectConfigDir,
  getProjectConfigPath,
  getProjectMarkerDirName,
  getTapAuthPath,
  getTapDeviceSessionPath,
  loadJwt,
  loadPat,
  loadProjectConfig,
  loadTapAuth,
  loadTapDeviceSession,
  saveJwt,
  savePat,
  saveProjectConfig,
  saveTapAuth,
  saveTapDeviceSession
};
