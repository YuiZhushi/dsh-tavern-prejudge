// 介面文字（介面.md §1.8）：所有畫面上的文字都放這裡，程式裡不直接寫文字。這裡是繁體，簡體在 strings-hans.js，兩份的鍵和 {名稱} 要一樣。
// {名稱} 會換成 t() 傳進來的值。
// 語言（設定 display.language）：auto 照瀏覽器、hant 繁體、hans 簡體；只影響畫面，不影響送給模型的提示詞。
// - t()：查字串表。
// - ownText()：不在字串表裡、插件寫死的名稱和說明（設定欄位、已知插件），整句轉。
// - messageText()：後端送來的訊息（後端只寫繁體），顯示時才轉，作者寫的名字和路徑不動。

import { STRINGS_HANS } from './strings-hans.js'
import { toHans, messageToHans } from './hans.js'

export const STRINGS = {
  'plugin.title': '正文前裁定',

  // 狀態一行（A1、面板頂端）
  'mode.active': '● 裁定中 · 卡片規則',
  'mode.activeCopy': '● 裁定中 · 本局改版規則',
  'mode.passthrough.none': '○ 直通（卡片沒有聲明）',
  'mode.passthrough.error': '○ 直通（聲明有錯）',
  'mode.passthrough.newer': '○ 直通（需要更新插件）',
  'mode.passthrough.manual': '○ 直通（本局手動）',
  'mode.warnings': ' · {n} 個警告',
  'mode.missed': '⚠ 上一輪沒經過本插件',
  'damper.alert': '⚠ 敘事阻尼器開著',
  'damper.hint': '這張卡由本插件裁定，阻尼器在本插件下不會影響正文，但每輪仍會呼叫一次模型、照樣扣費，建議到「插件 › 敘事阻尼器」關掉。本插件不會自動關它。',
  'mode.missedHint': '上一輪正文不是本插件寫的，可能被其他插件或本局生成設定接管。下一輪正常經過本插件時，這條提醒會自己消失。',
  'mode.notDefault': '本插件目前不是預設正文生成器',
  'status.openPanel': '面板 ›',
  'status.generating': '生成中：階段 {done}/{count}',
  'status.generatingWrite': '生成中：寫作',
  'status.generatingThink': '生成中：模型思考中',
  'status.generatingPrepare': '生成中：準備材料',
  'status.generatingPolish': '生成中：潤飾大綱',
  'status.last': '上一輪：{summary}',
  'status.lastNone': '上一輪沒有裁定紀錄',

  // 摘要
  'summary.normal': '正常',
  'summary.reused': '沿用',
  'summary.fallback': 'fallback',
  'summary.passthrough': '直通',
  'summary.running': '裁定中',
  'summary.events': '{n} 個事件',
  'summary.changes': '改了 {n} 個變量',
  'summary.stages': '{n} 個階段',
  'summary.calls': '呼叫 {n} 次',
  'summary.seconds': '{n} 秒',
  'summary.rejudge': '第 {n} 次裁定',
  'summary.settling': '變量結算中',

  // A2
  'progress.preparing': '◐ 準備材料中…',
  'progress.ruling': '◐ 裁定中 · 階段 {index}/{count}：{name}',
  'progress.rulingType.fuzzy': '模糊',
  'progress.rulingType.program': '程序',
  'progress.batch': '第 {no} 批',
  'progress.polish': '◐ 潤飾大綱中…',
  'progress.writing': '✎ 寫作中 · 已寫 {chars} 字',
  'progress.thinking': '✎ 模型思考中…（思考完才開始寫正文）',
  'progress.seconds': '{n} 秒',
  'progress.view': '預覽高度',
  'progress.view.one': '一行',
  'progress.view.three': '三行',
  'progress.view.full': '完整',

  // A5
  'action.rejudge': '重新裁定',

  // A3
  'turn.title': '本輪裁定',
  'turn.detail': '詳細 ›',
  'turn.changes': '變量變化',
  'turn.events': '事件',

  // 事件
  'need.must': '必須',
  'need.may': '可略過',
  'need.never': '禁止',
  'need.end': '停止點',

  // 變量變化
  'change.new': '（新增）',
  'change.delete': '（刪除）',
  'change.transient': '（新增又刪除）',
  'change.push': '（加一項）',
  'change.reverted': '已改回（書記改成 {value}）',
  'change.revertedOnly': '書記改了，已改回',
  'change.rejected': '被拒絕',
  'change.deferred': '第 {turn} 輪補上',
  'change.none': '這一輪沒有改變量',
  'change.empty': '（空）',

  // fallback
  'fallback.title': '裁定出錯，已改走自然續寫',
  'fallback.where': '出錯位置：{where}',
  'fallback.code': '錯誤：{code} {message}',

  // 遮蔽
  'mask.note': '已遮住，可在設定開啟',

  // 面板
  'panel.tab.records': '紀錄',
  'panel.section.ruling': '裁定',
  'panel.section.prompt': '提示詞',
  'panel.notFound': '找不到第 {turn} 輪（可能已回退）',

  // 紀錄 › 裁定
  'records.prev': '上一輪',
  'records.next': '下一輪',
  'records.latest': '回到最新',
  'records.turn': '第 {turn} 輪',
  'records.turnRunning': '生成中的這一輪',
  'records.empty': '這局還沒有裁定紀錄。送出第一輪後，這裡會顯示每輪怎麼判的。',
  'records.none.passthrough': '這一輪沒有裁定（直通，或由酒館原生生成器寫的）。',
  'records.none.gone': '這一輪已不在劇情裡（可能已回退），紀錄已作廢。',
  'records.none.waiting': '這一輪還在結算或等待補寫，稍後就會出現紀錄。',
  'records.error': '讀不到第 {turn} 輪的紀錄',
  'records.loadError': '讀不到紀錄',
  'records.events': '事件（{n}）',
  'records.stages': '階段（{n}）',
  'records.outline': '大綱',
  'records.suggestion': '寫作建議',
  'records.changes': '變量變化（{n}）',
  'records.frontstage': '寫作用的材料',
  'records.notes': '提醒（{n}）',
  'records.noEvents': '這一輪沒有事件',
  'records.input': '「{input}」',
  'records.noInput': '（沒有玩家輸入）',
  'records.runningHint': '裁定中，已完成的階段會一個個出現；事件和大綱裁定完才有。',
  'records.writingHint': '裁定完成，正在寫正文；結算後會換成完整紀錄。',
  'records.stageSkipped': '沒有執行（{why}）',
  'records.skip.when': '條件不成立',
  'records.skip.stopped': '前面停止了',
  'records.stageFailed': '在這個階段出錯',
  'records.stageRunning': '進行中',
  'records.type.fuzzy': '模糊',
  'records.type.program': '程序',
  'records.usedDefault': '（使用預設答案）',
  'records.deferredTo': '這一輪的變量變化順延到第 {turn} 輪才寫進去。',

  // 階段詳情
  'detail.close': '關閉',
  'detail.stage': '階段 {index}：{name}（{type}）',
  'detail.answer': '答案：{value}',
  'detail.reason': '理由：{value}',
  'detail.problem': '用了預設答案：{value}',
  'detail.batch': '第 {no} 批 · 模型 {model}',
  'detail.prompt': '題目原文（第 {no} 批）',
  'detail.raw': '模型原始回覆',
  'detail.rawOnlyLatest': '模型原始回覆只保留最新一輪。',
  'detail.rawAttempt': '第 {n} 次 · {ms} 毫秒',
  'detail.rawError': '失敗：{error}',
  'detail.trace': '執行的步驟（{n}）',
  'detail.results': '設定的值',
  'detail.rolls': '擲骰',
  'detail.changes': '改了哪些值',
  'detail.noChanges': '這個階段沒有改值',
  'detail.roll': '🎲 {dice} = {total}',
  'detail.secret': '（暗骰）',

  // 紀錄 › 提示詞
  'prompt.request': '請求',
  'prompt.total': '合計 {chars} 字',
  'prompt.empty': '還沒有送出過請求。重啟 DSH 後，要等下一輪生成才會有。',
  'prompt.generating': '生成中，送出後更新',
  'prompt.passthrough': '直通輪沒有裁定和潤飾請求',
  'prompt.reused': '這一輪沿用之前的裁定，沒有送出判定和潤飾請求',
  'prompt.noPreset': '沒有綁定酒館預設，只用插件寫作規範',
  'prompt.cached': '快取 ✓',
  'prompt.uncached': '每輪重算',
  'prompt.chars': '{n} 字',
  'prompt.region': '區段原文',
  'prompt.ago': '{n} 分鐘前',
  'prompt.justNow': '剛剛',

  // 紀錄 › 前情、A4（介面 §8.1.2、§8.5.4）
  'panel.section.volumes': '前情',
  'vol.window': '原文窗口：第 {from}～{to} 輪 · 約 {tokens} tokens',
  'vol.windowEmpty': '原文窗口：還沒有寫完的輪',
  'vol.untilLow': '距下次可切卷還差約 {n} tokens',
  'vol.betweenLowHigh': '可以切卷了：等段落結束（卡片的斷點），最晚再約 {n} tokens 一定切',
  'vol.overHigh': '已到上限：下一輪結算完會切卷',
  'vol.tip': '建議把酒館的自動壓縮設成手動，歷史壓縮交給本插件',
  'vol.tipDetail': '酒館自己的自動壓縮（按輪數或百分比）會在後台另外壓一份本插件讀不到的摘要，重複花額度。到酒館的「生成設定 › 上下文壓縮」改成手動；書記、舞台成員自己的壓縮不受影響。插件讀不到這個設定，所以這行提示一直都在。',
  'vol.overviewTitle': '《前情總覽》 · {tokens} tokens · 涵蓋第 {from}～{to} 輪',
  'vol.volumeTitle': '第 {no} 卷 · 第 {from}～{to} 輪 · {tokens} tokens',
  'vol.edited': '已手動修改',
  'vol.editing': '編輯中',
  'vol.edit': '編輯',
  'vol.copy': '複製',
  'vol.edit.tokens': '約 {n} tokens（原本 {before}）',
  'vol.edit.cacheNote': '儲存後，下一輪送出時從「③ 前情」開始的快取會失效，那一輪的費用會比平常高。',
  'vol.edit.busy': '正在整理摘要，稍後再改',
  'vol.milestones': '里程碑與伏筆',
  'vol.context': '劇情脈絡',
  'vol.empty': '原文還不到 {low} tokens，還沒有分卷。',
  'vol.inactive': '這局不是用本插件寫的，沒有分卷。',
  'vol.newer': '前情摘要來自較新版的本插件，這一版不讀，請更新插件。',
  'vol.stopped': '摘要連續 {n} 輪失敗，已停止自動重試，原文窗口暫時加長（最多到上限的 1.375 倍）。最後一次：{message}',
  'vol.failed': '上一次摘要失敗（連續 {n} 次），下一輪結算完會再試：{message}',
  'vol.dropped': '原文窗口超過上限：第 {from}～{to} 輪沒有摘要，已不在提示詞裡。',
  'vol.retry': '重新生成摘要',
  'vol.job.cut': '正在壓縮第 {no} 卷…',
  'vol.job.merge': '正在整理《前情總覽》…',
  'vol.job.regenerate': '正在重新生成第 {no} 卷…',
  'vol.total': '摘要總量：{tokens} / {max} tokens · {n} / {maxVolumes} 卷',
  'vol.regen.menu': '重新生成最新一卷',
  'vol.regen.title': '重新生成第 {no} 卷摘要？',
  'vol.regen.body': '會呼叫摘要模型（花額度），並蓋掉這一卷的手動修改。',
  'vol.regen.go': '重新生成',
  'vol.divider': '── 第 {no} 卷結束 · 第 {from}～{to} 輪 ──',
  'vol.dividerSummary': '摘要',
  'vol.openInPanel': '在面板中查看',

  // 設定分頁（B2～B4，介面 §8.2、§8.3.3）
  'plugin.summary': '依卡片聲明在寫正文前完成判定，再交給寫作模型。',
  'panel.tab.template': '模板',
  'tpl.request': '請求',
  'tpl.view': '檢視',
  'tpl.full': '完整',
  'tpl.tree': '結構',
  'tpl.copyAll': '複製全部',
  'tpl.writer': '寫作',
  'tpl.judge': '判定',
  'tpl.polish': '潤飾',
  'tpl.summary': '分卷摘要',
  'tpl.intro': '這一局目前生效的模板；〔 〕是每輪才填入的資料。',
  'tpl.introPassthrough': '這一局目前是直通，寫作照直通的樣子組；〔 〕是每輪才填入的資料。',
  'tpl.from': '來自 {layer} · 改',
  'panel.tab.game': '本局',
  'panel.tab.card': '卡片',
  'panel.tab.plugin': '插件',
  'set.title.game': '本局設定',
  'set.title.card': '卡片設定',
  'set.title.user': '插件設定',
  'set.intro.game': '只影響這一局，優先於卡片和插件設定。',
  'set.intro.card': '寫進卡庫裡這張卡的工作版，用這張卡的每一局都會用到（本局有設定的除外）。',
  'set.intro.user': '所有遊戲的預設值；卡片和本局有設定時以它們為準。',
  'set.outside': '進入一局遊戲後才能設定這一層。',
  'set.search': '搜尋設定',
  'set.mine': '只看這一層設過的',
  'set.mineEmpty': '這一層還沒有設定任何項目，全部跟隨下一層',
  'set.searchEmpty': '沒有符合的設定。',
  'set.from': '來自 {layer}',
  'set.overridden': '{layer}已改成{value}，這裡的值在這局不生效。',
  'set.goto': '前往{layer}',
  'set.clear': '清除這一層',
  'set.count': '{layer}設了 {n} 項',
  'set.advanced': '進階',
  'set.saved': '已儲存',
  'set.busy': '這一輪正在生成，修改從下一輪開始生效',
  'set.readOnly': '設定資料讀取有問題，暫時不能修改；用的是內建值。',
  'set.cardChanged': '卡片剛被改過',
  'set.reload': '重新讀取',
  'set.on': '開',
  'set.off': '關',
  'set.minus': '減少',
  'set.plus': '增加',
  'set.range': '範圍 {min}～{max}',
  'set.language.auto': '自動',
  'set.language.hant': '繁體',
  'set.language.hans': '简体',
  'set.chars': '約 {n} 字',
  'set.cache.system': '改這裡會讓 system 的快取失效',
  'set.cache.lead': '改這裡會讓 ①② 和之後的快取失效',
  'set.cache.prologue': '改這裡會讓前情和之後的快取失效',
  'set.model.followBackground': '跟隨後台模型',
  'set.model.followForeground': '跟隨前台模型',
  'set.model.current': '（目前：{model}）',
  'set.model.missing': '已不在清單中',
  'set.model.outside': '進入遊戲後才能選模型',
  'set.effort.label': '{name}的推理強度',
  'set.effort.default': '模型預設',
  'set.effort.follow': '跟著上面的模型',
  'set.effort.recommended': '推薦',
  'set.effort.none': '這個模型不能調推理強度',
  'set.effort.unavailable': '這個 DSH 版本沒提供推理強度清單',
  'set.effort.error': '讀取推理強度失敗：{message}',
  'set.preset.none': '這局沒有綁定酒館預設',
  'set.preset.bound': '預設條目　綁定的預設：「{name}」。開關只影響本插件的寫作請求，不改預設本身。',
  'set.preset.ejs': '已略過：含 EJS',
  'set.preset.volatile': '內容每輪會變，每輪都會打斷快取',
  'set.sections.none': '上面是一直列出的已知插件；其他插件還沒偵測到（重啟後要先玩一輪才列得出來）。',
  'set.sections.found': '上面是一直列出的已知插件；另外偵測到 {n} 個插件有段落。',
  'set.sections.writer': '寫作',
  'set.sections.polish': '潤飾',
  'set.sections.judge': '判定',
  'set.sections.follow': '跟隨',
  'set.sections.allow': '放行',
  'set.sections.block': '屏蔽',
  'set.sections.placement': '放在',
  'set.sections.external': '外部段落區',
  'set.sections.preset': '預設區',
  'set.sections.playerBlock': '你屏蔽了「判定」，作者的材料{names}用到它，用到這些材料的題目會少一份材料',
  'set.limits.warning': '調高會讓一輪更久、更花額度，大綱也可能長到寫不完；調低可能讓原本正常的卡出錯。作者在調高的設定下寫的卡，分享後在預設設定下可能跑不動。',
  'set.limits.adjusted': '已調整',
  'set.history.order': '三個數字要符合：保留原文 < 防抖下限 < 強制上限。',
  'set.card.noDeclaration': '這張卡沒有裁定聲明，卡片層的設定要寫在聲明裡；可以先在上面建立規則。',
  'set.card.notLibrary': '讀不到卡庫裡這張卡（可能已刪除），卡片設定暫時不能修改。',
  'set.card.unused': '卡片的聲明有錯，這一局沒有採用卡片設定；修好聲明後才會生效。',
  'set.card.write': '卡片設定寫回卡庫的工作版，用這張卡的其他局下一輪也會用到。',
  'set.rules.gameTitle': '本局規則',
  'set.rules.cardTitle': '卡片規則',
  'set.rules.copyInUse': '這一局用的是本局副本，卡片規則的改動不會影響這一局。',
  'set.rules.noDeclaration': '沒有聲明',
  'set.rules.ok': '規則有效',
  'set.rules.errors': '{n} 個錯誤',
  'set.rules.warnings': ' · {n} 個警告',
  'set.rules.more': '另外還有 {n} 項沒列出',
  'set.copy.followCard': '跟著卡片。',
  'set.copy.hint': '改寫本局規則會複製卡片目前的規則給這一局用，卡片之後改版也不影響這一局。只複製規則，不複製卡片設定。',
  'set.copy.create': '改寫本局規則',
  'set.copy.created': '已建立本局副本。',
  'set.copy.noCard': '規則來源：卡片沒有聲明',
  'set.copy.source': '本局副本 · 第 {turn} 輪建立',
  'set.copy.stale': '建立副本後卡片規則改過了',
  'set.copy.rebuild': '用卡片最新版重建',
  'set.copy.rebuildTitle': '用卡片最新版重建本局副本？',
  'set.copy.rebuildBody': '目前的本局副本會被卡片最新的規則取代，從下一輪開始生效。',
  'set.copy.rebuilt': '已用卡片最新版重建。',
  'set.copy.restore': '還原為跟著卡片',
  'set.copy.restoreTitle': '刪除本局副本？',
  'set.copy.restoreBody': '這一局之後改回跟隨卡片的規則，本局副本會刪掉，不能復原。',
  'set.copy.restored': '已還原為跟著卡片。',
  'set.copy.json': '複製 JSON',
  'set.copy.copied': '已複製到剪貼簿。',
  'diag.copy': '複製診斷資訊',
  'diag.copied': '已複製診斷資訊（插件與宿主接口版本、這局最近 200 筆事件；不含正文、提示詞、玩家輸入）。回報問題時貼給作者即可。',
  'set.copy.noClipboard': '這個瀏覽器不能寫入剪貼簿。',
  'set.passthrough': '直通模式（這局暫停裁定）',
  'set.defaults.unavailable': '無法使用：{reason}',
  'set.defaults.regexOn': '宿主正則開啟。',
  'set.defaults.regexOff': '宿主正則關閉。',
  'set.defaults.title': '正文由誰寫',
  'set.defaults.plugin': '本插件',
  'set.defaults.native': '酒館原生',
  'set.defaults.note': '選「本插件」時，先依卡片聲明裁定，再寫正文；卡片沒有聲明時直接寫。',

  // 共用
  'rules.status.ok': '有效',
  'rules.status.warn': '有警告',
  'rules.status.error': '有錯誤',
  'rules.status.errorHint': '本卡暫時以直通模式運作',
  'rules.status.warnCount': '{n} 個警告',
  'rules.counts': '{stages} 個階段 · {materials} 份材料 · 潤飾{polish}',
  'rules.polishOn': '開',
  'rules.polishOff': '關',
  'rules.estimate': '預估每輪至少 {n} 次模糊呼叫，最慢約 {s} 秒',
  'rules.estimateNone': '沒有模糊階段，不呼叫判定模型',
  'rules.type.fuzzy': '模糊',
  'rules.type.program': '程序',
  'rules.type.unknown': '類型不明',
  'rules.count.fuzzy': '{n} 題',
  'rules.count.program': '{n} 步',
  'rules.when': '有條件',
  'rules.outline': '大綱：{outline} · 分卷斷點：{breakWhen}',
  'rules.outline.builtin': '預設模板',
  'rules.outline.custom': '自訂模板',
  'rules.noStages': '還沒有任何階段',
  'rules.busy': '這一輪正在生成，修改從下一輪開始生效。',
  'rules.edit.card': '編輯卡片規則',
  'rules.edit.game': '編輯本局規則',
  'rules.tryrun': '試跑',
  'rules.json': '複製 JSON',
  'rules.delete': '刪除卡片規則',
  'rules.deleteTitle': '刪除這張卡的裁定規則？',
  'rules.deleteBody': '卡片頁下面的設定也會一起刪掉。這張卡之後改走直通；可以用酒館的「恢復人物卡」還原成匯入時的版本。',
  'rules.deleted': '已刪除卡片規則，之後改走直通。',
  'rules.create': '建立規則',
  'rules.createGame': '建立本局規則',
  'rules.createGameHint': '只用在這一局，不改卡片',
  'rules.noDeclaration': '這張卡沒有裁定聲明，目前以直通模式運作。',
  'rules.workbenchHint': '也可以在 DSH 的卡片工作台請 Agent 幫你寫。',
  'rules.copyInUse': '這局使用本局副本，卡片規則在這局不生效，改了會影響之後開的新局。',
  'rules.gotoGame': '前往本局',
  'rules.notLibrary': '讀不到卡庫裡這張卡（可能已刪除），卡片規則暫時不能修改。',
  'rules.draft': '有未生效的草稿：{state} · {at} 存',
  'rules.draftOk': '沒有錯誤',
  'rules.draftErrors': '{n} 個錯誤',
  'rules.draftContinue': '繼續編輯',
  'rules.draftDiscard': '丟棄草稿',
  'rules.draftDiscardTitle': '丟棄草稿？',
  'rules.draftDiscardBody': '草稿裡還沒套用的修改會刪掉，不能復原。',
  'rules.openWhich': '要打開哪一份？',
  'rules.openWhichBody': '這份規則有一份還沒套用的草稿。',
  'rules.openActive': '生效中的規則',
  'rules.openDraft': '草稿',
  'rules.start.title': '從哪裡開始？',
  'rules.start.blank': '空白',
  'rules.start.blankHint': '只有基本欄位，自己從頭寫',
  'rules.start.simple': '簡單',
  'rules.start.simpleHint': '市集討價還價：兩個模糊判定＋一個程序判定',
  'rules.start.complex': '複雜',
  'rules.start.complexHint': '森林採集：各種題型、步驟、材料都用到',
  'rules.start.go': '開始編輯',
  'editor.title.card': '編輯卡片規則',
  'editor.title.game': '編輯本局規則',
  'editor.title.createCard': '建立卡片規則',
  'editor.title.createGame': '建立本局規則',
  'editor.title.draft': '（草稿）',
  'editor.state.dirty': '有未存的修改',
  'editor.state.draft': '已存草稿',
  'editor.state.applied': '已套用',
  'editor.state.same': '和生效中相同',
  'editor.format': '格式化',
  'editor.formatFail': '原文有語法錯誤，不能格式化',
  'editor.saveDraft': '存草稿',
  'editor.apply': '套用',
  'editor.applyBlocked': '先修好 {n} 個錯誤',
  'editor.tooLongDraft': '規則原文太長（超過 240 K 字元），存不下',
  'editor.tooLongApply': '規則原文太長（超過 240 K 字元），不能套用',
  'editor.applied': '已套用，從下一輪開始生效。',
  'editor.draftSaved': '已存成草稿。',
  'editor.expand': '放大',
  'editor.shrink': '還原',
  'editor.tab.source': '原文',
  'editor.tab.tree': 'JSON 樹',
  'editor.tab.errors': '錯誤',
  'editor.tab.errorsCount': '錯誤 {n}',
  'editor.tab.preview': '預覽',
  'editor.tab.tryrun': '試跑',
  'editor.status.pos': '第 {line} 行 · 第 {col} 欄',
  'editor.status.counts': '✖ {errors} 個錯誤 · ⚠ {warnings} 個警告',
  'editor.status.checking': '檢查中…',
  'editor.status.done': '檢查完畢',
  'editor.copyNote': '這局用本局副本，這裡改的是卡片，對這局沒有影響。',
  'editor.busy': '這一輪正在生成，套用後從下一輪開始生效。',
  'editor.narrowHint': '也可以在 DSH 卡片工作台請 Agent 幫你改。',
  'editor.tree.search': '搜尋鍵或值',
  'editor.tree.stale': '原文目前有語法錯誤，下面是上一次的結果。',
  'editor.tree.empty': '原文還解析不了，沒有可以顯示的結構。',
  'editor.tree.noMatch': '找不到符合的鍵或值。',
  'editor.errors.none': '沒有錯誤也沒有警告。',
  'editor.errors.line': '第 {line} 行 ›',
  'editor.errors.root': '（最上層）',
  'editor.close': '關閉',
  'editor.closeTitle': '有還沒存的修改',
  'editor.closeBody': '關掉編輯器前要怎麼處理這些修改？',
  'editor.closeDraft': '存草稿',
  'editor.closeDiscard': '丟棄',
  'editor.conflictTitle': '卡片在編輯期間被改過了',
  'editor.conflictBody': '有人（或別的插件）改過這張卡。重新讀取會丟掉這裡的修改；也可以先存成草稿，之後再對照著改。',
  'editor.conflictReload': '重新讀取（丟掉我的修改）',
  'editor.conflictDraft': '先存成草稿',
  'editor.loadFail': '讀不到規則：{message}',
  // ---- 預覽、試跑（介面 §8.4.2、§8.4.3，M8b） ----
  'tryrun.preview.pick': '預覽',
  'tryrun.preview.material': '{from}『{name}』',
  'tryrun.preview.outline': '大綱模板',
  'tryrun.preview.outlineDefault': '大綱模板（預設）',
  'tryrun.preview.frontstage': 'frontstage {which}',
  'tryrun.preview.none': '規則裡沒有可以預覽的材料、大綱模板或 frontstage。',
  'tryrun.preview.blocked': '原文有錯誤，修好後才會更新預覽。',
  'tryrun.preview.fromTrial': '階段結果來自最近一次試跑',
  'tryrun.preview.noTrial': '還沒試跑，階段結果顯示佔位',
  'tryrun.preview.masked': '隱藏數值已遮住（插件設定可改成查看完整裁定紀錄）',
  'tryrun.preview.failed': '算不出來：{message}',
  'tryrun.preview.empty': '（空的）',
  'tryrun.state.turn': '用的狀態：第 {n} 輪的變量',
  'tryrun.state.noTurn': '用的狀態：讀不到變量',
  'tryrun.state.afterTrial': '用的狀態：試跑裁定後的變量',
  'tryrun.state.loading': '讀取本局狀態…',
  'tryrun.state.limits': '試跑時沒有這一輪召回的世界書、玩家人設和其他插件的段落',
  'tryrun.input': '玩家輸入',
  'tryrun.judge': '模糊判定',
  'tryrun.mode.manual': '手動作答',
  'tryrun.mode.model': '呼叫模型 · 花額度',
  'tryrun.polish': '也跑潤飾（花額度）',
  'tryrun.dice': '指定骰子結果（{n} 顆）',
  'tryrun.diceRandom': '空白就隨機擲',
  'tryrun.diceLoop': '迴圈裡每次都用這個值',
  'tryrun.start': '試跑',
  'tryrun.again': '再跑一次',
  'tryrun.stop': '停止',
  'tryrun.blocked': '原文有錯誤，先修好才能試跑。',
  'tryrun.costTitle': '這次試跑會呼叫模型',
  'tryrun.costBody': '呼叫模型或跑潤飾會花你的模型額度。',
  'tryrun.costNoAsk': '這次編輯期間不再詢問',
  'tryrun.starting': '試跑中…',
  'tryrun.running': '試跑中 · 階段 {index}/{count}：{id}（{type}）',
  'tryrun.paused': '試跑中 · 階段 {index}/{count}：{id}（模糊）等你作答',
  'tryrun.useDefaults': '用預設答案',
  'tryrun.continue': '繼續',
  'tryrun.answer.default': '預設：{value}',
  'tryrun.answer.empty': '（空）',
  'tryrun.answer.none': '都不是',
  'tryrun.answer.listHint': '一行一項',
  'tryrun.answer.addRow': '新增一列',
  'tryrun.answer.removeRow': '刪除這列',
  'tryrun.type.single': '單選',
  'tryrun.type.multi': '多選',
  'tryrun.type.fill': '填空',
  'tryrun.type.list': '列舉',
  'tryrun.failed': '試跑出錯：{message}',
  'tryrun.done': '試跑完成 · {seconds} 秒 · 呼叫 {calls} 次',
  'tryrun.result': '試跑結果',
  'tryrun.tab.ruling': '裁定',
  'tryrun.tab.material': '寫作材料',
  'tryrun.tab.prompt': '提示詞',
  'tryrun.noNormal': '這次裁定出錯、改成自然續寫，沒有 normal 的寫作材料。',
  'tryrun.noPrompt': '這次沒有組出請求。',
  'tryrun.promptNote': '試跑的寫作請求只帶最近 50 輪原文，沒有前情摘要、召回的世界書和其他插件的段落；正式生成時會比這裡完整。',
  'common.cancel': '取消',
  'common.save': '儲存',
  'common.more': '更多',
  'common.loading': '讀取中…',
  'common.retry': '重試',
  'common.error': '出錯了：{message}',
  'common.yes': '是',
  'common.no': '否',
}

/** 語言選項（和 lib/core/settings.js 的範圍一致）。 */
export const LANGUAGES = ['auto', 'hant', 'hans']

/** auto 時照瀏覽器語言：台灣、香港、澳門或標明繁體的用繁體，其他一律簡體。 */
export function browserScript(tag) {
  const text = String(tag || '').toLowerCase()
  if (/^zh\b.*\bhans\b/.test(text)) return 'hans'
  return /^zh\b.*\b(hant|tw|hk|mo)\b/.test(text) ? 'hant' : 'hans'
}

let setting = 'auto'
let script = null // 目前用的字體：hant／hans；第一次用到時才算
const listeners = new Set()

function resolveScript() {
  return setting === 'auto' ? browserScript(typeof navigator !== 'undefined' && navigator ? navigator.language : '') : setting
}

/** 目前畫面用繁體（hant）還是簡體（hans）。 */
export function currentScript() {
  if (!script) script = resolveScript()
  return script
}

/** 換語言設定；字體真的變了才通知畫面重畫。不認得的值當成 auto。 */
export function setLanguage(value) {
  setting = LANGUAGES.includes(value) ? value : 'auto'
  const next = resolveScript()
  const changed = next !== currentScript()
  script = next
  if (changed) for (const listener of [...listeners]) { try { listener() } catch (ignored) {} }
}

/** 訂閱語言改變；回傳取消函式。 */
export function onLanguage(listener) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

/** 插件寫死的文字（整句轉）；繁體時原樣。 */
export function ownText(text) {
  return text && currentScript() === 'hans' ? toHans(text) : text
}

/** 後端訊息（作者寫的名字、路徑不轉）；繁體時原樣。 */
export function messageText(text) {
  return text && currentScript() === 'hans' ? messageToHans(text) : text
}

/** 取一段介面文字；{名稱} 換成 vars 裡的值。找不到時回傳鍵本身（方便發現漏字）。 */
export function t(key, vars) {
  const table = currentScript() === 'hans' ? STRINGS_HANS : STRINGS
  const text = Object.prototype.hasOwnProperty.call(table, key) ? table[key] : key
  if (!vars) return text
  return text.replace(/\{(\w+)\}/g, (all, name) => (Object.prototype.hasOwnProperty.call(vars, name) ? String(vars[name]) : all))
}

/** 數字加千分位（介面 §2.6）。 */
export function num(value) {
  const n = Number(value)
  if (!Number.isFinite(n)) return String(value)
  return n.toLocaleString('en-US')
}

/** 快取說明：「」裡是段落的名稱（插件自己的），也要轉；名稱裡的預設條目名、外部段落標題照樣不動。 */
export function cacheText(text) {
  const match = /^快取斷在「(.*)」（(新增|少了|內容不同)/.exec(text || '')
  if (!match) return messageText(text)
  const from = '快取斷在「'.length
  return messageText('快取斷在') + '「' + messageText(match[1]) + '」' + messageText(text.slice(from + match[1].length + 1))
}
