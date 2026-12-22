# 測試卡

## forest-herbs.card.json：森林採集（草稿，待確認）

**劇情**：見習藥師（玩家）請村裡的年輕嚮導阿青帶路，進森林採藥草。森林不大、有條小溪，深處偶爾有史萊姆。非成人、短篇。

**MVU 初始變量**（寫在開場白的 `<initvar>`）：

| 變量 | 初值 | 規則 |
| --- | --- | --- |
| 時間、地點 | 清晨、森林入口 | |
| 阿青.信任 | 40 | 0～100，整數，夾回 |
| 阿青.心情、衣著 | 平靜、深綠色斗篷 | |
| 主角.體力 | `"80/100"` | meter，上限 100，夾回 |
| 主角.攻擊 | 2 | |
| 背包 | 小刀（武器，耐久 5）、藥水（消耗品，1） | 可擴展 |
| 已知地點 | 森林入口（safe） | 可擴展 |
| 敵人 | 空 | 可擴展 |

**世界書**：森林概況（啟用、常駐）；`[裁定]阿青·性格`（停用，內容用 `@if` 依信任變化）；`[裁定]地點·溪邊`、`[裁定]地點·森林入口`（停用）。

**聲明涵蓋的東西**：

| 類別 | 用到的 |
| --- | --- |
| 階段 | 模糊 3 個（`route`、`scan`、`assess`）、程序 2 個（`prep`、`settle`）；階段 `when` |
| 題型 | `single`（固定選項、`reason`）、`multi`（生成選項、`min`／`max`、`when`）、`list`（`fields` 三種欄位）、`fill` |
| 判斷 | `each`（逐個新地點問值不值得深入）、`reason` 寫成字數 |
| 步驟 | `let`、`flag`、`roll`（含暗骰、骰式來自查表）、`table`（範圍鍵、`default`）、`collect`、`if`／`else`、`switch`（巢狀、`default`）、`repeat`、`for`（`index`）、`while`、`break`、`continue`、`stop`、`event`（`need` 四種、`tone`、`group`）、`change`（`set`、`add`、`put`、`remove`；meter；`clamp`） |
| 材料 | `story`、`worldbook`（`titles`、動態 `match`）、`mvu`（`$*`、整份）、`card`、`note`（`@if`、嵌入材料）、`stage`（`pick`）、`recalled`；`priority`、`label` |
| 其他 | `frontstage`（`normal`／`fallback`）、`polish`（預設關）、`volumes.breakWhen`、`const` 表、`pathOf`、`keyOf`、`cur` |

**每種玩家行動會走的路**：

| 玩家做什麼 | 模型呼叫（判定） | 程序結果 |
| --- | --- | --- |
| 採藥草 | `route` 1 次 | 擲 1d6 查收穫表，背包加藥草 |
| 探索 | `route`＋`scan`＋`assess`（每個非安全的新地點一題） | 新地點寫進已知地點；很危險的被阿青攔下；值得深入就換地點並停在這裡（停止點，會觸發換卷判斷） |
| 打史萊姆 | `route` 1 次 | 最多 6 回合的戰鬥迴圈，分回合產生事件；主角體力歸零就 `stop` |
| 和阿青聊天 | `route`＋`assess`（反應題，附信任標準） | 依反應改信任、心情；附一條「阿青不會突然離開隊伍」的禁止事件 |
| 休息 | `route` 1 次 | 體力 +5 兩次 |

**沒有用到、留給之後的卡**：`growth`、`plugin` 材料（需要成長記錄插件）；自訂大綱模板；`allowNone`；`hasAny`／`hasAll`。

## M2 用的兩張卡（架構.md §7.6「M2 檢查清單」）

由 `forest-herbs.card.json` 衍生，劇情、世界書、MVU 都一樣：

| 檔案 | 卡名 | 差別 | 預期 |
| --- | --- | --- | --- |
| `forest-herbs-plain.card.json` | 阿青（無聲明） | 拿掉 `dsh.prejudge` | 直通寫作；保留宿主的劇本與指引 |
| `forest-herbs-broken.card.json` | 阿青（聲明有錯） | `stages[0].judgments[0].type` 寫成 `singel` | 仍然寫出正文；日誌有一條「聲明載入失敗」指到這個欄位，用預設參考資料 |

## M3 用的兩張卡（架構.md §7.6「M3 檢查清單」）

由 `forest-herbs.card.json` 用程式衍生（改主卡後要重新產生）：

| 檔案 | 卡名 | 差別 | 預期 |
| --- | --- | --- | --- |
| `forest-herbs-polish.card.json` | 阿青（潤飾版） | `polish.enabled: true` | 大綱後面多一段【寫作建議】 |
| `forest-herbs-runtime-error.card.json` | 阿青（程序出錯版） | `settle` 的 `rest` 分支換成 `@{mvu.背包.藥水.數量 + mvu.背包[route.action].數量}`（背包裡沒有「rest」，拿空值做加法；載入檢查抓不到） | 選「休息」時整輪回滾，改成自然續寫，參考資料照 `frontstage.fallback`；日誌指出 `settle〈休息時清點藥水〉` |

## M10a 用的兩張卡（架構.md §7.6「M10 檢查清單」）

由 `forest-herbs.card.json` 衍生，規則完全一樣（`test/app/yaml-card.test.mjs` 對照；改主卡後要一起改）：

| 檔案 | 卡名 | 差別 | 預期 |
| --- | --- | --- | --- |
| `forest-herbs-yaml.card.json` | 阿青（YAML 變量版） | `<initvar>` 改用 YAML（外面包程式碼框）；體力 `98/100` | 規則有效、沒有「讀不懂」的提示；選「休息」一次，體力停在 `100/100` |
| `forest-herbs-hidden-status.card.json` | 阿青（隱藏狀態欄版） | 開場和每輪正文結尾帶 `<status>隱藏記號HIDDEN…</status>`；一條「只作用於提示詞」的正則把它拿掉 | 畫面上看得到；寫作和判定提示詞的歷史裡都沒有「隱藏記號」 |

看隱藏狀態欄時注意：人物描述裡的寫作格式說明本來就有「HIDDEN-2」，要看的是**歷史正文**那幾段。
