// 裁定（設計.md §3.1 步驟 7～8、§4、§5、§9.4）：依序跑每個階段 → 事件 → 大綱 → 潤飾（可選）。
// 模糊判定失敗用 default 繼續（§4.5）；程序階段出錯整輪回滾，改為 fallback 輪（§3.2）。
// 只用傳進來的 host（架構.md §7.2 第 4 條）。

import { DEFAULT_TEXTS } from '../core/texts.js'
import { externalOf, sectionTitle } from '../core/sections.js'
import { PjError, toPjError } from '../core/errors.js'
import { effectiveLimits } from '../core/limits.js'
import { createRng, diceSeed, hashText } from '../core/hash.js'
import { createScope } from '../core/scope.js'
import { compileTemplate, renderTemplate, toText, checkType } from '../core/template.js'
import { makeRef, formatPath, collectOrigins, restoreOrigins, collectTrackers, restoreTrackers } from '../core/formula.js'
import { runProgramStage, readAt, writeAt } from '../core/program.js'
import { enforceMaxStep } from '../core/mvu-rules.js'
import { changedValues } from '../core/settle.js'
import { createMaterialRenderer, renderStory } from '../core/materials.js'
import { defaultFallbackReference } from '../core/reference.js'
import { expandJudgments, planBatches, trimBatchMaterials, buildJudgeRequest, extractAnswers, validateAnswer, assembleResults, optionPathLookup, pickOptionPaths, restoreOptionPaths } from '../core/judge.js'
import { POLISH_DEFAULT_MAX, normalizeEvents, renderDefaultOutline, renderCustomOutline, buildPolishRequest, cleanPolish } from '../core/outline.js'

const RETRYABLE = new Set(['PJ_MODEL_RATE_LIMIT', 'PJ_MODEL_NETWORK', 'PJ_MODEL_PARSE', 'PJ_TIMEOUT_JUDGE'])
const POLISH_DEFAULT_STORY = { turns: 2, max: 1500 }

function clone(value) {
  return value === null || typeof value !== 'object' ? value : JSON.parse(JSON.stringify(value))
}
function seconds(ms) {
  return Math.round(ms / 100) / 10
}

/** 合併取消訊號與逾時：回傳 { signal, done, timedOut() }。 */
function timeoutSignal(parent, ms) {
  const controller = new AbortController()
  let timedOut = false
  const timer = setTimeout(() => { timedOut = true; controller.abort(new Error('timeout')) }, Math.max(1, ms))
  const onAbort = () => controller.abort(parent.reason)
  if (parent) {
    if (parent.aborted) controller.abort(parent.reason)
    else parent.addEventListener('abort', onAbort, { once: true })
  }
  return {
    signal: controller.signal,
    timedOut: () => timedOut,
    done() { clearTimeout(timer); if (parent) parent.removeEventListener('abort', onAbort) },
  }
}

/** 依並行上限跑一串工作，照順序回傳結果。 */
async function runLimited(tasks, parallel) {
  const results = new Array(tasks.length)
  let next = 0
  const worker = async () => {
    while (next < tasks.length) {
      const index = next++
      results[index] = await tasks[index]()
    }
  }
  await Promise.all(Array.from({ length: Math.max(1, Math.min(parallel, tasks.length)) }, worker))
  return results
}

/** 呼叫一次模型，收齊文字和工具參數。 */
async function callModel(host, { gameId, model, system, user, tools, purpose, signal }) {
  let text = ''
  let toolArgs = ''
  let usage = null
  for await (const chunk of host.streamModel({ gameId, model, system, messages: [{ role: 'user', text: user }], tools, purpose, signal })) {
    if (chunk.type === 'text') text += chunk.text
    else if (chunk.type === 'tool-call' && !toolArgs) toolArgs = chunk.arguments || ''
    else if (chunk.type === 'usage') usage = chunk.usage
  }
  return { text, toolArgs, usage }
}

/**
 * 選模型（設計 §9.4）：設定指定的 → 本局後台模型 → 前台模型。
 */
export async function pickBackgroundModel(host, gameId, configured) {
  if (configured) return { model: configured, source: '設定' }
  const background = await host.backgroundModel({ gameId }).catch(() => null)
  if (background) return { model: background, source: '後台模型' }
  const foreground = await host.foregroundModel({ gameId }).catch(() => null)
  if (foreground) return { model: foreground, source: '前台模型（沒有後台模型）' }
  return { model: null, source: null }
}

function metaAt(meta, segs) {
  const [first, second] = segs
  if (!meta || !first || first.k !== 'key') return null
  const item = meta[first.name]
  if (!item) return null
  if (second) return item[toText(second.k === 'key' ? second.name : second.value)] || null
  return item
}

/**
 * 裁定用的作用域（規格 §3.4）：mvu、mvuStart、prev、sys、const，階段結果另由呼叫者 set。
 * prev 是 { results, meta }（record.js 的 prevFromRecord）或 null；prev.階段id 讀上一輪的結果，
 * usedDefault(prev.階段id.判斷id) 讀上一輪紀錄裡的 usedDefault。
 */
export function rulingScope({ working, start, prev, inputText, turn, constants, stageStore, optionPaths, formulas = null }) {
  return createScope({
    mvu: working,
    mvuStart: start,
    prev: prev ? prev.results : null,
    sys: { input: inputText || '', turn },
    const: constants,
  }, {
    formulas,
    judgment(root, segs) {
      if (root === 'prev') {
        const [stageSeg, ...rest] = segs
        if (!prev || !prev.meta || !stageSeg || stageSeg.k !== 'key') return null
        return metaAt(prev.meta[stageSeg.name], rest)
      }
      const stage = stageStore[root]
      if (!stage || stage.type !== 'fuzzy' || !stage.meta) return null
      return metaAt(stage.meta, segs)
    },
    optionPath(path, value) {
      if (!optionPaths || !Array.isArray(path) || path.length < 2 || typeof value !== 'string') return null
      const lookup = optionPaths.get(path[0])
      if (!lookup) return null
      // 列舉題的欄位：階段.判斷[第幾項].欄位（each 判斷多一層鍵）
      const item = path.findIndex((part, index) => index >= 2 && typeof part === 'number')
      if (item > 0 && typeof path[item + 1] === 'string') {
        const fields = lookup.get(path.slice(1, item).join('\u0000') + '\u0000\u0000' + path[item + 1])
        return fields && Object.prototype.hasOwnProperty.call(fields, value) ? fields[value] : null
      }
      const exact = lookup.get(String(path[1]) + (path.length > 2 && typeof path[2] === 'string' ? '\u0000' + path[2] : ''))
      const table = exact || lookup.get(String(path[1]))
      return table && Object.prototype.hasOwnProperty.call(table, value) ? table[value] : null
    },
  })
}

/**
 * 沿用本輪的裁定（設計 §3.1 步驟 6、9）：不再呼叫模型、不再跑程序；用還原後的工作副本和存下的階段結果，
 * 重新渲染大綱和 frontstage.normal（recalled 用這次宿主召回的）。寫作建議沿用存下的。
 * saved：{ stages: { id: { type, results, meta, origins?, trackers?, optionPaths? } }, events, suggestion }
 * 回傳 { kind: 'normal', outline, reference, suggestion, events, notes }；渲染出錯丟 PjError（呼叫者改為重新裁定）。
 */
export function renderReused({ turn, inputText, loaded, settings, sources, working, start, prev, saved, mvuVisibility }) {
  const declaration = loaded.declaration
  const compiled = loaded.compiled
  const constants = declaration.const && typeof declaration.const === 'object' ? declaration.const : {}
  const notes = []
  const stageStore = {}
  const optionPaths = new Map()
  const scope = rulingScope({ working, start, prev, inputText, turn, constants, stageStore, optionPaths, formulas: loaded.formulas })
  for (const stage of Array.isArray(declaration.stages) ? declaration.stages : []) {
    const item = saved.stages && saved.stages[stage.id]
    stageStore[stage.id] = item ? { type: item.type, results: clone(item.results), meta: clone(item.meta || null) } : { type: stage.type, results: null }
    stageStore[stage.id].events = (saved.events || []).filter(event => event.stage === stage.id) // stage 材料的 events: true
    if (item) {
      restoreOrigins(stageStore[stage.id].results, item.origins, scope.provenance)
      restoreTrackers(stageStore[stage.id].results, item.trackers)
      optionPaths.set(stage.id, restoreOptionPaths(item.optionPaths))
    }
    scope.set(stage.id, makeRef(stageStore[stage.id].results, [stage.id]))
  }
  const renderer = target => createMaterialRenderer({ declaration, compiled, sources: { ...sources, working, stages: stageStore }, target, mvuVisibility, notes })
  const judgeMaterials = renderer('judge')
  const events = clone(saved.events || [])
  const outline = declaration.outline && typeof declaration.outline.template === 'string'
    ? renderCustomOutline({ compiled: compiled.get('outline.template'), scope, events, material: (name, localScope) => judgeMaterials.text(name, localScope) })
    : renderDefaultOutline({ events, input: inputText, texts: settings.texts })
  const frontstage = declaration.frontstage && typeof declaration.frontstage === 'object' ? declaration.frontstage : {}
  const reference = Array.isArray(frontstage.normal) ? renderFrontstage({ names: frontstage.normal, renderer: renderer('writer'), scope }) : (sources.recalled || '').trim()
  return { kind: 'normal', outline, reference, suggestion: saved.suggestion || null, events, notes }
}

/**
 * 跑一整輪裁定。
 * input：{ host, gameId, turn, rawInput, inputText, loaded（loadDeclaration 的結果）, settings, sources, working, start, rules, rejudge, prev, signal, mvuVisibility }
 *   試跑另外可以給：answerFuzzy({ stage, index, questions }) → { qid: 答案 }（手動作答，取代呼叫模型；沒給的題用 default）、
 *   forcedRoll(階段id:步驟路徑) → 整數｜null（指定骰子結果）。
 *   working／start 是 MVU 工作副本的根（stat_data）與 mvuStart；working 會被直接改。
 * 回傳 { kind: 'normal'|'fallback', error?, outline, suggestion, events, changes, rolls, stages, notes, calls, dev, scope, timing }
 */
export async function runRuling(input) {
  const { host, gameId, turn, rawInput, inputText, loaded, settings, sources, working, start, rules, rejudge = 0, signal } = input
  const declaration = loaded.declaration
  const compiled = loaded.compiled
  const constants = declaration.const && typeof declaration.const === 'object' ? declaration.const : {}
  const limits = effectiveLimits(settings.limits)
  const startedAt = Date.now()
  const judgeDeadline = startedAt + settings.timeouts.judgeTotal * 1000
  const notes = []
  const dev = { stages: [], polish: null }
  // 進度回報（A2、B1 生成中）：stage 開始一個階段、batch 開始一批判定、stageDone 階段跑完、polish 開始潤飾
  const report = typeof input.onProgress === 'function' ? event => { try { input.onProgress(event) } catch (ignored) {} } : () => {}
  const order = [] // 各階段依序：{ id, type, label, ms, skipped, stopped, trace }
  const materialOrder = Object.keys(declaration.materials || {})

  // ---- 作用域與整輪狀態 ----
  const occurrences = new Map()
  const run = {
    working, rules, limits,
    counters: { steps: 0, events: 0 },
    trace: [],
    events: [], changes: [], rolls: [], notes,
    stopped: null,
    rngFor(stepKey) {
      const occurrence = (occurrences.get(stepKey) || 0) + 1
      occurrences.set(stepKey, occurrence)
      return createRng(diceSeed({ gameId, turn, rawInput, rejudge, stepPath: stepKey, occurrence }))
    },
    material: null,
    // 試跑指定的骰子結果（階段id:步驟路徑 → 整數），正式生成沒有
    forcedRoll: typeof input.forcedRoll === 'function' ? input.forcedRoll : null,
  }
  const stageStore = {}
  const optionPaths = new Map() // 階段id → optionPathLookup
  const scope = rulingScope({ working, start, prev: input.prev || null, inputText, turn, constants, stageStore, optionPaths, formulas: loaded.formulas })
  // 階段結果綁成有路徑的根（pathOf、生成選項的原始路徑要用）
  const setStage = (id, value) => scope.set(id, makeRef(value, [id]))
  const materialNotes = []
  const renderer = target => createMaterialRenderer({ declaration, compiled, sources: { ...sources, working, stages: stageStore }, target, mvuVisibility: input.mvuVisibility, notes: materialNotes })
  const judgeMaterials = renderer('judge')
  run.material = (name, localScope) => judgeMaterials.text(name, localScope)

  // ---- 判定模型 ----
  let judgeModel
  const ensureJudgeModel = async () => {
    if (judgeModel === undefined) judgeModel = await pickBackgroundModel(host, gameId, settings.models && settings.models.judge)
    return judgeModel
  }
  let callsUsed = 0
  let questionsUsed = 0
  // 題目區標題寫錯（語法、讀不到的名字）時用內建的，不讓整輪停住
  let headerBroken = false
  const renderHeader = (text, count) => {
    const render = source => toText(renderTemplate(compileTemplate(source || ''), createScope({ sys: { input: inputText || '', turn, count } })))
    try { return render(text) } catch (error) {
      if (!headerBroken) notes.push('題目區標題寫錯了（' + error.message + '），改用內建的')
      headerBroken = true
      return render(DEFAULT_TEXTS.judge.questionsHeader)
    }
  }

  async function runFuzzy(stage, index) {
    const stagePath = 'stages[' + index + ']'
    const expanded = expandJudgments({ stage, stagePath, compiled, scope, limits, material: (name, localScope) => judgeMaterials.text(name, localScope) })
    notes.push(...expanded.notes)
    optionPaths.set(stage.id, optionPathLookup(expanded))
    const answers = {}
    const stageDev = { id: stage.id, type: 'fuzzy', batches: [], defaulted: [] }
    const useDefault = (question, why) => {
      answers[question.qid] = { value: clone(question.default), reason: null, usedDefault: true, problem: why }
      stageDev.defaulted.push({ qid: question.qid, why })
    }
    const questions = []
    for (const question of expanded.questions) {
      if (question.invalid) { useDefault(question, '題目不送出'); continue }
      if (questionsUsed >= limits.judgments) { useDefault(question, '超過每輪模糊題總數上限 ' + limits.judgments); continue }
      questionsUsed += 1
      questions.push(question)
    }
    if (questions.length && typeof input.answerFuzzy === 'function') {
      // 試跑的手動作答（設計 §10.2）：跑到這個階段就暫停，等作答；沒答或答得不合法的題用 default
      const given = (await input.answerFuzzy({ stage, index, questions })) || {}
      const answerNotes = []
      for (const question of questions) {
        if (!Object.prototype.hasOwnProperty.call(given, question.qid)) { useDefault(question, '用預設答案'); continue }
        const checked = validateAnswer(question, given[question.qid], answerNotes)
        if (checked.ok) answers[question.qid] = { value: checked.value, reason: null, usedDefault: false, manual: true }
        else { useDefault(question, checked.problem); notes.push('判斷 ' + stage.id + '.' + question.qid + ' 的作答不合法（' + checked.problem + '），用 default') }
      }
      notes.push(...answerNotes.map(text => '階段 ' + stage.id + '：' + text))
    } else if (questions.length && Date.now() >= judgeDeadline) {
      for (const question of questions) useDefault(question, '整段裁定時限到了')
      notes.push('階段 ' + stage.id + '：整段裁定時限到了，全部用 default')
    } else if (questions.length) {
      const picked = await ensureJudgeModel()
      if (!picked.model) {
        for (const question of questions) useDefault(question, '沒有可用的判定模型')
        notes.push('沒有可用的判定模型（設定、後台、前台都沒有），模糊題全部用 default')
      } else {
        // 每題在自己的作用域渲染材料；同名材料內容不同（each 的每一項）時分開列
        const rendered = {}
        const nameCount = new Map()
        const instanceOf = new Map()
        for (const question of questions) {
          const ids = []
          for (const name of question.context) {
            const item = judgeMaterials.render(name, question.scope)
            const id = name + '\u0000' + hashText(item.text)
            if (!rendered[id]) {
              rendered[id] = { ...item, key: question.key }
              nameCount.set(name, (nameCount.get(name) || 0) + 1)
            }
            ids.push(id)
          }
          instanceOf.set(question, ids)
        }
        for (const [id, item] of Object.entries(rendered)) if (nameCount.get(item.name) > 1 && item.key !== null && item.key !== undefined) item.label = item.label + '（' + item.key + '）'
        const planned = questions.map(question => ({ ...question, context: instanceOf.get(question), original: question }))
        const batches = planBatches(planned, {
          materialSize: id => (rendered[id] ? rendered[id].text.length + rendered[id].label.length + 12 : 0),
          limits: { maxOutput: settings.calls.maxOutput, maxInput: settings.calls.maxInput, maxQuestions: settings.calls.maxQuestions },
        })
        const instanceOrder = Object.keys(rendered).sort((a, b) => materialOrder.indexOf(rendered[a].name) - materialOrder.indexOf(rendered[b].name))
        const tasks = batches.map(batch => async () => {
          const dropped = trimBatchMaterials(batch, rendered, settings.calls.maxInput)
          if (dropped.length) notes.push('階段 ' + stage.id + ' 第 ' + batch.no + ' 批的材料超過輸入上限，拿掉了：' + dropped.map(id => '「' + rendered[id].label + '」').join('、'))
          const request = buildJudgeRequest({
            batch, rendered, order: instanceOrder, texts: settings.texts, input: inputText,
            guide: typeof sources.guide === 'string' ? sources.guide : '',
            renderHeader,
          })
          report({ kind: 'batch', id: stage.id, no: batch.no, total: batches.length })
          const batchDev = { no: batch.no, group: batch.group, qids: batch.questions.map(item => item.qid), model: picked.model.provider + '/' + picked.model.model, system: request.system, user: request.user, attempts: [] }
          stageDev.batches.push(batchDev)
          const qids = batch.questions.map(item => item.qid)
          let parsed = null
          let lastError = null
          for (let attempt = 0; attempt < 2; attempt++) {
            const remaining = judgeDeadline - Date.now()
            if (remaining <= 0) { lastError = new PjError('PJ_TIMEOUT_JUDGE', '整段裁定時限到了'); break }
            if (callsUsed >= settings.calls.perTurn) { lastError = new PjError('PJ_LIMIT_CALLS', '超過每輪模糊呼叫上限 ' + settings.calls.perTurn + ' 次'); break }
            callsUsed += 1
            const timer = timeoutSignal(signal, Math.min(settings.timeouts.judgeCall * 1000, remaining))
            const began = Date.now()
            try {
              const reply = await callModel(host, { gameId, model: picked.model, system: request.system, user: request.user, tools: [request.tool], purpose: 'judge', signal: timer.signal })
              batchDev.attempts.push({ ms: Date.now() - began, text: reply.text.slice(0, 20000), toolArgs: reply.toolArgs.slice(0, 20000), usage: reply.usage, via: reply.toolArgs ? 'tool' : 'text' })
              parsed = extractAnswers(reply, qids)
              if (parsed) { batchDev.via = reply.toolArgs && extractAnswers({ toolArgs: reply.toolArgs }, qids) ? 'tool' : 'text'; break }
              lastError = new PjError('PJ_MODEL_PARSE', '讀不到回答裡的 JSON')
            } catch (error) {
              const pj = timer.timedOut() ? new PjError('PJ_TIMEOUT_JUDGE', '單次判定呼叫逾時') : toPjError(error, 'judge')
              if (pj.code === 'PJ_ABORTED') { timer.done(); throw pj }
              batchDev.attempts.push({ ms: Date.now() - began, error: pj.code + ' ' + pj.message })
              lastError = pj
            } finally {
              timer.done()
            }
            if (!RETRYABLE.has(lastError.code)) break
          }
          if (!parsed) {
            notes.push('階段 ' + stage.id + ' 第 ' + batch.no + ' 批失敗（' + (lastError ? lastError.code : '未知') + '），' + batch.questions.length + ' 題用 default')
            for (const question of batch.questions) useDefault(question.original, lastError ? lastError.code : '失敗')
            return
          }
          const answerNotes = []
          for (const question of batch.questions) {
            const has = Object.prototype.hasOwnProperty.call(parsed, question.qid)
            const checked = has ? validateAnswer(question.original, parsed[question.qid], answerNotes) : { ok: false, problem: '漏答' }
            if (checked.ok) answers[question.qid] = { value: checked.value, reason: checked.reason, usedDefault: false, batch: batch.no }
            else {
              useDefault(question.original, checked.problem)
              answers[question.qid].batch = batch.no
              answers[question.qid].reason = checked.reason || null
              notes.push('判斷 ' + stage.id + '.' + question.qid + ' 答案不合法（' + checked.problem + '），用 default')
            }
          }
          notes.push(...answerNotes.map(text => '階段 ' + stage.id + '：' + text))
        })
        await runLimited(tasks, settings.calls.parallel)
      }
    }
    const { results, meta } = assembleResults(expanded, answers)
    stageDev.results = clone(results)
    stageDev.meta = clone(meta)
    dev.stages.push(stageDev)
    return { results, meta }
  }

  // ---- 參考資料（規格 §6.7） ----
  const frontstage = declaration.frontstage && typeof declaration.frontstage === 'object' ? declaration.frontstage : {}
  // 沒有大綱的輪：用 mvuStart 渲染（本輪改了一半的全部丟棄），階段結果讀起來是空值
  function fallbackReference() {
    return renderFallbackReference({ declaration, compiled, formulas: loaded.formulas, sources, start, inputText, turn, mvuVisibility: input.mvuVisibility, notes, materialNotes })
  }
  // 正常輪：用裁定跑完後的工作副本；沒寫 normal 只給召回的世界書
  function normalReference() {
    if (!Array.isArray(frontstage.normal)) return (sources.recalled || '').trim()
    return renderFrontstage({ names: frontstage.normal, renderer: renderer('writer'), scope })
  }

  // ---- 依序跑階段 ----
  const stages = Array.isArray(declaration.stages) ? declaration.stages : []
  const summary = []
  try {
    for (let index = 0; index < stages.length; index++) {
      const stage = stages[index]
      if (signal && signal.aborted) throw new PjError('PJ_ABORTED', '已取消', { stage: 'ruling' })
      const label = typeof stage.label === 'string' ? stage.label : null
      if (run.stopped !== null) { setStage(stage.id, null); stageStore[stage.id] = { type: stage.type, results: null }; summary.push(stage.id + '：stop 之後沒跑'); order.push({ id: stage.id, type: stage.type, label, skipped: 'stopped' }); continue }
      if (stage.when !== undefined) {
        const go = checkType(renderTemplate(compiled.get('stages[' + index + '].when'), scope), 'bool', 'stages[' + index + '].when')
        if (!go) { setStage(stage.id, null); stageStore[stage.id] = { type: stage.type, results: null }; summary.push(stage.id + '：跳過'); dev.stages.push({ id: stage.id, type: stage.type, skipped: true }); order.push({ id: stage.id, type: stage.type, label, skipped: 'when' }); report({ kind: 'stageDone', index, count: stages.length, id: stage.id, type: stage.type, label, skipped: 'when' }); continue }
      }
      report({ kind: 'stage', index, count: stages.length, id: stage.id, label, type: stage.type })
      const began = Date.now()
      const traceFrom = run.trace.length
      if (stage.type === 'fuzzy') {
        const { results, meta } = await runFuzzy(stage, index)
        setStage(stage.id, results)
        stageStore[stage.id] = { type: 'fuzzy', results, meta }
      } else {
        const before = run.events.length
        const out = runProgramStage({ stage, stagePath: 'stages[' + index + ']', compiled, constants, scope, run })
        setStage(stage.id, out.results)
        stageStore[stage.id] = { type: 'program', results: out.results, events: run.events.slice(before) }
        dev.stages.push({ id: stage.id, type: 'program', results: clone(out.results), events: run.events.length - before, stopped: out.stopped })
      }
      const ms = Date.now() - began
      order.push({ id: stage.id, type: stage.type, label, ms, ...(stage.type === 'program' ? { trace: run.trace.slice(traceFrom).map(({ at, type, label: stepLabel }) => ({ at, type, label: stepLabel })) } : {}), ...(run.stopped !== null ? { stopped: true } : {}) })
      summary.push(stage.id + ' ' + seconds(ms) + ' 秒')
      const stored = stageStore[stage.id]
      report({ kind: 'stageDone', index, count: stages.length, id: stage.id, type: stage.type, label, ms, results: clone(stored.results), meta: clone(stored.meta || null), rolls: run.rolls.filter(roll => roll.stage === stage.id).map(clone) })
    }
    // maxStep：拿最後的值和 mvuStart 比（規格 §5.4）
    const write = (root, segments, value) => {
      run.changes.push({ stage: null, op: 'set', path: formatPath(['mvu', ...segments]), segments, before: readAt(root, segments), after: value })
      writeAt(root, segments, value)
    }
    notes.push(...enforceMaxStep(rules, { working, start, touched: changedValues(run.changes), read: readAt, write }))
  } catch (error) {
    const pj = toPjError(error, 'ruling')
    if (pj.code === 'PJ_ABORTED') throw pj
    return {
      kind: 'fallback',
      reference: fallbackReference(),
      error: pj,
      notes: [...notes, ...materialNotes],
      calls: callsUsed,
      rolls: run.rolls,
      dev: { ...dev, error: { code: pj.code, message: pj.message, detail: pj.detail || null } },
      order: failedOrder(order, stages, pj),
      timing: { judgeMs: Date.now() - startedAt },
    }
  }

  // ---- 事件 → 大綱 ----
  const events = normalizeEvents(run.events, notes)
  let outline
  try {
    if (declaration.outline && typeof declaration.outline.template === 'string') {
      outline = renderCustomOutline({ compiled: compiled.get('outline.template'), scope, events, material: (name, localScope) => judgeMaterials.text(name, localScope) })
    } else outline = renderDefaultOutline({ events, input: inputText, texts: settings.texts })
  } catch (error) {
    const pj = toPjError(error, 'outline')
    return { kind: 'fallback', reference: fallbackReference(), error: pj, notes: [...notes, ...materialNotes], calls: callsUsed, rolls: run.rolls, dev: { ...dev, error: { code: pj.code, message: pj.message } }, order, timing: { judgeMs: Date.now() - startedAt } }
  }
  let reference
  try {
    reference = normalReference()
  } catch (error) {
    const pj = toPjError(error, 'frontstage')
    return { kind: 'fallback', reference: fallbackReference(), error: pj, notes: [...notes, ...materialNotes], calls: callsUsed, rolls: run.rolls, dev: { ...dev, error: { code: pj.code, message: pj.message } }, order, timing: { judgeMs: Date.now() - startedAt } }
  }
  let breakWhen = null
  if (declaration.volumes && declaration.volumes.breakWhen !== undefined) {
    try { breakWhen = checkType(renderTemplate(compiled.get('volumes.breakWhen'), scope), 'bool', 'volumes.breakWhen') } catch (error) { notes.push('volumes.breakWhen 算不出來：' + error.message) }
  }
  const judgeMs = Date.now() - startedAt

  // ---- 潤飾（設計 §5） ----
  let suggestion = null
  const polishDecl = declaration.polish && typeof declaration.polish === 'object' ? declaration.polish : {}
  if (settings.polish && settings.polish.enabled && (events.length || polishDecl.runWhenEmpty === true)) {
    report({ kind: 'polish' })
    suggestion = await runPolish({ host, gameId, settings, polishDecl, scope, compiled, polishMaterials: renderer('polish'), sources, outline, signal, dev, notes })
  }

  return {
    kind: 'normal',
    outline,
    reference,
    suggestion,
    events,
    changes: run.changes,
    rolls: run.rolls,
    stopped: run.stopped,
    breakWhen,
    stages: Object.fromEntries(Object.entries(stageStore).map(([id, stage]) => {
      const origins = collectOrigins(stage.results, scope.provenance)
      const trackers = collectTrackers(stage.results)
      const picked = pickOptionPaths(optionPaths.get(id), stage.results)
      return [id, { type: stage.type, results: clone(stage.results), meta: clone(stage.meta || null), ...(origins ? { origins } : {}), ...(trackers ? { trackers } : {}), ...(picked ? { optionPaths: picked } : {}) }]
    })),
    notes: [...notes, ...materialNotes.filter(item => !notes.includes(item))],
    calls: callsUsed,
    summary,
    dev,
    order,
    timing: { judgeMs, polishMs: Date.now() - startedAt - judgeMs },
  }
}

/** 出錯時補上出錯的那個階段（其餘沒跑到的不列）。 */
function failedOrder(order, stages, error) {
  const at = error && error.detail && error.detail.stage
  if (!at || order.some(item => item.id === at)) return order
  const stage = stages.find(item => item && item.id === at)
  return [...order, { id: at, type: stage ? stage.type : null, label: stage && typeof stage.label === 'string' ? stage.label : null, failed: true }]
}

async function runPolish({ host, gameId, settings, polishDecl, scope, compiled, polishMaterials, sources, outline, signal, dev, notes }) {
  const picked = await pickBackgroundModel(host, gameId, settings.models && settings.models.polish)
  if (!picked.model) { notes.push('沒有可用的潤飾模型，跳過潤飾'); return null }
  const max = Number.isInteger(polishDecl.max) && polishDecl.max > 0 ? polishDecl.max : POLISH_DEFAULT_MAX
  let materials
  let guide = ''
  let guideDynamic = false
  try {
    materials = Array.isArray(polishDecl.context)
      ? polishDecl.context.map(name => polishMaterials.render(name, scope))
      : [{ label: '最近劇情', text: renderStory(sources.history, POLISH_DEFAULT_STORY) }]
    if (typeof polishDecl.guide === 'string') {
      const field = compiled.get('polish.guide')
      guideDynamic = field && field.kind !== 'literal'
      guide = toText(renderTemplate(field || compileTemplate(polishDecl.guide), scope, { material: name => polishMaterials.text(name, scope) }))
    }
  } catch (error) {
    // 裁定已經成功，潤飾的材料或指引寫錯只跳過潤飾
    const pj = toPjError(error, 'polish')
    if (pj.code === 'PJ_ABORTED') throw pj
    dev.polish = { model: picked.model.provider + '/' + picked.model.model, system: '', user: '', error: pj.code + ' ' + pj.message }
    notes.push('潤飾的材料或指引出錯（' + pj.message + '），只交程式大綱')
    return null
  }
  const external = externalOf(sources.sections)
  const sections = external
    .filter(section => sources.sectionAllowed && sources.sectionAllowed('polish', section.plugin))
    .map(section => ({ title: sectionTitle(section, external), text: section.text }))
  const request = buildPolishRequest({ texts: settings.texts, guide, guideDynamic, materials, sections, outline, max })
  const timer = timeoutSignal(signal, settings.timeouts.polish * 1000)
  const began = Date.now()
  dev.polish = { model: picked.model.provider + '/' + picked.model.model, system: request.system, user: request.user }
  try {
    const reply = await callModel(host, { gameId, model: picked.model, system: request.system, user: request.user, purpose: 'polish', signal: timer.signal })
    const text = cleanPolish(reply.text, max)
    dev.polish.reply = reply.text.slice(0, 20000)
    dev.polish.ms = Date.now() - began
    if (!text) { notes.push('潤飾沒有回傳內容，只交程式大綱'); return null }
    return text
  } catch (error) {
    const pj = timer.timedOut() ? new PjError('PJ_TIMEOUT_JUDGE', '潤飾逾時') : toPjError(error, 'polish')
    if (pj.code === 'PJ_ABORTED' && !timer.timedOut()) throw pj
    dev.polish.error = pj.code + ' ' + pj.message
    notes.push('潤飾失敗（' + pj.code + '），只交程式大綱')
    return null
  } finally {
    timer.done()
  }
}

/**
 * fallback 輪的參考資料（規格 §6.7）：用 mvuStart 渲染（本輪改了一半的全部丟棄），階段結果讀起來是空值；
 * 沒寫 fallback 或渲染失敗時用預設參考資料。試跑也用它同時顯示 normal、fallback。
 */
export function renderFallbackReference({ declaration, compiled, formulas = null, sources, start, inputText, turn, mvuVisibility, notes = [], materialNotes = notes }) {
  const frontstage = declaration.frontstage && typeof declaration.frontstage === 'object' ? declaration.frontstage : {}
  const constants = declaration.const && typeof declaration.const === 'object' ? declaration.const : {}
  if (!Array.isArray(frontstage.fallback)) return defaultFallbackReference({ recalled: sources.recalled || '', variables: start, mvuVisibility }).text
  const roots = { mvu: start, mvuStart: start, prev: null, sys: { input: inputText || '', turn }, const: constants }
  for (const stage of Array.isArray(declaration.stages) ? declaration.stages : []) roots[stage.id] = null
  const fallbackScope = createScope(roots, { formulas })
  const writer = createMaterialRenderer({ declaration, compiled, sources: { ...sources, working: start, stages: {} }, target: 'writer', mvuVisibility, notes: materialNotes })
  try {
    return renderFrontstage({ names: frontstage.fallback, renderer: writer, scope: fallbackScope })
  } catch (error) {
    notes.push('fallback 參考資料渲染失敗（' + (error.code || 'error') + '），改用預設')
    return defaultFallbackReference({ recalled: sources.recalled || '', variables: start, mvuVisibility }).text
  }
}

/** 參考資料（規格 §6.7）：依清單渲染寫作用的材料，每份一個標題。 */
export function renderFrontstage({ names, renderer, scope }) {
  const blocks = []
  for (const name of names) {
    const item = renderer.render(name, scope)
    if (item.text && item.text.trim()) blocks.push('〈' + item.label + '〉\n' + item.text.trim())
  }
  return blocks.join('\n\n')
}

