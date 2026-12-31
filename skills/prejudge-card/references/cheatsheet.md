<!-- 這個檔案由 build.mjs 產生，不要直接改。 -->

# 速查表：正文前裁定的寫法

只列寫法。什麼時候用、怎麼設計，看卡片作者指南（在 GitHub 倉庫的 `docs/`）；完整定義看`spec.md`，表裡的 § 是它的章節。

## 1. 一份完整的聲明

放在人物卡的 `data.extensions["dsh.prejudge"]`。下面各節的寫法都能放進這一份（`天氣表`、`反應表` 和 `shared` 的 `地點` 是給後面用的，單獨檢查會提醒沒用到）：

```json
{
  "format": "dsh-prejudge", "version": 1,
  "const": {
    "天氣表": { "晴": 5, "雨": 3, "暴風": 1 }, "反應表": { "2-5": "敵對", "6-8": "中立", "9+": "友善" }
  },
  "formulas": { "熟客()": "@{mvu.老周.好感 >= 60}" },
  "materials": {
    "最近劇情": { "from": "story", "turns": 2 },
    "目前狀態": { "from": "note", "text": "地點 @{mvu.地點}，銅板 @{mvu.主角.銅板}" },
    "召回世界書": { "from": "recalled" }
  },
  "stages": [
    { "id": "act", "type": "fuzzy", "judgments": [
      { "id": "kind", "ask": "玩家這輪主要在做什麼？", "type": "single",
        "options": { "buy": "買東西", "fight": "打鬥", "other": "其他" }, "context": ["最近劇情"], "default": "other" } ] },
    { "id": "deal", "type": "program", "when": "@{act.kind == 'buy'}", "steps": [
      { "change": "mvu.主角.銅板", "add": -10, "clamp": [0, 9999] },
      { "event": "老周收下 10 枚銅板@if(熟客())，多送一碟花生@end", "tone": "good" } ] }
  ],
  "settle": { "program": ["敵人", "背包"], "shared": ["地點"] },
  "frontstage": { "normal": ["目前狀態", "召回世界書"], "fallback": ["目前狀態", "召回世界書"] }
}
```

範例用的變量（寫在開場白的 `<initvar>`）：

```json
{
  "$meta": { "strictSet": true }, "地點": "渡口",
  "主角": { "攻擊": 5, "體力": "80/100", "銅板": 100 }, "老周": { "好感": 50, "心情": "平靜" },
  "背包": { "$meta": { "extensible": true }, "藥水": { "數量": 2 }, "鐵劍": { "數量": 1 } },
  "敵人": [{ "名稱": "狼", "血": 8 }, { "名稱": "熊", "血": 20 }, "$__META_EXTENSIBLE__$"]
}
```

| 頂層欄位 | 內容 | 詳見 |
| --- | --- | --- |
| `format`、`version`、`stages` | 必填；`stages` 依序執行 | §1.1、§1.5 |
| `const`、`formulas` | 固定的數字和表格；共用的算式（1.5.0 起） | §1.2、§1.7 |
| `materials` | 給模型看的資料，取好名字再引用 | §2 |
| `settle` | 變量歸誰管，路徑不寫 `mvu.`。`change` 改到的自動歸規則，書記從此不更新它；路徑裡有 `@` 或 `[0]` 時，前面整個容器都算（`mvu.背包['@{k}'].數量` 是整個 `背包`）。平常還要書記更新的（例如心情）列進 `shared`；`@{pathOf(…)}` 這種看不出改誰的，自己列進 `program` | §1.6 |
| `outline`、`polish` | 自訂大綱模板；寫作建議（多一次模型呼叫） | §6.4、§6.6 |
| `frontstage` | 給寫作模型的參考資料：`normal` 平常用，`fallback` 沒有裁定時用。寫了就只給清單裡的，靠關鍵詞的世界書要自己放 `recalled` | §6.7 |
| `texts`、`volumes` | 改固定文字；告訴插件哪一輪是段落結束 | §1.3、§1.4 |
| `allowSections`、`sectionPlacement` | 要不要放行其他插件的內容、放在哪一區 | §1.1 |

## 2. 想做什麼，用哪個功能

| 想做的事 | 用什麼 | 詳見 |
| --- | --- | --- |
| 判斷玩家這輪在做什麼；是非題 | 模糊階段的 `single` 單選，加一個「其他」；是非題就兩個選項 | §4.1 |
| 讀玩家說的數量（出價、人數） | `number`，可能沒提到就開 `allowNone` | §4.1 |
| 找出正文裡新出現的人、地點 | `list` 加 `fields`，再用 `for` 逐一寫進變量 | §4.1、§5.2 |
| 從背包選一樣東西 | `single`，`options` 用變量生成 | §4.3 |
| 同一題對每個人各問一次 | 判斷加 `each` | §4.2 |
| 擲骰比難度，分大成功、失敗；優勢、劣勢 | `check`；優勢骰式寫 `2d20kh1`，劣勢 `2d20kl1`（1.4.0 起） | §5.2 |
| 依骰子點數查表 | `roll` 再 `table`，表用範圍鍵 | §5.2、§1.2 |
| 隨機天氣、遭遇、寶箱 | `pick`；不讓玩家看到結果，骰子和抽選都加 `"secret": true` | §5.2 |
| 好感夠了才開放 | 步驟用 `if`，整個階段用 `when` | §5.2、§1.5 |
| 改好感、扣錢、加減物品 | `change` | §5.2、§5.4 |
| 好幾回合的戰鬥 | `while` 或 `for`，每回合用 `event` 的 `group` 分段 | §5.2、§6.1 |
| 這一輪不用裁定 | `stop`；沒有事件時會請寫作模型照玩家行動自然續寫 | §5.2、§6.5 |
| 寫到某件事就停，等玩家反應 | 最後一個 `event` 寫 `"need": "end"`；後面再有任何事件（`never` 也算）就停不住 | §6.3 |
| 規定某件事不能發生 | `event` 寫 `"need": "never"`，放在停止點前面 | §6.1 |
| 讓寫作模型知道目前狀態 | `note` 材料放進 `frontstage.normal` | §6.7 |
| 同一條算式用好幾次 | `formulas` | §1.7 |
| 讀上一輪的判定結果 | `@{prev.act.kind ?? 'other'}` | §3.4 |

## 3. 判斷（模糊階段的 `judgments`）

每題都要有 `id`、`ask`、`type`、`default`。後面用 `階段id.判斷id` 讀答案，例如 `@{act.kind}`。

| 題型 | 寫法 |
| --- | --- |
| `single` 單選 | `{ "id": "mood", "ask": "主角的語氣？", "type": "single", "options": { "soft": "客氣", "rude": "無禮" }, "reason": true, "default": "soft" }` |
| 選項用變量生成 | `{ "id": "use", "ask": "用了哪樣東西？", "type": "single", "options": { "key": "@{mvu.背包.$*}", "value": "@{mvu.背包.$*}（剩 @{mvu.背包.$*.數量} 個）" }, "allowNone": true, "default": null }` |
| `multi` 多選 | `{ "id": "topics", "ask": "聊到哪些事？", "type": "multi", "options": { "trade": "生意", "family": "家人" }, "min": 0, "max": 2, "default": [] }` |
| `fill` 填空 | `{ "id": "excuse", "ask": "玩家用什麼理由？", "type": "fill", "max": 40, "default": "" }` |
| `number` 數字（1.4.0 起） | `{ "id": "offer", "ask": "玩家出價多少？", "type": "number", "min": 0, "max": 99999, "integer": true, "allowNone": true, "default": null }` |
| `list` 列舉 | `{ "id": "places", "ask": "出現了哪些新地點？", "type": "list", "min": 0, "max": 3, "fields": { "名稱": { "type": "fill", "max": 20 }, "危險": { "type": "single", "options": { "safe": "安全", "risky": "有風險" } } }, "default": [] }` |
| 逐項各問一次 | `{ "id": "aim", "each": { "from": "@{mvu.敵人[*]}", "as": "e", "key": "@{e.名稱}" }, "when": "@{e.血 > 0}", "batch": 10, "ask": "@{e.名稱}會逃走嗎？", "type": "single", "options": { "yes": "會", "no": "不會" }, "default": "no" }` |

- 同一階段的題目一起問，彼此讀不到答案。要看前一題的答案才問，放到後面的模糊階段。
- `reason` 讓模型先寫理由，用 `why(act.mood)` 讀。`batch` 是批號，不是每批幾題：同號的一起問，通常不用寫。
- `each` 的答案用 `@{act.aim['狼']}` 讀，在 `for` 裡是 `act.aim[e.名稱]`。`key` 重複時整題不問，全部是空值。可能重名就把 `key` 寫成 `@{e.名稱}@[\\d]`，答案的名字變成 `狼0`、`熊1`；`for` 的 `index` 從 1 起，所以要寫 `act.aim[join(e.名稱, i - 1)]`。

## 4. 步驟（程序階段的 `steps`）

由上往下執行。前面步驟取的名字，後面直接用；別的階段要寫 `階段id.名字`。只在某個分支裡取的名字，分支外要用就先用 `let` 給初值，不然會中斷；`check` 不能和 `let` 同名，檢定完再用 `let` 把 `命中.tone` 存進先給過初值的名字。每個步驟都能加 `label` 說明。

| 步驟 | 寫法 | 說明 |
| --- | --- | --- |
| `let` | `{ "let": "加值", "value": "@{mvu.主角.攻擊 + 2}" }` | 算一個值 |
| `flag` | `{ "flag": "開打", "value": "@{act.kind == 'fight'}" }` | 和 `let` 一樣 |
| `roll` | `{ "roll": "點數", "dice": "2d6", "secret": true }` | 結果是總和 |
| `check` | `{ "check": "命中", "dice": "1d20 + @{加值}", "dc": 12, "crit": { "great": 20, "terrible": 1 } }` | 讀 `命中.ok`、`命中.tone`、`命中.margin`（1.4.0 起） |
| `check` 百分骰 | `{ "check": "潛行", "dice": "1d100", "dc": 45, "under": true, "bands": { "great": 30, "good": 0, "bad": -20 }, "secret": true }` | 越低越好，自訂分檔 |
| `table` | `{ "table": "反應", "from": "反應表", "key": "@{點數}", "default": "中立" }` | 查 `const` 的表 |
| `collect` | `{ "collect": "活著", "from": "@{mvu.敵人}", "as": "e", "where": "@{e.血 > 0}", "max": 5 }` | 結果是清單 |
| `pick` 權重表 | `{ "pick": "天氣", "from": "天氣表" }` | 抽到鍵名（1.5.0 起） |
| `pick` 從變量 | `{ "pick": "目標", "from": "@{mvu.敵人}", "as": "e", "where": "@{e.血 > 0}", "weight": "@{e.血}", "secret": true }` | 沒得抽是 `null` |
| `pick` 好幾個 | `{ "pick": "三天", "from": "天氣表", "count": 3, "allowRepeat": true }` | 結果是清單 |
| `if` | `{ "if": "@{命中.ok and 目標 != null}", "then": [{ "change": "@{pathOf(目標)}.血", "add": -3 }], "else": [{ "event": "主角揮空了", "tone": "bad" }] }` | 條件只收是非 |
| `switch` | `{ "switch": "@{反應}", "cases": { "敵對": [{ "event": "對方拔刀" }] }, "default": [{ "event": "對方讓開路", "need": "may" }] }` | 都對不上就走 `default` |
| `repeat` | `{ "repeat": 2, "as": "n", "do": [{ "event": "第 @{n} 聲鐘響", "group": "鐘聲" }] }` | 從 1 數起 |
| `for` | `{ "for": "@{mvu.敵人}", "as": "e", "index": "i", "do": [{ "if": "@{e.血 <= 0}", "then": [{ "continue": true }] }, { "event": "@{i}. @{e.名稱}逼近" }] }` | `continue` 跳過這一項 |
| `while` | `{ "while": "@{true}", "max": 3, "do": [{ "roll": "骰", "dice": "1d6" }, { "if": "@{骰 >= 4}", "then": [{ "break": true }] }] }` | `max` 必填；`break` 跳出。要數回合，先在外面 `let` 成 0，裡面再加 1 |
| `event` | `{ "event": "老周勉強點頭", "need": "must", "tone": "@{命中.tone}", "group": "談價" }` | `need`：`must`、`may`、`never`、`end` |
| `change` 設成 | `{ "change": "mvu.老周.心情", "set": "高興" }` | |
| `change` 加減 | `{ "change": "mvu.老周.好感", "add": 5, "clamp": [0, 100] }` | 減就寫負數；路徑要已經存在 |
| `change` 清單加一項 | `{ "change": "mvu.敵人", "push": { "名稱": "蛇", "血": 2 } }` | 清單要標可擴展 |
| `change` 物件加一個鍵 | `{ "change": "mvu.背包", "put": "火把", "value": { "數量": 1 } }` | 物件要標可擴展；已經有的會整個蓋掉 |
| 有就加，沒有就放 | `{ "if": "@{has(keys(mvu.背包), '藥水')}", "then": [{ "change": "mvu.背包.藥水.數量", "add": 1 }], "else": [{ "change": "mvu.背包", "put": "藥水", "value": { "數量": 1 } }] }` | 撿到、買到東西時 |
| 路徑裡用名字 | `{ "for": "@{mvu.背包.$*}", "as": "k", "do": [{ "change": "mvu.背包['@{k}'].數量", "add": 1 }] }` | 名字要寫成 `@{…}` |
| `change` 刪掉 | `{ "change": "mvu.背包.火把", "remove": true }` | 上一層要標可擴展 |
| `stop` | `{ "stop": "這輪到此為止" }` | 後面都不跑 |

`tone`：`great`、`good`、`mixed`、`bad`、`terrible`。可擴展：物件寫 `"$meta": { "extensible": true }`，清單放一項 `"$__META_EXTENSIBLE__$"`。

## 5. 材料

每份都能加 `label`（標題）、`max`（字數上限）、`priority`（太長時數字小的先拿掉）。

| 來源 | 寫法 |
| --- | --- |
| `story` 最近劇情 | `{ "from": "story", "turns": 3, "max": 1500, "priority": 5 }` |
| `mvu` 變量 | `{ "from": "mvu", "paths": ["mvu.老周", "mvu.敵人[*].名稱"], "label": "目前變量" }` |
| `note` 自己寫 | `{ "from": "note", "text": "@if(熟客())算熟客@else還不熟@end。" }` |
| `worldbook` 世界書 | `{ "from": "worldbook", "titles": ["[裁定]老周"], "match": ["渡口"] }`（標題以 `[裁定]` 開頭的條目，要停用） |
| `card` 人物卡 | `{ "from": "card", "fields": ["description", "persona"] }` |
| `stage` 前面的結果 | `{ "from": "stage", "stage": "act", "pick": ["kind"], "events": false }` |
| `input` 玩家輸入 | `{ "from": "input" }`（不放也會附上） |
| `recalled` 召回的世界書 | `{ "from": "recalled" }` |
| `plugin` 其他插件 | `{ "from": "plugin", "plugin": "dsh-tavern-growth", "name": "status" }` |
| `growth` 成長記錄 | 還沒接上，現在放了是空的 |

## 6. `@` 寫法和路徑

要計算的都要用 `@` 標出來，沒有 `@` 就是照字面。

| 寫法 | 結果 |
| --- | --- |
| `好感 @{mvu.老周.好感}` | `好感 50` |
| `@if(mvu.老周.好感 >= 60)熟客@elif(mvu.老周.好感 >= 30)認識@else生面孔@end` | `認識` |
| `@each(mvu.敵人 as e, sep '、')@{e.名稱}@end` | `狼、熊` |
| `@[材料:目前狀態]` | `地點 渡口，銅板 100` |
| `a@@b.com` | `a@b.com` |

`@[材料:…]` 只能放在 `note` 的 `text`、`[裁定]` 條目、`outline.template`、`polish.guide`。選項的 `key`、`value` 和 `each` 的 `key` 裡，`@[\d]` 是第幾項（從 0 起）；寫在 JSON 裡是 `@[\\d]`。

| 路徑 | 結果 |
| --- | --- |
| `mvu.敵人[0].名稱` | `'狼'` |
| `mvu.背包['鐵劍'].數量` | `1` |
| `mvu.敵人[*].血` | `[8, 20]` |
| `mvu.背包.$*` | `['藥水', '鐵劍']` |
| `mvu.背包.$0` | `'藥水'` |
| `mvu.背包.**.數量` | `[2, 1]` |

其他開頭：`mvuStart`（本輪開始時的變量）、`prev`（上一輪的結果）、`sys.input`（玩家輸入）、`const`、階段 ID。

## 7. 運算和函數

運算：`+ - * / %`、`== != < <= > >=`、`and or not`、`條件 ? 甲 : 乙`、`甲 ?? 乙`（甲是空值就用乙）、`[甲, 乙]`。文字用單引號。

| 用途 | 寫法 → 結果 |
| --- | --- |
| 數字 | `max(3, 8)` → `8`；`min(3, 8)` → `3`；`abs(-2)` → `2`；`floor(2.7)` → `2`；`ceil(2.1)` → `3`；`round(2.5)` → `3`；`clamp(120, 0, 100)` → `100` |
| 清單 | `len([4, 5])` → `2`；`sum([4, 5])` → `9`；`count([1, 1, 2], 1)` → `2`；`range(3)` → `[0, 1, 2]`；`slice([4, 5, 6], 0, 2)` → `[4, 5]`；`union([1, 2], [2, 3])` → `[1, 2, 3]`；`sortBy(mvu.敵人, '血', 'desc')[0].名稱` → `'熊'` |
| 有沒有 | `has('坐下喝茶', '茶')` → `true`；`hasAny(['a', 'b'], ['b', 'c'])` → `true`；`hasAll(['a', 'b'], ['b', 'c'])` → `false` |
| 物件 | `keys(mvu.背包)` → `['藥水', '鐵劍']`；`get(mvu.老周, '信任', 0)` → `0`；`find(mvu.背包, '**.數量')` → `2`；`findAll(mvu.背包, '**.數量')` → `[2, 1]` |
| 轉換 | `num('12')` → `12`；`text(5)` → `'5'`；`join('第', 3, '天')` → `'第3天'`；`cur(mvu.主角.體力)` → `80`；`cap(mvu.主角.體力)` → `100` |
| 位置 | `pathOf(mvu.敵人[1])` → `'mvu.敵人[1]'`；`keyOf(mvu.背包.藥水)` → `'藥水'` |
| 判斷的附註 | `why(act.kind)` → `null`；`usedDefault(act.kind)` → `true`（這裡示範的是沒開 `reason`、用了預設值的情況） |

## 8. 常見的錯誤

「擋下」是檢查就報錯，整份規則不執行；「中斷」是玩到那一步才出錯，那一輪改成自然續寫。

| 錯的寫法 | 結果 | 改成 |
| --- | --- | --- |
| `{ "if": "act.kind == 'buy'", "then": [] }` | 擋下 | `{ "if": "@{act.kind == 'buy'}", "then": [] }` |
| `{ "let": "x", "value": "@{act.kind == \"buy\"}" }` | 擋下 | `{ "let": "x", "value": "@{act.kind == 'buy'}" }` |
| `{ "change": "老周.好感", "add": 5 }` | 擋下 | `{ "change": "mvu.老周.好感", "add": 5 }` |
| `{ "change": "mvu.老周", "put": "信任", "value": 1 }` | 中斷 | `{ "change": "mvu.背包", "put": "繩子", "value": { "數量": 1 } }`（只有標了可擴展的能加；路徑寫死的，規則編輯器和 `check-card.mjs` 會提醒，工作台的檢查工具不會） |
| `{ "for": "@{mvu.背包.$*}", "as": "k", "do": [{ "change": "mvu.背包[k].數量", "add": 1 }] }` | 中斷 | `{ "for": "@{mvu.背包.$*}", "as": "k", "do": [{ "change": "mvu.背包.@{k}.數量", "add": 1 }] }` |
| `{ "let": "x", "value": "@{mvu.老周.信任 + 1}" }` | 中斷 | `{ "let": "x", "value": "@{(mvu.老周.信任 ?? 0) + 1}" }` |
| `{ "let": "x", "value": "@{mvu.主角.體力 - 10}" }` | 中斷 | `{ "let": "x", "value": "@{cur(mvu.主角.體力) - 10}" }` |
| `{ "pick": "x", "from": "@{const.天氣表}" }` | 擋下 | `{ "pick": "x", "from": "天氣表" }` |
| `{ "pick": "x", "from": "mvu.敵人" }` | 擋下 | `{ "pick": "x", "from": "@{mvu.敵人}" }` |
| `{ "while": "@{true}", "do": [] }` | 擋下 | `{ "while": "@{true}", "max": 10, "do": [] }` |
