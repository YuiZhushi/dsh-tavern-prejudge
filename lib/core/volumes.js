// 分卷摘要（設計.md §8）：完整原文窗口（L1）＋分卷摘要（L3）。純函式，不碰宿主。
//
// 「層」：歷史以「assistant＋user」一層一層算。第 k 層＝第 k 則正文（第 1 層是開場白）＋緊接的下一則玩家輸入。
// 一卷涵蓋連續的幾層，所以被壓縮的範圍以玩家輸入結束，留下的窗口一定從 assistant 開始（§6.2）。
// 卷記「已壓到第幾輪」（coveredTo，存檔輪號）：寫作器拿掉輪號 ≤ coveredTo 的正文和它後面的玩家輸入，背景切卷從 coveredTo＋1 讀起。
// 用輪號對齊、不用層數，宿主的歷史少了哪一則也不會錯位。
//
// story-volumes 的值（存進 publishOutput，§8.4）：
//   { v, coveredTo, nextNo, overview: Volume|null, volumes: [Volume] }
//   Volume：{ no, from, to, layers, tokens, text, edited, cutTurn, model }
//     no      卷號（一直往上加，歸併後不重排）；總覽沒有卷號
//     from/to 涵蓋的存檔輪號；layers 這一卷有幾層；cutTurn 在哪一輪切出來（A4 分隔線畫在那一輪下方）

export const VOLUMES_VERSION = 1
export const OUTPUT_NAME = 'story-volumes'
/** 宿主存檔用 UTF-8 位元組檢查 64 KB；我們留餘裕，超過 60,000 位元組就先歸併（§8.4）。 */
export const MAX_BYTES = 60000
/** 摘要失敗期間窗口最多放寬到「上限 × 1.375」（預設 40K → 55K，§8.3）。 */
export const HARD_CAP_RATIO = 1.375
/** 連續失敗幾輪後停止自動重試（§8.3）。 */
export const MAX_FAILURES = 3

const CJK = /[\u2E80-\u9FFF\uAC00-\uD7AF\uF900-\uFAFF\uFE30-\uFE4F\uFF00-\uFFEF\u3000-\u303F]/u

/**
 * token 估算（§8.1，2026-12-20 定）：中日韓文字（含全形標點）1 字算 1 token，其他字元每 3.5 個算 1 token，四捨五入。
 * 只用來判斷切卷和顯示，不求和供應商一致。
 */
export function estimateTokens(text) {
  if (typeof text !== 'string' || !text) return 0
  let cjk = 0
  let other = 0
  for (const char of text) {
    if (CJK.test(char)) cjk++
    else if (!/\s/.test(char)) other++
  }
  return Math.round(cjk + other / 3.5)
}

export function byteLength(value) {
  return new TextEncoder().encode(JSON.stringify(value)).length
}

export function emptyVolumes() {
  return { v: VOLUMES_VERSION, coveredTo: 0, nextNo: 1, overview: null, volumes: [] }
}

/** 讀到的 story-volumes 整理成固定的樣子；認不得的當作沒有。 */
export function normalizeVolumes(value) {
  if (!value || typeof value !== 'object' || !Array.isArray(value.volumes)) return emptyVolumes()
  if (Number.isInteger(value.v) && value.v > VOLUMES_VERSION) return { ...emptyVolumes(), newer: true }
  const volume = item => item && typeof item.text === 'string' ? {
    no: Number.isInteger(item.no) ? item.no : null,
    from: Number.isInteger(item.from) ? item.from : null,
    to: Number.isInteger(item.to) ? item.to : null,
    layers: Number.isInteger(item.layers) && item.layers > 0 ? item.layers : 0,
    tokens: estimateTokens(item.text),
    text: item.text,
    edited: item.edited === true,
    cutTurn: Number.isInteger(item.cutTurn) ? item.cutTurn : null,
    model: typeof item.model === 'string' ? item.model : null,
  } : null
  const volumes = value.volumes.map(volume).filter(Boolean)
  const overview = volume(value.overview)
  const lastTo = Math.max(0, ...[overview, ...volumes].filter(Boolean).map(item => item.to || 0))
  const coveredTo = Number.isInteger(value.coveredTo) ? value.coveredTo : lastTo
  const nextNo = Number.isInteger(value.nextNo) ? value.nextNo : Math.max(0, ...volumes.map(item => item.no || 0)) + 1
  return { v: VOLUMES_VERSION, coveredTo, nextNo, overview, volumes }
}

/** 摘要總量（總覽＋各卷）。 */
export function summaryTokens(state) {
  return (state.overview ? state.overview.tokens : 0) + state.volumes.reduce((sum, item) => sum + item.tokens, 0)
}

/**
 * getHistory 的輪次 [{ turn, input, text }]（存檔輪號，第 1 輪是開場白）→ 層。
 * 第 k 層＝第 k 輪的正文＋第 k+1 輪的玩家輸入；最後一層只有正文。
 */
export function layersOf(turns) {
  const list = (Array.isArray(turns) ? turns : []).filter(item => item && Number.isInteger(item.turn) && typeof item.text === 'string')
  return list.map((item, index) => {
    const next = list[index + 1]
    const input = next && typeof next.input === 'string' ? next.input : ''
    return { turn: item.turn, text: item.text, input, tokens: estimateTokens(item.text) + estimateTokens(input) }
  })
}

/** 原文窗口（還沒壓進卷的層，輪號 > coveredTo）：{ from, to, tokens, layers }。 */
export function windowOf(layers, coveredTo) {
  const rest = layers.filter(item => item.turn > coveredTo)
  return {
    from: rest.length ? rest[0].turn : null,
    to: rest.length ? rest[rest.length - 1].turn : null,
    tokens: rest.reduce((sum, item) => sum + item.tokens, 0),
    layers: rest.length,
  }
}

/**
 * 要不要切卷（§8.1）。history 是合併後的 settings.history；breakWhen 是本輪 volumes.breakWhen 的結果。
 * - 未達下限：不切；下限～上限：breakWhen 為真才切；達上限：一定切。
 * - 切多少：從最新往回留下至少 keep tokens 的層，其餘壓成一卷；至少壓一層、至少留一層。
 * layers 只要給 coveredTo 之後的（多給的會略過）。回傳 null 或 { count, layers, from, to, anchor, tokens, reason: 'break'|'force' }。
 * anchor 是卷之後第一個實際存在的輪（卷存在這一輪，設計 §8.4）：存檔輪號可能跳號，不能用 to＋1。
 */
export function planCut({ layers, coveredTo, history, breakWhen }) {
  const rest = layers.filter(item => item.turn > coveredTo)
  if (rest.length < 2) return null
  const total = rest.reduce((sum, item) => sum + item.tokens, 0)
  if (total < history.low) return null
  const forced = total >= history.high
  if (!forced && breakWhen !== true) return null
  let kept = 0
  let keepCount = 0
  for (let index = rest.length - 1; index >= 0 && kept < history.keep; index--) {
    kept += rest[index].tokens
    keepCount++
  }
  const count = Math.max(1, Math.min(rest.length - 1, rest.length - keepCount))
  const part = rest.slice(0, count)
  return { count, layers: part, from: part[0].turn, to: part[part.length - 1].turn, anchor: rest[count].turn, tokens: part.reduce((sum, item) => sum + item.tokens, 0), reason: forced ? 'force' : 'break', windowTokens: total }
}

/** 要壓成一卷的原文（給摘要模型）：每層標輪號；第 1 層是開場白。 */
export function sourceText(layers) {
  return layers.map(item => {
    const head = item.turn === 1 ? '【第 1 輪（開場白）】' : '【第 ' + item.turn + ' 輪】'
    return head + '\n' + item.text.trim() + (item.input && item.input.trim() ? '\n【玩家】' + item.input.trim() : '')
  }).join('\n\n')
}

/** 壓一卷的請求（§0.3 ④）。 */
export function volumeRequest(texts, layers, previous) {
  const before = previous ? '\n\n' + texts.summary.contextHeader + '\n' + previous : ''
  return { system: texts.summary.volume, messages: [{ role: 'user', text: texts.summary.sourceHeader + '\n' + sourceText(layers) + before }] }
}

/** 歸併（§8.2）：要不要歸併、歸併哪幾卷。卷數超過上限或總量超過上限時，把總覽＋最舊的一半（無條件進位）重壓。 */
export function planMerge(state, history) {
  const over = state.volumes.length > history.maxVolumes || summaryTokens(state) > history.summaryTotal
  if (!over || !state.volumes.length) return null
  const count = Math.max(1, Math.ceil(state.volumes.length / 2))
  return { count, volumes: state.volumes.slice(0, count) }
}

export function overviewRequest(texts, overview, volumes) {
  const parts = []
  if (overview) parts.push(texts.summary.overviewHeader + '\n' + overview.text.trim())
  for (const item of volumes) parts.push(volumeTitle(texts, item) + '\n' + item.text.trim())
  return { system: texts.summary.overview, messages: [{ role: 'user', text: parts.join('\n\n') }] }
}

export function volumeTitle(texts, item) {
  return texts.summary.volumeTitle.replace('{no}', String(item.no)).replace('{from}', String(item.from)).replace('{to}', String(item.to))
}

/** 新的一卷接在最後。 */
export function appendVolume(state, plan, text, { cutTurn, model }) {
  const next = {
    ...state,
    coveredTo: plan.to,
    nextNo: state.nextNo + 1,
    volumes: [...state.volumes, { no: state.nextNo, from: plan.from, to: plan.to, layers: plan.count, tokens: estimateTokens(text), text, edited: false, cutTurn, model: model || null }],
  }
  return next
}

/** 歸併結果：總覽換新，涵蓋範圍從原本總覽（或第一卷）開頭到最後一個被歸併的卷。 */
export function applyMerge(state, merge, text, { model }) {
  const first = state.overview || merge.volumes[0]
  const last = merge.volumes[merge.volumes.length - 1]
  const layers = (state.overview ? state.overview.layers : 0) + merge.volumes.reduce((sum, item) => sum + item.layers, 0)
  return {
    ...state,
    overview: { no: null, from: first.from, to: last.to, layers, tokens: estimateTokens(text), text, edited: false, cutTurn: null, model: model || null },
    volumes: state.volumes.slice(merge.count),
  }
}

/** 存之前的大小檢查（§8.4）：超過就截短總覽最舊的部分（開頭），截到放得下為止；還是放不下回傳 null。 */
export function fitBytes(state, max = MAX_BYTES) {
  if (byteLength(state) <= max) return { state, trimmed: 0 }
  if (!state.overview) return null
  let text = state.overview.text
  let trimmed = 0
  while (text.length > 200 && byteLength({ ...state, overview: { ...state.overview, text } }) > max) {
    const cut = Math.ceil(text.length * 0.1)
    text = text.slice(cut)
    trimmed += cut
  }
  const next = { ...state, overview: { ...state.overview, text, tokens: estimateTokens(text) } }
  return byteLength(next) <= max ? { state: next, trimmed } : null
}

/** ③ 前情的文字（§6.2）：有摘要就放總覽＋各卷，沒有就放 texts.writer.prologue。 */
export function prologueText(state, texts) {
  if (!state || (!state.overview && !state.volumes.length)) return texts.writer.prologue
  const parts = [texts.summary.prologueHeader]
  if (state.overview) parts.push(texts.summary.overviewHeader + '\n' + state.overview.text.trim())
  for (const item of state.volumes) parts.push(volumeTitle(texts, item) + '\n' + item.text.trim())
  return parts.join('\n\n')
}

/**
 * 寫作器的歷史窗口（§6.2、§8）：從第一則輪號 > coveredTo 的正文開始，前面的（含它們後面的玩家輸入）都已壓進卷。
 * history 是 materials.history（已整理成本輪之前）。
 * 回傳 { items, skipped }：skipped 是拿掉幾則；找不到這樣的正文（歷史沒有輪號，或全都壓過了）就不拿。
 */
export function windowHistory(history, coveredTo) {
  const list = Array.isArray(history) ? history : []
  if (!coveredTo) return { items: list, skipped: 0 }
  const index = list.findIndex(item => item && item.role === 'assistant' && Number.isInteger(item.turn) && item.turn > coveredTo)
  if (index <= 0) return { items: list, skipped: 0 }
  return { items: list.slice(index), skipped: index }
}

/**
 * 窗口硬上限（§8.3）：摘要一直失敗時窗口可超過上限，最多到 cap；再多就丟掉最舊的層。
 * 回傳 { items, dropped: { from, to }|null }。
 */
export function capWindow(items, cap) {
  const list = Array.isArray(items) ? items : []
  const layers = []
  for (const item of list) {
    if (item.role === 'assistant' || !layers.length) layers.push([item])
    else layers[layers.length - 1].push(item)
  }
  const tokensOf = layer => layer.reduce((sum, item) => sum + estimateTokens(item.text || ''), 0)
  let total = layers.reduce((sum, layer) => sum + tokensOf(layer), 0)
  let drop = 0
  while (total > cap && layers.length - drop > 1) {
    total -= tokensOf(layers[drop])
    drop++
  }
  if (!drop) return { items: list, dropped: null }
  const droppedTurns = layers.slice(0, drop).flat().filter(item => item.role === 'assistant').map(item => item.turn).filter(Number.isInteger)
  return { items: layers.slice(drop).flat(), dropped: droppedTurns.length ? { from: Math.min(...droppedTurns), to: Math.max(...droppedTurns) } : { from: null, to: null } }
}

/** 《前情總覽》分兩欄（§8.2）：照 texts.summary 的兩個欄名切開；切不出來時整段當「劇情脈絡」。 */
export function splitOverview(text, texts) {
  const a = texts.summary.milestonesTitle
  const b = texts.summary.contextTitle
  const source = typeof text === 'string' ? text : ''
  const ia = source.indexOf(a)
  const ib = source.indexOf(b)
  if (ia < 0 || ib < 0 || ib < ia) return { milestones: '', context: source.trim() }
  return { milestones: source.slice(ia + a.length, ib).trim(), context: source.slice(ib + b.length).trim() }
}
