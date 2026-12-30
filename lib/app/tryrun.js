// 試跑與模板預覽（設計.md §10.2 第 3、4 點，介面.md §8.4.2、§8.4.3、§9.5，架構.md §5.5）。
// 只跑裁定：不寫正文、不改變量、不存紀錄、不動版本表（pj-rev）、不推 pj-progress（A2 不出現）。
//
// 用的狀態（和正式裁定同一個起點）：
// - 規則：編輯器裡目前的原文（還沒存也一樣），有錯誤不能試跑。
// - 變量：最新一輪目前顯示版本的變量（宿主 getTurn），再補上前幾輪沒寫回的變化（順延補寫，設計 §7.3）。
// - 歷史：最近 50 輪的正文（宿主 getHistory）；上一輪的 prev 讀時間線的裁定紀錄。
// - 宿主只在正式生成時給的東西試跑拿不到：這一輪召回的世界書、玩家人設、其他插件的段落都是空的，
//   前情摘要不放進寫作請求（結果的提示詞分頁會註明）。
//
// 流程：tryrun/start 回傳試跑編號就先回來，裁定在背景跑；狀態推到 pj-tryrun（只有編輯器訂閱），
// 畫面再用查詢 tryrun 拿完整的狀態和結果。手動作答時跑到每個模糊階段就暫停，等 tryrun/answer。
// 試跑結果只留在記憶體：閒置 10 分鐘、tryrun/stop（關掉編輯器）、同一局開新的試跑時丟掉。

import { PjError, toPjError } from '../core/errors.js'
import { checkRuleText } from '../core/rule-text.js'
import { collectResultNames, loadDeclaration, readInitvar } from '../core/declaration.js'
import { buildMvuRules } from '../core/mvu-rules.js'
import { mvuRoot } from '../core/reference.js'
import { stripHistoryInitvar, createMaterialRenderer } from '../core/materials.js'
import { readJournal, deferredCandidates, readRecord, prevFromRecord, buildRecord } from '../core/record.js'
import { applyRounds, buildOps, withFrom, variableChanges } from '../core/settle.js'
import { renderCustomOutline, renderDefaultOutline, joinOutline } from '../core/outline.js'
import { buildWriterRequest } from '../core/writer-request.js'
import { splitPreset } from '../core/preset.js'
import { sectionAllowed } from '../core/settings.js'
import { fixedRulesFor } from '../core/known-plugins.js'
import { TRYRUN_IDLE_MS, cleanDice, pendingQuestion, placeholderStage, placeholderText, previewMessage } from '../core/tryrun.js'
import { makeRef, restoreOrigins, restoreTrackers } from '../core/formula.js'
import { restoreOptionPaths } from '../core/judge.js'
import { runRuling, rulingScope, renderFrontstage, renderFallbackReference } from './ruling.js'
import { createFloors } from './floors.js'
import { relabelRequests } from '../core/floors.js'
import { estimateTurn, deferredStillValid, rawReplies, requestsOf } from './passthrough.js'

export const TRYRUN_STATE = 'pj-tryrun'
const HISTORY_TURNS = 50

function clone(value) {
  return value === null || value === undefined || typeof value !== 'object' ? value ?? null : JSON.parse(JSON.stringify(value))
}

/** 宿主的歷史（[{ turn, input, text }]）→ 寫作流程用的訊息清單（玩家、正文交錯，帶存檔輪號）。 */
export function historyMessages(items) {
  const out = []
  for (const item of Array.isArray(items) ? items : []) {
    if (!item || !Number.isInteger(item.turn)) continue
    if (typeof item.input === 'string' && item.input.trim()) out.push({ role: 'user', text: item.input, turn: item.turn })
    out.push({ role: 'assistant', text: typeof item.text === 'string' ? item.text : '', turn: item.turn })
  }
  return out
}

/**
 * host、rules 同其他模組；random() 給每次試跑不同的擲骰種子（每次試跑重擲）。
 */
export function createTryrun({ host, rules, floors = createFloors(host), now = () => Date.now(), random = Math.random, idleMs = TRYRUN_IDLE_MS, timers = { setTimeout, clearTimeout } }) {
  const runs = new Map() // id → run
  let counter = 0

  /** 試跑、預覽共用的起點（見檔頭）。 */
  async function context(gameId) {
    const resolved = await rules.resolve(gameId, { hasMvu: true })
    const settings = resolved.settings
    const { mvuVisibility, card } = resolved.cardInfo
    const turnState = await host.getTurnState({ gameId }).catch(() => null)
    const latest = turnState && Number.isInteger(turnState.turn) ? turnState.turn : 0
    const items = latest > 0 ? await host.readHistory({ gameId, from: Math.max(1, latest - HISTORY_TURNS + 1), to: latest }).catch(() => []) : []
    const history = stripHistoryInitvar(historyMessages(items))
    // 變量：最新一輪還在結算時 getTurn 給 null，往前找一輪
    let read = null
    for (let turn = latest; turn >= Math.max(0, latest - 1) && !read; turn--) read = await host.readTurn({ gameId, turn }).catch(() => null)
    const variables = read ? read.variables : null
    const root = mvuRoot(variables)
    const working = root ? clone(root) : {}
    const turn = estimateTurn('normal', turnState, history) || 1
    const notes = []
    const deferred = []
    const journal = resolved.game.readOnly ? { entries: [] } : readJournal(resolved.game.data)
    for (const entry of deferredCandidates(journal, turn, entry => deferredStillValid(entry, history).ok)) {
      if (!deferredStillValid(entry, history).ok) continue
      deferred.push(entry)
    }
    if (root) applyRounds(working, deferred)
    // 畫面上寫樓層數（設計 §3.1）；讀不到就寫 DSH 輪號
    const index = await floors.indexOrNone(gameId)
    if (deferred.length) notes.push('第 ' + deferred.map(item => index.floorOf(item.turn) ?? item.turn).join('、') + ' 輪的變量變化還沒寫進去，試跑先補上')
    if (!root) notes.push('這一局讀不到 MVU 變量，mvu 開頭的值都是空的')
    const fromJournal = deferred.find(item => item.turn === turn - 1)
    let prev = prevFromRecord(null)
    if (fromJournal && fromJournal.state !== 'carried') prev = prevFromRecord(fromJournal.record || null)
    else if (latest > 0) {
      const data = await host.readTurnData({ gameId, turn: latest }).catch(() => null)
      const record = data ? readRecord(data.data) : null
      prev = prevFromRecord(record && record.turn === turn - 1 ? record : null)
    }
    const play = await host.readPlayMaterial({ gameId }).catch(() => null)
    const profile = await host.readCardProfile({ gameId }).catch(() => card)
    const lastInput = [...items].reverse().find(item => item && typeof item.input === 'string' && item.input.trim())
    return {
      resolved, settings, turn, history, prev, notes, mvuVisibility, index,
      initvar: card ? readInitvar(card) : null,
      start: working,
      variablesTurn: read ? read.turn : null,
      variablesFloor: read ? index.floorOf(read.turn) : null,
      defaultInput: lastInput ? lastInput.input : '',
      sources: {
        input: '', history, worldbook: play ? play.worldbookEntries : [], card: profile, persona: '', recalled: '', sections: [],
        sectionAllowed: (target, pluginId) => sectionAllowed(settings, target, pluginId),
      },
    }
  }

  /** 編輯器原文 → 載入好的聲明；有錯誤丟 PJ_RULE_LOAD_FAILED。 */
  function loadText(text, scope, env, stage) {
    if (typeof text !== 'string') throw new PjError('PJ_INTERNAL', '規則原文要是文字', { stage })
    const checked = checkRuleText(text, env, scope === 'game' ? 'game' : 'card')
    if (!checked.ok) throw new PjError('PJ_RULE_LOAD_FAILED', '規則還有 ' + checked.errors.length + ' 個錯誤，先修好才能' + (stage === 'tryrun:preview' ? '預覽' : '試跑'), { stage })
    const loaded = loadDeclaration(checked.value, env)
    if (!loaded.ok) throw new PjError('PJ_RULE_LOAD_FAILED', '規則載入失敗', { stage })
    return loaded
  }

  // ---- 試跑的狀態 ----
  function publish(run) {
    run.seq += 1
    host.publishState({ gameId: run.gameId, name: TRYRUN_STATE, data: { id: run.id, state: run.state, seq: run.seq } })
  }

  function touch(run) {
    run.lastActive = now()
    if (run.timer) timers.clearTimeout(run.timer)
    run.timer = timers.setTimeout(() => drop(run.id, '閒置 10 分鐘'), idleMs)
    if (run.timer && typeof run.timer.unref === 'function') run.timer.unref()
  }

  function drop(id, why) {
    const run = runs.get(id)
    if (!run) return false
    runs.delete(id)
    if (run.timer) timers.clearTimeout(run.timer)
    if (run.state === 'running' || run.state === 'paused') {
      run.controller.abort(new Error(why))
      if (run.pending) { const { reject } = run.pending; run.pending = null; reject(new PjError('PJ_ABORTED', '試跑已停止', { stage: 'tryrun' })) }
    }
    host.publishState({ gameId: run.gameId, name: TRYRUN_STATE, data: { id, state: 'gone', seq: run.seq + 1 } })
    return true
  }

  function view(run) {
    return {
      id: run.id,
      state: run.state,
      mode: run.mode,
      polish: run.polish,
      input: run.input,
      turn: run.turn,
      variablesTurn: run.variablesTurn,
      variablesFloor: run.variablesFloor,
      startedAt: run.startedAt,
      ms: run.ms,
      stage: run.stage,
      pending: run.pending ? run.pending.view : null,
      error: run.error,
      result: run.result,
    }
  }

  async function start({ gameId, scope, text, input, mode = 'manual', polish = false, dice = null }) {
    const ctx = await context(gameId)
    const loaded = loadText(text, scope, ctx.resolved.env, 'tryrun:start')
    // 同一局一次只留一個試跑：開新的就丟掉舊的
    for (const run of [...runs.values()]) if (run.gameId === gameId) drop(run.id, '開了新的試跑')
    counter += 1
    const id = 'tr' + counter + '-' + now().toString(36)
    const inputText = typeof input === 'string' ? input : ctx.defaultInput
    const forced = cleanDice(dice)
    const settings = clone(ctx.settings)
    settings.polish = { ...(settings.polish || {}), enabled: polish === true }
    const run = {
      id, gameId, state: 'running', mode: mode === 'model' ? 'model' : 'manual', polish: polish === true, input: inputText,
      turn: ctx.turn, variablesTurn: ctx.variablesTurn, variablesFloor: ctx.variablesFloor, startedAt: now(), ms: null, stage: null, pending: null,
      error: null, result: null, seq: 0, timer: null, lastActive: now(), controller: new AbortController(),
    }
    runs.set(id, run)
    touch(run)
    host.log('info', '開始試跑（gameId ' + gameId + '，' + (run.mode === 'model' ? '呼叫模型' : '手動作答') + (run.polish ? '，也跑潤飾' : '') + '）')
    publish(run)

    const answerFuzzy = run.mode === 'manual' ? ({ stage, index, questions }) => new Promise((resolve, reject) => {
      if (!runs.has(id)) { reject(new PjError('PJ_ABORTED', '試跑已停止', { stage: 'tryrun' })); return }
      run.state = 'paused'
      run.pending = { resolve, reject, view: { stage: stage.id, label: typeof stage.label === 'string' ? stage.label : null, index, count: loaded.declaration.stages.length, questions: questions.map(pendingQuestion) } }
      touch(run)
      publish(run)
    }) : null

    const begun = now()
    const working = clone(ctx.start)
    runRuling({
      host, gameId, turn: ctx.turn, rawInput: inputText, inputText, loaded, settings, signal: run.controller.signal, mvuVisibility: ctx.mvuVisibility,
      // 每次試跑重擲：擲骰種子多帶一個亂數
      rejudge: Math.floor(random() * 1e9),
      prev: ctx.prev, working, start: clone(ctx.start), rules: buildMvuRules(ctx.initvar),
      sources: { ...ctx.sources, input: inputText },
      onProgress: event => {
        if (!runs.has(id)) return
        if (event.kind === 'stage') { run.stage = { index: event.index, count: event.count, id: event.id, label: event.label || null, type: event.type }; publish(run) }
      },
      answerFuzzy,
      forcedRoll: key => (Object.prototype.hasOwnProperty.call(forced, key) ? forced[key] : null),
    }).then(async ruling => {
      if (!runs.has(id)) return
      run.result = await resultOf({ gameId, ctx, loaded, ruling, inputText, working, settings })
      // 預覽用：裁定結束時的變量（不放進 result，查詢 tryrun 不帶這份大資料）
      run.endWorking = clone(working)
      run.state = 'done'
      run.ms = now() - begun
      run.stage = null
      touch(run)
      host.log('info', '試跑完成（gameId ' + gameId + '，' + (ruling.kind === 'normal' ? '正常' : 'fallback') + '，呼叫 ' + (ruling.calls || 0) + ' 次）')
      publish(run)
    }).catch(error => {
      if (!runs.has(id)) return
      const pj = toPjError(error, 'tryrun')
      run.state = pj.code === 'PJ_ABORTED' ? 'stopped' : 'error'
      run.error = { code: pj.code, message: pj.message }
      run.pending = null
      run.ms = now() - begun
      touch(run)
      if (run.state === 'error') host.log('warn', '試跑出錯（gameId ' + gameId + '）：' + pj.code + ' ' + pj.message)
      publish(run)
    })
    return { id }
  }

  /** 試跑完成後的結果：紀錄畫面用的紀錄、寫作材料（normal、fallback）、提示詞結構。 */
  async function resultOf({ gameId, ctx, loaded, ruling, inputText, working, settings }) {
    const declaration = loaded.declaration
    const ops = ruling.kind === 'normal' ? withFrom(buildOps(ruling.changes), ctx.start) : []
    const record = buildRecord({
      turn: ctx.turn, reason: 'tryrun', ruling, outline: ruling.kind === 'normal' ? ruling.outline : null, ops,
      frontstage: declaration.frontstage && Array.isArray(declaration.frontstage.normal) ? declaration.frontstage.normal : null,
    })
    // 變量變化：試跑不寫回，直接用裁定結束時的工作副本當「之後」
    record.settle = { changes: variableChanges({ ops, end: working }) }
    record.tryrun = true
    const notes = [...ctx.notes]
    const fallback = renderFallbackReference({ declaration, compiled: loaded.compiled, formulas: loaded.formulas, sources: { ...ctx.sources, input: inputText }, start: ctx.start, inputText, turn: ctx.turn, mvuVisibility: ctx.mvuVisibility, notes })
    const outline = ruling.kind === 'normal' ? joinOutline(ruling.outline, ruling.suggestion, settings.texts) : null
    let requests = null
    try {
      const presetRaw = await host.readGenerationPreset({ gameId }).catch(() => null)
      const preset = presetRaw ? splitPreset(presetRaw.text, { entryOverrides: settings.presetEntries }) : null
      const request = buildWriterRequest({
        texts: settings.texts, preset: preset && preset.ok ? preset : null, context: [], history: ctx.history, prologue: '',
        input: inputText, declared: true, reference: ruling.kind === 'normal' ? ruling.reference : ruling.reference, outline,
        presetSections: [], externalSections: [], fixedRules: fixedRulesFor({ gameId, allowed: id => sectionAllowed(settings, 'writer', id) }), seed: gameId + ':tryrun', now: new Date(now()),
      })
      requests = relabelRequests(requestsOf({ turn: ctx.turn, declared: true, reused: null, ruling, request, comparison: null, preset }), ctx.index)
    } catch (error) {
      notes.push('組不出寫作請求：' + (error.code || '') + ' ' + error.message)
    }
    return {
      record,
      raw: rawReplies(ruling.dev),
      calls: ruling.calls || 0,
      normal: ruling.kind === 'normal' ? ruling.reference : null,
      fallback,
      requests,
      notes,
      // 預覽用：各階段的結果與事件
      stages: ruling.stages || null,
      events: ruling.events || [],
    }
  }

  function find(id, gameId) {
    const run = runs.get(id)
    if (!run || (gameId && run.gameId !== gameId)) throw new PjError('PJ_STALE', '這次試跑已經結束或被丟掉了，重新試跑一次', { stage: 'tryrun' })
    return run
  }

  /** 查詢 tryrun。 */
  async function state({ gameId, id }) {
    const run = runs.get(id)
    if (!run || run.gameId !== gameId) return null
    touch(run)
    return view(run)
  }

  /** 動作 tryrun/answer：answers 是 qid → 答案；沒給的題用 default（「用預設答案」就是送空的）。 */
  async function answer({ gameId, id, answers }) {
    const run = find(id, gameId)
    if (run.state !== 'paused' || !run.pending) throw new PjError('PJ_STALE', '試跑現在沒有在等作答', { stage: 'tryrun' })
    const { resolve } = run.pending
    run.pending = null
    run.state = 'running'
    touch(run)
    publish(run)
    resolve(answers && typeof answers === 'object' && !Array.isArray(answers) ? answers : {})
    return { ok: true }
  }

  /** 動作 tryrun/stop：停止並丟掉（關掉編輯器也送這個）。 */
  async function stop({ gameId, id }) {
    const run = runs.get(id)
    if (!run || run.gameId !== gameId) return { ok: true }
    drop(id, '停止')
    host.log('info', '試跑已停止（gameId ' + gameId + '）')
    return { ok: true }
  }

  /**
   * 查詢 tryrun/preview：用編輯器裡的原文渲染一份材料、大綱模板或 frontstage（設計 §10.2 第 4 點）。
   * 變量用本局目前的值；階段結果用這個試跑編號的結果，沒有就顯示佔位。隱藏數值照「查看完整裁定紀錄」決定遮不遮。
   */
  async function preview({ gameId, scope, text, target, id = null }) {
    const ctx = await context(gameId)
    const loaded = loadText(text, scope, ctx.resolved.env, 'tryrun:preview')
    const declaration = loaded.declaration
    const run = id ? runs.get(id) : null
    const trial = run && run.gameId === gameId && run.state === 'done' && run.result && run.result.stages ? run.result : null
    if (run) touch(run)
    const inputText = trial ? run.input : ctx.defaultInput
    const constants = declaration.const && typeof declaration.const === 'object' ? declaration.const : {}
    // 變量：有試跑結果時用試跑裁定後的值（和正式流程算 frontstage、note 的時機一致），沒有就用本局現在的值。
    // frontstage fallback 例外：它是裁定沒跑成時用的，正式流程也是用裁定前的變量
    const fallbackTarget = !!(target && target.kind === 'frontstage' && target.name === 'fallback')
    const afterTrial = !!(trial && run.endWorking) && !fallbackTarget
    const working = afterTrial ? clone(run.endWorking) : clone(ctx.start)
    const stageStore = {}
    const optionPaths = new Map()
    const sc = rulingScope({ working, start: clone(ctx.start), prev: ctx.prev, inputText, turn: ctx.turn, constants, stageStore, optionPaths, formulas: loaded.formulas })
    for (const stage of Array.isArray(declaration.stages) ? declaration.stages : []) {
      const saved = trial && trial.stages[stage.id]
      if (saved) {
        stageStore[stage.id] = { type: saved.type, results: clone(saved.results), meta: clone(saved.meta || null), events: (trial.events || []).filter(event => event.stage === stage.id) }
        restoreOrigins(stageStore[stage.id].results, saved.origins, sc.provenance)
        restoreTrackers(stageStore[stage.id].results, saved.trackers)
        optionPaths.set(stage.id, restoreOptionPaths(saved.optionPaths))
        sc.set(stage.id, makeRef(stageStore[stage.id].results, [stage.id]))
      } else {
        stageStore[stage.id] = { type: stage.type, results: null }
        // 先包成參考再設：佔位物件對任何鍵都說「有」，直接給 scope.set 會被當成已經包好的參考
        const checks = new Map()
        if (stage.type === 'program') collectResultNames(stage.steps, checks, ['check'])
        sc.set(stage.id, makeRef(placeholderStage(stage.id, [...checks.keys()]), [stage.id]))
      }
    }
    const notes = []
    const full = !!(ctx.settings.display && ctx.settings.display.fullRecord)
    // stage 材料：還沒試跑、試跑後才加的階段顯示佔位；試跑過但沒執行的和正式流程一樣是空的
    const sources = { ...ctx.sources, input: inputText, working, stages: stageStore, stagePlaceholder: id => (trial && trial.stages[id] ? '' : placeholderText(id)) }
    const renderer = targetName => createMaterialRenderer({ declaration, compiled: loaded.compiled, sources, target: targetName, mvuVisibility: ctx.mvuVisibility, notes })
    const kind = target && target.kind
    let out = ''
    try {
      if (kind === 'material') out = renderer(full ? 'judge' : 'writer').render(String(target.name), sc.child({ events: trial ? trial.events : [] })).text // 只給大綱用的材料會讀 events
      else if (kind === 'outline') {
        const judge = renderer('judge')
        out = declaration.outline && typeof declaration.outline.template === 'string'
          ? renderCustomOutline({ compiled: loaded.compiled.get('outline.template'), scope: sc, events: trial ? trial.events : [], material: (name, local) => judge.text(name, local) })
          : renderDefaultOutline({ events: trial ? trial.events : [], input: inputText, texts: ctx.settings.texts })
      } else if (kind === 'frontstage' && target.name === 'fallback') {
        out = renderFallbackReference({ declaration, compiled: loaded.compiled, formulas: loaded.formulas, sources, start: clone(ctx.start), inputText, turn: ctx.turn, mvuVisibility: ctx.mvuVisibility, notes })
      } else if (kind === 'frontstage') {
        const names = declaration.frontstage && Array.isArray(declaration.frontstage.normal) ? declaration.frontstage.normal : null
        out = names ? renderFrontstage({ names, renderer: renderer('writer'), scope: sc }) : ''
      } else throw new PjError('PJ_INTERNAL', '不認得的預覽目標', { stage: 'tryrun:preview' })
    } catch (error) {
      const pj = toPjError(error, 'tryrun:preview')
      return { ok: false, error: { code: pj.code, message: previewMessage(pj.message) }, usedTrial: !!trial, variablesFrom: afterTrial ? 'trial' : 'game', variablesTurn: ctx.variablesTurn, variablesFloor: ctx.variablesFloor, notes: [...ctx.notes, ...notes] }
    }
    return { ok: true, text: out, usedTrial: !!trial, variablesFrom: afterTrial ? 'trial' : 'game', variablesTurn: ctx.variablesTurn, variablesFloor: ctx.variablesFloor, masked: !full, notes: [...ctx.notes, ...notes] }
  }

  /** 查詢 tryrun/context：試跑分頁打開時用，預設的玩家輸入（最新一輪的輸入）、用的是第幾輪的變量。 */
  async function info({ gameId }) {
    const ctx = await context(gameId)
    return { defaultInput: ctx.defaultInput, variablesTurn: ctx.variablesTurn, variablesFloor: ctx.variablesFloor, turn: ctx.turn, notes: ctx.notes }
  }

  /** 宿主卸載插件時：全部丟掉。 */
  function stopAll() {
    for (const id of [...runs.keys()]) drop(id, '插件卸載')
  }

  return { start, state, answer, stop, preview, info, stopAll, context, runs }
}
