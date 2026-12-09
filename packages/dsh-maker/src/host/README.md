# Maker Token Host backend

`MakerAuthService` 是 `bgd-tap-maker` 的 Host-only PAT 后端。它只拥有固定记录
`taptap-maker/pat`（等价于 `credentialKey('taptap-maker', 'pat')`），不接受凭证 key，
也没有向 Client 读取 secret 的方法。

## Host 与 UI 契约

- Cordis service：`ctx.makerAuth`。
- Typert namespace：`makerAuth`；服务实例同时提供 `typertRemote` binding。
- Remote 方法：
  - `getStatus(): Promise<MakerAuthStatus>`
  - `startLogin(): Promise<MakerAuthStatus>`：立即返回 Host 持有的网页授权 attempt；
  - `cancelLogin(input: { attemptId: string }): Promise<MakerAuthStatus>`：只取消匹配的 attempt；
  - `saveToken(input: { token: string; expiresAt?: string }): Promise<MakerAuthStatus>`
  - `clearToken(): Promise<MakerAuthStatus>`
  - `checkNow(): Promise<MakerAuthStatus>`：检查 PAT，成功后刷新官方 TapTap auth。
- Client 在 `src/client/contract.js` 中以 package `bgd-tap-maker`、namespace `makerAuth`
  挂载同一组严格 Typert descriptors，并通过 `remote.makerAuth` 调用。

`MakerAuthStatus` 仅含：

- `configuration`、`configured`、`writable`；
- `source` 与可选 `environmentVariable`；
- `scheduledExpiresAt`、`lastCheckedAt`、`actualStatus`、脱敏 `check`；
- `officialCli.bridgeAvailable/configured/sync`，用于明确展示同步状态。

不会返回完整或掩码 token、MAC 响应、上游响应正文、异常消息或任意凭证记录。异常仅使用
`MakerAuthError` 的固定 `code` 与固定英文消息。

## 存储与时效依据

核对仓库 `src/maker/storage.ts`、`auth/pat.ts`、`auth/patTap.ts`、`types.ts` 后采用以下事实：

1. 官方 `requireMakerPat` 的顺序是 `MAKER_PAT`、`PAT` 环境值，再读取持久化 PAT。
2. 当前文件是 `${TAPTAP_MAKER_HOME || ~/.taptap-maker}/pat.json`；读取兼容 `~/.maker-pat`，
   清除同时处理两处。
3. `MakerPat` 是 `{ token, expires_at?, user_id?, user_name?, raw? }`。本服务只保留 token 与
   可选 `expires_at`，不复制 `raw`。
4. 手工 PAT 不一定有 `expires_at`。`scheduledExpiresAt` 仅来自该字段；不把 PAT 擅自当 JWT
   解析，也不把计划到期当作最近一次远端检查结果。
5. `checkNow` 使用官方同一 `GET /api/v1/user/taptap-token` PAT → TapTap MAC 交换端点检查实际
   可用性，但不保存或返回 MAC。默认 10 秒超时，无重试、定时器循环或后台检查。
6. 结果区分 `valid`、`expired`、`invalid`（400/401）、`forbidden`（403/BLACKLISTED）、
   `network-error`（网络/超时）、`service-error`（429/5xx）和 `protocol-error`。
7. 最近检查只保存在内存，并用 token 的 SHA-256 摘要关联；服务重启后为 `unknown`。检查途中
   替换 PAT 时，旧结果不会成为新 PAT 的状态。每次操作重新解析当前凭证，不缓存 token。

## 官方存储同步桥

`officialStorage.ts` 直接调用独立构建的官方 `loadPat`、`savePat`、`clearPat`，位于
`vendor/maker/runtime/storage.js`。接口如下：

```ts
interface MakerOfficialStorageBridge {
  readPat(): Promise<{ token: string; expires_at?: string } | null>;
  savePat(pat: { token: string; expires_at?: string }): Promise<void>;
  clearPat(): Promise<void>;
}
```

`runtime/maker.js` 是 CLI/MCP 入口，`runtime/storage.js` 才是可导入的存储 API；二者分开构建，
不会启动第二个 MCP。缺少桥时 `saveToken`/`clearToken` 以 `storage-bridge-unavailable` 失败，
不会只写 DSH 后声称 CLI 已同步。

保存通过 `ctx.credentials.modifyRecord` 完成 DSH 持久化，并在其 mutation 内先写官方桥；桥已知
失败会阻止 DSH 提交。清除先清官方位置，再调用 `deleteRecord`（`modifyRecord` 返回 `undefined`
的语义是“不修改”，不能用于删除）。两套存储不是分布式事务：若后一步失败，调用方会收到固定
错误，必须再用 `getStatus().officialCli.sync` 核对 `diverged`/`dsh-only`/`cli-only` 等实际状态。
环境变量无法由本服务清除，所以 clear 后仍可能显示 `source: 'environment'`。

## apply 接线与当前边界

```ts
await apply(ctx, { officialStorage: bridge });
```

`apply` 和 class 声明 `credentials` 注入；`lib/index.js` 通过 `bgd-tap-maker/auth` 激活服务，
`src/host/typert.ts` 注册四个严格 Remote 描述符。修改后从 `packages/dsh-maker` 运行 `npm test`，
它会先构建 Host/Client 再执行测试。

## 验证层级

已做：TypeScript 定向类型检查；使用真实 Cordis `Context`、内存 credentials/官方桥和模拟 fetch
的单元测试。覆盖 service/Remote 标记、保存/替换/清除、桥缺失与失败、来源优先级、安全返回、
到期、401/400、403/BLACKLISTED、429/5xx、协议异常、网络/超时和检查竞态。

已做：编译产物上的 Cordis/Remote 单元测试、临时目录内真实官方 PAT 文件读写、DSH 真实
Typert Registry/Gateway 调用，以及对现有 Maker CLI 凭据的远端有效性检查。检查返回 `valid`，
未修改或输出 Token。

未做：浏览器视觉与点击验收、通过设置页替换/清除真实 Token。后者会改变用户凭据，不能用
测试擅自执行；单元测试已覆盖这两条写入路径，界面仍需用户在详情页最终确认。
