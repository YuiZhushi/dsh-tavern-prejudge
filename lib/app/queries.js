// 畫面的查詢（架構.md §5.3）：status、turns、record、last-request。M5 只做這四個；其餘的到用得上的里程碑再加。
// 回傳一律是純資料；遮蔽在這裡做完（介面 §8.1.1：看不到的值不離開宿主端）。
// 輪號（turn）一律是 DSH 的存檔輪號；畫面顯示的樓層數另外放在 floor（設計 §3.1、floors.js）。

import { markPending } from '../core/sections.js'
import { mentionsTurn, relabelRequests, relabelNote } from '../core/floors.js'
import { createFloors } from './floors.js'
import { createRules } from './rules.js'
import { readRecord, readJournal } from '../core/record.js'
import { hiddenPatterns } from '../core/reference.js'
import { maskRecord, recordSummary } from '../core/view.js'

/** 輪次清單一頁幾樓。 */
export const TURNS_PAGE = 30
// 同時讀幾輪的紀錄
const READ_PARALLEL = 8

const CHECK_LIMIT = 50

function limitCheck(check) {
  if (!check) return null
  const pick = list => list.slice(0, CHECK_LIMIT).map(item => ({ path: item.path, message: item.message }))
  return { ok: check.ok, errors: pick(check.errors), warnings: pick(check.warnings), more: Math.max(0, check.errors.length + check.warnings.length - CHECK_LIMIT * 2) }
}

export function createQueries({ host, live, settler, store, defaultsStatus, userSettings = () => null, rules = createRules(host, store, { userSettings }), floors = createFloors(host) }) {
  /**
   * 這局的規則狀態（lib/app/rules.js）：active 或 passthrough。
   * reason：none 沒有聲明、error 規則有錯、manual 本局手動直通、newer 本局資料來自較新版。
   * source：card（卡片規則）、copy（本局副本）、null（沒有聲明）。
   * 生成前不知道這局有沒有 MVU 變量：當作有，真的沒有時生成那一輪會改走直通。
   */
  async function modeOf(gameId) {
    const resolved = await rules.resolve(gameId, { hasMvu: true })
    const checkOf = result => result ? { ok: result.ok, errors: result.ok ? [] : result.errors, warnings: result.ok ? (result.warnings || []) : [] } : null
    const active = resolved.source === 'copy' ? resolved.copyCheck : resolved.cardCheck
    return {
      mode: resolved.mode,
      reason: resolved.reason,
      source: resolved.source,
      errors: active && !active.ok ? active.errors.length : 0,
      warnings: active && active.ok && active.warnings ? active.warnings.length : 0,
      manual: resolved.manual,
      copy: resolved.copy ? { turn: resolved.copy.turn, createdAt: resolved.copy.createdAt, stale: resolved.copyStale } : null,
      cardCheck: checkOf(resolved.cardCheck),
      copyCheck: checkOf(resolved.copyCheck),
      resolved,
      settings: resolved.settings,
      hidden: hiddenPatterns(resolved.cardInfo.mvuVisibility),
      journal: resolved.game.readOnly ? { entries: [] } : readJournal(resolved.game.data),
    }
  }

  /** 讀時間線上第 turn 輪自己的紀錄（不是更早的）。 */
  async function recordAt(gameId, turn) {
    const read = await host.readTurnData({ gameId, turn }).catch(() => null)
    if (!read || read.turn !== turn) return null
    return readRecord(read.data)
  }

  /** 和記憶體裡最新一輪是同一筆紀錄：附模型原始回覆。 */
  function rawFor(gameId, record) {
    const latest = live.latestOf(gameId)
    if (!latest || !latest.raw || !latest.record || !record) return null
    return latest.record.turn === record.turn && latest.record.savedAt === record.savedAt ? latest.raw : null
  }

  function progressView(run) {
    if (!run) return null
    return { phase: run.phase, stage: run.stage, done: run.done, count: run.count, turn: run.turn, startedAt: run.startedAt, chars: run.chars }
  }

  async function status({ gameId }) {
    const defaults = await defaultsStatus().catch(() => ({ available: false, reason: '讀不到預設正文生成器' }))
    const mode = await modeOf(gameId)
    const state = await host.getTurnState({ gameId }).catch(() => null)
    const run = live.runOf(gameId)
    // 上一輪摘要：最新一輪寫完才有；生成中或結算中看前一輪
    let last = null
    if (state && Number.isInteger(state.turn) && !state.greeting) {
      const record = await recordAt(gameId, state.turn)
      if (record) last = { turn: state.turn, ...recordSummary(record) }
    }
    return {
      rev: live.revOf(gameId),
      isDefault: !!(defaults && defaults.available && defaults.active),
      defaults,
      mode: mode.mode,
      reason: mode.reason,
      source: mode.source,
      errors: mode.errors,
      warnings: mode.warnings,
      manual: mode.manual,
      copy: mode.copy,
      // 載入檢查的清單（卡片頁、本局頁的規則狀態行點開看，介面 §8.3）
      cardCheck: limitCheck(mode.cardCheck),
      copyCheck: limitCheck(mode.copyCheck),
      missed: live.missedOf(gameId),
      // 敘事阻尼器提醒（M9a、設計 §11.4）：有聲明的卡（規則生效中）而阻尼器開著時提醒；直通的卡不提醒，也不自動關
      damper: mode.mode === 'active' ? await host.damperEnabled().then(read => !!(read && read.available && read.enabled)).catch(() => false) : false,
      latestTurn: state && Number.isInteger(state.turn) ? state.turn : null,
      textVersion: state && typeof state.textVersion === 'string' ? state.textVersion : null,
      busy: !!(state && state.busy),
      greeting: !!(state && state.greeting),
      generating: progressView(run),
      settling: !!(settler && settler.pending(gameId)),
      last,
      display: mode.settings.display,
    }
  }

  /**
   * 輪次清單，新的在前，一頁 30 樓（照樓數算，跳號不影響）。
   * pages：從最新一樓起一共要幾頁；每次整份重讀，新增或回退後才不會漏樓。
   * reach：一定要包含的那一輪（從別處跳過來），頁數不夠就自動加。回傳實際的 pages，more 表示還有更早的。
   */
  async function turns({ gameId, pages = 1, reach = null }) {
    const index = await floors.index(gameId)
    const total = index.rows.length
    let wanted = Math.max(1, Number.isInteger(pages) ? pages : 1)
    const at = Number.isInteger(reach) ? index.rows.findLastIndex(row => row.turn === reach) : -1
    if (at >= 0) wanted = Math.max(wanted, Math.ceil((total - at) / TURNS_PAGE))
    wanted = Math.min(wanted, Math.max(1, Math.ceil(total / TURNS_PAGE)))
    const first = Math.max(0, total - wanted * TURNS_PAGE)
    const rows = index.rows.slice(first).map((row, offset) => ({ ...row, floor: first + offset + 1 })).reverse()
    const items = []
    for (let start = 0; start < rows.length; start += READ_PARALLEL) {
      items.push(...await Promise.all(rows.slice(start, start + READ_PARALLEL).map(async row => {
        const record = await recordAt(gameId, row.turn)
        return { turn: row.turn, floor: row.floor, input: row.input, summary: record ? recordSummary(record) : null }
      })))
    }
    return { latest: index.latest || null, items, pages: wanted, more: first > 0, generating: progressView(live.runOf(gameId)) }
  }

  /**
   * 紀錄裡提到的別的輪附上樓層數：順延到哪一輪、從哪一輪補來的、提醒裡的「第 N 輪」。
   * 存檔裡仍是 DSH 輪號，只有回傳給畫面的這一份換掉；都沒提到就不讀歷史。
   */
  async function withFloors(gameId, value) {
    const settle = value.settle || null
    const changes = settle && Array.isArray(settle.changes) ? settle.changes : null
    const notes = Array.isArray(value.notes) ? value.notes : null
    if (!(settle && settle.deferredTo) && !(changes && changes.some(item => item.deferredFrom)) && !mentionsTurn(notes)) return value
    const index = await floors.indexOrNone(gameId)
    return {
      ...value,
      ...(notes ? { notes: notes.map(note => relabelNote(note, index.floorOf)) } : {}),
      ...(settle ? { settle: {
        ...settle,
        ...(settle.deferredTo ? { deferredToFloor: index.floorOf(settle.deferredTo) } : {}),
        ...(changes ? { changes: changes.map(item => (item.deferredFrom ? { ...item, deferredFromFloor: index.floorOf(item.deferredFrom) } : item)) } : {}),
      } } : {}),
    }
  }

  /**
   * 一輪的紀錄。running 為真時回傳生成中的中間結果（已完成的階段 id；完整內容要等裁定跑完）。
   * 回傳 { state: ok|running|none, turn, input, record?, raw?, reason? }
   * reason：passthrough（沒有紀錄：直通或酒館原生）、gone（已不在歷史裡，可能回退）、waiting（還在等補寫或結算）
   */
  async function record({ gameId, turn, running = false }) {
    const mode = await modeOf(gameId)
    const full = !!(mode.settings.display && mode.settings.display.fullRecord)
    const mask = value => maskRecord(value, { full, hidden: mode.hidden })
    const run = live.runOf(gameId)
    if (running) {
      if (!run) return { state: 'none', reason: 'idle', turn: null }
      const latest = live.latestOf(gameId)
      const ready = latest && latest.record && latest.record.turn === run.turn && run.phase !== 'ruling' && run.phase !== 'preparing'
      if (ready) return { state: 'running', turn: null, storyTurn: run.turn, progress: progressView(run), record: await withFloors(gameId, mask(latest.record)), raw: latest.raw }
      // 裁定還沒跑完：已完成的階段拼成一份暫時的紀錄（事件、大綱裁定完才有）
      const partial = live.partialOf(gameId)
      const draft = {
        kind: 'running', turn: run.turn,
        order: partial.map(({ id, type, label, ms, skipped }) => ({ id, type, label, ms, ...(skipped ? { skipped } : {}) })),
        stages: Object.fromEntries(partial.filter(item => !item.skipped).map(item => [item.id, { type: item.type, results: item.results, ...(item.meta ? { meta: item.meta } : {}) }])),
        rolls: partial.flatMap(item => item.rolls),
      }
      return { state: 'running', turn: null, storyTurn: run.turn, progress: progressView(run), record: mask(draft), raw: null }
    }
    if (!Number.isInteger(turn) || turn < 1) return { state: 'none', reason: 'passthrough', turn: null }
    const history = await host.readHistory({ gameId, from: turn, to: turn }).catch(() => [])
    const inHistory = history.find(item => item.turn === turn)
    const input = inHistory ? inHistory.input : ''
    const saved = await recordAt(gameId, turn)
    if (saved) return { state: 'ok', turn, input, record: await withFloors(gameId, mask(saved)), raw: rawFor(gameId, saved), summary: recordSummary(saved) }
    if (!inHistory) {
      const state = await host.getTurnState({ gameId }).catch(() => null)
      // 最新一輪還在生成或結算中，不在歷史裡
      if (state && state.turn === turn && (state.busy || settler.pending(gameId))) return { state: 'none', reason: 'waiting', turn, input }
      return { state: 'none', reason: 'gone', turn, input }
    }
    if (settler.pending(gameId) || mode.journal.entries.some(entry => entry.hostTurn === turn && entry.state !== 'carried')) return { state: 'none', reason: 'waiting', turn, input }
    return { state: 'none', reason: 'passthrough', turn, input }
  }

  /** 提示詞頁的歷史段落名稱、快取說明、提醒換成樓層數；送出的內容照舊。 */
  async function requestFloors(gameId, value) {
    return relabelRequests(value, await floors.indexOrNone(gameId))
  }

  async function lastRequest({ gameId }) {
    const value = live.requestsOf(gameId)
    const run = live.runOf(gameId)
    let external = value && value.external
    if (external) {
      // 送出之後放行表又改過的，標出還沒套用；設定讀不到就照原樣
      const resolved = await rules.resolve(gameId, { hasMvu: value.hasMvu !== false }).catch(() => null)
      if (resolved) external = Object.fromEntries(Object.entries(external).map(([target, rows]) => [target, markPending(rows, target, resolved.settings)]))
    }
    return { state: value ? 'ok' : 'none', generating: !!run, ...(value ? await requestFloors(gameId, value) : {}), ...(external ? { external } : {}) }
  }

  return { status, turns, record, lastRequest, modeOf }
}
