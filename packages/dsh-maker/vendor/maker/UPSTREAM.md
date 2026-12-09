# Vendored Maker runtime 与上游同步

本文档是 `packages/dsh-maker/vendor/maker/` 的维护入口。它记录上游基线、fork 改动、
重建方法和同步检查清单；发布过程见 `docs/DSH_PLUGIN.md`，用户可见变化见 `packages/dsh-maker/CHANGELOG.md`。

## 当前基线

| 项目            | 当前值                                     |
| --------------- | ------------------------------------------ |
| 上游包          | `@taptap/maker@0.0.42`                     |
| 上游源码        | `taptap/instant-games-open-mcp`            |
| 上游基线 commit | `f5defacb8a8f4c8df516f1a6e4b29c823a995115` |
| 本地产物版本    | `0.0.42-dsh.2`                             |
| 已验证 DSH      | `0.2.2-rc.5`                               |

`runtime/maker.js` 是自包含的 CLI/MCP bundle。`runtime/storage.js` 导出上游
`loadPat`/`savePat`/`clearPat` 与 TapTap auth 存储，供 DSH 鉴权面板复用，不会启动第二个 MCP。
`runtime/login.js` 导出官方授权码流程，支持可取消的等待；`runtime/tapAuth.js` 导出 PAT 到
TapTap MAC 的交换与保存。它们只由 Host 调用，Token 和 MAC 不经过 Remote 返回。
`docs/` 和 `skills/` 保留对应上游资源，但不会自动挂载为 DSH Agent Skills；DSH 实际挂载的是
插件顶层的 `skills/`。原始 `bin/taptap-maker` 指向 `runtime/maker.js`。

**不要用 `npm install @taptap/maker` 或解压官方包直接覆盖本目录。**这样会丢失 fork 补丁。

## Fork 目标与边界

- 让 TapTap Maker 的本地项目开发闭环在已验证的 DSH 版本上工作。
- DSH 渠道不暴露远端素材生成工具，初始化和 Skills 使用代码优先项目工作流。
- 不让远端素材生成成为初始化、状态查询、预览、构建等本地核心流程的隐式前置条件。
- 保留上游 CLI、MCP、存储和文档资源的对应能力；新增能力必须以实际随包 artifact 为准。
- 不承诺与上游最新版本功能完全一致，也不把本 fork 发布成上游官方包名。

## 当前 fork 改动清单

同步上游时必须逐项检查下列补丁是否仍然需要、是否被上游等价实现，以及是否发生冲突：

1. Windows PowerShell 解压失败时，回退到现有 zip-slip-safe Python 解压器。
2. 初始化明确报告 dev-kit 准备不完整，不把部分成功写成完整成功。
3. Detached console、preview、embedded proxy 和 runtime-log 进程保留 `ELECTRON_RUN_AS_NODE`，
   并可通过 `TAPTAP_MAKER_NODE_BIN` 使用现有普通 Node。
4. Runtime-log watcher 失败不覆盖已经成功的远端构建结果。
5. DSH 渠道过滤远端素材生成工具，并提供代码优先的初始化与 Skills 引导。
6. DSH 鉴权面板通过独立 `storage.js` 复用官方 PAT 存储，不启动额外 MCP。
7. 设置页「获取Token」复用官方授权码流程，Host 持有 attempt、授权 URL 和取消状态；
   `cliLogin.ts` 支持同一 attempt code 和 AbortSignal，`fetchTimeout.ts` 保留调用方取消语义。
8. 实际鉴权成功后通过 `tapAuth.js` 刷新官方 TapTap auth；清除 Token 时同步清除，避免远端
   构建使用旧授权或缺失 `tap-auth.json`。

## 版本规则

- 上游版本不变、只重建 fork 补丁：递增 `-dsh.N`，例如 `0.0.42-dsh.2`。
- 跟随新的上游版本：以新上游版本重新开始，例如 `0.0.43-dsh.1`。
- DSH 插件版本独立递增。runtime、工具目录、鉴权、Skills 或分发方式有用户可见变化时，
  必须同时更新插件 `CHANGELOG.md`。
- 不移动已发布 Tag，不覆盖已发布 npm 版本。发布后发现问题时发布修复版本，必要时弃用问题版本。

## 上游同步流程

### 1. 记录和审查上游变化

先确定精确的上游版本和源码 commit，不跟随浮动的 `latest`。比较当前基线与目标版本的：

- `src/maker/`、`scripts/bundle-maker*.js` 及 Maker package 资源；
- MCP tool/resource 清单和初始化、预览、构建、二维码、广告、反馈流程；
- 对远端素材生成、账户权益或付费任务的依赖；
- Node、DSH peer API、进程生命周期和凭证存储契约。

把“上游变化”“本地保留补丁”“主动放弃的上游能力及原因”写入本次变更说明。
如果上游核心流程进一步强绑定远端素材生成，应先解耦或暂缓升级，不能为了版本号牺牲本地闭环。

### 2. 应用补丁并更新文档

在源码层合并变化，不直接覆盖 vendored 产物。同步更新：

- 本文件的上下游版本、基线 commit、本地改动清单和验证要求；
- `packages/dsh-maker/CHANGELOG.md` 的用户可见变化；
- 受影响的 `README.md`、Skills、安装和兼容性说明；
- `vendor/maker/package.json` 的本地产物版本。

### 3. 定向测试并重建 runtime

修改 `src/maker/cli/devKit.ts`、`src/maker/cli/commands.ts`、
`src/maker/system/managedNode.ts`、`src/maker/system/backgroundProcess.ts` 或
`src/maker/server/mcp.ts` 后，从仓库根目录运行：

```powershell
npx jest src/__tests__/makerDevKitZip.test.ts src/__tests__/makerManagedNode.test.ts src/__tests__/makerBackgroundProcess.test.ts src/__tests__/makerRuntimeLogWatch.test.ts --runInBand
$env:MAKER_PACKAGE_VERSION = '<上游版本>-dsh.<序号>'
node scripts/bundle-maker.js
Copy-Item dist/maker.js packages/dsh-maker/vendor/maker/runtime/maker.js
node scripts/bundle-maker-storage.js
node scripts/bundle-maker-login.js
node scripts/bundle-maker-tap-auth.js
Set-Location packages/dsh-maker
npm test
```

检查生成的 `maker.js` 版本头和实际 CLI 输出，确认没有把其他版本或本机路径带入产物。
`prepack` 只重建 DSH Host/Client，**不会**重建 vendored Maker runtime。

### 4. 兼容与安全验收

按改动范围验证，不把单元测试或 HTTP 成功当作全部业务可用：

- DSH 插件激活、详情页鉴权、Skills 和 `mcp__taptap-maker__*` 工具目录；
- 状态查询、项目初始化、控制台、预览、构建和日志 watcher 的相关路径；
- 本地核心流程不会意外调用远端素材生成，也不会自动触发付费或发布操作；
- Windows 与普通 Node 子进程路径；涉及其他平台时在对应平台补测；
- 凭证不进入源码、普通日志、URL、命令参数或发布包。

未经用户明确要求，不执行远端构建、素材生成、发布或其他可能扣费的操作作为测试。

### 5. 发布与回滚

发布前必须检查实际 npm 包内容，并在干净临时环境安装该精确版本，确认包名、入口、
Host/Client、Skills 和 vendored runtime 完整。Pages 发布成功只证明索引可访问，不等于插件可安装。

如果新版本发布后发现回归：

1. 保留原 Tag 和 npm 版本作为历史，不覆盖、不重发同版本。
2. 修复源码和 runtime，更新 Changelog，发布新的 patch 版本。
3. 必要时用 `npm deprecate bgd-tap-maker@<问题版本> "<原因>"` 标记问题版本，并让用户回到
   上一个稳定版本；弃用操作需要单独确认，不由同步脚本自动执行。
4. Pages 可以重新部署上一稳定索引，但已安装用户仍应在 Plugins 中主动选择更新或回退。

## Changelog 建议字段

每次上游同步至少写清：

```text
Upstream version / commit：
Runtime artifact version：
DSH compatibility：
保留的 fork 补丁：
新增或移除的能力：
远端素材生成解耦是否仍成立：
运行的测试与实际未验证边界：
```
