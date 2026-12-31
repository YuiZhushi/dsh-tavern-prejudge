// 正文生成（設計.md §3.1）。沒有聲明或聲明有錯：直通，用預設參考資料（召回世界書＋完整變量快照）。
// 有效的聲明：順延補寫 → 沿用或裁定（app/ruling.js）→ 大綱（可選潤飾）→ 寫作；程序出錯整輪回滾成 fallback 輪（§3.2）。
// 裁定日誌記 ruled → written，回傳正文前留下記憶體標記，結算交給 app/settle.js（§7）。

import { readInitvar } from '../core/declaration.js'
import { sectionAllowed } from '../core/settings.js'
import { GUIDE_ID, fixedRulesFor } from '../core/known-plugins.js'
import { externalOf, sectionTitle, reportSections } from '../core/sections.js'
import { PjError, toPjError } from '../core/errors.js'
import { hashText } from '../core/hash.js'
import { splitPreset } from '../core/preset.js'
import { buildWriterRequest, groupContext } from '../core/writer-request.js'
import { defaultFallbackReference, mvuRoot, pickMvuVariables } from '../core/reference.js'
import { buildMvuRules } from '../core/mvu-rules.js'
import { joinOutline } from '../core/outline.js'
import { runRuling, renderReused } from './ruling.js'
import { createLive } from './live.js'
import { createGameStore } from './game-store.js'
import { createRules } from './rules.js'
import { stripHistoryInitvar } from '../core/materials.js'
import { snapshotOf, compareSnapshots, describeComparison } from '../core/snapshot.js'
import { buildOps, applyOps, applyRounds, neededLanded, bodyHash, withFrom } from '../core/settle.js'
import { buildGuard } from '../core/owner.js'
import { promptTree, plainTree } from '../core/view.js'
import { OUTPUT_NAME as VOLUMES_OUTPUT, normalizeVolumes, windowHistory, capWindow, prologueText, HARD_CAP_RATIO } from '../core/volumes.js'
import { alreadySettled, settleEntries, readJournal, putEntry, dropEntries, withJournal, deferredCandidates, doubtfulCarried, buildRecord, readRecord, prevFromRecord, ruleHashOf, rejudgeOf, withoutForce } from '../core/record.js'

export const GENERATOR_NAME = 'writer'
const STORY_CHOICES_CUT = /<story_choices>/i
// 宿主給整輪 600 秒；寫作用剩下的時間，再留 10 秒緩衝（設計 §9.4）
export const TURN_BUDGET_MS = 600 * 1000
export const WRITE_MARGIN_MS = 10 * 1000
// 重啟後重新生成時，宿主輪號只能從存檔輪號往前後找：兩套輪號會差幾號（設計 §3.1）
const CONTEXT_SCAN_AHEAD = 8
const CONTEXT_SCAN_BACK = 2

/** 本輪劇情輪號（設計.md §3.1）：歷史最後一則正文的輪號 + 1；歷史沒有輪號時用 getTurnState().turn。宿主輪號另由 observeTurn 取得。
 *  history 要先經過 historyWithoutInput（拿掉本輪還沒寫的空白正文和本輪輸入），一般生成和重生成才會算出同一個輪號。 */
export function estimateTurn(reason, turnState, history) {
  const turns = (history || []).filter(item => item && item.role === 'assistant').map(item => item.turn).filter(Number.isInteger)
  if (turns.length) return Math.max(...turns) + 1
  if (turnState && Number.isInteger(turnState.turn)) return turnState.turn
  return null
}

/** 宿主的歷史整理成「本輪之前」（設計.md §3.1）：
 *  1. 一般生成時，歷史最後面有本輪還沒寫的正文（文字是空的，帶本輪的宿主輪號），先拿掉；
 *  2. 這時最後一則若是玩家訊息，就是本輪輸入（已另外放進末段），也拿掉。
 *  重生成時宿主的歷史本來就不含被取代的正文和它的輸入，兩步都不會動到。（2026-12-18 實測） */
export function historyWithoutInput(history) {
  const list = Array.isArray(history) ? history.slice() : []
  while (list.length) {
    const last = list[list.length - 1]
    if (last && last.role === 'assistant' && !last.greeting && !(typeof last.text === 'string' && last.text.trim())) list.pop()
    else break
  }
  const last = list[list.length - 1]
  return last && last.role === 'user' ? list.slice(0, -1) : list
}

/** 這次請求上下文裡有段落的外部插件 ID（設定頁的放行表用，設計 §9.2）。宿主自己和本插件不算。 */
export function pluginsOf(sections) {
  return [...new Set(externalOf(sections).map(section => section.plugin))]
}

/** getRequestContext 的外部插件段落（設計.md §9.2）。宿主自己的段落（行動選項說明等）不收：不支援前台行動選項（§11.4）。 */
export function readSections(requestContext, settings) {
  const sections = externalOf(requestContext && requestContext.sections)
  const presetSections = []
  const externalSections = []
  for (const section of sections) {
    if (!sectionAllowed(settings, 'writer', section.plugin)) continue
    const title = sectionTitle(section, sections)
    const placement = settings.sectionPlacement && settings.sectionPlacement[section.plugin] === 'preset' ? presetSections : externalSections
    placement.push({ title, text: section.text })
  }
  return { presetSections, externalSections }
}

function cutPreview(text) {
  const match = STORY_CHOICES_CUT.exec(text)
  return match ? text.slice(0, match.index) : text
}

/**
 * 建立直通寫作器。state 放跨輪的記憶體資料（上一輪的快照、已警告過的聲明）。
 * 回傳 generate({ materials, config, signal }) → { text }
 */
/** 順延補寫的那一輪還有效嗎（設計 §7.3 規則 2）：正文還在歷史裡，雜湊對得上。 */
export function deferredStillValid(entry, history) {
  // 歷史上的輪號是存檔輪號：回退過會比劇情輪號大；日誌記的 hostTurn 是請求輪號，可能差一號，重新生成的輪還沒有。
  // 所以不認單一輪號，找輪號不比它小、雜湊相同的正文；turn 回傳實際的存檔輪號
  const bodies = (history || []).filter(item => item && item.role === 'assistant' && !item.greeting && Number.isInteger(item.turn) && (item.turn >= entry.turn || item.turn === entry.hostTurn))
  const same = entry.bodyHash && bodies.find(item => bodyHash(item.text) === entry.bodyHash)
  if (same) return { ok: true, turn: same.turn }
  const body = bodies.find(item => item.turn === entry.turn || item.turn === entry.hostTurn)
  if (!body) return { ok: false, why: '第 ' + entry.turn + ' 輪的正文已不在歷史裡（可能被回退）' }
  return { ok: false, why: '第 ' + entry.turn + ' 輪的正文雜湊對不上（可能被編輯過）' }
}

/** 補了哪幾輪、各是哪一份正文：沿用裁定時要完全相同。 */
const deferredKeyOf = deferred => deferred.map(item => item.turn + ':' + item.bodyHash).join()

/** 裁定的進度事件 → pj-progress（A2「階段 N/M」、B1 生成中逐個出現的階段）。 */
function progressPatch(run, event) {
  if (event.kind === 'stage') return { phase: 'ruling', count: event.count, stage: { index: event.index, count: event.count, id: event.id, label: event.label || null, type: event.type, batch: null } }
  if (event.kind === 'batch' && run && run.stage && run.stage.id === event.id) return { stage: { ...run.stage, batch: { no: event.no, total: event.total } } }
  if (event.kind === 'polish') return { phase: 'polish', stage: null }
  return null
}

/** 模型原始回覆（只留最新一輪，B1 階段詳情）：每個模糊階段每一批的每次嘗試，和潤飾。 */
export function rawReplies(dev) {
  if (!dev) return null
  const stages = {}
  for (const stage of dev.stages || []) {
    if (stage.type !== 'fuzzy' || !Array.isArray(stage.batches)) continue
    stages[stage.id] = stage.batches.map(batch => ({ no: batch.no, model: batch.model, qids: batch.qids, via: batch.via || null, attempts: (batch.attempts || []).map(item => ({ ms: item.ms, text: item.text || '', toolArgs: item.toolArgs || '', error: item.error || null })) }))
  }
  return { stages, polish: dev.polish ? { model: dev.polish.model, reply: dev.polish.reply || null, error: dev.polish.error || null } : null }
}

/** 潤飾有沒有真的送出請求；材料或指引寫錯時沒送，只留錯誤。 */
function polishSent(dev) {
  return !!(dev && dev.polish && (dev.polish.system || dev.polish.user))
}

/** 最近一次的請求（B1 提示詞頁）：寫作一定有；判定各批和潤飾只有這輪真的裁定過才有。 */
export function requestsOf({ turn, declared, reused, ruling, request, comparison, preset, external = null }) {
  const list = [{ id: 'writer', label: '寫作', tree: promptTree(request.parts, comparison) }]
  const dev = ruling && !reused ? ruling.dev : null
  for (const stage of dev ? dev.stages || [] : []) {
    for (const batch of stage.type === 'fuzzy' ? stage.batches || [] : []) {
      list.push({ id: 'judge:' + stage.id + ':' + batch.no, label: '判定 ' + stage.id + ' 第 ' + batch.no + ' 批', model: batch.model, tree: plainTree(batch.system, batch.user) })
    }
  }
  if (polishSent(dev)) list.push({ id: 'polish', label: '潤飾', model: dev.polish.model, tree: plainTree(dev.polish.system, dev.polish.user) })
  for (const item of list) item.chars = item.tree.reduce((total, node) => total + node.chars, 0)
  return {
    turn,
    passthrough: !declared,
    reused: !!reused,
    presetBound: !!(preset && preset.ok),
    notes: request.notes.slice(),
    cache: comparison ? describeComparison(comparison) : null,
    // 其他插件有沒有帶入（介面 §8.1.3）：{ writer: [...], polish: [...] }；試跑不帶，是 null
    external,
    list,
  }
}

export function createPassthroughWriter(host, { userSettings = () => null, now = () => new Date(), budgetMs = TURN_BUDGET_MS, store = createGameStore(host), settler = null, live = createLive(host), volumes = null, rules = createRules(host, store, { userSettings }) } = {}) {
  const lastSnapshots = new Map() // gameId → snapshot
  const lastSettings = new Map() // gameId → 最近一輪合併好的設定（背景分卷用）
  const warnedDeclarations = new Set() // gameId:hash
  const warnedReadOnly = new Set() // gameId
  const tickets = new Map() // gameId → { turn, digest, claimed }：observeTurns 看到的宿主輪號（比照 STcontext）
  const contexts = new Map() // gameId → { turn, inputHash, hostTurn, context }：最近一輪讀到的請求上下文（沒經過放行表），重生成、重試沿用
  const rulings = new Map() // gameId → { key, record, sections }：最近一輪的裁定，重生成、重試沿用的第 1 順位（設計 §3.3）

  /** 分卷（設計 §8）：讀卷、截出窗口、窗口太大時丟最舊的原文。 */
  async function readStory(gameId, prevHost, history, settings) {
    let state = normalizeVolumes(null)
    if (prevHost) {
      const read = await host.readOutput({ gameId, turn: prevHost, name: VOLUMES_OUTPUT }).catch(error => {
        host.log('warn', '讀不到前情摘要（gameId ' + gameId + '）：' + (error.code || '') + ' ' + error.message)
        return null
      })
      state = normalizeVolumes(read ? read.value : null)
      if (state.newer) state = normalizeVolumes(null)
    }
    const windowed = windowHistory(history, state.coveredTo)
    const capped = capWindow(windowed.items, Math.round(settings.history.high * HARD_CAP_RATIO))
    if (capped.dropped) {
      host.log('warn', '原文窗口超過上限，第 ' + capped.dropped.from + '～' + capped.dropped.to + ' 輪沒有摘要，這一輪沒放進提示詞（gameId ' + gameId + '）')
    }
    if (volumes) volumes.noteDropped(gameId, capped.dropped)
    return { history: capped.items, prologue: prologueText(state, settings.texts), coveredTo: state.coveredTo }
  }

  /** 上一輪的 prev：順延補寫的那一輪用日誌裡的紀錄；否則讀時間線，輪號要剛好是上一輪（規格 §3.4）。 */
  /** prevHost：上一輪在宿主的輪號上限（宿主回傳這個輪號以前、目前仍有效的最新一筆）；紀錄的劇情輪號要剛好是本輪減一。 */
  async function readPrev(gameId, turn, deferred, prevHost) {
    const fromJournal = deferred.find(item => item.turn === turn - 1)
    if (fromJournal && fromJournal.record) return prevFromRecord(fromJournal.record) // 補過的，日誌不留紀錄，讀時間線
    if (!Number.isInteger(prevHost) || prevHost < 1) return prevFromRecord(null)
    const read = await host.readTurnData({ gameId, turn: prevHost }).catch(() => null)
    const record = read ? readRecord(read.data) : null
    return prevFromRecord(record && record.turn === turn - 1 ? record : null)
  }

  /** 本局記憶體裡本輪的裁定（同一輪、同一個輸入、規則沒變；不是 fallback 輪）。 */
  function memoryRuling(gameId, turn, inputHash, ruleHash) {
    const mem = rulings.get(gameId)
    const record = mem && mem.record
    return record && record.kind === 'normal' && record.turn === turn && record.inputHash === inputHash && record.ruleHash === ruleHash && record.stages ? mem : null
  }

  /** 沿用只看記憶體（設計 §3.3）：重啟或插件重新載入後重新裁定。重算序號、順延補了哪幾輪也要相同：
   *  補的輪不同，或同一輪後來重寫過（正文雜湊不同），本輪開始時的變量就不同，原本的寫回清單對不上。 */
  function findReusable({ gameId, turn, inputHash, ruleHash, rejudge, deferred }) {
    const mem = memoryRuling(gameId, turn, inputHash, ruleHash)
    if (mem && (mem.record.rejudge || 0) === rejudge && mem.deferredKey === deferredKeyOf(deferred)) return { record: mem.record, sections: mem.sections || null, from: '記憶體' }
    return null
  }

  /**
   * 重生成、重試時的請求上下文（設計 §3.1）：宿主不會重新準備，原本那份還在。
   * 先用記憶體裡同一輪、同一個輸入的那份；沒有（重啟過）就向宿主找輪號最大的一份，輸入相同才用。
   * 輸入不同就當作沒有，不再往更早的輪找：玩家連續兩輪輸入一樣時會拿到上一輪的。
   */
  async function readEarlierContext({ gameId, turn, inputHash, expectInput, turnState }) {
    const saved = contexts.get(gameId)
    const ticket = tickets.get(gameId)
    if (saved && saved.turn === turn && saved.inputHash === inputHash && (!ticket || ticket.turn === saved.hostTurn)) {
      return { context: saved.context, reason: null, note: '外部段落沿用本輪第一次生成時讀到的' }
    }
    const base = Math.max(turn || 0, turnState && Number.isInteger(turnState.turn) ? turnState.turn : 0)
    const candidates = []
    for (let at = base + CONTEXT_SCAN_AHEAD; at >= Math.max(1, base - CONTEXT_SCAN_BACK); at--) candidates.push(at)
    let failed = null
    let failedAt = 0
    const reads = await Promise.all(candidates.map(at => host.getRequestContext({ gameId, turn: at }).catch(error => { failed = error; failedAt = Math.max(failedAt, at); return null })))
    if (failed) host.log('warn', '重新生成時讀不到本輪的外部段落（gameId ' + gameId + '）：' + failed.code)
    const latest = reads.find(Boolean)
    if (!latest) return { context: null, reason: failed ? 'error' : 'missing', note: '重生成或重試，找不到本輪原本的請求' }
    if (latest.input !== expectInput) return { context: null, reason: failedAt > latest.turn ? 'error' : 'input', note: '重生成或重試，宿主第 ' + latest.turn + ' 輪的請求對不上本輪輸入' }
    contexts.set(gameId, { turn, inputHash, hostTurn: ticket ? ticket.turn : latest.turn, context: latest })
    return { context: latest, reason: null, note: '重新讀取宿主第 ' + latest.turn + ' 輪的請求上下文' }
  }

  function reportRuling(gameId, event) {
    if (event.kind === 'stageDone') { live.stageDone(gameId, event); return }
    const patch = progressPatch(live.runOf(gameId), event)
    if (patch) live.update(gameId, patch)
  }

  /** 寫一筆裁定日誌；失敗只記警告（這一輪寫回仍可靠記憶體標記完成）。 */
  async function writeJournal(gameId, entry) {
    try {
      const saved = await store.update(gameId, data => withJournal(data, putEntry(readJournal(data), entry)))
      return saved !== null
    } catch (error) {
      host.log('warn', '裁定日誌存不進本局資料（gameId ' + gameId + '，第 ' + entry.turn + ' 輪）：' + (error.code || '') + ' ' + error.message)
      return false
    }
  }

  async function generate({ materials, signal }, progress = {}) {
    const turnStartedAt = Date.now()
    const gameId = materials && materials.gameId
    if (!gameId) throw new PjError('PJ_MATERIAL_UNAVAILABLE', '宿主沒有給 gameId', { stage: 'writer:materials' })

    // 1～2：規則與輪的種類（lib/app/rules.js：卡庫最新版的聲明或本局副本、本局直通開關、三層設定）
    const variables = pickMvuVariables(materials.state)
    const resolved = await rules.resolve(gameId, { hasMvu: !!variables })
    const { mvuVisibility, card } = resolved.cardInfo
    const declaration = resolved.declaration
    const initvar = card ? readInitvar(card) : null
    const game = resolved.game
    const loaded = resolved.loaded
    let declared = resolved.mode === 'active'
    const settings = resolved.settings
    lastSettings.set(gameId, settings)
    const checkResult = resolved.source === 'copy' ? resolved.copyCheck : resolved.cardCheck
    if (checkResult) {
      const key = gameId + ':' + resolved.source + ':' + hashText(JSON.stringify(declaration))
      const label = resolved.source === 'copy' ? '本局副本' : '聲明'
      if (!warnedDeclarations.has(key)) {
        warnedDeclarations.add(key)
        if (checkResult.ok && checkResult.warnings && checkResult.warnings.length) host.log('info', label + '載入有 ' + checkResult.warnings.length + ' 個提醒（gameId ' + gameId + '）：' + checkResult.warnings.slice(0, 3).map(item => item.path + '：' + item.message).join('；'))
        if (!checkResult.ok) host.log('warn', label + '載入失敗，本局改用直通與預設參考資料（gameId ' + gameId + '，' + checkResult.errors.length + ' 個錯誤）：' + checkResult.errors.slice(0, 3).map(error => error.path + '：' + error.message).join('；'))
      }
    }
    // 本局資料來自較新版插件：不能安全寫日誌，這局改走直通（設計 §3.1 步驟 2、架構 §4.4）
    if (resolved.reason === 'newer' && !warnedReadOnly.has(gameId)) {
      warnedReadOnly.add(gameId)
      host.log('warn', '本局由較新版正文前裁定建立，更新插件前暫以直通執行，不覆蓋存檔資料（gameId ' + gameId + '）')
    }

    // 輪號、外部段落
    const turnState = await host.getTurnState({ gameId }).catch(() => null)
    // 先算輪號用的「本輪之前」，再拿掉開場白的 <initvar> 區塊（寫作請求和判定材料都用這份）
    const history = stripHistoryInitvar(historyWithoutInput(materials.history))
    const turn = estimateTurn(materials.reason, turnState, history)
    progress.turn = turn
    live.update(gameId, { turn })
    // 存檔輪號（設計 §3.1）：歷史訊息上的 turn 就是存檔輪號。上一輪＝歷史裡最後一則正文的輪號；本輪的存檔輪號在下面依來源推算。
    const lastHostTurn = Math.max(0, ...history.filter(item => item && item.role === 'assistant').map(item => Number(item.turn) || 0))
    const prevHost = lastHostTurn > 0 ? lastHostTurn : null
    // 本輪的存檔輪號：只有一般生成時從 observeTurns 知道（存進日誌，順延補存紀錄用）；重生成、重試不知道，也不需要
    let hostTurn = null
    // 請求上下文：一般生成比照 STcontext，只認 observeTurns 看到的宿主輪號，輸入要對得上，只用一次。
    // 重生成、重試時宿主不會重新準備，改用原本那一份（readEarlierContext）。
    let requestContext = null
    let contextNote = ''
    let contextReason = 'normal' // 沒讀到時的原因（提示詞頁，core/sections.js）
    const expectInput = (materials.input && (materials.input.text || materials.input.raw)) || ''
    const contextInputHash = hashText(materials.input && typeof materials.input.raw === 'string' ? materials.input.raw : '')
    if (materials.reason !== 'normal') {
      const earlier = await readEarlierContext({ gameId, turn, inputHash: contextInputHash, expectInput, turnState })
      requestContext = earlier.context
      contextNote = earlier.note
      contextReason = earlier.reason
    } else {
      contexts.delete(gameId)
      const ticket = tickets.get(gameId)
      const raw = materials.input && typeof materials.input.raw === 'string' ? materials.input.raw : ''
      if (!ticket || ticket.claimed || ticket.digest !== hashText(raw)) contextNote = '沒有對得上本輪輸入的宿主輪號'
      else {
        ticket.claimed = true
        hostTurn = ticket.turn
        const read = await host.getRequestContext({ gameId, turn: ticket.turn }).catch(error => {
          host.log('warn', '讀不到本輪的外部段落（gameId ' + gameId + '，宿主第 ' + ticket.turn + ' 輪）：' + error.code)
          contextReason = 'error'
          return null
        })
        if (read && read.turn === ticket.turn && (typeof read.input !== 'string' || read.input === expectInput)) {
          requestContext = read
          contexts.set(gameId, { turn, inputHash: contextInputHash, hostTurn: ticket.turn, context: read })
          if (contexts.size > 64) contexts.delete(contexts.keys().next().value)
          contextNote = '請求上下文用宿主第 ' + ticket.turn + ' 輪'
        } else contextNote = read ? '宿主第 ' + ticket.turn + ' 輪的請求對不上本輪輸入' : '宿主第 ' + ticket.turn + ' 輪沒有請求上下文'
      }
    }
    // 3～5：工作副本、順延補寫、凍結 mvuStart（設計 §3.1、§7.3）。正常、沿用、fallback、直通都要補。
    const root = mvuRoot(variables)
    const working = root ? JSON.parse(JSON.stringify(root)) : {}
    const doubted = settler && !game.readOnly ? await settler.resolveSuspects(gameId, history) : null
    let journal = game.readOnly ? { entries: [] } : readJournal(doubted || game.data)
    // 變量寫回了、日誌卻沒清成的輪：只清日誌，不能再補一次（設計 §7.3 規則 11）
    const bodies = history.filter(item => item && item.role === 'assistant' && Number.isInteger(item.turn))
    for (const entry of journal.entries.filter(item => item.state === 'written' && item.turn < turn)) {
      const valid = deferredStillValid(entry, history)
      const at = valid.ok ? valid.turn : [entry.hostTurn, entry.turn].find(item => bodies.some(body => body.turn === item))
      if (!Number.isInteger(at) || !journal.entries.includes(entry)) continue
      const settledIn = async item => {
        const read = await host.readTurnData({ gameId, turn: item }).catch(() => null)
        return read && read.turn === item ? readRecord(read.data) : null
      }
      const found = alreadySettled(entry, await settledIn(at), valid.ok)
      if (!found) continue
      let clean = from => settleEntries(from, entry.turn, entry.deferred || [], entry.bodyHash || null)
      if (found.deferredTo !== null) {
        // 在後面某一輪補上的：補上它的那份正文要還在（雜湊相同，或編輯過、紀錄還在）才算數
        const body = bodies.find(item => item.turn === found.deferredTo)
        if (!body) continue
        const hash = bodyHash(body.text)
        if (!found.hashes.includes(hash)) {
          const there = await settledIn(found.deferredTo)
          if (!there || !there.settle || Number.isInteger(there.settle.deferredTo)) continue
        }
        const story = Math.max(0, ...bodies.map(item => item.turn).filter(item => item < found.deferredTo)) + 1
        clean = from => settleEntries(from, story, [entry.turn], hash)
      }
      journal = clean(journal)
      host.log('info', '第 ' + entry.turn + ' 輪的變量變化先前已經寫回，只清掉日誌（gameId ' + gameId + '）')
      await store.update(gameId, data => withJournal(data, clean(readJournal(data)))).catch(error => {
        host.log('warn', '第 ' + entry.turn + ' 輪的裁定日誌清不掉（gameId ' + gameId + '）：' + (error.code || '') + ' ' + error.message)
      })
    }
    const deferred = []
    const invalid = []
    const notes = []
    const hashes = history.filter(item => item && item.role === 'assistant').map(item => bodyHash(item.text))
    for (const entry of deferredCandidates(journal, turn, entry => deferredStillValid(entry, history).ok)) {
      const valid = deferredStillValid(entry, history)
      if (!valid.ok) { invalid.push(entry.turn); 
        notes.push(valid.why + '，第 ' + entry.turn + ' 輪的變量變化已無法補上')
        const doubtful = doubtfulCarried(journal, entry, hashes)
        if (doubtful.length) notes.push('第 ' + doubtful.join('、') + ' 輪的變量變化可能也沒補上，請核對變量')
        continue
      }
      deferred.push({ turn: entry.turn, hostTurn: valid.turn, bodyHash: entry.bodyHash, ops: entry.ops || [], landed: entry.landed, record: entry.record || null, again: entry.state === 'carried' })
    }
    // 順延的輪加進清單的項目，在本輪開始時的位置；本輪的寫回清單照這個位置寫，結算時才對得回去
    const carried = root ? applyRounds(working, deferred) : { placed: [], landed: [] }
    deferred.forEach((item, index) => { item.placed = carried.placed[index] })
    if (invalid.length) {
      host.log('warn', notes.join('；') + '（gameId ' + gameId + '）')
      await store.update(gameId, data => withJournal(data, dropEntries(readJournal(data), invalid))).catch(() => {})
    }
    if (deferred.length) notes.push('第 ' + deferred.map(item => item.turn).join('、') + ' 輪的變量變化沒寫進去，本輪補上')
    const start = JSON.parse(JSON.stringify(working))

    // 預設
    const presetRaw = await host.readGenerationPreset({ gameId })
    const preset = presetRaw ? splitPreset(presetRaw.text, { entryOverrides: settings.presetEntries }) : null
    if (preset && !preset.ok) host.log('warn', '酒館預設解析不了，本輪只用插件寫作規範：' + preset.error)

    const groups = groupContext(materials.context)
    const recalled = groups.recalled.map(item => item.text.trim()).join('\n\n')
    // 指引（宿主 Guide，M9a）：宿主合成一段、不標插件，所以整份一列（known-plugins.js）。
    // 有聲明時：放行給判定（預設）就放進判定請求；放行給寫作（預設關）就放 ④ 外部段落區。沒有聲明的直通照舊放在預設區之後（writer-request.js）。
    const guideText = groups.guide.map(item => item.text.trim()).filter(Boolean).join('\n\n')
    const inputRaw = materials.input && typeof materials.input.raw === 'string' ? materials.input.raw : ''
    const inputText = materials.input ? materials.input.text || materials.input.raw || '' : ''

    // 6～9：沿用或裁定（有效聲明）；直通用預設參考資料，變量用 mvuStart（含順延補寫）
    let referenceText
    let outline = null
    let ruling = null
    let reused = null // 沿用時：'記憶體'｜'裁定日誌'｜'裁定紀錄'
    let record = null
    let ops = []
    let sectionsUsed = requestContext && Array.isArray(requestContext.sections) ? requestContext.sections : null
    const ruleHash = ruleHashOf(declaration)
    const inputHash = hashText(inputRaw)
    let rejudge = 0
    let journaled = false
    if (declared) {
      // 重算序號、一次性 forceRejudge 標記（設計 §3.3「重新裁定並重生成」）。重生成時不知道被重寫那一輪的存檔輪號，所以：
      // 有標記、而且標記的輪號比歷史最後一則正文新（就是被重寫的那一輪）→ 用它的序號、整套重跑；
      // 沒有標記 → 沿用記憶體裡那份的序號（沒有就是 0）。一般生成是新的一輪，序號 0。
      const mark = game.data && game.data.forceRejudge
      let force = false
      if (materials.reason !== 'normal' && mark && Number.isSafeInteger(mark.turn) && mark.turn > lastHostTurn) {
        force = true
        rejudge = rejudgeOf(game.data, mark.turn)
        await store.update(gameId, data => withoutForce(data)).catch(() => {})
      } else if (materials.reason !== 'normal') {
        const mem = memoryRuling(gameId, turn, inputHash, ruleHash)
        rejudge = mem ? mem.record.rejudge || 0 : 0
      }
      const sources = {
        input: inputText,
        history,
        worldbook: null,
        card: null,
        persona: groups.persona.map(item => item.text.trim()).join('\n\n'),
        recalled,
        sections: sectionsUsed || [],
        sectionAllowed: (target, pluginId) => sectionAllowed(settings, target, pluginId),
        guide: guideText && sectionAllowed(settings, 'judge', GUIDE_ID) ? guideText : '',
      }
      const loadSources = async () => {
        const play = await host.readPlayMaterial({ gameId }).catch(error => {
          host.log('warn', '讀不到世界書條目（gameId ' + gameId + '）：' + (error.code || error.message))
          return null
        })
        sources.worldbook = play ? play.worldbookEntries : []
        sources.card = await host.readCardProfile({ gameId }).catch(() => card)
      }
      // 上一輪的 prev（規格 §3.4）：順延補寫的那一輪先看日誌裡的紀錄，否則讀時間線，輪號要剛好是上一輪
      const prev = await readPrev(gameId, turn, deferred, prevHost)

      // 沿用（設計 §3.3）：重生成或重試、同一輪同一個輸入、同一個重算序號、規則沒變、上次不是 fallback 輪
      if (materials.reason !== 'normal' && !force) {
        const found = findReusable({ gameId, turn, inputHash, ruleHash, rejudge, deferred })
        if (found) {
          const reuseWorking = JSON.parse(JSON.stringify(start))
          applyOps(reuseWorking, found.record.ops || [])
          if (!sectionsUsed && found.sections) { sectionsUsed = found.sections; sources.sections = found.sections }
          try {
            await loadSources()
            const rendered = renderReused({ turn, inputText, loaded, settings, sources, working: reuseWorking, start, prev, saved: found.record, mvuVisibility })
            ruling = { ...rendered, calls: 0, rolls: found.record.rolls || [], stages: found.record.stages, changes: found.record.changes || [], breakWhen: found.record.breakWhen ?? null }
            // 沿用的輪：紀錄照舊，另標 reused（A3、紀錄頁顯示「沿用」）
            record = { ...found.record, reused: true }
            ops = withFrom(found.record.ops || [], start)
            reused = found.from
            live.setLatest(gameId, { record, raw: null })
            if (rendered.notes.length) notes.push(...rendered.notes)
          } catch (error) {
            const pj = toPjError(error, 'reuse')
            notes.push('沿用時重新渲染失敗（' + pj.code + '），改為重新裁定')
          }
        }
      }
      if (!ruling) {
        if (!sources.worldbook) await loadSources()
        const startedAt = Date.now()
        progress.phase = '裁定中'
        const runWorking = JSON.parse(JSON.stringify(start))
        ruling = await runRuling({
          host, gameId, turn, rawInput: inputRaw, inputText, loaded, settings, signal, mvuVisibility, rejudge, prev,
          working: runWorking, start: JSON.parse(JSON.stringify(start)), rules: buildMvuRules(initvar), sources,
          onProgress: event => reportRuling(gameId, event),
        })
        ruling.ms = Date.now() - startedAt
        if (ruling.kind === 'fallback') host.log('warn', '第 ' + turn + ' 輪裁定出錯，改為自然續寫（gameId ' + gameId + '）：' + ruling.error.code + ' ' + ruling.error.message)
        ops = ruling.kind === 'normal' ? withFrom(buildOps(ruling.changes), start) : []
        record = buildRecord({
          turn, reason: materials.reason, ruling, outline: ruling.kind === 'normal' ? ruling.outline : null, rejudge, ruleHash, inputHash, ops,
          deferred: deferred.map(item => item.turn),
          frontstage: declaration.frontstage && Array.isArray(declaration.frontstage.normal) ? declaration.frontstage.normal : null,
          sections: (sectionsUsed || []).filter(item => item && item.plugin).map(item => item.plugin + (item.name ? '：' + item.name : '')),
          savedAt: now().toISOString(),
        })
        live.setLatest(gameId, { record, raw: rawReplies(ruling.dev) })
        if (ruling.kind === 'normal') {
          rulings.set(gameId, { turn, inputHash, ruleHash, rejudge, deferredKey: deferredKeyOf(deferred), record, sections: sectionsUsed })
          // 日誌記 ruled（沿用的不重記，設計 §3.1 步驟 9）
          journaled = await writeJournal(gameId, { turn, hostTurn, state: 'ruled', inputHash, ruleHash, rejudge, ops, landed: neededLanded(carried.landed, ops), deferred: deferred.map(item => item.turn), record, reuse: { sections: sectionsUsed } })
          if (journaled) progress.journaledTurn = turn
        } else rulings.delete(gameId)
      }
      referenceText = ruling.reference
      if (ruling.kind === 'normal') outline = joinOutline(ruling.outline, ruling.suggestion, settings.texts)
    } else {
      const startVariables = root && root !== variables ? { ...variables, stat_data: start } : root ? start : variables
      referenceText = defaultFallbackReference({ recalled, variables: startVariables, mvuVisibility }).text
    }
    const { presetSections, externalSections } = readSections(sectionsUsed ? { sections: sectionsUsed } : null, settings)
    if (declared && guideText && sectionAllowed(settings, 'writer', GUIDE_ID)) externalSections.push({ title: settings.texts.writer.headers.guide, text: guideText })
    const fixedRules = fixedRulesFor({ gameId, allowed: id => sectionAllowed(settings, 'writer', id) })
    if (reused && !requestContext && sectionsUsed) contextNote = '外部段落沿用本輪裁定時存下的'

    // ③ 前情與歷史窗口（設計 §6.2、§8）：上一輪以前存下的卷；還沒存好（剛切卷）就照舊多帶幾輪原文
    const story = await readStory(gameId, prevHost, history, settings)

    const request = buildWriterRequest({
      texts: settings.texts,
      preset: preset && preset.ok ? preset : null,
      context: materials.context,
      history: story.history,
      prologue: story.prologue,
      input: materials.input ? materials.input.text || materials.input.raw : '',
      identities: materials.identities,
      declared,
      reference: referenceText,
      outline,
      guidance: materials.guidance,
      presetSections,
      externalSections,
      fixedRules,
      seed: gameId + ':' + turn + ':' + (materials.operationId || ''),
      now: now(),
    })

    // 寫作模型：設定沒指定就用本局前台模型
    const model = (settings.models && settings.models.writer) || await host.foregroundModel({ gameId })
    if (!model) throw new PjError('PJ_MODEL_NOT_CONFIGURED', '這一局沒有前台模型，無法寫正文', { stage: 'writer:model' })

    // 快照比對（只記結構，不記內容）
    const snapshot = snapshotOf(request)
    const comparison = compareSnapshots(lastSnapshots.get(gameId), snapshot)
    lastSnapshots.set(gameId, snapshot)

    // 串流寫作，節流推送預覽
    const interval = Math.max(200, Math.round((settings.display.previewInterval || 0.5) * 1000))
    const preview = settings.display.streamPreview !== false
    let text = ''
    let lastPush = 0
    let usage = null
    let finishReason = null
    const startedAt = Date.now()
    // 寫作預覽（A2）：每 interval 最多推一次整段原文；沒開串流預覽時只推字數
    // thinking：推理模型還在思考、正文還沒開始（A2 顯示「模型思考中」，設計 §6.3）
    let thinking = false
    const push = async (phase, force) => {
      const at = Date.now()
      if (!force && at - lastPush < interval) return
      lastPush = at
      const shown = cutPreview(text)
      live.update(gameId, { phase, stage: null, chars: shown.length, text: preview ? shown : null, thinking: thinking && !text })
    }
    live.notePlugins(gameId, pluginsOf(sectionsUsed))
    const report = target => reportSections({
      target, sections: sectionsUsed, read: !!sectionsUsed, reason: contextReason, settings, sources: resolved.sources, seen: live.pluginsOf(gameId), guide: guideText, guideNative: !declared, outline: ruling && typeof ruling.outline === 'string' ? ruling.outline : '',
    })
    const external = { writer: report('writer'), ...(ruling && !reused && polishSent(ruling.dev) ? { polish: report('polish') } : {}) }
    // hasMvu：查詢時用同一個條件解析設定，才分得出放行表有沒有改過
    live.setRequests(gameId, { ...requestsOf({ turn, declared, reused, ruling, request, comparison, preset, external }), hasMvu: !!variables })
    await push('writing', true)
    // 寫作時限：整輪 600 秒扣掉前面實際用掉的時間，再留 10 秒；到了就自己中止並丟 PJ_TIMEOUT_WRITE
    const writeBudget = Math.max(1, turnStartedAt + budgetMs - WRITE_MARGIN_MS - Date.now())
    const writeController = new AbortController()
    let writeTimedOut = false
    const writeTimer = setTimeout(() => { writeTimedOut = true; writeController.abort() }, writeBudget)
    const onAbort = () => writeController.abort()
    if (signal) { if (signal.aborted) writeController.abort(); else signal.addEventListener('abort', onAbort, { once: true }) }
    try {
      progress.phase = '寫作中'
      for await (const chunk of host.streamModel({
        gameId, model, system: request.system, messages: request.messages,
        // 不帶溫度和最大輸出：和酒館原生前台一樣交給 DSH 的模型設定（設計 §6.1）
        purpose: 'writer', signal: writeController.signal,
      })) {
        if (chunk.type === 'text') { const first = !text; text += chunk.text; await push('writing', first) }
        else if (chunk.type === 'reasoning') { if (!thinking && !text) { thinking = true; await push('writing', true) } }
        else if (chunk.type === 'usage') usage = chunk.usage
        else if (chunk.type === 'finish') finishReason = chunk.finishReason
      }
    } catch (error) {
      if (writeTimedOut) throw new PjError('PJ_TIMEOUT_WRITE', '寫作超過時限（' + Math.round(writeBudget / 1000) + ' 秒）', { stage: 'writer:stream' })
      throw error
    } finally {
      clearTimeout(writeTimer)
      if (signal) signal.removeEventListener('abort', onAbort)
    }
    if (!text.trim()) {
      if (finishReason === 'length') throw new PjError('PJ_MODEL_EMPTY', '輸出上限用完了還沒寫出正文（推理模型的思考也算在上限內），請到 DSH 的模型設定調高這個模型的最大輸出，或換一個模型', { stage: 'writer:response', detail: { finishReason } })
      throw new PjError('PJ_MODEL_EMPTY', '寫作模型沒有回傳正文', { stage: 'writer:response' })
    }

    live.noteOutput(gameId, text)

    // 11：日誌記 written（含正文雜湊；fallback 輪、直通不寫），留下記憶體標記給結算（設計 §3.1、§7.1 第 4 點）
    const hash = bodyHash(text)
    const kind = !declared ? 'passthrough' : ruling.kind
    // 程序管的路徑要守住的值：本輪開始的變量套上本輪寫回清單（設計 §7.1「路徑歸屬」）；fallback 輪沒有變化，守住本輪開始的值
    const ownership = declared && root && loaded && loaded.ownership ? loaded.ownership : null
    let guard = []
    if (ownership) {
      const end = JSON.parse(JSON.stringify(start))
      applyOps(end, ops || [])
      guard = buildGuard(ownership, end)
    }
    if (kind === 'normal') {
      await writeJournal(gameId, { turn, hostTurn, state: 'written', bodyHash: hash, inputHash, ruleHash, rejudge, ops, landed: neededLanded(carried.landed, ops), deferred: deferred.map(item => item.turn), record, reuse: { sections: sectionsUsed }, ownership, guard })
    } else if (deferred.some(item => item.again)) {
      // 這一輪沒有自己的變化，但補了以前補過的輪：記一筆，萬一又沒寫回，下一輪才知道還要再補
      await writeJournal(gameId, { turn, hostTurn, state: 'written', bodyHash: hash, ops: [], landed: [], deferred: deferred.map(item => item.turn), record: null })
    }
    // 直通、fallback 重寫了還沒寫回的輪：原本的裁定跟著舊正文作廢，結算才不會照輪號認領、把舊變化寫進新正文（設計 §7.3 規則 9）。
    // 直通另外留一個空的記憶體標記，日誌這次沒刪成也不會認到舊的
    const replaced = kind !== 'normal' && (journal.entries.some(entry => entry.turn === turn) || (settler && settler.pendingFor(gameId) || {}).turn === turn)
    if (replaced && !deferred.some(item => item.again)) {
      await store.update(gameId, data => withJournal(data, dropEntries(readJournal(data), [turn]))).catch(error => {
        host.log('warn', '第 ' + turn + ' 輪原本的裁定日誌刪不掉（gameId ' + gameId + '）：' + (error.code || '') + ' ' + error.message)
      })
    }
    if (settler && (kind !== 'passthrough' || deferred.length || replaced)) {
      settler.mark(gameId, { turn, kind, reason: materials.reason, bodyHash: hash, ops, landed: neededLanded(carried.landed, ops), deferred, record: kind === 'passthrough' ? null : record, ownership, guard, skipTexts: settings.texts.settle || null })
    }

    const mode = !declared ? '直通寫作' : ruling.kind === 'fallback' ? '自然續寫（裁定出錯）' : '裁定寫作'
    const rulingNote = !ruling ? '' : reused ? '；沿用本輪裁定（' + reused + '，沒有再呼叫判定）'
      : '；裁定 ' + Math.round((ruling.ms || 0) / 100) / 10 + ' 秒、判定呼叫 ' + ruling.calls + ' 次'
        + (ruling.kind === 'normal' ? '、事件 ' + ruling.events.length + ' 件、骰子 ' + ruling.rolls.filter(roll => roll.type !== 'pick').length + ' 次' + (ruling.rolls.some(roll => roll.type === 'pick') ? '、抽選 ' + ruling.rolls.filter(roll => roll.type === 'pick').length + ' 次' : '') + (ruling.suggestion ? '、有寫作建議' : '') : '')
        + (ruling.notes.length ? '、提醒 ' + ruling.notes.length + ' 條：' + ruling.notes.slice(0, 5).join('；').slice(0, 600) : '')
    host.log('info', '第 ' + turn + ' 輪' + mode + '完成（gameId ' + gameId + '，' + materials.reason + '）：'
      + request.parts.filter(part => part.id !== 'tail').length + ' 段、' + request.messages.length + ' 則訊息、正文 ' + text.length + ' 字、'
      + Math.round((Date.now() - startedAt) / 100) / 10 + ' 秒'
      + (finishReason === 'length' ? '、輸出到達上限被截斷' : '')
      + rulingNote
      + '；' + contextNote
      + '；' + describeComparison(comparison)
      + (usage ? '；用量 ' + JSON.stringify(usage).slice(0, 300) : '')
      + (request.notes.length ? '；' + request.notes.join('；') : '')
      + (ops.length || deferred.length ? '；寫回清單 ' + ops.length + ' 項' + (deferred.length ? '、順延補寫第 ' + deferred.map(item => item.turn).join('、') + ' 輪' : '') : '')
      + (notes.length ? '；' + notes.join('；') : ''))
    return { text }
  }

  return {
    async generate(args) {
      // 停止時記一行 info（設計.md §3.1）：第幾輪、停在哪個階段；沒有輪號時寫「本輪」
      const progress = { turn: null, phase: '準備中' }
      const liveGame = args && args.materials ? args.materials.gameId : null
      if (liveGame) live.begin(liveGame, { operationId: args.materials.operationId || null, reason: args.materials.reason || null })
      try {
        return await generate(args, progress)
      } catch (error) {
        const pj = toPjError(error, 'writer')
        const gameId = args && args.materials ? args.materials.gameId : ''
        const reason = args && args.materials ? args.materials.reason : ''
        live.noteDiag(gameId, { kind: pj.code === 'PJ_ABORTED' ? 'stopped' : 'error', turn: progress.turn || null, code: pj.code, stage: pj.stage || null })
        if (pj.code === 'PJ_ABORTED') {
          host.log('info', (progress.turn ? '第 ' + progress.turn + ' 輪' : '本輪') + '被停止（' + progress.phase + '；gameId ' + gameId + '，' + reason + '）')
          // 玩家取消：丟掉這輪的一切，這次記下的 ruled 一起清掉（設計 §3.3）；宿主報錯重試要沿用，所以其他失敗保留
          if (progress.journaledTurn) {
            const at = progress.journaledTurn
            rulings.delete(gameId)
            await store.update(gameId, data => {
              const journal = readJournal(data)
              const entry = journal.entries.find(item => item.turn === at)
              return entry && entry.state === 'ruled' ? withJournal(data, dropEntries(journal, [at])) : undefined
            }).catch(() => {})
          }
        } else host.log('warn', '寫作失敗：' + pj.code + ' ' + pj.stage + ' ' + pj.message)
        throw pj
      } finally {
        if (liveGame) live.end(liveGame)
      }
    },
    /** 這局最近一輪合併好的設定（背景分卷用）；這次啟動還沒寫過就是 null。 */
    settingsOf: gameId => lastSettings.get(gameId) || null,
    /** 宿主準備正文請求時呼叫（host.observeTurns）：記下宿主輪號和輸入的雜湊，不留輸入原文。 */
    observeTurn({ gameId, turn, input }) {
      if (typeof gameId !== 'string' || !gameId) return
      if (!Number.isSafeInteger(turn) || turn <= 0 || typeof input !== 'string') { tickets.delete(gameId); return }
      tickets.set(gameId, { turn, digest: hashText(input), claimed: false })
      if (tickets.size > 64) tickets.delete(tickets.keys().next().value)
    },
    /** 清掉這局記憶體裡的裁定（「重新裁定並重生成」用）。 */
    forget(gameId) { rulings.delete(gameId) },
    /** 測試用：上一輪快照 */
    lastSnapshot(gameId) { return lastSnapshots.get(gameId) || null },
  }
}
