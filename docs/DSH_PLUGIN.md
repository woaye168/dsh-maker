# TapTap Maker × DeepSeek Harness（DSH）插件

本仓库把 TapTap Maker 的本地开发闭环接入 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness)
（DSH），分两层交付，由轻到重：

| 层     | 形态        | 入口                                              | 能力                                                                                     |
| ------ | ----------- | ------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| **L1** | 零代码配置  | `taptap-maker install --ide dsh`                  | 只把 Maker MCP 注册成一条 `mcp-client` 行（写入 `$DSH_HOME/cordis.patch.yml`），HMR 生效 |
| **L2** | bundle 插件 | `packages/dsh-maker/`（包名 `@local/dsh-maker`） | MCP + 技能打包，Discover 在线安装与更新，自包含、可分发                                |

本文档说明当前 fork 的 **L2 插件**。它保留官方 `@taptap/dsh-maker` 的结构与来源，在当前兼容分支使用独立包名 `@local/dsh-maker`。L1 的实现与配置细节见
[`docs/MAKER.md`](MAKER.md) 的 DSH 章节。

## 为什么是 bundle（而不是手写 patch 或原生工具）

DSH 的插件体系 = **Cordis 插件 + YAML patch 层合成**。`dsh.bundle` 是官方为“可分发插件包”
设计的形态：公开 Git 仓库提供固定版本，GitHub Pages 提供 Discover 索引，用户确认后即可安装，
并通过同一索引获得后续更新。相比 L1 的手写 `mcp-client` 行，bundle 能把“MCP + 技能”作为
一个自包含单元交付、随装随卸，并把路径解析放进 JS 运行时，避免纯 YAML 绑定机器/profile 路径。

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
      name: '@local/dsh-maker'
```

插件模块 `lib/index.js` 的 `apply` 在激活时挂两个子插件，并注册一个 shell 环境变量：

1. **技能**：宿主平面 `skill-filesystem` 实例（DSH 官方“repository plugin”模式），配置
   `providerName: maker` + `includeDefaultRoots: false` + `bundledSkillDir: skills/`。它通过全局 Skill registry 在任意工作区提供本包指南，不重复扫描项目/用户根。
2. **MCP**：`@deepseek-ai/dsh-mcp-client` 使用包内 `vendor/maker/runtime/maker.js`，以绝对 Node 路径启动。不依赖 npx、不绑定 profile 路径。
3. **CLI 发现**：通过 `ctx.shellEnv` 注册 `DSH_TAPTAP_MAKER_BIN`（随包 runtime 的绝对路径）。DSH 会把该变量注入会话 shell，agent 用 `& $env:DSH_NODE_EXECUTABLE $env:DSH_TAPTAP_MAKER_BIN init` 做一次性初始化，不需要 npx 下载或猜测路径；登录、app 列表和 clone 仍需要网络。
4. **普通 Node 子进程**：Desktop 会优先选择自身受管 Node 来启动控制台、预览和日志 watcher，避免将 Electron 当作后台 Node。需要显式指定时，可在 `config.mcp.env` 使用 `TAPTAP_MAKER_NODE_BIN`，其值必须是一个已存在的绝对可执行路径。

设计上“更贴合 DSH”的取舍：

| 取舍                              | 说明                                                                                                                                   |
| --------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| 单 patch 行 + 程序内挂子插件      | 入口只有一个模块，路径用 `import.meta.url` 运行时算，任意 profile/安装位置都正确                                                       |
| `failOnStartupError` 默认 `false` | 子插件启动失败若用 `true`，父插件会激活失败并清理技能；`false` 保留 Skills，MCP 按策略重连并记录失败 |
| 只声明 `inject: ["shellEnv"]`     | 插件只用 `shellEnv` 服务（技能/MCP 由子插件各自 `inject`），不无谓延迟激活                                                             |
| CLI 走 `ctx.shellEnv` | profile 的 `node_modules/.bin` 不在 shell PATH，`shellEnv` 是 DSH 注入会话 shell 的一等通道，启动无需 npx 下载 |

## 安装与卸载

普通用户通过公开 GitHub Pages 索引安装，步骤以
[`packages/dsh-maker/INSTALL.md`](../packages/dsh-maker/INSTALL.md) 为准：先开启 **Custom plugin indexes**，
再在 **Plugins → Discover** 添加 `https://woaye168.github.io/dsh-maker/index.json`。
DSH 从索引指定的公开仓库固定 commit 安装，不需要 GitHub 协作者权限，也不需要在本机构建插件。

安装、更新与卸载通过 DSH 的 **Plugins** 页面完成，不直接编辑 profile 清单。Pages 索引更新后，
用户在 **Discover** 刷新并点击 **Update**；本地目录安装的副本需先移除，再从索引安装。

> 与 L1 冲突：两者都占 `serverName: taptap-maker`。已用 L1（`taptap-maker install --ide dsh`）
> 的用户先运行 `taptap-maker plugin inspect --client dsh --json` 检查，再用
> `taptap-maker plugin migrate --client dsh --confirm --json` 结构化禁用旧注册，不能手改 YAML。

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

当前 fork 通过公开 Git 仓库和 GitHub Pages 索引分发，不使用 npm、tarball 或自有服务器。
`packages/dsh-maker/scripts/build-market-index.mjs` 从 package manifest、中英文 locale、发布 Tag 和
当前 commit 生成 format 1 索引，并调用 DSH 官方 `parseMarketIndex` 校验；索引只包含当前发布版。

发布步骤：

1. 升级 `packages/dsh-maker/package.json` 版本并提交改动。Host 或 Client 源码变化后运行
   `npm test`，确保生成的 `client.js` 与 `dist/host/index.js` 一并提交；Git 安装不会替用户执行构建。
2. 推送发布 commit，创建并推送 `dsh-maker-v<version>` Tag。Tag 版本必须与 manifest 完全一致。
3. `.github/workflows/publish-dsh-maker-plugin.yml` 自动测试、检查 Git 安装入口、生成索引并部署 Pages。
   Pages 使用 GitHub Actions 作为来源，无需 npm token、SSH 或服务器凭证。
4. 核对 `https://woaye168.github.io/dsh-maker/index.json` 中的版本和 commit，再在干净 profile
   验证安装与更新。用户需刷新索引并主动点击更新，不会静默升级。

- 当前插件版本为 `0.2.0`，仅声明已在 DSH `0.2.2-rc.5` 验证，不绕过其他版本的兼容性检查。
- 随包 Maker runtime 基于上游 `0.0.42`，版本 `0.0.42-dsh.1`。只有实际 artifact 已发布且能力已验证时才升级。
- 保留官方 MIT LICENSE 和上游关联；不要改用上游官方 npm 包名发布。
- 插件提供中英文展示元数据、图标、README、INSTALL 文档和详情页 Token 设置 UI。

## 相关文档

- L1 配置：[`docs/MAKER.md`](MAKER.md)（DSH 章节）
