// 記憶體裡的即時狀態（架構.md §5.2、§4.3）：重啟 DSH 就清空，不寫進存檔。
// - 版本表 pj-rev：哪一項資料變了就把那一項加一並推送，畫面只重查用到的那幾項。
// - 生成進度 pj-progress：階段、批次、已完成階段數、寫作預覽；本插件生成結束時推 null。
// - 最新一輪的詳情：已完成階段的中間結果（生成中給 B1）、模型原始回覆（只留最新一輪）。
// - 最近一次的請求：寫作、判定各批、潤飾的完整提示詞（B1 提示詞頁）。
// - 事後偵測（設計 §11.3）：記下本插件寫出的正文雜湊，結算時對不上就是「上一輪沒經過本插件」。

import { bodyHash } from '../core/settle.js'

export const PROGRESS_STATE = 'pj-progress'
export const REV_STATE = 'pj-rev'
export const REV_KEYS = ['card', 'game', 'user', 'records', 'volumes', 'request', 'alerts', 'status']
const OUTPUT_KEEP = 5

/** diag：診斷資訊（diag.js）；沒給就不記。 */
export function createLive(host, { diag = null } = {}) {
  const noteDiag = (gameId, event) => { if (diag) diag.note(gameId, event) }
  const revs = new Map() // gameId → 版本表
  const runs = new Map() // gameId → 生成中的進度
  const partials = new Map() // gameId → 生成中已完成的階段
  const latest = new Map() // gameId → { record, raw }
  const requests = new Map() // gameId → { turn, at, passthrough, reused, presetBound, notes, list }
  const outputs = new Map() // gameId → [正文雜湊]
  const plugins = new Map() // gameId → Set(插件 ID)
  const checks = new Map() // gameId → { lastTurn, missed }

  function revOf(gameId) {
    if (!revs.has(gameId)) revs.set(gameId, Object.fromEntries(REV_KEYS.map(key => [key, 0])))
    return revs.get(gameId)
  }

  /** 把幾項版本加一並推送；推送失敗只記日誌（host.publishState 不丟錯）。 */
  function bump(gameId, ...keys) {
    if (!gameId) return
    const table = revOf(gameId)
    for (const key of keys) if (Object.prototype.hasOwnProperty.call(table, key)) table[key] += 1
    host.publishState({ gameId, name: REV_STATE, data: { ...table } })
  }

  function publishRun(gameId) {
    const run = runs.get(gameId)
    host.publishState({ gameId, name: PROGRESS_STATE, data: run ? { ...run, stage: run.stage ? { ...run.stage } : null } : null })
  }

  return {
    revOf: gameId => ({ ...revOf(gameId) }),
    bump,
    /** 每一局（有開過版本表的）都加一，例如用戶層設定改了。 */
    bumpAll(...keys) {
      for (const gameId of revs.keys()) bump(gameId, ...keys)
    },

    /** 刪局：丟掉版本表，之後 bumpAll 不再對這一局推送。 */
    forget(gameId) { revs.delete(gameId) },

    // ---- 生成進度 ----
    /** 開始一輪：phase 是 preparing；同時清掉上一輪的中間結果。 */
    begin(gameId, { operationId = null, turn = null, reason = null } = {}) {
      runs.set(gameId, { operationId, turn, reason, phase: 'preparing', stage: null, done: 0, count: 0, startedAt: Date.now(), chars: 0, text: null, stages: [] })
      noteDiag(gameId, { kind: 'begin', reason: reason || null })
      partials.set(gameId, [])
      publishRun(gameId)
      bump(gameId, 'status')
    },
    /** 合併進度並推送。text 是寫作預覽（已截掉選項區塊），沒開串流預覽時不帶。 */
    update(gameId, patch) {
      const run = runs.get(gameId)
      if (!run) return
      if (patch && Number.isInteger(patch.turn) && patch.turn !== run.turn) noteDiag(gameId, { kind: 'turn', turn: patch.turn })
      if (patch && patch.phase && patch.phase !== run.phase) noteDiag(gameId, { kind: 'phase', phase: patch.phase, turn: run.turn })
      Object.assign(run, patch)
      publishRun(gameId)
    },
    /** 一個階段跑完（含跳過）：已完成數加一；階段的結果只留在記憶體（B1 重查 record 時拿），推送只帶 id。 */
    stageDone(gameId, event) {
      const run = runs.get(gameId)
      if (!run) return
      run.done += 1
      if (event.id && !run.stages.includes(event.id)) run.stages.push(event.id)
      noteDiag(gameId, { kind: 'stage', turn: run.turn, id: event.id || null, type: event.type || null, ms: event.ms ?? null, skipped: event.skipped ? String(event.skipped) : null })
      const list = partials.get(gameId) || []
      list.push({ id: event.id, type: event.type || null, label: event.label || null, ms: event.ms ?? null, skipped: event.skipped || null, results: event.results ?? null, meta: event.meta ?? null, rolls: event.rolls || [] })
      partials.set(gameId, list)
      publishRun(gameId)
    },
    /** 生成中已完成的階段（B1 生成中逐個出現）。 */
    partialOf: gameId => (partials.get(gameId) || []).slice(),
    /** 生成結束（完成、出錯、停止都一樣）：推 null，A2 消失。 */
    end(gameId) {
      if (!runs.has(gameId)) return
      const run = runs.get(gameId)
      noteDiag(gameId, { kind: 'end', turn: run.turn, ms: Date.now() - run.startedAt })
      runs.delete(gameId)
      publishRun(gameId)
      bump(gameId, 'status')
    },
    runOf: gameId => runs.get(gameId) || null,
    /** 診斷資訊記一筆（錯誤代碼、停止等）；只放代碼和階段，不放訊息原文。 */
    noteDiag,

    // ---- 最新一輪的詳情 ----
    /** 生成中：裁定跑完時放進完整紀錄和模型原始回覆（沿用的輪沒有原始回覆）。 */
    setLatest(gameId, value) {
      latest.set(gameId, value)
    },
    latestOf: gameId => latest.get(gameId) || null,

    // ---- 最近一次的請求 ----
    setRequests(gameId, value) {
      requests.set(gameId, { ...value, at: Date.now() })
      bump(gameId, 'request')
    },
    requestsOf: gameId => requests.get(gameId) || null,

    // ---- 偵測到的外部插件（設定頁的放行表，設計 §9.2）：這次啟動後看過的都留著 ----
    notePlugins(gameId, ids) {
      if (!Array.isArray(ids) || !ids.length) return
      const known = plugins.get(gameId) || new Set()
      const before = known.size
      for (const id of ids) if (typeof id === 'string' && id) known.add(id)
      plugins.set(gameId, known)
      if (known.size !== before) bump(gameId, 'game')
    },
    pluginsOf: gameId => [...(plugins.get(gameId) || [])].sort(),

    // ---- 事後偵測 ----
    /** 本插件回傳了正文（直通、正常、fallback 都算）。 */
    noteOutput(gameId, text) {
      const list = outputs.get(gameId) || []
      list.push(bodyHash(text))
      outputs.set(gameId, list.slice(-OUTPUT_KEEP))
    },
    /** 這段正文（模型原始輸出）是不是本插件這次啟動後寫的（分卷認直通的輪，設計 §8.3）。 */
    wrote(gameId, rawText) {
      const list = outputs.get(gameId)
      return !!list && typeof rawText === 'string' && !!rawText && list.includes(bodyHash(rawText))
    },
    /**
     * 結算時檢查這一輪是不是本插件寫的。只在這次啟動後本插件寫過這一局時才判斷（開場白、重啟前的輪不算）；
     * 同一輪再結算（編輯、重生成）不改判斷。回傳 true 表示狀態變了。
     */
    checkSettled(gameId, turn, rawText) {
      const list = outputs.get(gameId)
      if (!list || !list.length || !Number.isInteger(turn)) return false
      const state = checks.get(gameId) || { lastTurn: null, missed: null }
      const before = state.missed
      if (list.includes(bodyHash(rawText))) state.missed = null
      else if (turn !== state.lastTurn) state.missed = turn
      state.lastTurn = turn
      checks.set(gameId, state)
      return before !== state.missed
    },
    missedOf: gameId => (checks.get(gameId) || {}).missed || null,
  }
}
