---
name: taptap-leaderboard
description: 为 UrhoX/Maker 游戏接入或修改云排行榜时使用。触发词：排行榜、榜单、分数提交、clientCloud、GetRankList、GetUserRank、SetInt、Add。
---

# UrhoX 云排行榜（Maker）

## 硬规则（先读）

- 真相源是工程内 `engine-docs/recipes/client-cloud-score.md`；服务端排行榜读 `server-cloud-score.md`。函数签名核对 `.emmylua/ClientCloud.d.lua` 或 `ServerCloud.d.lua`。
- 这是 UrhoX Lua 的 `clientCloud` / `serverCloud`，不是其他小游戏运行时的 `tap.getLeaderboardManager()`。禁止用 web_search 查私有 API 或安装 npm 包猜测接口。
- 排行榜基于云变量中的整数 `iscores`，不需要额外创建服务端榜单工具。先读工程根 `AGENTS.md` 判断单机或多人。

## 客户端接入

### 写入分数

```lua
clientCloud:SetInt("high_score", math.floor(score), {
    ok = function()
        print("分数已保存")
    end,
    error = function(code, reason)
        print("分数保存失败:", code, reason)
    end,
    timeout = function()
        print("分数保存超时")
    end,
})
```

`SetInt` 设置整数，`Add` 累加整数。传小数会被客户端截为 `0`；读取失败或超时不能按新玩家覆盖旧分。

### 读取榜单

```lua
clientCloud:GetRankList("high_score", 0, 20, {
    ok = function(items)
        for index, item in ipairs(items) do
            print(index, item.userId, item.iscore.high_score)
        end
    end,
    error = function(code, reason)
        print("榜单读取失败:", code, reason)
    end,
    timeout = function()
        print("榜单读取超时，请提供重试入口")
    end,
})
```

按工程文档使用 `GetUserRank` / `GetRankTotal` 查询玩家名次和总人数。榜单没有昵称时用 `GetUserNickname`，不要自行把昵称存成云变量。日榜/周榜使用服务器时间生成带日期的 key，不依赖玩家设备时钟。

## 服务端

联网游戏的权威计分由服务端验证后调用 `serverCloud:SetInt/Add`，身份使用引擎认证的用户 ID。参数顺序、`GetUserRank` 返回值及限流规则与客户端有差异，必须读 `server-cloud-score.md`，不能直接复用客户端示例。

## 常见错误

- 使用 `tap.getLeaderboardManager()`、`submitScores()` 或 `openLeaderboard()`——不是当前 UrhoX Lua API。
- 使用 `Set` 保存分数却期待参与排行榜排序；整数排序使用 `SetInt` / `Add`。
- 不写错误/超时回调、依赖设备时钟、伪造玩家身份。
- 把资源能力当作 Lua API 文档来源。当前 DSH 可以读取 MCP 资源，但函数签名仍以随工程文档和 `.emmylua/` 为准。
