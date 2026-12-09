---
name: taptap-maker-dsh
description: TapTap Maker 本地开发工作流（DeepSeek Harness 专用）。当用户要求初始化/继续 Maker 本地开发、clone/下载 Maker 项目、查看本地 Maker 状态、构建/提交/预览、诊断或上报 Maker MCP/proxy 故障、拉取/提交/推送、或解决冲突时使用。
---

# TapTap Maker 工作流（DSH）

TapTap Maker 是 TapTap 小游戏的本地开发与构建闭环。本 skill 是工作流层：决定步骤顺序、何时询问用户、用平实语言解释本地状态；CLI 负责一次性初始化；MCP 工具负责高频开发循环。

## DSH 特有约束（必须遵守）

- **无 MCP Roots**：DSH 不广播工作区，每次项目相关的 Maker 工具调用都要**显式传 `target_dir`**（当前游戏工程目录）。不要依赖客户端注入的 workspace。
- **MCP Resources 按当前能力使用**：状态优先用 `maker_status_lite`。当前 DSH 提供 `read_mcp_resource`，可以读取 `maker://status`；广告任务必须先读 `maker://ads-integration-guide`，不要仅调用 `get_ad_config`。旧版没有资源工具时才跳过资源读取。
- **AGENTS.md 已自动加载**：工程根 `AGENTS.md`（含 Maker 管理的策略块）已由 DSH 自动注入为上下文，本 skill 不再重复其中的策略；冲突时以 `AGENTS.md` 为准。
- 其它功能（广告/云存档/排行榜）另有专项 skill：`taptap-ads`、`taptap-cloud-save`、`taptap-leaderboard`，按需加载。

## 职责分工

- **Skill**：用户意图、步骤顺序、是否询问用户、友好解释、失败恢复。
- **CLI（taptap-maker）**：保存 PAT、拉取 app 列表、clone、准备 dev kit、安装/验证 MCP 配置、收集并脱敏上报问题、更新工程 `AGENTS.md` 策略块、运行本地日志 watcher。
- **MCP 工具**：查看 Maker 状态，以及在用户明确要求时执行 commit/push/build 闭环。

不要在 shell 里重造 Maker API 或 Git 鉴权，已有 CLI/MCP 工具时直接调用它们。

### CLI 可用性（DSH）

`taptap-maker` CLI 由本插件随包依赖的 `@taptap/maker` 提供，但 profile 的 `node_modules/.bin`
不在会话 shell 的 PATH 上。插件通过 DSH shell-env 暴露了它的绝对路径
`DSH_TAPTAP_MAKER_BIN`，一次性 CLI 操作（init / agents update / mcp verify / mcp report）一律用：

PowerShell（当前 Desktop 会话）：

```powershell
& $env:DSH_NODE_EXECUTABLE $env:DSH_TAPTAP_MAKER_BIN <subcommand>
```

Bash：

```bash
"$DSH_NODE_EXECUTABLE" "$DSH_TAPTAP_MAKER_BIN" <subcommand>
```

不要混用两种 shell 的环境变量语法。Desktop 的 `DSH_NODE_EXECUTABLE` 是内嵌 Electron 可执行文件，DSH 会话已为其设置 `ELECTRON_RUN_AS_NODE=1`；在外部终端直接调用时须仅为该进程设置同一变量。启动 CLI 不需要 npx 下载，但登录、app 列表、clone 和 report 等操作本身仍会联网。

若未安装本插件，才退回 `npx -y --package @taptap/maker@0.0.42 taptap-maker <cmd>`。插件实际 MCP/CLI 使用 `vendor/maker/`，这里的上游版本仅用于无插件环境的兼容回退。

高频远端开发循环（状态 / 构建 / 提交 / 推送 / 远端预览 / 素材）一律用 MCP 工具；
本地控制台和本地窗口预览使用插件提供的 CLI。

## 意图 → 工作流

| 用户意图                             | 工作流                                                                                                                                                |
| ------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| 初始化 / 配置 / 继续 Maker 本地开发  | 先检查当前目录是否已绑定；未绑定才运行 `& $env:DSH_NODE_EXECUTABLE $env:DSH_TAPTAP_MAKER_BIN init --skip-mcp-install`（插件已提供 MCP，不重复安装）   |
| clone / 下载 Maker 项目              | 走“初始化流程”（`init --skip-mcp-install`），不要直接索要 app_id                                                                                      |
| 状态 / 是否就绪                      | 调 `maker_status_lite`，显式传 `target_dir=<PROJECT>`，再按 `AGENTS.md` 的同步提示处理                                                                |
| 升级 Maker 插件                      | 在 Discover 刷新 **BGD插件中心**，再在 Plugins 中确认并点击 Update。旧 `@local/dsh-maker` 先移除再安装 `bgd-tap-maker`；不运行独立 MCP 安装或升级命令 |
| 升级旧项目策略 / 工程 AGENTS 块      | 跑 `& $env:DSH_NODE_EXECUTABLE $env:DSH_TAPTAP_MAKER_BIN agents update --target-dir <PROJECT>`                                                        |
| 本地构建与测试入口                   | 按用户明确要求使用随包 CLI `preview` / `validate`；本地执行不提交或推送                                                                               |
| 本地预览 / 刷新 / 停止               | 分别调用 `preview status`、`preview start`、`preview refresh` 或 `preview stop`，每次都带 `--target-dir <PROJECT>`，不提交或推送                      |
| 远端提交 / 推送 / 构建               | 先展示本地 Git 状态和变更摘要，得到对应用户意图后再调用 `maker_build_current_directory`                                                               |
| 拉取 / 更新                          | 先看本地改动；工作区有未提交内容时，先说明选项再拉取                                                                                                  |
| 冲突 / 合并失败                      | 解释冲突原因、列出冲突文件、查看冲突 hunk、给出方案并询问后再改                                                                                       |
| 预览 / 跑一下 / 看效果               | 先澄清用户要本地还是远端；本地走 CLI，不提交或推送；远端只有明确确认后才调用 `maker_build_current_directory`                                          |
| 验证代码 / 跑测试 / lint             | 不触发 Maker 远端构建，除非用户明确要求远端构建、远端运行或远端预览                                                                                   |
| MCP 不可用 / proxy 超时 / 服务端错误 | 先证据诊断；疑似 MCP/proxy/客户端/服务缺陷时，询问用户一次后脱敏上报                                                                                  |

## 初始化前检查

在任意工作区收到“初始化项目”“创建项目”“继续 Maker 开发”等请求时，先以当前会话的实际工作目录为目标：

1. **先检查账号连接**：运行随包 CLI `doctor --target-dir <当前目录>`，查看 Auth 中的 PAT 与 Tap auth 状态，不读取或输出 Token。缺少 PAT 时停止初始化，明确引导用户打开 **Plugins → TapTap Maker → 获取Token**，在官方网页完成授权后，再重新运行 `doctor` 确认。不得先执行到一半才报未登录，不得让用户把 Token 发到聊天中。环境变量、网络或服务异常要分别说明，不能一律当成未配置。
2. 检查当前目录或任一父目录的 `.maker-mcp/config.json`；子目录不能误判成未绑定项目。
3. 已存在时调用 `maker_status_lite` 并显式传该目录，报告已初始化状态，不重复 clone 或创建应用。
4. 不存在且目录为空时，按用户意图走标准初始化或新建项目流程。目录非空、路径冲突或检出位于其他 Git 仓库内时，展示 doctor 和风险结果，等待用户明确确认后再执行；不要把“保留不冲突文件”当成默认授权。
5. 用户明确给出其他项目路径时以该路径为准；本插件不会向 MCP 自动广播 cwd。
6. 初始化退出码为 0 不足以证明 dev-kit 成功。若出现 `dev_kit_warning` 或 `done.dev_kit_ready=false`，报告不完整状态并运行随包 CLI `dev-kit update --target-dir <PROJECT>`，再用 `doctor` 核实；不要重复 clone、创建应用或重复安装 MCP。

## 新建项目

"创建新项目/创建游戏/新建项目"等是显式创建意图（优先级高于按名匹配已有 app）。当前目录未绑定时引导：`& $env:DSH_NODE_EXECUTABLE $env:DSH_TAPTAP_MAKER_BIN init --skip-mcp-install --create`，有名字则加 `--name "<名字>"`；无名字则询问或建议用当前目录名，不要自行编造。当前目录已绑定 Maker 项目时不要就地新建，让用户另开独立目录。

> 初始化一律带 `--skip-mcp-install`：本插件已通过 DSH 注册 Maker MCP，重复安装会写入 L1 的
> `mcp-taptap-maker` 行并造成双激活。

## 构建 / 提交策略（覆盖通用 Git 流程）

- 绑定 Maker 项目（存在 `.maker-mcp/config.json`）时，远端提交/推送/构建才走
  `maker_build_current_directory`；调用时显式传当前工程的 `target_dir`。
- 本地窗口预览不要求 Git clean；联网项目只复用已有 Maker 登录和远端测试版本，不自动上传
  Server 代码。Server 改动必须显式执行远端构建后才生效。
- 用户明确只要求创建或推送指定 Git 分支时，按该分支执行 Git 操作。
- 不要为 Maker 提交/构建建 feature 分支、task 分支或 PR/MR，不要用通用 git commit/push 作为替代。
- `maker_build_current_directory` 会先校验 remote sync：仅本地落后时自动 fast-forward；分叉时在本地提交后合并 `origin/main`。非 main、无法验证远端、fast-forward 会覆盖本地改动或合并冲突时才停止。不要把这些可恢复流程误报为全部直接拒绝。
- 根 `.gitignore` 是必需文件；绑定后若有变化，随游戏改动一起提交并在摘要中说明。
- 多人游戏用 `maker_build_current_directory` 的结构化参数（`entry_client`/`entry_server`/`multiplayer.*`），不要直接改项目 JSON；仅在用户明确提供时发送多人参数。

## MCP 故障恢复与上报

- 工具缺失、进程秒退、`-32000`、`Connection closed`、`command not found` 时，不要依赖 Maker MCP 工具做初始诊断，先从本地配置/shell 输出/客户端日志入手。
- L1 使用配置中的绝对 command/args；L2 的启动参数由 `lib/index.js` 生成，应保留激活诊断和实际 bundle 路径，不要假设 YAML 中存在完整启动命令。需要 `mcp verify` 时使用本 Skill 的随包 CLI 调用，并注明它与当前 L2 活跃连接是不同检查。
- 先证据定位再修复；不自动改 trust 存储、PATH、cwd、凭证或游戏代码。
- 疑似基础设施缺陷时，向用户询问一次；仅在用户明确同意后，通过随包 CLI `mcp report --ide dsh --target-dir <项目> --context-stdin --consent --json` 脱敏上报。绝不包含完整对话、源码、PAT/token、完整环境变量。

## 本地资源

需要资源时可以直接创建或生成项目文件，放入 `assets/` 对应目录，再按工程文档使用真实资源路径；需要元数据时调用 `generate_resource_meta`。不要让 Agent 依赖不可用的远端生成工具补齐资源。
