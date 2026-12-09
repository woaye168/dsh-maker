# bgd-tap-maker

## 维护者速览

这是从官方 `@taptap/dsh-maker` fork 的本地兼容插件，仓库为
[woaye168/dsh-maker](https://github.com/woaye168/dsh-maker)，保留上游关联与 MIT 许可。
不要将它发布为上游官方包名。

当前版本 `0.2.1`，验证基线是 **DSH Desktop `0.2.2-rc.5`**。随包 Maker runtime 为
`0.0.42-dsh.1`，基于上游 `@taptap/maker@0.0.42`；来源、改动与重建方式见
`vendor/maker/UPSTREAM.md`。

当前兼容能力包括：

- 在 DSH 渠道过滤远端素材生成工具，不影响 Codex/WorkBuddy/独立 Maker 客户端。
- DSH 初始化与 Skill 仅呈现代码优先的项目工作流，不向会话暴露画布创作指引。
- 插件详情页提供 Maker Token 保存、更换、清除和实际鉴权状态检查；不显示完整 Token。
- 保存同时写入 DSH 凭据记录与官方 Maker CLI 存储；不使用聊天参数或命令行参数传递 Token。
- Windows 解压后备、Desktop 普通 Node 子进程、构建日志 watcher 错误隔离等兼容修复。

本地源码链接安装后，先运行 `npm ci --ignore-scripts`，再执行 `npm test`。修改 Host 或
runtime 后运行 `npm run build`；修改 vendored runtime 时按 `vendor/maker/UPSTREAM.md` 重建并
复制官方 bundle。替换已安装 JavaScript 后需重启 Desktop，再验证真实激活与工具目录。

维护细节见 `INSTALL.md`、`CHANGELOG.md`、`vendor/maker/UPSTREAM.md`、`src/host/README.md`、
`src/client/` 和现有测试。每次发布必须更新 Changelog；同步上游或重建 runtime 时必须更新
`UPSTREAM.md` 的来源、基线 commit、本地改动和验证结果。不要从远端服务错误、账户余额或一次截图
推断整个 Maker 业务可用。

---

DeepSeek Harness（DSH）插件：把 [TapTap Maker](https://github.com/taptap/instant-games-open-mcp)
的本地开发闭环接入 DSH。

装上后，DSH 会自动获得三样东西：

1. **Maker MCP 工具**（`mcp__taptap-maker__*`）：状态、初始化、预览、构建、测试二维码、广告配置与反馈等；不暴露远端素材生成工具。
2. **Maker 技能**：工作流 + 常用功能指南（广告 / 云存档 / 排行榜），并内置“以工程内
   `engine-docs` 为准、禁止网上搜错文档”的防错引导；
3. **可发现的 CLI 路径**：环境变量 `DSH_TAPTAP_MAKER_BIN` 指向随包 `@taptap/maker` 的 CLI，
   一次性 `init`/`agents update`/`mcp report` 用随包 CLI 执行，不需要 npx 下载。登录、clone、拉取 app 列表和 report 本身仍会联网。

本插件是仓库 DSH 集成的 **L2 形态**（bundle 插件）。它区别于已有的
**L1 形态**（`taptap-maker install --ide dsh` 写入 `$DSH_HOME/cordis.patch.yml`）：
L1 只注册一个裸的 Maker MCP；本插件则把 **MCP + 技能** 打包成可分发、可一键安装、可 HMR 的
DSH bundle。两者不要同时启用，避免同 `serverName` 冲突。已用 L1 时，不要手改 YAML；安装前用
Maker CLI 的结构化命令检查并迁移旧注册：

```bash
npx -y --package @taptap/maker@<maker-version> taptap-maker plugin inspect --client dsh --json
npx -y --package @taptap/maker@<maker-version> taptap-maker plugin migrate --client dsh --confirm --json
```

`<maker-version>` 仅用于检查/迁移旧 L1，取 vendored runtime 对应的官方上游版本。本 fork 当前为 `0.0.42`；
实际 MCP/CLI 使用 `vendor/maker/`，不再另行下载官方 npm runtime。

## 安装

前置：使用已验证的 DSH `0.2.2-rc.5`，本机可访问 GitHub Pages 和 npm registry，并具备 pnpm。
本目录是官方 `@taptap/dsh-maker` 的本地兼容 fork，使用独立公开包名 `bgd-tap-maker`，不会覆盖上游发布渠道。

普通用户通过 **BGD插件中心** 在线安装，不需要克隆源码、安装开发依赖、Git 或 GitHub 账户：

1. 在 **Plugins → Experimental plugins** 开启 **Custom plugin indexes**。
2. 在 **Plugins → Discover → Add index source** 添加
   `https://woaye168.github.io/dsh-maker/index.json`。
3. 选择 **TapTap Maker**，核对 npm 包 `bgd-tap-maker` 和版本后安装。

完整安装、旧 L1/旧包迁移和验证步骤见 [INSTALL.md](INSTALL.md)。
安装后在 **Plugins** 页面确认 `bgd-tap-maker` 已启用且无激活错误，并在新会话检查
`mcp__taptap-maker__*` 工具和 Maker Skills。

维护者修改源码后在插件目录运行 `npm ci --ignore-scripts` 与 `npm test`。`prepack` 会重建
Host/Client，发布 workflow 还会检查实际 npm 包内容；不要把本地 `node_modules` 或临时产物提交进包。

## 做了什么

插件通过一个 bundle patch 行（`id: taptap-maker`）挂载 Skills、MCP 和鉴权 Host，并注册 CLI 环境变量：

- **Maker 技能**：宿主平面 `skill-filesystem` 实例（DSH 官方 repository-plugin 模式），
  `providerName: maker` + `includeDefaultRoots: false` + `bundledSkillDir: skills/`，
  只读挂载本包 `skills/` 目录，与 standard preset 的本地技能各司其职、不重复扫描项目/用户根。
- **Maker MCP**：通过随包 `vendor/maker/runtime/maker.js` 启动（绝对 Node + 包内路径，不依赖 npx、
  不绑定 profile 路径）。它是基于上游 `@taptap/maker@0.0.42` 的兼容构建，版本为 `0.0.42-dsh.1`。
- **Maker 鉴权**：`src/host/` 注册 `makerAuth` Remote 服务，`src/client/` 在插件详情页渲染设置面板；`client.js` 与 `dist/host/` 由 `npm run build` 生成。
- **CLI 发现**：通过 `ctx.shellEnv` 注册 `DSH_TAPTAP_MAKER_BIN`（随包 Maker CLI 的绝对路径），让一次性 CLI 操作不需要 npx 下载、不猜测路径。

### 为什么这样最贴合 DSH

| 决策                                          | 理由                                                                                                                                                          |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 单 patch 行 + 程序内挂两个子插件              | 入口只有一个模块，路径全部用 `import.meta.url` 运行时计算，任意 profile/安装位置都正确；纯 YAML 写绝对路径会绑定机器/profile                                  |
| `failOnStartupError` 默认 `false`             | 本插件同时挂技能 + MCP。子插件启动失败若用 `true`，父插件会激活失败并清理技能；`false` 保留 Skills，并让 MCP 按重连策略恢复。L1 裸 MCP 行才用 `true` 快速暴露 |
| 只用 `inject: ["shellEnv"]`                   | 技能/MCP 由两个子插件各自声明 `inject`；本插件只声明它直接使用的 `shellEnv` 服务，不无谓延迟激活                                                              |
| 技能走 `skill-filesystem` + `bundledSkillDir` | 零文件复制、装插件即带技能、卸载即消失、HMR 生效，是 DSH 的“仓库插件”一等形态                                                                                 |
| CLI 走 `ctx.shellEnv`                         | profile 的 `node_modules/.bin` 不在 shell PATH，`shellEnv` 是 DSH 注入会话 shell 的一等通道，比 `npx` 更稳，启动无需 npm 下载                                 |

## 使用要点（DSH 特有）

- **每次项目相关的 Maker 工具调用都要显式传 `target_dir`**（DSH 不广播 MCP Roots）。
- **MCP Resources 按当前能力使用**：状态优先用 `maker_status_lite`。当前 DSH 提供 `read_mcp_resource`，可以读取 `maker://status`；广告任务必须先读 `maker://ads-integration-guide`，再按工作流调用 `get_ad_config`。旧版没有资源工具时才跳过资源读取。
- 工程根 `AGENTS.md`（含 Maker 管理策略块）由 DSH 自动加载，无需额外操作。
- 一次性初始化（登录 / 选 app / clone）走 `& $env:DSH_NODE_EXECUTABLE $env:DSH_TAPTAP_MAKER_BIN init --skip-mcp-install`（该变量由本插件
  注入；若运行在未装本插件的客户端才退回
  `npx -y --package @taptap/maker@<版本> taptap-maker init`）。
  高频远端开发循环（状态 / 构建 / 提交 / 推送 / 远端预览）只有在用户明确要求时才用 MCP
  工具，并始终显式传 `target_dir`；不要把本地预览请求隐式升级为远端提交或构建。
  本地窗口预览使用插件提供的 CLI：

  ```powershell
  & $env:DSH_NODE_EXECUTABLE $env:DSH_TAPTAP_MAKER_BIN preview start --target-dir <PROJECT> --json
  ```

  以上是 PowerShell 写法。Bash 使用 `"$DSH_NODE_EXECUTABLE" "$DSH_TAPTAP_MAKER_BIN" <cmd>`。
  Desktop 的内嵌 Electron 在外部终端作为 Node 使用时，需要仅为该进程设置 `ELECTRON_RUN_AS_NODE=1`；DSH 会话 shell 已配置。

  本地预览不会提交、推送或自动启动远端构建；联网项目只复用已有登录和测试版本。具体本地
  命令是否可用以本包精确依赖的 Maker runtime 实际能力为准，不能仅因 npm 上存在更高版本
  就宣称已支持新能力。

## 配置与鉴权

在 **Plugins → 已安装插件 → TapTap Maker** 详情页管理 Token，支持保存、更换、清除和立即检查。
Token 保存在本机凭据存储，不与游戏源码一起提交。状态包括配置来源、计划到期、最近检查与
实际鉴权结果；没有 `expires_at` 时不会虚构到期时间。

另可通过 profile 的 `cordis.patch.yml` 给插件行加 `config.mcp` 覆盖连接参数：

```yaml
- id: taptap-maker
  config:
    mcp:
      serverName: taptap-maker # 默认 taptap-maker
      toolCallTimeoutMs: 3600000 # 默认 1 小时
      failOnStartupError: false # 默认 false：技能不受 MCP 启动失败影响，重连自愈
      env: {} # 可选：合并进 MCP 子进程环境
```

`cwd` 仅供受控诊断使用。不要在用户级插件配置中持久化任何项目目录；多个工作区共享该配置，每次项目调用应显式传 `target_dir`。

## 卸载

当前 Desktop 在 **Plugins** 页面关闭或移除 `bgd-tap-maker`。其他独立 CLI profile 才使用：

```bash
dsh plugin --profile <profile> remove bgd-tap-maker
```

卸载不会删除 Maker CLI 的登录凭据，也不会自动恢复旧 L1 注册。

## 排障

| 现象                                 | 处理                                                                                                                                     |
| ------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `dsh plugin` 报 `pnpm not found`     | 先装 pnpm（或 `npm i -g pnpm`）                                                                                                          |
| 工具列表没有 `mcp__taptap-maker__*`  | 在 Plugins 检查 `bgd-tap-maker` 激活状态；保留 `mcp-client(taptap-maker)` 日志。非 Desktop CLI 验证时才用实际 profile 的 `--dump-config` |
| 工具调用约 60s 超时                  | 确认生效的是本插件的 1h 超时配置，而非旧的裸 `npx` 行                                                                                    |
| 广告/云存档等接口用错                | 触发 `taptap-ads`/`taptap-cloud-save` 等技能，读工程内 `engine-docs`，不要网上搜索                                                       |
| 与 L1 同时存在导致 `serverName` 冲突 | 运行 `plugin inspect --client dsh` 检查，再用 `plugin migrate --client dsh --confirm` 结构化禁用旧注册                                   |

## 版本兼容

- 依赖 `@deepseek-ai/cordis ^4.0.1` 及配套 `@deepseek-ai/dsh-mcp-client` /
  `dsh-skill-filesystem` / `dsh-shell-env`（`^0.2.2-rc.5`，peer 锁定，随 DSH rc 版本同步升级）。
- Maker MCP 由随包 vendored runtime 提供；插件 `0.2.1` 基于上游 `@taptap/maker@0.0.42`，
  构建版本为 `0.0.42-dsh.1`，并包含 Windows 解压后备修复。来源和构建方式见 `vendor/maker/UPSTREAM.md`。
  包含新能力后才更新 vendored runtime，不要仅依据 npm 版本存在性，也不要让 DSH 运行时自行
  解析 npm `latest`。
- Codex 和 WorkBuddy 不读取本包版本，也不共享本包的安装方式；它们通过各自插件市场更新。
- 只更新 Skill 不需要更换 Maker MCP；涉及控制台、Runtime、二维码或 CLI 行为时，必须使用包含
  对应 `@taptap/maker` 版本的 DSH 插件包。

## 分发

- 本 fork 的稳定版通过公开 npm 包 `bgd-tap-maker` 分发，GitHub Pages 上的 **BGD插件中心**
  只提供 Discover 索引；不发布上游官方包名，也不提供公开 tarball 下载入口。
- 维护者升级 `packages/dsh-maker/package.json` 和 `CHANGELOG.md`，合入 `main` 后创建并推送
  `dsh-maker-v<version>` Tag。`.github/workflows/publish-dsh-maker-plugin.yml` 会运行测试、检查
  npm 包内容、发布精确版本、生成并校验索引，再部署到 Pages。
- npm 版本和 Tag 都不可复用；用户在 **Discover** 刷新后点击 **Update**，不会后台静默升级。
  上游同步与改动记录规则见 [`vendor/maker/UPSTREAM.md`](vendor/maker/UPSTREAM.md) 和
  [`CHANGELOG.md`](CHANGELOG.md)。
