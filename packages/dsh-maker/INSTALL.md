# TapTap Maker DSH 兼容版安装

这是 `woaye168/dsh-maker` fork 的在线安装入口。

- npm 包名：`bgd-tap-maker`
- 当前版本：`0.2.1`
- 随包 Maker runtime：`0.0.42-dsh.1`（基于上游 `0.0.42`）
- 已验证 DSH：`0.2.2-rc.5`
- 分发方式：公开 npm 包 + GitHub Pages 插件索引
- 索引名称：**BGD插件中心**
- 索引地址：<https://woaye168.github.io/dsh-maker/index.json>

本插件不是上游 `@taptap/dsh-maker` 正式版。用户不需要克隆 Git 仓库、安装 Git、
成为 GitHub 协作者或登录 npm。

## 前置条件

- 使用上面列出的已验证 DSH 版本。其他版本需先完成兼容适配，不要绕过版本检查。
- 本机可访问 GitHub Pages 和 npm registry，并具备 pnpm；插件声明 Node.js `>=22.13`。
  默认 registry 不可用时，可在 DSH 中配置可信 npm 镜像。
- 本机已有 Maker 登录凭据，或安装后在插件详情页配置 Token。Token 不进入索引、聊天或游戏源码。

## 添加索引并安装

1. 在 DSH **Plugins → Experimental plugins** 中开启 **Custom plugin indexes**。
2. 打开 **Plugins → Discover**，选择 **Add index source**。
3. 添加以下最终 URL（不要添加带跳转的短地址）：

   ```text
   https://woaye168.github.io/dsh-maker/index.json
   ```

4. 在 **BGD插件中心** 选择 **TapTap Maker**，确认 npm 包 `bgd-tap-maker`、版本和信任提示后安装。
5. 如果以前通过独立 CLI 注册过 L1，先检查并按提示迁移，避免与本插件争用 `serverName: taptap-maker`：

   ```bash
   npx -y --package @taptap/maker@0.0.42 taptap-maker plugin inspect --client dsh --json
   ```

   仅当状态为 `active` 且需要迁移时执行：

   ```bash
   npx -y --package @taptap/maker@0.0.42 taptap-maker plugin migrate --client dsh --confirm --json
   ```

   `ambiguous` 表示存在重复或无法判定的配置，应停止自动迁移；`not_found` 可以继续。不要手改 YAML。

> **旧包迁移**：`@local/dsh-maker` 与 `bgd-tap-maker` 是不同的 bundle 包，但会注册同名 MCP。
> 以前通过本地目录或 `0.2.0` Git 索引安装过旧包时，必须先在 **Plugins** 中移除
> `@local/dsh-maker`，再安装 `bgd-tap-maker`，不能同时启用。卸载不会删除 Maker CLI 保存的登录凭据。

## 验证

1. **Plugins → Installed** 应显示 **TapTap Maker**，状态为启用且无激活错误。
2. 详情页应出现 Maker Token 鉴权面板，可保存、更换、清除 Token 并检查实际鉴权状态。
3. 新会话的工具应包含 `mcp__taptap-maker__*`，Skills 应包含 `taptap-maker-dsh`。
4. 在项目目录调用 `maker_status_lite`，显式传 `target_dir`，检查项目绑定状态。
5. 在会话 shell 检查随包 CLI：

   ```powershell
   & $env:DSH_NODE_EXECUTABLE $env:DSH_TAPTAP_MAKER_BIN doctor --target-dir "<项目绝对路径>" --json
   ```

## 更新

维护者发布新版后，GitHub Actions 会发布新的 npm 版本并更新同一个 Pages 索引。
在 **Discover** 刷新可看到新版，然后在 **Plugins** 中确认并点击 **Update**。
DSH 有索引和 registry 缓存，因此新版可能不会立即出现；它不会后台静默升级插件。

从本地目录、tarball 或其他包名安装的副本不一定支持直接更新，应移除后改从本索引安装。

## 卸载与恢复

- 在 **Plugins** 中关闭或移除 `bgd-tap-maker`。关闭只停用插件，不移除 Maker CLI 保存的登录凭据。
- 正常卸载不会恢复旧 L1 注册。只有明确需要恢复 L1 时，才使用 `plugin restore --client dsh --confirm`。

## 常见问题

| 现象                                          | 处理                                                                   |
| --------------------------------------------- | ---------------------------------------------------------------------- |
| 没有 Discover 或 Add index source             | 先在 **Plugins → Experimental plugins** 开启 **Custom plugin indexes** |
| 索引读取失败                                  | 检查是否能访问最终 HTTPS URL；不要使用需要登录、带凭证或发生跳转的地址 |
| 没有可安装版本                                | 核对 DSH 是否为 `0.2.2-rc.5`；不要未经适配绕过版本限制                 |
| npm 安装失败                                  | 检查 pnpm、registry 和镜像同步状态；确认 `bgd-tap-maker@0.2.1` 已发布  |
| `Cannot find module '@taptap/maker'`          | 检查 npm 包中 `vendor/maker/runtime/maker.js` 是否完整                 |
| `serverName "taptap-maker" is already in use` | 移除旧 `@local/dsh-maker`、旧 L1 或其他同名 MCP 实例，不要重复注册     |
| 工具存在但项目为 `unbound`                    | 在目标工作区按 Skill 初始化，并在工具调用中显式传 `target_dir`         |
