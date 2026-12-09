# TapTap Maker 安装与首次使用

## 1. 安装插件

在 DSH 中使用已验证的 `0.2.2-rc.5` 版本：

1. 在 **Plugins → Experimental plugins** 开启 **Custom plugin indexes**。
2. 在 **Plugins → Discover → Add index source** 添加：

   ```text
   https://woaye168.github.io/dsh-maker/index.json
   ```

3. 在 **BGD插件中心** 选择 **TapTap Maker** 并安装 `bgd-tap-maker`。

用户不需要 Git、GitHub 协作者权限或 npm 账号。安装环境需要能访问 GitHub Pages 和 npm registry，并具备 pnpm。

## 2. 连接 TapTap 账号

打开插件详情页，点击 **获取Token**，在官方网页中登录并创建 Token。插件会自动保存授权信息。

- 如果网页未自动打开，点击 **打开授权页**；
- 如果暂时无法网页授权，可手动填写 Token；
- 完整 Token 不会显示，也不会进入游戏源码或聊天。

## 3. 创建或打开项目

**新建游戏**

在空文件夹中打开 DSH，对 AI 说：

> 在当前目录创建一个新的 TapTap Maker 项目，项目名称为“我的游戏”。

**下载已有项目**

在空文件夹中打开 DSH，对 AI 说：

> 在当前目录连接并下载我的已有 TapTap Maker 项目。

**继续本地项目**

打开已有项目文件夹，对 AI 说：

> 在当前目录继续我的 TapTap Maker 项目。

插件已包含所需工具，不需要再执行 MCP 安装命令。初始化时如果需要登录或选择应用，按页面或终端提示操作即可。

## 更新与迁移

在 **Discover → BGD插件中心** 刷新，然后确认并点击 **Update**。插件不会后台静默更新。

旧 `@local/dsh-maker` 与 `bgd-tap-maker` 是不同的包，但会注册同名 MCP。迁移时先停用旧包，再启用新包，**不要同时启用**。本地开发版与发布版可以双安装、单激活切换，不必反复卸载，也不会因此自动清除 Maker 登录信息。

## 卸载与恢复

在 **Plugins** 中关闭或移除 `bgd-tap-maker`。关闭只停用插件，不删除 Maker CLI 保存的登录凭据，也不删除任何游戏项目。

如果以前使用独立 CLI 注册过旧 L1 MCP，请按官方结构化迁移流程处理，不要手动删除 YAML 字段：

```bash
npx -y --package @taptap/maker@0.0.42 taptap-maker plugin inspect --client dsh --json
npx -y --package @taptap/maker@0.0.42 taptap-maker plugin migrate --client dsh --confirm --json
```

状态为 `ambiguous` 时停止自动迁移；`not_found` 可以继续。正常卸载不会自动恢复旧 L1 注册。

## 常见问题

- **没有 Discover**：先在 **Plugins → Experimental plugins** 开启 **Custom plugin indexes**。
- **没有可安装版本**：核对 DSH 是否为已验证的 `0.2.2-rc.5`，不要绕过兼容性检查。
- **同名 MCP 冲突**：停用旧 `@local/dsh-maker`、旧 L1 或其他同名 MCP，只保留一个激活版本。
- **项目未绑定**：在项目目录让 AI 初始化；已有项目直接打开，不要重复创建。
- **远端业务问题**：插件安装成功不等于所有远端业务已验收。请根据实际错误检查登录、项目绑定、网络或服务状态。
