# TapTap Maker × DeepSeek Harness（DSH）插件

本仓库把 TapTap Maker 的本地开发闭环接入 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness)
（DSH），分两层交付，由轻到重：

| 层     | 形态        | 入口                                          | 能力                                                                                     |
| ------ | ----------- | --------------------------------------------- | ---------------------------------------------------------------------------------------- |
| **L1** | 零代码配置  | `taptap-maker install --ide dsh`              | 只把 Maker MCP 注册成一条 `mcp-client` 行（写入 `$DSH_HOME/cordis.patch.yml`），HMR 生效 |
| **L2** | bundle 插件 | `packages/dsh-maker/`（包名 `bgd-tap-maker`） | MCP + 技能打包，Discover 在线安装与更新，自包含、可分发                                  |

本文档说明当前 fork 的 **L2 插件**。它保留官方 `@taptap/dsh-maker` 的结构与来源，在当前兼容分支使用独立包名 `bgd-tap-maker`。L1 的实现与配置细节见
[`docs/MAKER.md`](MAKER.md) 的 DSH 章节。

## 为什么是 bundle（而不是手写 patch 或原生工具）

DSH 的插件体系 = **Cordis 插件 + YAML patch 层合成**。`dsh.bundle` 是官方为“可分发插件包”
设计的形态：公开 npm registry 提供精确版本，GitHub Pages 提供 Discover 索引，用户确认后即可安装，
并通过同一索引和 registry 获得后续更新。相比 L1 的手写 `mcp-client` 行，bundle 能把“MCP + 技能”
作为一个自包含单元交付、随装随卸，并把路径解析放进 JS 运行时，避免纯 YAML 绑定机器/profile 路径。

本插件刻意**不做**（v1 边界，与 L1 分工清晰）：

- 不写 Maker 业务原生工具（`ctx.tools.register` 自有工具）；
- 不做 UI 卡片 / agent preset / 后台任务 / system-prompt 段等深度集成；
- 不改 Maker MCP 服务端、不动现有 `--ide` / CLI 安装路径；
- 不写 `~/.dsh/AGENTS.md` 用户全局指引（项目级 `AGENTS.md` 已足够）。

## 包结构

```
packages/dsh-maker/
├── package.json               # type:module; dsh.bundle.patch → ./cordis.patch.yml
│                              # main → lib/index.js；DSH 接口同时声明 peer 兼容范围与运行依赖
├── package-lock.json          # 固定本地链接安装所需的完整 npm 依赖树
├── INSTALL.md                 # 当前 fork 的安装与验证步骤
├── CHANGELOG.md               # 每次发布的用户可见变化与迁移说明
├── cordis.patch.yml           # 一条 insert：挂本包插件模块（id: taptap-maker）
├── lib/index.js               # 唯一 JS：挂 skill-filesystem（技能）+ mcp-client（MCP）+ 注册 shellEnv CLI 路径
├── skills/                    # SKILL.md（DSH 原生技能格式）
│   ├── taptap-maker-dsh/SKILL.md     # 核心工作流（DSH 专用约束）
│   ├── taptap-ads/SKILL.md           # 广告接入
│   ├── taptap-cloud-save/SKILL.md    # 云存档接入
│   └── taptap-leaderboard/SKILL.md   # 排行榜接入（客户端）
├── assets/taptap-maker.png    # 官方插件图标
├── locale/                    # 中英文插件展示信息
├── vendor/maker/              # 自包含 Maker CLI/MCP、Skills 和文档
└── README.md                  # 安装/卸载/验证/排障
```

## 运行机制

`cordis.patch.yml` 只插入一行插件模块：

```yaml
- insert:
    - id: taptap-maker
      name: 'bgd-tap-maker'
```

插件模块 `lib/index.js` 的 `apply` 在激活时挂两个子插件，并注册一个 shell 环境变量：

1. **技能**：宿主平面 `skill-filesystem` 实例（DSH 官方“repository plugin”模式），配置
   `providerName: maker` + `includeDefaultRoots: false` + `bundledSkillDir: skills/`。它通过全局 Skill registry 在任意工作区提供本包指南，不重复扫描项目/用户根。
2. **MCP**：`@deepseek-ai/dsh-mcp-client` 使用包内 `vendor/maker/runtime/maker.js`，以绝对 Node 路径启动。不依赖 npx、不绑定 profile 路径。
3. **CLI 发现**：通过 `ctx.shellEnv` 注册 `DSH_TAPTAP_MAKER_BIN`（随包 runtime 的绝对路径）。DSH 会把该变量注入会话 shell，agent 用 `& $env:DSH_NODE_EXECUTABLE $env:DSH_TAPTAP_MAKER_BIN init` 做一次性初始化，不需要 npx 下载或猜测路径；登录、app 列表和 clone 仍需要网络。
4. **普通 Node 子进程**：Desktop 会优先选择自身受管 Node 来启动控制台、预览和日志 watcher，避免将 Electron 当作后台 Node。需要显式指定时，可在 `config.mcp.env` 使用 `TAPTAP_MAKER_NODE_BIN`，其值必须是一个已存在的绝对可执行路径。

设计上“更贴合 DSH”的取舍：

| 取舍                              | 说明                                                                                                           |
| --------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| 单 patch 行 + 程序内挂子插件      | 入口只有一个模块，路径用 `import.meta.url` 运行时算，任意 profile/安装位置都正确                               |
| `failOnStartupError` 默认 `false` | 子插件启动失败若用 `true`，父插件会激活失败并清理技能；`false` 保留 Skills，MCP 按策略重连并记录失败           |
| 只声明 `inject: ["shellEnv"]`     | 插件只用 `shellEnv` 服务（技能/MCP 由子插件各自 `inject`），不无谓延迟激活                                     |
| CLI 走 `ctx.shellEnv`             | profile 的 `node_modules/.bin` 不在 shell PATH，`shellEnv` 是 DSH 注入会话 shell 的一等通道，启动无需 npx 下载 |

## 安装与卸载

普通用户通过 **BGD插件中心** 安装，步骤以
[`packages/dsh-maker/INSTALL.md`](../packages/dsh-maker/INSTALL.md) 为准：先开启 **Custom plugin indexes**，
再在 **Plugins → Discover** 添加 `https://woaye168.github.io/dsh-maker/index.json`。
DSH 通过 pnpm 从公开 npm registry 安装 `bgd-tap-maker`，不需要 Git、GitHub 账户或在本机构建插件。

安装、更新与卸载通过 DSH 的 **Plugins** 页面完成，不直接编辑 profile 清单。Pages 索引和 registry
出现新版本后，用户确认并点击 **Update**。旧 `@local/dsh-maker` 与 `bgd-tap-maker` 包名不同，
必须先在 **Plugins** 中移除旧包，再安装新包，避免同名 MCP 冲突。

> 与 L1 冲突：两者都占 `serverName: taptap-maker`。已用 L1（`taptap-maker install --ide dsh`）
> 的用户先运行 `taptap-maker plugin inspect --client dsh --json` 检查，再用
> `taptap-maker plugin migrate --client dsh --confirm --json` 结构化禁用旧注册，不能手改 YAML。

## 日常开发与发布验收

日常开发保留本地链接包 `@local/dsh-maker`，不必每改一次都走 PR、CI、npm 和 Tag。
修改源码或构建产物后，优先通过 DSH HMR 验证：本地链接包会在下一次 profile recomposition 中
替换；Client 重建后也会替换浏览器插件，不要求一律刷新页面或重启 Desktop。只有依赖结构变化、
HMR 未覆盖、替换失败或页面明确提示时，才重试或重启。

发布版 `bgd-tap-maker` 与本地版可以**双安装、单激活**：任何时刻只启用一个，避免同名 MCP、
工具和 Skills 冲突。发布验收时停用本地版，安装或更新发布版；发现问题时停用发布版并重新启用
本地版。通过 Plugin Manager 切换，不需要反复卸载，也不会自动清除 DSH 或 Maker CLI 的 Token。

完整验收使用专用测试项目和独立工作区，不把“插件激活”当成全部 Maker 业务可用。涉及创建应用、
远端构建、二维码、素材生成或其他远端副作用时仍须用户明确授权，不自动反复调试。

## 配置覆盖

在 profile 的 `cordis.patch.yml` 给插件行加 `config.mcp` 即可覆盖（不覆盖则用默认值）：

```yaml
- id: taptap-maker
  config:
    mcp:
      serverName: taptap-maker # 默认 taptap-maker
      toolCallTimeoutMs: 3600000 # 默认 1 小时
      failOnStartupError: false # 默认 false
      env: {} # 可选：合并进 MCP 子进程环境
```

`cwd` 仅供受控诊断使用，不要持久化为项目路径；多个工作区共享用户级插件配置，项目操作必须显式传 `target_dir`。

## DSH 特有约束（写进技能的硬规则）

- **无 MCP Roots**：每次项目相关工具调用显式传 `target_dir`。
- **MCP Resources**：当前 DSH 提供 `list_mcp_resources` / `read_mcp_resource`。状态优先用 `maker_status_lite`；广告任务先读 `maker://ads-integration-guide`，不要错误地禁用资源。
- **env scrub**：子进程不自动继承 `KEY/PASSWORD/SECRET/TOKEN` 与 `DSH_*`，凭证类变量必须写进
  `config.mcp.env`。
- **超时**：DSH 默认每次 `tools/call` 60 秒，Maker 构建/素材会超时，插件已默认 1 小时。

## 分发与版本

当前 fork 的稳定版通过公开 npm 包 `bgd-tap-maker` 分发，GitHub Pages 上的 **BGD插件中心**
只保存 Discover 索引，不提供公开 tarball 下载入口。`packages/dsh-maker/scripts/build-market-index.mjs`
从 package manifest、中英文 locale 和发布 Tag 生成 format 1 索引，source 为 `npm`，并调用 DSH 官方
`parseMarketIndex` 校验；索引只包含当前发布版。

发布步骤：

1. 按 `UPSTREAM.md` 审查上游与 fork 改动，升级 `packages/dsh-maker/package.json`，并在同目录
   `CHANGELOG.md` 添加对应版本及迁移说明。Tag、manifest 和 Changelog 版本必须一致。
2. 在插件目录运行 `npm ci --ignore-scripts` 与 `npm test`。`prepack` 会重建 Host/Client；发布包
   不包含 `src/`、`scripts/`、测试或 `node_modules`，vendored runtime 必须按 `UPSTREAM.md` 单独重建。
3. 在 GitHub 仓库的 `dsh_npm_publish` environment 配置具有 `bgd-tap-maker` 发布权限的 `NPM_TOKEN`。
   Token 只保存在 GitHub Secrets，不写入源码、日志或聊天。
4. PR 合入 `main` 后，基于发布 commit 创建并推送 `dsh-maker-v<version>` Tag。
   `.github/workflows/publish-dsh-maker-plugin.yml` 自动测试、检查并试装 npm 包、发布精确版本、
   生成索引并部署 Pages。npm 版本不可覆盖；重跑时通过 shasum 校验同一 artifact，用于中断恢复。
   上传成功后的 registry 可见性采用有界 `npm view` 等待；不得因短暂 404 重复 `npm publish`。
5. 核对 npm 上的精确版本和 `https://woaye168.github.io/dsh-maker/index.json`，再在干净环境安装。
   Pages/CI 成功不等于安装或业务能力验收通过；用户需主动确认更新，不会静默升级。

- 当前插件版本为 `0.3.0`，仅声明已在 DSH `0.2.2-rc.5` 验证，不绕过其他版本的兼容性检查。
- 随包 Maker runtime 基于上游 `0.0.42`，版本 `0.0.42-dsh.2`。同步上游、重建和回滚规则见
  [`packages/dsh-maker/vendor/maker/UPSTREAM.md`](../packages/dsh-maker/vendor/maker/UPSTREAM.md)。
- 保留官方 MIT LICENSE 和上游关联；不要改用上游官方 npm 包名发布。
- 插件提供中英文展示元数据、图标、README、INSTALL、CHANGELOG 和详情页 Token 设置 UI。

## 相关文档

- L1 配置：[`docs/MAKER.md`](MAKER.md)（DSH 章节）
