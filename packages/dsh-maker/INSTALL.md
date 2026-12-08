# TapTap Maker DSH 兼容版安装

本页对应 `woaye168/dsh-maker` fork 的 `dev/0.1.2` 分支。

- 本地包名：`@local/dsh-maker`
- 插件版本：`0.2.0`
- 随包 Maker runtime：`0.0.42-dsh.1`（基于上游 `0.0.42`）
- 已验证 DSH：`0.2.2-rc.5`
- 安装方式：本地源码目录（link）

这是官方 `@taptap/dsh-maker` 的兼容分支，不是上游 npm 正式版。不要按本页安装 `@taptap/dsh-maker@0.1.1`，也不要将本地包发布为官方包名。

## 前置条件

- DSH 当前版本与上面的已验证版本一致。其他版本需先检查 API 并重新验证，不能直接绕过兼容性检查。
- Node.js >= 22.13、npm、Git。
- 本机已有 Maker 登录凭据，或在插件详情页配置 Token；鉴权操作不进入聊天或游戏源码。

## 安装

1. 获取源码并进入插件目录：

   ```bash
   git clone --branch dev/0.1.2 https://github.com/woaye168/dsh-maker.git
   cd dsh-maker/packages/dsh-maker
   npm ci --ignore-scripts
   npm run build
   ```

   锁文件包含 DSH 接口依赖；Maker CLI/MCP 已 vendored 在 `vendor/maker/`。本地链接安装不会自动展开接口依赖，不能省略这一步。

2. 如果以前通过独立 CLI 注册过 L1，先检查并按提示迁移：

   ```bash
   npx -y --package @taptap/maker@0.0.42 taptap-maker plugin inspect --client dsh --json
   ```

   仅当状态为 `active` 且用户要求迁移时，执行：

   ```bash
   npx -y --package @taptap/maker@0.0.42 taptap-maker plugin migrate --client dsh --confirm --json
   ```

   `ambiguous` 表示存在重复或无法判定的配置，应停止自动迁移。`not_found` 可以继续。

3. 在 DSH **Plugins > Add plugin** 中选择本目录，或让具有插件管理能力的 Agent 安装此绝对路径。
   不要手改 profile 的 `package.json`、`cordis.patch.yml` 或 `pnpm-workspace.yaml`。

## 验证

1. 插件页应显示 **TapTap Maker**，状态为启用且无激活错误。
2. 详情页应出现 Maker Token 鉴权面板；可读取配置状态，并按需手动保存或立即检查。
3. 新会话的工具应包含 `mcp__taptap-maker__*`，Skills 应包含 `taptap-maker-dsh`。
4. 在项目目录调用 `maker_status_lite`，显式传 `target_dir`，检查 `project: bound`。
5. 在会话 shell 检查随包 CLI：

   ```powershell
   & $env:DSH_NODE_EXECUTABLE $env:DSH_TAPTAP_MAKER_BIN doctor --target-dir "<项目绝对路径>" --json
   ```

6. 项目初始化和新应用创建均需按 `taptap-maker-dsh` 工作流进行；已绑定目录不要重复初始化。

## 卸载与恢复

- 在 DSH **Plugins** 中关闭或移除 `@local/dsh-maker`。关闭只停用插件，不移除 Maker CLI 保存的登录凭据。
- 正常卸载不会恢复旧 L1 注册。只有用户明确要求恢复 L1 时，才使用 `plugin restore --client dsh --confirm`。
- 更新本地源码后执行 `npm ci --ignore-scripts`。Skill 文档可由 watcher 刷新；`lib/index.js`、vendored runtime 或依赖更新后，重启 Desktop 再验证版本与工具。不要运行独立 MCP 升级命令覆盖随包 runtime。

## 常见问题

| 现象 | 处理 |
|------|------|
| `Cannot find module '@taptap/maker'` | 检查 `vendor/maker/runtime/maker.js` 是否完整；本版不再从 npm 解析 Maker runtime |
| 控制台无法启动 | 核对普通 Node 路径；Desktop 优先使用受管 Node，手动诊断可通过 `mcp.env.TAPTAP_MAKER_NODE_BIN` 指向已存在的绝对路径 |
| `serverName "taptap-maker" is already in use` | 仍有 L1 或其他同名 MCP 实例；先检查并迁移，不要重复注册 |
| 插件提示版本不兼容 | 更新插件适配；不要未经确认绕过检查 |
| 工具存在但项目为 `unbound` | 在目标工作区按 Skill 初始化，并在工具调用中显式传 `target_dir` |
| 控制台或预览未运行 | 先读状态；只有用户要求启动时才运行 `console open` 或 `preview start` |
