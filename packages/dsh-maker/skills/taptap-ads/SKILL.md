---
name: taptap-ads
description: 接入或修改 UrhoX/Maker 激励视频广告时使用。触发词：广告、激励视频、播放广告、ad id、广告位、ad placement、ShowRewardVideoAd、get_ad_config。
---

# TapTap 广告接入（Maker）

## 硬规则（先读）

- **先读官方广告工作流**：任何广告相关任务先读取 `maker://ads-integration-guide`；当前 DSH 支持 `read_mcp_resource`。如果实际客户端确实没有资源能力，再用 `maker_status_lite`、`get_ad_config` 和本 skill，不假定所有客户端都支持资源。
- **真相源 = 工程内 `engine-docs/recipes/sdk.md`** 的激励视频章节。写任何广告代码前先读它。
- **禁止 web_search 查 TapTap 广告 API**。Maker 引擎文档只在工程内，公网没有官方版；网上能搜到的是微信小游戏、其它引擎或旧版文档，属于错误信息源。若用户或任务要求搜索，先说明这一点。
- 广告就绪状态以工具返回为准，不从本地 SDK 文档、`.maker-mcp/config.json` 或运行时回调推断。

## 工作流

1. 调 `maker_status_lite`（传 `target_dir`）确认工程是绑定且初始化的 Maker 项目。
2. 调 `get_ad_config` 获取当前激活与广告配置。它只同步远端 workspace，**不会自动写入本地** `.project/settings.json`。
3. 若报缺失 `app_id` 或 `developer_id`：按官方恢复指引调 `generate_test_qrcode` 一次，再重试 `get_ad_config`。若 `ad.status` 不为 1，提示警告与 `ad.url`，等用户完成返回动作后再重试。
4. 按 `maker://ads-integration-guide` 比对返回配置与本地 `.project/settings.json` 的 `@runtime.ad`，除 `synced_at` 外逐项比较。缺失、不一致或无法验证时报告“远端配置已获取；本地同步未验证”，不要自动构建、拉取或改写配置。
5. 配置可用且本地同步核实后，读 `engine-docs/recipes/sdk.md` 的广告章节。只接入玩家主动选择的激励视频，使用 `sdk:ShowRewardVideoAd`；仅在 `result.success == true` 时发放奖励，同时处理请求拒绝、同步/异步回调和超时。
6. 真实广告播放及发奖必须在支持的设备环境验证；本地预览和 `ad.status == 1` 不是播放成功证明。

## 常见错误

- 用错平台 API（微信小游戏广告、其它引擎广告）——一律以 `engine-docs` 为准。
- 广告配置未就绪就写代码或自动构建——先 `get_ad_config`。
- 把 `get_ad_config` 的远端同步结果当成本地已同步——必须按广告工作流比对本地配置。
- 本地主配置缺失时仍调用远程工具或反复自动重建——配置可用前保持不可用，只在用户明确构建/提交/预览请求时才构建。
