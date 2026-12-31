// 裁定紀錄（設計.md §7.2、架構.md §4.3）與裁定日誌（設計.md §7.3）的純邏輯。
// 紀錄存時間線（saveTurnData），分精簡版和詳細版；日誌存本局資料，只留還沒寫回的輪。

import { jsonBytes, hashText } from './hash.js'
import { stamp, upgrade } from './versions.js'
import { STORAGE_LIMITS } from './limits.js'

export const DETAILED_TURNS = 100
export const JOURNAL_FIELD = 'journal'
export const REJUDGE_FIELD = 'rejudge'
export const FORCE_FIELD = 'forceRejudge'
export const LAST_RECORD_FIELD = 'lastRecord'
export const UNDONE_FIELD = 'journalUndone'
export const SUSPECT_FIELD = 'journalSuspects'
const LAST_RECORD_MAX = 20000
const REJUDGE_KEEP = 20
const QUESTION_MAX = 4000

function clone(value) {
  return value === null || value === undefined || typeof value !== 'object' ? value ?? null : JSON.parse(JSON.stringify(value))
}

/** 判斷的附加資訊只留 usedDefault（精簡版）；each 判斷是一張以鍵為索引的表。 */
function leanMeta(meta, keepReason) {
  if (!meta || typeof meta !== 'object') return meta ?? null
  const one = item => (item && typeof item === 'object'
    ? (keepReason ? { usedDefault: !!item.usedDefault, reason: item.reason ?? null } : { usedDefault: !!item.usedDefault })
    : null)
  const out = {}
  for (const [id, value] of Object.entries(meta)) {
    if (!value || typeof value !== 'object') { out[id] = value ?? null; continue }
    out[id] = Object.prototype.hasOwnProperty.call(value, 'usedDefault')
      ? one(value)
      : Object.fromEntries(Object.entries(value).map(([key, item]) => [key, one(item)]))
  }
  return out
}

function stagesOf(stages, keepReason, keepOrigins = keepReason) {
  const out = {}
  for (const [id, stage] of Object.entries(stages || {})) {
    out[id] = { type: stage.type, results: clone(stage.results) }
    if (stage.meta) out[id].meta = leanMeta(stage.meta, keepReason)
    // 清單項目、選項在 MVU 的出處：沿用裁定時 keyOf、pathOf 要用；舊輪瘦身後不留
    if (keepOrigins && stage.origins) out[id].origins = clone(stage.origins)
    if (keepOrigins && stage.trackers) out[id].trackers = clone(stage.trackers)
    if (keepOrigins && stage.optionPaths) out[id].optionPaths = clone(stage.optionPaths)
  }
  return out
}

/** 規則雜湊：生效的聲明整份。 */
export function ruleHashOf(declaration) {
  return hashText(JSON.stringify(declaration === undefined ? null : declaration))
}

/**
 * 組一筆詳細版裁定紀錄。
 * input：{ turn, reason, ruling, outline, rejudge, ruleHash, inputHash, ops, deferred: [輪號], frontstage: [材料名], sections: [插件段落標題], savedAt }
 */
export function buildRecord({ turn, reason, ruling, outline, rejudge = 0, ruleHash, inputHash, ops = [], deferred = [], frontstage = null, sections = [], savedAt = null }) {
  const base = { turn, kind: ruling.kind, detail: true, reason: reason || null, rejudge, ruleHash: ruleHash || null, inputHash: inputHash || null, savedAt, deferred: deferred.slice(), calls: ruling.calls || 0, rolls: clone(ruling.rolls || []), order: clone(ruling.order || []), ms: Number.isFinite(ruling.ms) ? ruling.ms : null }
  if (ruling.kind === 'fallback') {
    return stamp('turnRecord', { ...base, error: ruling.error ? { code: ruling.error.code, message: String(ruling.error.message || '').slice(0, 500), stage: ruling.error.stage || null } : null, notes: (ruling.notes || []).slice(0, 40) })
  }
  const questions = []
  for (const stage of (ruling.dev && ruling.dev.stages) || []) {
    if (stage.type !== 'fuzzy') continue
    for (const batch of stage.batches || []) questions.push({ stage: stage.id, no: batch.no, qids: batch.qids, model: batch.model, prompt: String(batch.user || '').slice(0, QUESTION_MAX) })
  }
  return stamp('turnRecord', {
    ...base,
    stages: stagesOf(ruling.stages, true),
    events: clone(ruling.events || []),
    changes: (ruling.changes || []).map(change => ({ stage: change.stage, op: change.op, path: change.path, before: clone(change.before), after: clone(change.after) })),
    ops: clone(ops),
    stopped: ruling.stopped ?? null,
    breakWhen: ruling.breakWhen ?? null,
    outline: outline || null,
    suggestion: ruling.suggestion || null,
    notes: (ruling.notes || []).slice(0, 40),
    frontstage: frontstage ? frontstage.slice() : null,
    sections: sections.slice(),
    questions,
  })
}

/** 詳細版 → 精簡版：拿掉理由、題目原文、大綱、寫作建議、提醒、材料清單、抽選的候選（架構 §4.3）。 */
export function slimRecord(record, { keepOrigins = false } = {}) {
  if (!record || record.detail === false) return record
  const out = { ...record, detail: false }
  for (const key of ['outline', 'suggestion', 'notes', 'frontstage', 'sections', 'questions', 'changes']) delete out[key]
  if (out.stages) out.stages = stagesOf(out.stages, false, keepOrigins)
  if (Array.isArray(out.order)) out.order = out.order.map(({ trace, ...rest }) => rest)
  if (Array.isArray(out.rolls)) out.rolls = out.rolls.map(({ candidates, ...roll }) => roll)
  return out
}

/** 超過單筆上限時依序拿掉長的部分（架構 §4.3：60,000 位元組）。 */
export function fitRecord(record, maxBytes = STORAGE_LIMITS.recordBytes) {
  if (jsonBytes(record) <= maxBytes) return record
  // 抽選的候選清單只供查看，先丟
  let out = { ...record, rolls: (record.rolls || []).map(({ candidates, ...roll }) => roll) }
  if (jsonBytes(out) <= maxBytes) return out
  out = { ...out, questions: (record.questions || []).map(item => ({ ...item, prompt: item.prompt.slice(0, 500) })) }
  if (jsonBytes(out) <= maxBytes) return out
  out = { ...out, questions: [], changes: [], order: (out.order || []).map(({ trace, ...rest }) => rest) }
  if (jsonBytes(out) <= maxBytes) return out
  out = slimRecord(out, { keepOrigins: true })
  if (jsonBytes(out) <= maxBytes) return out
  out = { ...out, stages: stagesOf(out.stages, false) }
  if (jsonBytes(out) <= maxBytes) return out
  // 擲骰、抽選明細拿掉後，暗骰、暗抽的名字要留著，遮蔽才知道哪些結果不能給玩家看（core/view.js 的 maskRecord）
  const secretNames = [...(out.secretNames || [])]
  for (const roll of out.rolls || []) {
    if (roll.secret && !secretNames.some(item => item.stage === roll.stage && item.name === roll.name)) secretNames.push({ stage: roll.stage, name: roll.name })
  }
  return { ...out, events: [], rolls: [], ...(secretNames.length ? { secretNames } : {}), truncated: true }
}

/** 讀時間線上的紀錄：升級到目前版本。較新版的回傳 null（只讀不寫；讀不懂就當沒有）。 */
export function readRecord(raw) {
  if (!raw || typeof raw !== 'object') return null
  const { data, readOnly } = upgrade('turnRecord', raw)
  return readOnly ? null : data
}

/** 上一輪紀錄 → prev（規格 §3.4）：各階段的結果與 usedDefault。fallback 輪、沒有紀錄是 null。 */
export function prevFromRecord(record) {
  if (!record || record.kind !== 'normal' || !record.stages) return null
  const results = {}
  const meta = {}
  for (const [id, stage] of Object.entries(record.stages)) {
    results[id] = clone(stage.results)
    if (stage.meta) meta[id] = leanMeta(stage.meta, false)
  }
  return { results, meta }
}

// ---------- 裁定日誌 ----------

/** 從本局資料讀日誌：{ entries: [...] }，依輪號排序。 */
export function readJournal(gameData) {
  const raw = gameData && gameData[JOURNAL_FIELD]
  const entries = raw && Array.isArray(raw.entries) ? raw.entries.filter(entry => entry && Number.isInteger(entry.turn)) : []
  return { entries: entries.slice().sort((a, b) => a.turn - b.turn) }
}

/** 寫一筆日誌（同輪取代）；比它早的輪瘦身成只留寫回清單、正文雜湊和精簡紀錄（設計 §7.3「舊輪瘦身」）。
 *  比它晚的輪一起清掉：正在寫這一輪，後面的正文都已經不在了（重新生成失敗後舊正文撤下，輪號又跳過號），留著會擋住正文雜湊認領。 */
export function putEntry(journal, entry) {
  const entries = journal.entries.filter(item => item.turn < entry.turn).map(slimEntry)
  entries.push(entry)
  entries.sort((a, b) => a.turn - b.turn)
  return { entries }
}

function slimEntry(entry) {
  if (!entry.reuse && !entry.guard && !entry.ownership && !(entry.record && entry.record.detail)) return entry
  const out = { ...entry }
  delete out.reuse
  delete out.guard
  delete out.ownership
  if (out.record) out.record = slimRecord(out.record)
  return out
}

/** 刪掉某些輪。 */
export function dropEntries(journal, turns) {
  const set = new Set(turns)
  return { entries: journal.entries.filter(entry => !set.has(entry.turn)) }
}

/** 回退：比 turn 新的輪一起清掉（turn 是回退之後剩下的最新一輪的存檔輪號；日誌有記存檔輪號的用它比，舊的用劇情輪號）。 */
export function dropAfter(journal, turn) {
  return { entries: journal.entries.filter(entry => (Number.isInteger(entry.hostTurn) ? entry.hostTurn : entry.turn) <= turn) }
}

// 順延補上的輪留最近幾次補寫的，讓重新生成、回退後重寫還補得回來。照次數算，不照輪號差：回退過輪號會跳
const KEEP_CARRIED = 10
// 這些只是備用，合計最多這麼大，從最舊的丟；最近一次補寫的一定留
const CARRIED_MAX = 48 * 1024

/**
 * 順延補寫的候選（設計 §7.3 規則 1、4）：輪號比本輪小的，由小到大。
 * - written：還沒寫回的。
 * - carried：已經在第 carriedIn 輪補上的。本輪不晚於那一輪時（重新生成、回退後重寫），拿到的變量還沒有它，要再補；
 *   valid 說某一筆是不是還有效：重寫的那一輪又沒寫回時（written、有效、deferred 列了它），之後的輪也要再補。
 */
export function deferredCandidates(journal, turn, valid = () => true) {
  const earlier = journal.entries.filter(entry => entry.turn < turn)
  const again = new Set(earlier.filter(entry => entry.state === 'written' && valid(entry)).flatMap(entry => entry.deferred || []))
  return earlier.filter(entry => entry.state === 'written' || (entry.state === 'carried' && (turn <= entry.carriedIn || again.has(entry.turn))))
}

/**
 * 第 turn 輪結算完：本輪的日誌刪掉；順延補上的（turns）改標成 carried，只留寫回需要的；太舊的 carried 和舊版的 applied 清掉。
 * 沒有變化的順延輪也留著：重新生成時要對得上「補了哪幾輪」，才能沿用裁定。carriedHash 是補上它的那一輪的正文雜湊。
 */
export function settleEntries(journal, turn, turns, carriedHash = null) {
  const entries = []
  for (const entry of journal.entries) {
    if (entry.turn === turn || entry.state === 'applied') continue
    if (turns.includes(entry.turn)) {
      const { hostTurn, bodyHash, ops, landed } = entry
      entries.push({ turn: entry.turn, hostTurn, state: 'carried', carriedIn: turn, carriedHash, bodyHash, ops: ops || [], landed })
    } else entries.push(entry)
  }
  const carried = entries.filter(entry => entry.state === 'carried')
  const recent = []
  let bytes = 0
  for (const at of [...new Set(carried.map(entry => entry.carriedIn))].sort((a, b) => b - a).slice(0, KEEP_CARRIED)) {
    bytes += jsonBytes(carried.filter(entry => entry.carriedIn === at))
    if (recent.length && bytes > CARRIED_MAX) break
    recent.push(at)
  }
  return { entries: entries.filter(entry => entry.state !== 'carried' || recent.includes(entry.carriedIn)) }
}

/** 本局資料存不下時先丟撤銷回退用的那一份；沒有可丟的回傳 null。 */
export function withoutUndone(gameData) {
  return gameData && gameData[UNDONE_FIELD] ? withJournal(gameData, readJournal(gameData)) : null
}

/** 還是存不下時，把備用的 carried 全部丟掉；沒有可丟的回傳 null。 */
export function withoutCarried(gameData) {
  const journal = readJournal(gameData)
  const entries = journal.entries.filter(entry => entry.state !== 'carried')
  return entries.length < journal.entries.length ? withJournal(gameData, { entries }) : null
}

/**
 * 重寫的那一輪（entry，written）作廢時，它要再補的輪有哪些可能跟著沒補上（設計 §7.3 規則 4）：
 * 歷史裡已經沒有當初補上它們的那份正文（hashes 是歷史裡正文的雜湊），就分不出存檔裡有沒有，只提醒、不補。
 */
export function doubtfulCarried(journal, entry, hashes) {
  if (entry.state !== 'written') return []
  return journal.entries.filter(item => item.state === 'carried' && (entry.deferred || []).includes(item.turn) && !hashes.includes(item.carriedHash)).map(item => item.turn)
}

/** 日誌寫回本局資料（不改其他欄位）。日誌一有變動，就不可能再撤銷之前的回退：另存的那一份一起丟掉。 */
export function withJournal(gameData, journal) {
  const next = { ...(gameData || {}), [JOURNAL_FIELD]: { entries: journal.entries } }
  delete next[UNDONE_FIELD]
  return next
}

// carried 裡，當初補上它的那一輪（carriedIn）不在了：變量又沒有它了，改回 written，之後的輪再補
function uncarry(entry) {
  const { carriedIn, carriedHash, ...rest } = entry
  return { ...rest, state: 'written' }
}

/**
 * 回退：比 turn 新的輪從日誌清掉，在那些輪補上的（carried）改回 written；原本整份另存給撤銷回退用（只留最近一次回退的）。
 * turn 是回退之後剩下的最新一輪的存檔輪號。沒有變動回傳 undefined。
 */
export function rollbackJournal(gameData, turn) {
  const journal = readJournal(gameData)
  const entries = dropAfter(journal, turn).entries.map(entry => (entry.state === 'carried' && entry.carriedIn > turn ? uncarry(entry) : entry))
  if (entries.length === journal.entries.length && entries.every((entry, index) => entry === journal.entries[index])) {
    return gameData && gameData[UNDONE_FIELD] ? withJournal(gameData, journal) : undefined
  }
  return { ...withJournal(gameData, { entries }), [UNDONE_FIELD]: { entries: journal.entries } }
}

/** 撤銷回退：日誌換回最近一次回退之前的樣子。沒有可放的回傳 undefined。 */
export function undoRollbackJournal(gameData) {
  const saved = gameData && gameData[UNDONE_FIELD]
  if (!saved || !Array.isArray(saved.entries)) return undefined
  return withJournal(gameData, readJournal({ [JOURNAL_FIELD]: saved }))
}

/**
 * 存檔第 turn 輪換成別人寫的正文（改用酒館原生重新生成）：它原本的日誌作廢；
 * 當初在這一輪補上的（carried）跟著舊正文不見了，改回 written，之後的輪再補。
 * 日誌記的是劇情輪號，存檔輪號可能比較大：落在上一則正文（before，存檔輪號）和 turn 之間的就是這一輪。沒有變動回傳 undefined。
 */
export function replacedByOthers(gameData, turn, before = turn - 1) {
  const here = at => at > before && at <= turn
  const journal = readJournal(gameData)
  if (!journal.entries.some(entry => here(entry.turn) || (entry.state === 'carried' && here(entry.carriedIn)))) return undefined
  return withJournal(gameData, { entries: journal.entries.filter(entry => !here(entry.turn)).map(entry => (entry.state === 'carried' && here(entry.carriedIn) ? uncarry(entry) : entry)) })
}

/** 重新生成過、但看不出是本插件寫的輪（存檔輪號），還沒處理完的。存著是因為重啟後宿主會接著結算。 */
export function readSuspects(gameData) {
  const raw = gameData && gameData[SUSPECT_FIELD]
  return Array.isArray(raw) ? raw.filter(Number.isInteger) : []
}
export function withSuspects(gameData, turns) {
  const next = { ...(gameData || {}) }
  delete next[SUSPECT_FIELD]
  if (turns.length) next[SUSPECT_FIELD] = turns.slice(-10)
  return next
}

/**
 * 日誌還寫著 written、時間線上卻已有同一份裁定結算過的紀錄：變量其實寫回了，只是日誌沒清成（存檔失敗、剛好關掉）。
 * record 是那一輪目前正文版本上的紀錄（正文被編輯時會搬過去）。確定的憑據是 savedAt；bodyOk 是正文雜湊對得上。
 * 回傳 null，或 { deferredTo, hashes }：deferredTo 是在存檔哪一輪補上的（自己寫回的是 null），hashes 是補上它的那份正文的雜湊。
 */
export function alreadySettled(entry, record, bodyOk = true) {
  if (entry.state !== 'written' || !record || !record.settle) return null
  if (entry.record ? (entry.record.savedAt ?? null) !== (record.savedAt ?? null) : !bodyOk) return null
  const { deferredTo, deferredHashes } = record.settle
  return Number.isInteger(deferredTo) ? { deferredTo, hashes: Array.isArray(deferredHashes) ? deferredHashes : [] } : { deferredTo: null, hashes: [] }
}

// ---------- 最新一輪紀錄的備份（設計 §7.2「正文被編輯」） ----------

/** 備份：{ turn（存檔輪號）, textVersion, record }；紀錄超過 20,000 位元組時存精簡版，替本局資料留空間。null 表示刪掉。 */
export function withLastRecord(gameData, entry) {
  const next = { ...(gameData || {}) }
  delete next[LAST_RECORD_FIELD]
  if (entry) next[LAST_RECORD_FIELD] = { turn: entry.turn, textVersion: entry.textVersion, record: jsonBytes(entry.record) > LAST_RECORD_MAX ? slimRecord(entry.record) : entry.record }
  return next
}

export function readLastRecord(gameData) {
  const raw = gameData && gameData[LAST_RECORD_FIELD]
  const record = raw && Number.isInteger(raw.turn) && typeof raw.textVersion === 'string' ? readRecord(raw.record) : null
  return record ? { turn: raw.turn, textVersion: raw.textVersion, record } : null
}

// ---------- 重算序號、forceRejudge（設計 §3.3） ----------

export function rejudgeOf(gameData, turn) {
  const table = gameData && gameData[REJUDGE_FIELD]
  const value = table && table[String(turn)]
  return Number.isInteger(value) && value > 0 ? value : 0
}

/** 本輪重算序號加一，只留最近 20 輪。 */
export function bumpRejudge(gameData, turn) {
  const table = { ...((gameData && gameData[REJUDGE_FIELD]) || {}) }
  table[String(turn)] = rejudgeOf(gameData, turn) + 1
  const keys = Object.keys(table).map(Number).filter(Number.isInteger).sort((a, b) => b - a)
  for (const key of keys.slice(REJUDGE_KEEP)) delete table[String(key)]
  return { ...(gameData || {}), [REJUDGE_FIELD]: table }
}

export function withForce(gameData, turn) {
  return { ...(gameData || {}), [FORCE_FIELD]: { turn } }
}

/** forceRejudge 標記是不是綁這一輪。 */
export function forceFor(gameData, turn) {
  const mark = gameData && gameData[FORCE_FIELD]
  return Boolean(mark && mark.turn === turn)
}

export function withoutForce(gameData) {
  const out = { ...(gameData || {}) }
  delete out[FORCE_FIELD]
  return out
}
