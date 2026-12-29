// 分卷摘要的背景工作（設計.md §8.3、§8.5）：每輪結算完（onTurnSettled）看要不要切卷；前情頁的查詢、編輯、重新生成。
// 只處理本插件寫的輪（含直通）；每局同時只跑一件（鎖）；用 versionSignal，剧情一變就停。
//
// 存在哪一輪：卷綁在「卷之後第一個實際存在的輪」（anchor，通常是涵蓋的最後一輪＋1；存檔輪號可能跳號，所以不能直接用＋1）。
// 卷的內容只取決於那之前的正文和第 anchor 輪的玩家輸入，
// 重生成更晚的輪不會讓它失效；回退到 anchor 之前，卷跟著作廢（§8.4）。編輯、重新生成都存回同一輪。

import { PjError, toPjError } from '../core/errors.js'
import { mergeSettings } from '../core/settings.js'
import {
  OUTPUT_NAME, MAX_FAILURES, MAX_BYTES, normalizeVolumes, layersOf, planCut, windowOf, volumeRequest, appendVolume, planMerge,
  overviewRequest, applyMerge, fitBytes, summaryTokens, estimateTokens, splitOverview, byteLength,
} from '../core/volumes.js'
import { pickBackgroundModel } from './ruling.js'
import { createFloors } from './floors.js'

const HISTORY_PAGE = 50
// 摘要請求不設回覆上限：會思考的模型把思考也算進上限，設了容易被截斷（2026-12-20 實測 deepseek-flash）
// 一次歸併最多做幾回（總覽本身太大時避免一直歸併下去）
const MERGE_ROUNDS = 2

function seconds(ms) {
  return Math.round(ms / 100) / 10
}

/** 兩個信號合成一個：任一個中止就中止。 */
function joinSignals(signals) {
  const controller = new AbortController()
  for (const signal of signals) {
    if (!signal) continue
    if (signal.aborted) { controller.abort(signal.reason); break }
    signal.addEventListener('abort', () => controller.abort(signal.reason), { once: true })
  }
  return controller.signal
}

function timeoutSignal(ms) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(new PjError('PJ_TIMEOUT_SUMMARY', '摘要超過 ' + Math.round(ms / 1000) + ' 秒', { stage: 'volumes:model' })), ms)
  if (timer && typeof timer.unref === 'function') timer.unref()
  return { signal: controller.signal, clear: () => clearTimeout(timer) }
}

export function createVolumes(host, { live = null, settler = null, settingsOf = () => null, userSettings = () => null, floors = createFloors(host) } = {}) {
  const jobs = new Map() // gameId → { running, phase, failures, stopped, lastError, dropped }

  function jobOf(gameId) {
    let job = jobs.get(gameId)
    if (!job) { job = { running: null, phase: null, failures: 0, stopped: false, lastError: null, dropped: null, turn: null, textVersion: null, info: null, saved: null }; jobs.set(gameId, job) }
    return job
  }

  function settingsFor(gameId) {
    return settingsOf(gameId) || mergeSettings({ user: userSettings() }).value
  }

  function bump(gameId) {
    if (live) live.bump(gameId, 'volumes', 'status')
  }

  async function readState(gameId, turn) {
    const read = Number.isInteger(turn) && turn > 0 ? await host.readOutput({ gameId, turn, name: OUTPUT_NAME }) : null
    return { read, state: normalizeVolumes(read ? read.value : null) }
  }

  /** 讀第 from～to 輪（每次最多 50 輪）。 */
  async function readTurns(gameId, from, to) {
    const list = []
    for (let start = Math.max(1, from); start <= to; start += HISTORY_PAGE) {
      const page = await host.readHistory({ gameId, from: start, to: Math.min(to, start + HISTORY_PAGE - 1) })
      list.push(...page)
    }
    return list
  }

  async function summarize(gameId, { model, request, signal, timeoutMs, purpose }) {
    const timer = timeoutSignal(timeoutMs)
    let text = ''
    try {
      for await (const chunk of host.streamModel({ gameId, model, system: request.system, messages: request.messages, purpose, signal: joinSignals([signal, timer.signal]) })) {
        if (chunk.type === 'text') text += chunk.text
      }
    } catch (error) {
      if (timer.signal.aborted && !(signal && signal.aborted)) throw timer.signal.reason
      throw error
    } finally {
      timer.clear()
    }
    text = text.trim()
    if (!text) throw new PjError('PJ_MODEL_EMPTY', '摘要模型沒有回覆內容', { stage: 'volumes:model' })
    return text
  }

  /** 卷太多或太大時歸併（§8.2）；失敗時保留沒歸併的結果，記一筆提醒。 */
  async function mergeIfNeeded(gameId, state, { settings, model, signal, notes }) {
    let next = state
    for (let round = 0; round < MERGE_ROUNDS; round++) {
      const merge = planMerge(next, settings.history)
      if (!merge || (next.volumes.length <= 1 && next.overview)) break
      const job = jobOf(gameId)
      job.phase = { kind: 'merge', no: null }
      bump(gameId)
      try {
        const text = await summarize(gameId, { model: model.model, request: overviewRequest(settings.texts, next.overview, merge.volumes), signal, timeoutMs: settings.timeouts.summary * 1000, purpose: 'summary:overview' })
        next = applyMerge(next, merge, text, { model: model.model.model })
        notes.push('歸併第 ' + merge.volumes.map(item => item.no).join('、') + ' 卷成前情總覽')
      } catch (error) {
        if (signal && signal.aborted) throw error
        const pj = toPjError(error, 'volumes:merge')
        notes.push('歸併失敗（' + pj.code + ' ' + pj.message + '），下次切卷再試')
        break
      }
    }
    return next
  }

  /** 存回（§8.4）：先量大小，放不下就截短總覽；存之前看信號。 */
  async function save(gameId, anchor, state, signal, notes) {
    const fitted = fitBytes(state)
    if (!fitted) throw new PjError('PJ_LIMIT_SIZE', '前情摘要超過 60,000 位元組，總覽截短後仍放不下', { stage: 'volumes:save' })
    if (fitted.trimmed) notes.push('前情總覽太長，截掉最舊的 ' + fitted.trimmed + ' 字')
    if (signal && signal.aborted) throw new PjError('PJ_ABORTED', '劇情已經變了', { stage: 'volumes:save' })
    const saved = await host.publishOutput({ gameId, turn: anchor, name: OUTPUT_NAME, value: fitted.state })
    jobOf(gameId).saved = { turn: anchor, textVersion: (saved && saved.textVersion) || null, value: fitted.state }
    return fitted.state
  }

  /** 存卷的那一輪正文被編輯過：版本變了、卷讀不到，把這次啟動後存的那一份補存回去（§8.4）。卷不含那一輪的正文，內容不受影響。 */
  async function restore(gameId) {
    const item = jobOf(gameId).saved
    if (!item || !item.textVersion) return
    const now = await host.readTurn({ gameId, turn: item.turn })
    if (!now || !now.textVersion || now.textVersion === item.textVersion) return
    const read = await host.readOutput({ gameId, turn: item.turn, name: OUTPUT_NAME })
    if (!(read && read.turn === item.turn)) {
      await host.publishOutput({ gameId, turn: item.turn, name: OUTPUT_NAME, value: item.value })
      host.log('info', '第 ' + item.turn + ' 輪正文被編輯，前情摘要已搬到新版本（gameId ' + gameId + '）')
      bump(gameId)
    }
    item.textVersion = now.textVersion
  }

  function fail(gameId, error, what) {
    const job = jobOf(gameId)
    const pj = toPjError(error, 'volumes')
    if (pj.code === 'PJ_ABORTED' || pj.code === 'PJ_STALE') {
      host.log('info', what + '中止（gameId ' + gameId + '）：' + pj.message)
      return
    }
    job.failures++
    job.lastError = { code: pj.code, message: pj.message, at: Date.now() }
    if (job.failures >= MAX_FAILURES) job.stopped = true
    host.log('warn', what + '失敗（gameId ' + gameId + '，連續第 ' + job.failures + ' 次）：' + pj.code + ' ' + pj.message + (job.stopped ? '；已停止自動重試，到前情頁按「重試」' : ''))
  }

  function run(gameId, task) {
    const job = jobOf(gameId)
    if (job.running) return job.running
    job.running = (async () => {
      try { await task(job) } finally {
        job.running = null
        job.phase = null
        bump(gameId)
      }
    })()
    return job.running
  }

  /** 一輪結算完（設計 §8.3）：看要不要切卷。 */
  async function cut(gameId, { turn, textVersion, breakWhen }) {
    const started = Date.now()
    const settings = settingsFor(gameId)
    const signal = await host.versionSignal({ gameId, turn, textVersion })
    const { state } = await readState(gameId, turn)
    if (state.newer) return
    const turns = await readTurns(gameId, state.coveredTo + 1, turn)
    const plan = planCut({ layers: layersOf(turns), coveredTo: state.coveredTo, history: settings.history, breakWhen })
    if (!plan) return
    const job = jobOf(gameId)
    job.phase = { kind: 'cut', no: state.nextNo }
    bump(gameId)
    const model = await pickBackgroundModel(host, gameId, settings.models.summary)
    if (!model.model) throw new PjError('PJ_MODEL_NOT_CONFIGURED', '沒有可用的摘要模型', { stage: 'volumes:model' })
    const previous = state.volumes.length ? state.volumes[state.volumes.length - 1].text : (state.overview ? state.overview.text : '')
    const text = await summarize(gameId, { model: model.model, request: volumeRequest(settings.texts, plan.layers, previous), signal, timeoutMs: settings.timeouts.summary * 1000, purpose: 'summary:volume' })
    const notes = []
    let next = appendVolume(state, plan, text, { cutTurn: turn, model: model.model.model })
    next = await mergeIfNeeded(gameId, next, { settings, model, signal, notes })
    const saved = await save(gameId, plan.anchor, next, signal, notes)
    job.failures = 0
    job.stopped = false
    job.lastError = null
    const volume = saved.volumes[saved.volumes.length - 1] || null
    host.log('info', '切出第 ' + (volume ? volume.no : state.nextNo) + ' 卷（gameId ' + gameId + '）：第 ' + plan.from + '～' + plan.to + ' 輪，原文約 ' + plan.tokens + ' tokens → 摘要約 ' + estimateTokens(text) + ' tokens；'
      + (plan.reason === 'force' ? '達到上限強制切' : '語義斷點') + '；窗口原本約 ' + plan.windowTokens + ' tokens；模型 ' + model.model.model + '（' + model.source + '）；'
      + seconds(Date.now() - started) + ' 秒；存在第 ' + plan.anchor + ' 輪；共 ' + byteLength(saved) + ' 位元組' + (notes.length ? '；' + notes.join('；') : ''))
  }

  return {
    /**
     * onTurnSettled 的處理函式。本插件寫的輪才處理（設計 §8.3）：
     * 有聲明的輪由結算任務記下（帶 breakWhen）；直通的輪沒有東西要結算，改認正文雜湊，breakWhen 當作「否」。
     */
    async settled({ gameId, turn, textVersion, rawText }) {
      if (!gameId || !Number.isInteger(turn) || !textVersion) return
      const recorded = settler ? settler.settledInfo(gameId) : null
      const info = recorded && recorded.turn === turn ? recorded
        : live && typeof live.wrote === 'function' && live.wrote(gameId, rawText) ? { turn, breakWhen: false }
          : jobOf(gameId).running && jobOf(gameId).turn === turn ? jobOf(gameId).info
            : null
      if (!info) return
      const job = jobOf(gameId)
      // 同一輪的正文剛被編輯（例如自動校對插件）：前一次摘要因版本變了而中止，等它收尾再照新版本切
      if (job.running && job.turn === turn && job.textVersion !== textVersion) await job.running.catch(() => {})
      if (job.stopped) return
      if (job.running) {
        host.log('info', '第 ' + turn + ' 輪結算完時上一件摘要還在跑，這輪先不切卷（gameId ' + gameId + '）')
        return
      }
      Object.assign(job, { turn, textVersion, info })
      await run(gameId, () => cut(gameId, { turn, textVersion, breakWhen: info.breakWhen === true }).catch(error => fail(gameId, error, '切卷')))
    },

    /** onTimelineChanged：編輯過就補存卷；回退、重新生成動到存卷的那一輪時，記住的那一份作廢。 */
    async timeline({ gameId, kind, turn }) {
      if (!gameId) return
      if (kind === 'edit') return restore(gameId)
      const item = jobOf(gameId).saved
      if (item && Number.isInteger(turn) && ((kind === 'rollback' && item.turn > turn) || (kind === 'regenerate' && item.turn >= turn))) jobOf(gameId).saved = null
    },
    restore,

    /** 寫作器窗口丟掉了最舊的原文（§8.3）：記下來給前情頁顯示。 */
    noteDropped(gameId, dropped) {
      const job = jobOf(gameId)
      const same = job.dropped && dropped && job.dropped.from === dropped.from && job.dropped.to === dropped.to
      job.dropped = dropped
      if (!same) bump(gameId)
    },

    /** 前情頁（介面 §8.1.2）。 */
    async query({ gameId }) {
      const turnState = await host.getTurnState({ gameId }).catch(() => null)
      const latest = turnState && Number.isInteger(turnState.turn) ? turnState.turn : 0
      const settings = settingsFor(gameId)
      const { read, state } = await readState(gameId, latest)
      const turns = latest ? await readTurns(gameId, state.coveredTo + 1, latest) : []
      const window = windowOf(layersOf(turns), state.coveredTo)
      const job = jobOf(gameId)
      const texts = settings.texts
      // from、to 是 DSH 輪號（存取、切卷用）；floors 是畫面顯示的樓層數（設計 §3.1），讀不到時是 null
      const index = await floors.indexOrNone(gameId)
      const withFloors = range => {
        const from = range ? index.floorOf(range.from) : null
        return range ? { ...range, floors: from === null ? null : { from, to: index.floorOf(range.to) } } : range
      }
      return {
        newer: !!state.newer,
        base: read ? { turn: read.turn, textVersion: read.textVersion } : null,
        coveredTo: state.coveredTo,
        overview: state.overview ? withFloors({ ...state.overview, ...splitOverview(state.overview.text, texts) }) : null,
        volumes: state.volumes.map(withFloors),
        summaryTokens: summaryTokens(state),
        window: withFloors(window),
        history: settings.history,
        bytes: byteLength(state),
        job: { running: !!job.running, phase: job.phase, failures: job.failures, stopped: job.stopped, lastError: job.lastError, dropped: withFloors(job.dropped) },
      }
    },

    /** 編輯一卷或總覽（§8.5）：畫面帶來讀到時的 base，對不上就不存。target 是卷號或 'overview'。 */
    async edit({ gameId, base, target, text }) {
      if (typeof text !== 'string' || !text.trim()) throw new PjError('PJ_INTERNAL', '摘要不能是空的', { stage: 'volumes:edit' })
      const job = jobOf(gameId)
      if (job.running) throw new PjError('PJ_STALE', '正在壓縮，請等它完成再改', { stage: 'volumes:edit' })
      const anchor = await checkBase(gameId, base)
      const { state } = await readState(gameId, anchor)
      const next = replaceText(state, target, text.trim(), { edited: true })
      // 編輯不自動截短總覽（設計 §8.5）：超過就不讓存，請玩家刪短
      if (byteLength(next) > MAX_BYTES) throw new PjError('PJ_LIMIT_SIZE', '改完超過 60,000 位元組（UTF-8），請刪短一些再存', { stage: 'volumes:edit' })
      const notes = []
      await save(gameId, anchor, next, null, notes)
      host.log('info', '手動修改' + (target === 'overview' ? '前情總覽' : '第 ' + target + ' 卷') + '（gameId ' + gameId + '）' + (notes.length ? '：' + notes.join('；') : ''))
      bump(gameId)
      return { ok: true }
    },

    /** 重新生成最新一卷（§8.5）：在背景重壓，蓋掉手動修改。 */
    async regenerate({ gameId, base }) {
      const job = jobOf(gameId)
      if (job.running) throw new PjError('PJ_STALE', '正在壓縮，請等它完成', { stage: 'volumes:regenerate' })
      const anchor = await checkBase(gameId, base)
      const { state } = await readState(gameId, anchor)
      const volume = state.volumes[state.volumes.length - 1]
      if (!volume) throw new PjError('PJ_STALE', '還沒有可以重新生成的卷', { stage: 'volumes:regenerate' })
      run(gameId, async current => {
        const started = Date.now()
        try {
          const settings = settingsFor(gameId)
          current.phase = { kind: 'regenerate', no: volume.no }
          bump(gameId)
          const turns = await readTurns(gameId, volume.from, anchor)
          const layers = layersOf(turns).filter(item => item.turn <= volume.to)
          const model = await pickBackgroundModel(host, gameId, settings.models.summary)
          if (!model.model) throw new PjError('PJ_MODEL_NOT_CONFIGURED', '沒有可用的摘要模型', { stage: 'volumes:model' })
          const before = state.volumes.length > 1 ? state.volumes[state.volumes.length - 2].text : (state.overview ? state.overview.text : '')
          const text = await summarize(gameId, { model: model.model, request: volumeRequest(settings.texts, layers, before), signal: null, timeoutMs: settings.timeouts.summary * 1000, purpose: 'summary:volume' })
          const { read } = await readState(gameId, anchor)
          if (!read || read.turn !== anchor || read.textVersion !== base.textVersion) throw new PjError('PJ_STALE', '前情在重新生成期間變了', { stage: 'volumes:regenerate' })
          await save(gameId, anchor, replaceText(state, volume.no, text, { edited: false, model: model.model.model }), null, [])
          host.log('info', '重新生成第 ' + volume.no + ' 卷（gameId ' + gameId + '）：模型 ' + model.model.model + '；' + seconds(Date.now() - started) + ' 秒')
        } catch (error) {
          fail(gameId, error, '重新生成第 ' + volume.no + ' 卷')
        }
      })
      return { started: true }
    },

    /** 連續失敗停下來後，玩家按「重試」（§8.3）：清掉失敗次數，用最新一輪再試一次（當作有斷點）。 */
    async retry({ gameId }) {
      const job = jobOf(gameId)
      if (job.running) return { started: false }
      job.failures = 0
      job.stopped = false
      job.lastError = null
      const turnState = await host.getTurnState({ gameId })
      if (!turnState || !Number.isInteger(turnState.turn) || turnState.busy) throw new PjError('PJ_STALE', '這一局正在生成或結算，請稍後再試', { stage: 'volumes:retry' })
      run(gameId, () => cut(gameId, { turn: turnState.turn, textVersion: turnState.textVersion, breakWhen: true }).catch(error => fail(gameId, error, '切卷')))
      return { started: true }
    },

    /** 測試用 */
    jobFor: gameId => jobs.get(gameId) || null,
  }

  async function checkBase(gameId, base) {
    if (!base || !Number.isInteger(base.turn) || typeof base.textVersion !== 'string') throw new PjError('PJ_STALE', '沒有讀到前情，請重新整理', { stage: 'volumes:base' })
    const read = await host.readOutput({ gameId, turn: base.turn, name: OUTPUT_NAME })
    const turnState = await host.getTurnState({ gameId }).catch(() => null)
    const latest = turnState && Number.isInteger(turnState.turn) ? await host.readOutput({ gameId, turn: turnState.turn, name: OUTPUT_NAME }) : read
    if (!read || read.turn !== base.turn || read.textVersion !== base.textVersion || !latest || latest.turn !== base.turn) {
      throw new PjError('PJ_STALE', '前情已經變了，請重新讀取', { stage: 'volumes:base' })
    }
    return base.turn
  }
}

function replaceText(state, target, text, { edited, model }) {
  if (target === 'overview') {
    if (!state.overview) throw new PjError('PJ_STALE', '找不到前情總覽', { stage: 'volumes:edit' })
    return { ...state, overview: { ...state.overview, text, tokens: estimateTokens(text), edited, ...(model ? { model } : {}) } }
  }
  const index = state.volumes.findIndex(item => item.no === target)
  if (index < 0) throw new PjError('PJ_STALE', '找不到第 ' + target + ' 卷', { stage: 'volumes:edit' })
  const volumes = state.volumes.slice()
  volumes[index] = { ...volumes[index], text, tokens: estimateTokens(text), edited, ...(model ? { model } : {}) }
  return { ...state, volumes }
}
