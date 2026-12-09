# Changelog

本文件记录 `bgd-tap-maker` 及其前身 `@local/dsh-maker` 的用户可见变化。
每次发布必须更新本文件，并与 `package.json`、`dsh-maker-v<version>` Tag 保持一致。

## 0.3.0 — 2026-12-09

### 新用户连接与引导

- 详情页新增 **获取Token**：复用官方网页授权码流程，自动保存 PAT 并检查实际鉴权状态。
- 授权等待由 Host 持有，页面重新打开后可恢复；支持授权页后备链接、按 attempt 取消和超时/失败状态。
- 实际鉴权成功后刷新官方 TapTap auth，清除 Token 时同步清除，避免远端能力缺失或使用旧授权。
- 普通用户文档改为新建游戏、下载已有项目、继续本地项目三类入口，移除维护者内容。
- 初始化 Skill 先检查账号连接，未配置时先引导到详情页获取 Token，不执行到一半才报错。

### 维护

- 本地 runtime 更新为 `0.0.42-dsh.2`，新增独立 `login.js` 与 `tapAuth.js` 构建入口。
- 文档明确本地链接 + HMR 开发方式，以及本地版/发布版双安装、单激活的切换规则。

## 0.2.1 — 2026-12-09

### 分发

- 正式 npm 包名确定为 `bgd-tap-maker`，稳定版通过 npm registry 分发。
- GitHub Pages 索引更名为 **BGD插件中心**，仅引用 npm 版本，不再要求用户下载完整 Git 仓库。
- `prepack` 自动重建 Host/Client；发布包排除仅维护者需要的 `src/`、`scripts/` 和测试。
- 发布 workflow 校验版本、Changelog、npm 包内容、发布结果和 Pages 索引。

### 维护

- 补充上游 runtime 同步、fork 补丁重建、兼容性检查、发布和回滚文档。
- 根目录 `AGENTS.md` 增加 DSH fork 的稳定维护边界。
- 随包 Maker runtime 保持 `0.0.42-dsh.1`，本次不改变 Maker 功能或过滤策略。

### 迁移

- 旧 `@local/dsh-maker` 与 `bgd-tap-maker` 是两个不同的 bundle 包，但会注册同名 MCP。
  升级前必须在 **Plugins** 中移除旧包，再从 **BGD插件中心** 安装新包，不能同时启用。

## 0.2.0

- 适配 DSH `0.2.2-rc.5`，随包 runtime 为 `0.0.42-dsh.1`，基于上游 `@taptap/maker@0.0.42`。
- DSH 渠道过滤远端素材生成工具，初始化和 Skills 使用代码优先项目工作流。
- 增加 Maker Token 保存、更换、清除和实际鉴权状态检查，并同步官方 CLI 凭据存储。
- 增加 Windows 解压后备、Desktop 普通 Node 子进程和构建日志 watcher 错误隔离等兼容修复。
