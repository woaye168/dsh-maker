---
name: taptap-cloud-save
description: 为 UrhoX/Maker 游戏接入或修改云存档、云变量时使用。触发词：云存档、存档、云存储、保存进度、读档、clientCloud、serverCloud、SaveScene、LoadScene。
---

# UrhoX 云存档与云变量（Maker）

## 硬规则（先读）

- 先按工作区根 `AGENTS.md` 路由读取工程内文档；这是 UrhoX Lua，不使用其他小游戏平台的 JavaScript API。
- 通用云变量、可靠读写：读 `engine-docs/recipes/client-cloud-score.md`；服务端使用 `server-cloud-score.md`。
- 整场景云存档：读 `engine-docs/recipes/scene-cloud-save.md`，签名再核对 `.emmylua/ClientCloud.d.lua` 或 `ServerCloud.d.lua`。
- 本地文件存档与云端存档分开：本地文件读 `engine-docs/recipes/file-storage.md`。不要混淆 `File()` 与 `clientCloud`。
- 禁止用 web_search 查 UrhoX 私有 API，也不要安装 npm 包或添加 JavaScript 桥来猜测接口。

## 选择能力

| 需求 | 接口与调用端 |
|------|--------------|
| 当前玩家的普通进度、设置 | 客户端 `clientCloud:Set/Get` |
| 整数分数、计数与排行榜数据 | 客户端 `clientCloud:SetInt/Add` |
| 单机的整场景进度 | 客户端 `clientCloud:SaveScene/LoadScene` |
| 联机权威场景或跨玩家数据 | 服务端 `serverCloud`，按 `server-cloud-score.md` 使用 |
| 只需本地保存、不需要跨设备 | `File` / `fileSystem`，见 `file-storage.md` |

多人项目先读 `engine-docs/recipes/network-game-guide.md`，不得把客户端上报的用户 ID 当作服务端可信身份。

## 最小客户端示例

```lua
clientCloud:SetInt("high_score", math.floor(score), {
    ok = function()
        print("最高分保存成功")
    end,
    error = function(code, reason)
        print("最高分保存失败:", code, reason)
    end,
    timeout = function()
        print("最高分保存超时；不要按新玩家覆盖旧档")
    end,
})
```

```lua
clientCloud:Get("high_score", {
    ok = function(values, iscores)
        local saved = iscores.high_score
        if saved ~= nil then
            print("读取最高分:", saved)
        end
    end,
    error = function(code, reason)
        print("读取失败:", code, reason)
    end,
    timeout = function()
        print("读取超时；不要按新玩家覆盖旧档")
    end,
})
```

## 可靠性检查

- `SetInt` / `Add` 只接受整数；客户端传小数会被写成 `0`，先 `math.floor`。
- 客户端普通云变量读写都要处理 `error` 和 `timeout`；读档失败不等于新玩家，不能覆盖旧档。
- 服务端普通请求没有可用的 `timeout` 回调，按 `server-cloud-score.md` 用业务计时器兜底；场景存档也没有独立 `timeout` 回调，必须保留其入队与完成状态，不能虚构该参数。
- 一次改多个 key 用 `BatchSet`，批量读取用 `BatchGet`，不要自建发送队列。
- 整场景 `SaveScene` / `LoadScene` 返回 `taskId` 仅表示入队；`ok` 才表示完成。读取成功后先替换引用，再释放旧场景。
- 场景槽名使用 1–32 个 ASCII 字母、数字或短横线；同槽再次保存会新增归档版本，避免定时或每帧保存。
- 云变量和场景存档的配额、返回值及限制以工程文档为准，不在本 Skill 复制一份容易过期的参数表。

## 常见错误

- 在 Lua 中调用 `tap.getCloudSaveManager()` / `tap.getFileSystemManager()`——这不是当前 UrhoX Lua API。
- 在 `serverCloud` 中使用客户端身份或未验证的 `userId`。
- 把读取失败当新玩家、忽略写入失败、在小数未经取整时写整数。
- 把 `maker://` 或 `docs://` 当作项目内文档的替代品。DSH 支持 MCP 资源，但 Lua 接口的真相源仍是随工程分发的 `engine-docs/` 和 `.emmylua/`。
