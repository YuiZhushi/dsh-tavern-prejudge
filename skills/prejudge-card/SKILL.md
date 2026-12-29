---
name: prejudge-card
description: "替人物卡寫或修改「正文前裁定」插件的聲明（data.extensions[\"dsh.prejudge\"]）：材料、模糊判定、程序判定、大綱、參考資料。只改一般卡片內容不用這個 Skill。"
---

# 寫「正文前裁定」聲明

「正文前裁定」插件在寫正文之前，先照卡片的聲明裁定這一輪的結果（判斷題交給模型、數值和擲骰交給程序），再把結果寫成大綱交給寫作模型。聲明放在人物卡的 `data.extensions["dsh.prejudge"]`，是一份 JSON。卡片沒有聲明時，插件照一般方式直接寫正文。

## 先讀什麼

- 用 `tavern_read_skill_reference`（name 為 `prejudge-card`）讀 `references/starters.md`：三份起點（空白、簡單、複雜），都通過載入檢查。從最接近的一份改起，不要從零寫。
- 遇到具體欄位再讀 `references/spec.md`（完整聲明規格），按章節查：材料 §2、`@` 語法與路徑 §3、模糊判斷 §4、程序判定 §5、事件、大綱、潤飾與參考資料 §6、載入檢查 §7。不要整份背下來，查到用到的那節就好。

## 步驟

1. 讀卡：用 `tavern_read_card` 看開場的 `<initvar>`（MVU 初始變量）、世界書、目前有沒有 `dsh.prejudge`。已經有聲明就在它上面改，保留作者寫過的部分。
   改舊卡時先列出舊的判定規則、機率、狀態格式各寫在哪裡，給作者確認要怎麼改，再動手；只改副本（`tavern_copy_card`）。
2. 和作者確認要裁定什麼：哪些行動要判定、結果寫回哪些 MVU 變量、要不要擲骰。目標不明時只問缺的資訊。
3. 寫聲明：照起點的結構改。階段 `stages` 依序跑；模糊判斷（`type: "fuzzy"`）只問模型能判斷的事，數值與擲骰放程序判定（`type: "program"`）；擲骰比難度用 `check`，不要自己疊 `if`。
4. 檢查：把整份聲明的 JSON 文字交給 `prejudge_check_declaration`，照錯誤逐條修到沒有錯誤；提醒看過再決定要不要改。
5. 存進卡片：用 `tavern_update_card` 的 `rawOperations` 寫 `data.extensions` 底下的 `dsh.prejudge`，只動這一項。
6. 告訴作者：進遊戲後在「正文前裁定」面板的卡片頁打開規則編輯器，可以用卡片的 `<initvar>` 再檢查一次、試跑一輪看裁定結果和寫作提示詞。

## 要點

- `format` 固定是 `"dsh-prejudge"`，`version` 是 `1`。
- 規則有錯誤時，載入時整張卡改走直通（不裁定，也不會半套執行），所以一定要檢查到沒有錯誤。
- 寫回 MVU 只用程序判定的 `change`；路徑和型別要和 `<initvar>` 對得上（§5.4）。沒有 MVU 的卡不能用 `mvu`、`mvuStart`、`change`。
- 只給判定看的內容放世界書條目，標題以 `[裁定]` 開頭，**一定要停用**（`enabled: false`）；啟用的話寫作模型會看到。條目裡不能用 EJS，改用 `@` 模板。
- `change` 改的變量歸程序管，`[mvu_update]` 裡同一個變量的更新規則要刪掉。平常要讓書記更新、偶爾才由程序改的，列進 `settle.shared`（§1.6）。
- 寫作模型不能用工具，也不會自動拿到變量：需要的狀態用 `note` 材料放進 `frontstage.normal`；靠關鍵詞的世界書要放 `{ "from": "recalled" }` 材料才會送到。叫模型用 `query_lorebook` 查資料的句子要拿掉。
- `dsh.rules`、`dsh.dice` 在本插件下不會執行，動作要改寫成程序判定。
- 舊卡叫正文輸出狀態塊或 `<UpdateVariable>` 的要求要刪掉，改由 MVU 和 `change` 處理。
- 模糊判斷每題都要有 `default`（模型答不出來時用它）；`fill` 題的結果是文字，不要在公式裡用 `==` 比對。讀數量（出價、人數）用 `number`，`min`、`max` 只寫固定數字，可能沒提到就開 `allowNone`。
- 用了 `check`、`kh`、`kl`、`number` 的卡，玩家要裝 1.4.0 以上的插件，舊版會整份規則不執行或整輪改成自然續寫。寫完要告訴作者，並請作者註明在卡片說明。
- 自訂大綱模板 `outline.template` 要引用 `sys.input`：有大綱時寫作請求不另外放玩家輸入。
- `frontstage.fallback` 是裁定失敗那一輪給寫作模型的參考資料，建議寫上，不寫會附完整變量快照。
- 聲明裡也可以放卡片層設定（`texts`、`polish` 的設定、`allowSections`、`sectionPlacement`），玩家在面板的卡片頁也改得到；檢查工具會一起檢查它們。模型、時限、歷史壓縮這些不能寫在卡片上。
- 不要叫作者去開敘事阻尼器：有聲明的卡由本插件裁定，阻尼器不會影響正文，開著只會每輪多呼叫一次模型。
