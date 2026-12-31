// 結算與持久化（設計.md §7）：告知書記跳過的路徑（settlementSection）、書記之後寫回變量和存裁定紀錄
// （settlementTask 'after'）、時間線變了清日誌（onTimelineChanged）。
// 只處理本插件寫的輪：先看記憶體標記，重啟後看裁定日誌（§7.1 第 4 點）；輪號對不上時用正文雜湊認領（§7.3）。
// 只用傳進來的 host（架構.md §7.2 第 4 條）。

import { applyRounds, opPaths, plainPath, valueAt, bodyHash, pointerSegments, restorePaths, variableChanges } from '../core/settle.js'
import { skipLists, skipText, enforceGuard, ownerOf } from '../core/owner.js'
import { readJournal, settleEntries, rollbackJournal, undoRollbackJournal, replacedByOthers, readSuspects, withSuspects, withJournal, slimRecord, fitRecord, readRecord, withLastRecord, readLastRecord, DETAILED_TURNS } from '../core/record.js'
import { DEFAULT_TEXTS } from '../core/texts.js'
import { toPjError } from '../core/errors.js'

export const SECTION_NAME = 'skip-paths'
export const TASK_NAME = 'apply-changes'
export const TASK_TITLE = '寫回裁定的變量'
const KEEP_RECORDS = 10 // 記憶體留最近幾輪的紀錄，正文被編輯時搬到新版本用

function clone(value) {
  return value === null || value === undefined || typeof value !== 'object' ? value ?? null : JSON.parse(JSON.stringify(value))
}
function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

/**
 * pending（記憶體標記，每局一筆）：{ turn, kind: normal|fallback|passthrough, reason（宿主的生成原因）, announced（重新生成的通知來過了）, bodyHash, ops, deferred: [{ turn, ops, landed, placed, record }], landed, record,
 *   landed 是更早的輪加進清單的項目在那一輪開始時的位置（core/settle.js 的 applyRounds）；
 *   placed 是補順延時實際改在哪裡，只在記憶體、只給變化清單用；
 *   ownership（路徑歸屬）, guard（程序管的路徑要守住的值）, skipTexts（告知書記的固定文字） }
 * 由寫作器在回傳正文前呼叫 mark() 寫入。
 * isDefault()：目前的正文生成器是不是本插件（true／false，看不出來是 null）。
 */
export function createSettler(host, store, live = null, { isDefault = null } = {}) {
  const pending = new Map()
  // 重新生成了、但看不出是本插件寫的輪：gameId → 存檔輪號清單（本局資料也存一份，重啟後要用）。
  // 這些輪不照輪號認領，要正文雜湊相同才算（設計 §7.3 規則 12）
  const suspects = new Map()
  const deciding = new Map() // gameId → Promise：正在看這次重新生成是不是本插件寫的，結算要等它
  // 最近一輪結算完的是哪一輪、volumes.breakWhen 的結果（分卷用，設計 §8.3）。只在記憶體。
  const settled = new Map()
  // 已存進時間線的紀錄：gameId → Map(存檔輪號 → { textVersion, record })。正文被編輯後版本變了，靠它補存（設計 §7.2）。
  const kept = new Map()
  const carrying = new Map() // gameId → Promise，補存一次一個

  function keep(gameId, turn, textVersion, record) {
    if (typeof textVersion !== 'string' || !textVersion) return
    const list = kept.get(gameId) || new Map()
    list.set(turn, { textVersion, record })
    for (const old of [...list.keys()].sort((a, b) => a - b).slice(0, Math.max(0, list.size - KEEP_RECORDS))) list.delete(old)
    kept.set(gameId, list)
  }

  /** 忘掉第 from 輪起的紀錄（回退、重新生成、換別人寫）：不能把舊紀錄補到別的正文上。 */
  async function forget(gameId, from) {
    const list = kept.get(gameId)
    if (list) for (const turn of [...list.keys()]) if (turn >= from) list.delete(turn)
    const { data } = await store.read(gameId)
    const last = readLastRecord(data)
    if (last && last.turn >= from) await store.update(gameId, current => {
      const now = readLastRecord(current)
      return now && now.turn >= from ? withLastRecord(current, null) : undefined
    })
  }

  /** 正文被編輯過的輪：版本變了、新版本上沒有紀錄，就把原來的紀錄補存上去。宿主的編輯通知不帶輪號，所以逐輪比對版本。 */
  function carry(gameId) {
    const work = async () => {
      await deciding.get(gameId) // 剛重新生成的那一輪，舊紀錄要先忘掉
      const list = new Map(kept.get(gameId) || [])
      const last = readLastRecord((await store.read(gameId)).data)
      if (last && !list.has(last.turn)) list.set(last.turn, last)
      for (const [turn, item] of list) {
        const now = await host.readTurn({ gameId, turn }).catch(() => null)
        if (!now || !now.textVersion || now.textVersion === item.textVersion) continue
        const read = await host.readTurnData({ gameId, turn })
        if (!(read && read.turn === turn)) {
          if (!await saveRecord(gameId, turn, now.textVersion, item.record, '編輯後的裁定紀錄')) continue
          host.log('info', '第 ' + turn + ' 輪正文被編輯，裁定紀錄已搬到新版本（gameId ' + gameId + '）')
          if (live) live.bump(gameId, 'records', 'status')
        } else keep(gameId, turn, now.textVersion, item.record)
        if (last && last.turn === turn) await store.update(gameId, data => withLastRecord(data, { turn, textVersion: now.textVersion, record: last.record }))
      }
    }
    const next = (carrying.get(gameId) || Promise.resolve()).catch(() => {}).then(work)
    carrying.set(gameId, next)
    next.finally(() => { if (carrying.get(gameId) === next) carrying.delete(gameId) }).catch(() => {})
    return next
  }

  async function suspectsOf(gameId) {
    await deciding.get(gameId)
    return suspects.get(gameId) || readSuspects((await store.read(gameId)).data)
  }
  async function setSuspects(gameId, turns) {
    suspects.set(gameId, turns)
    await store.update(gameId, data => (JSON.stringify(readSuspects(data)) === JSON.stringify(turns) ? undefined : withSuspects(data, turns))).catch(error => {
      host.log('warn', '重新生成的標記存不進本局資料（gameId ' + gameId + '）：' + (error.code || '') + ' ' + error.message)
    })
  }
  /** 目前的正文生成器是不是本插件；看不出來、太久沒回答是 null（結算會等這個答案，不能一直等）。 */
  function defaultNow() {
    if (!isDefault) return Promise.resolve(null)
    let timer = null
    const late = new Promise(resolve => { timer = setTimeout(() => resolve(null), 2000) })
    return Promise.race([Promise.resolve().then(isDefault).catch(() => null), late]).finally(() => clearTimeout(timer))
  }
  /** 重新生成的通知來了：本插件寫的回傳 true。寫完沒被宿主收下的那次也會留著標記，所以再看目前是不是由本插件寫。 */
  async function wroteThis(gameId) {
    const mem = pending.get(gameId)
    if (!mem || !mem.reason || mem.reason === 'normal' || mem.announced) return false
    mem.announced = true
    // 寫完時預設已經切走的，是寫到一半才切：宿主照樣收下這一份
    return (await mem.wasDefault) === false || (await defaultNow()) !== false
  }
  /** 存檔第 turn 輪之前那一則正文的存檔輪號；讀不到是 null。 */
  async function beforeOf(gameId, turn) {
    const rows = await host.readHistory({ gameId, from: Math.max(1, turn - 49), to: turn }).catch(() => [])
    const turns = rows.map(row => row.turn).filter(at => at < turn)
    return turns.length ? Math.max(...turns) : null
  }
  async function replaced(gameId, turn, before) {
    const mem = pending.get(gameId)
    if (mem && mem.turn > before && mem.turn <= turn) pending.delete(gameId)
    let changed = false
    await store.update(gameId, data => {
      const next = replacedByOthers(data, turn, before)
      changed = !!next
      return next
    })
    if (changed) host.log('info', '第 ' + turn + ' 輪改由別人重新生成，原本的裁定不寫回（gameId ' + gameId + '）')
  }
  /**
   * 寫新的一輪之前：還沒結算過（宿主跳過）的可疑輪，照歷史裡現在的正文處理掉。
   * 回傳處理後的本局資料；沒有可疑輪是 null。存不進去只記警告，不擋寫作，下一輪再處理。
   */
  async function resolveSuspects(gameId, history) {
    const list = await suspectsOf(gameId)
    if (!list.length) return null
    const bodies = history.filter(item => item && item.role === 'assistant' && Number.isInteger(item.turn))
    const clean = from => {
      let data = from
      for (const turn of list) {
        const body = bodies.find(item => item.turn === turn)
        if (!body) continue
        const hash = bodyHash(body.text)
        if (readJournal(data).entries.some(entry => entry.state === 'written' && entry.turn <= turn && entry.bodyHash === hash)) continue
        const earlier = bodies.map(item => item.turn).filter(at => at < turn)
        data = replacedByOthers(data, turn, earlier.length ? Math.max(...earlier) : turn - 1) || data
      }
      return withSuspects(data, [])
    }
    const { data } = await store.read(gameId)
    try {
      await store.update(gameId, clean)
      suspects.set(gameId, [])
      host.log('info', '第 ' + list.join('、') + ' 輪重新生成過、沒有結算，已照現在的正文整理裁定日誌（gameId ' + gameId + '）')
    } catch (error) {
      suspects.set(gameId, list.filter(turn => bodies.some(item => item.turn === turn)))
      host.log('warn', '重新生成過的輪整理不了裁定日誌（gameId ' + gameId + '）：' + (error.code || '') + ' ' + error.message)
    }
    return clean(data)
  }

  /** 這一輪是不是本插件寫的；是的話回傳要處理的內容。claim 表示輪號對不上、靠正文雜湊認領。 */
  async function findOurs(gameId, turn, text) {
    const hash = typeof text === 'string' && text ? bodyHash(text) : null
    const suspect = (await suspectsOf(gameId)).includes(turn)
    const mem = pending.get(gameId)
    if (mem) {
      if (suspect && mem.bodyHash !== hash) return null
      if (mem.turn === turn) return { ...mem, source: 'memory', journalTurn: mem.turn }
      if (hash && mem.bodyHash === hash && mem.turn < turn) return { ...mem, source: 'memory', claimed: true, journalTurn: mem.turn, turn }
      return null
    }
    const { data } = await store.read(gameId)
    const journal = readJournal(data)
    const written = journal.entries.filter(entry => entry.state === 'written')
    let entry = written.find(item => (suspect ? item.turn <= turn && hash && item.bodyHash === hash : item.turn === turn))
    let claimed = false
    if (!entry && hash) {
      const latest = written[written.length - 1]
      if (latest && latest.turn < turn && latest.bodyHash === hash) { entry = latest; claimed = true }
    }
    if (!entry) return null
    const deferred = (entry.deferred || []).map(at => journal.entries.find(item => item.turn === at)).filter(Boolean)
      .map(item => ({ turn: item.turn, hostTurn: Number.isInteger(item.hostTurn) ? item.hostTurn : null, ops: item.ops || [], landed: item.landed, record: item.record || null }))
    return { turn, journalTurn: entry.turn, kind: 'normal', bodyHash: entry.bodyHash, ops: entry.ops || [], landed: entry.landed, deferred, record: entry.record || null,
      ownership: entry.ownership || null, guard: entry.guard || [], skipTexts: null, source: 'journal', claimed }
  }

  /** 寫回清單動到的路徑，取到清單那一層（不列清單裡的位置）。 */
  function changedSegments(ops) {
    return ops.map(op => {
      const segments = op.segments || []
      const cut = segments.findIndex(part => typeof part !== 'string')
      return cut < 0 ? segments : segments.slice(0, cut)
    }).filter(segments => segments.length)
  }

  function allOps(ours) {
    return [...ours.deferred.flatMap(item => item.ops || []), ...(ours.ops || [])]
  }

  async function section({ gameId, turn, text }) {
    if (!gameId || !Number.isInteger(turn)) return ''
    const ours = await findOurs(gameId, turn, text)
    if (!ours) return ''
    const texts = { ...DEFAULT_TEXTS.settle, ...(ours.skipTexts || {}) }
    return skipText(skipLists(ours.ownership, changedSegments(allOps(ours))), texts)
  }

  async function saveRecord(gameId, turn, textVersion, record, label) {
    try {
      const data = fitRecord(record)
      const saved = await host.saveTurnData({ gameId, turn, ...(textVersion ? { textVersion } : {}), data })
      keep(gameId, turn, (saved && saved.textVersion) || textVersion, data)
      return true
    } catch (error) {
      host.log('warn', label + '存不進時間線（gameId ' + gameId + '，第 ' + turn + ' 輪）：' + (error.code || '') + ' ' + error.message)
      return false
    }
  }

  /** 第 N−100 輪改寫成精簡版（架構 §4.3）；那一輪不在了就略過。 */
  async function slimOld(gameId, turn) {
    const at = turn - DETAILED_TURNS
    if (at < 1) return
    try {
      const old = await host.readTurnData({ gameId, turn: at })
      const record = old && old.turn === at ? readRecord(old.data) : null
      if (!record || record.detail === false) return
      await host.saveTurnData({ gameId, turn: at, textVersion: old.textVersion, data: slimRecord(record) })
    } catch (error) {
      if (error.code !== 'PJ_STALE') host.log('warn', '第 ' + at + ' 輪的裁定紀錄改精簡版失敗：' + (error.code || '') + ' ' + error.message)
    }
  }

  async function after({ gameId, turn, textVersion, rawText, variables, signal }) {
    if (!gameId || !Number.isInteger(turn)) return
    // 事後偵測（設計 §11.3）：每一輪結算都看一次是不是本插件寫的
    if (live && live.checkSettled(gameId, turn, rawText)) live.bump(gameId, 'status', 'alerts')
    const ours = await findOurs(gameId, turn, rawText)
    if (!ours || !ours.record) {
      // 這一輪現在的正文沒有裁定紀錄（別人寫的、直通）：舊紀錄不能再補上來
      const read = await host.readTurnData({ gameId, turn }).catch(() => null)
      if (!(read && read.turn === turn)) await forget(gameId, turn)
    }
    if (!ours && (await suspectsOf(gameId)).includes(turn)) {
      await replaced(gameId, turn, (await beforeOf(gameId, turn)) ?? turn - 1)
      await setSuspects(gameId, (await suspectsOf(gameId)).filter(at => at !== turn))
    }
    if (!ours) return
    const ops = allOps(ours)
    const notes = []
    let rejected = []
    let restored = []
    let wrote = 0
    let reverted = []
    let changes = []
    const guard = Array.isArray(ours.guard) ? ours.guard : []
    if ((ops.length || guard.length) && variables && isObject(variables.stat_data)) {
      const next = clone(variables)
      // 順延的和本輪的一輪一輪套：各輪的位置各自換算（設計 §7.3）
      const { placed } = applyRounds(next.stat_data, [...ours.deferred, { turn: ours.journalTurn, ops: ours.ops, landed: ours.landed }])
      const applied = guard.length ? clone(next.stat_data) : next.stat_data
      // 程序管的路徑：書記還是改了就改回（設計 §7.1 第 2 點）
      reverted = enforceGuard(next.stat_data, guard)
      // 守住的路徑最後就是裁定時的樣子：有沒有套上都不影響，不用提醒，變化清單也照裁定時的位置看
      const held = guard.filter(item => item.owner !== 'program' || JSON.stringify(valueAt(next.stat_data, item.segments)) === JSON.stringify(item.value))
      const covers = segments => ownerOf({ program: held.filter(item => item.owner === 'program').map(item => item.segments), shared: guard.filter(item => item.owner !== 'program').map(item => item.segments) }, segments) === 'program'
      for (const op of placed.flat()) if (op.why && !covers(op.segments)) notes.push(plainPath(op.path) + '：' + op.why)
      if (signal && signal.aborted) return
      if (JSON.stringify(next.stat_data) !== JSON.stringify(variables.stat_data)) try {
        await host.setVariables({ gameId, turn, textVersion, variables: next })
      } catch (error) {
        const pj = toPjError(error, 'settle:variables')
        const failures = pj.code === 'PJ_RULE_CHANGE_INVALID' && pj.detail && Array.isArray(pj.detail.failures) ? pj.detail.failures : []
        if (!failures.length) throw pj
        // 被拒絕的路徑還原成書記更新後的值，其餘照寫，重送一次（設計 §7.3）
        rejected = failures
        restored = restorePaths(next.stat_data, variables.stat_data, failures.map(item => pointerSegments(item.path)), ops)
        host.log('warn', '第 ' + turn + ' 輪寫回被宿主拒絕 ' + failures.length + ' 處，還原這些路徑後重送：' + failures.slice(0, 5).map(item => item.message || item.path).join('；'))
        if (signal && signal.aborted) return
        await host.setVariables({ gameId, turn, textVersion, variables: next })
      }
      wrote = opPaths(ops).length
      // 變量變化清單（A3、紀錄頁）：本輪的和順延補上的分開標
      const failed = restored.map(segments => ({ segments }))
      const common = { end: next.stat_data, ...(guard.length ? { applied } : {}), scribe: variables.stat_data, rejected: failed }
      const ruledRounds = [...ours.deferred.map(item => item.placed || item.ops || []), ours.ops || []]
      const ruledFrom = index => ({ covers, placed: ruledRounds[index], later: ruledRounds.slice(index + 1).flat() })
      changes = [
        ...ours.deferred.flatMap((item, index) => variableChanges({ ...common, ops: item.ops || [], placed: placed[index], ruled: ruledFrom(index), later: placed.slice(index + 1).flat(), deferredFrom: item.turn })),
        ...variableChanges({ ...common, ops: ours.ops || [], placed: placed[placed.length - 1], ruled: ruledFrom(ours.deferred.length), reverted: guard.filter(item => item.owner === 'program' && reverted.includes(item.segments.join('.'))).map(item => item.segments) }),
      ]
      if (reverted.length) host.log('warn', '第 ' + turn + ' 輪書記改了程序管的路徑，已改回（gameId ' + gameId + '）：' + reverted.slice(0, 10).join('、') + (reverted.length > 10 ? ' 等 ' + reverted.length + ' 個' : ''))
    } else if (ops.length) notes.push('這一輪沒有 MVU 變量（stat_data），變化沒寫回')
    if (signal && signal.aborted) return

    // 紀錄：本輪（綁這個正文版本），順延的那幾輪補存（綁它們目前顯示的版本）
    // 紀錄的 turn 保留劇情輪號，宿主輪號另記 hostTurn（設計 §7.2）
    const stored = !!ours.record && await saveRecord(gameId, turn, textVersion, { ...ours.record, hostTurn: turn, settle: { rejected, notes, wrote, reverted, changes } }, '裁定紀錄')
    for (const item of ours.deferred) {
      // 以前補過、現在再補一次的，日誌裡沒有紀錄：改時間線上原本那一筆，記下新的補寫位置
      let record = item.record
      if (!record && Number.isInteger(item.hostTurn)) {
        const read = await host.readTurnData({ gameId, turn: item.hostTurn }).catch(() => null)
        record = read && read.turn === item.hostTurn ? readRecord(read.data) : null
      }
      if (!record) continue
      const deferredHashes = [...new Set([ours.bodyHash, typeof rawText === 'string' && rawText ? bodyHash(rawText) : null].filter(Boolean))]
      if (Number.isInteger(item.hostTurn)) await saveRecord(gameId, item.hostTurn, null, { ...record, hostTurn: item.hostTurn, settle: { deferredTo: turn, deferredHashes } }, '順延的裁定紀錄')
      else notes.push('第 ' + item.turn + ' 輪不知道宿主輪號，它的裁定紀錄沒補存')
    }
    await slimOld(gameId, turn)

    // 日誌：本輪的刪掉；順延補上的留著標成 carried，重新生成這一輪時還要再補（設計 §7.3 規則 4）
    await store.update(gameId, data => {
      const journal = readJournal(data)
      const mine = stored && kept.has(gameId) ? kept.get(gameId).get(turn) : null
      const next = mine ? withLastRecord(data, { turn, ...mine }) : data
      const after = settleEntries(journal, ours.journalTurn, ours.deferred.map(item => item.turn), ours.bodyHash || null)
      if (JSON.stringify(after.entries) === JSON.stringify(journal.entries)) return mine ? next : undefined
      return withJournal(next, after)
    })
    const mem = pending.get(gameId)
    if (mem && mem.journalTurn === ours.journalTurn) pending.delete(gameId)
    const doubted = await suspectsOf(gameId)
    if (doubted.includes(turn)) await setSuspects(gameId, doubted.filter(at => at !== turn))
    settled.set(gameId, { turn, breakWhen: ours.record && ours.record.breakWhen === true })
    if (live) live.bump(gameId, 'records', 'status')

    host.log('info', '第 ' + turn + ' 輪結算完成（gameId ' + gameId + '）：寫回 ' + wrote + ' 個路徑'
      + (ours.deferred.length ? '；第 ' + ours.deferred.map(item => item.turn).join('、') + ' 輪的變量變化已在第 ' + turn + ' 輪補上' : '')
      + (ours.claimed ? '；日誌第 ' + ours.journalTurn + ' 輪用正文雜湊認領為第 ' + turn + ' 輪' : '')
      + (reverted.length ? '；改回 ' + reverted.length + ' 個書記改過的程序路徑' : '')
      + (rejected.length ? '；被拒絕 ' + rejected.length + ' 處（已還原）' : '')
      + (notes.length ? '；' + notes.slice(0, 5).join('；') : '')
      + '；來源 ' + (ours.source === 'memory' ? '記憶體' : '裁定日誌'))
  }

  async function timeline({ gameId, kind, turn }) {
    // 宿主發出通知後不等我們做完就開始結算，所以這一段要在第一個 await 之前做完
    if (gameId && kind === 'regenerate' && Number.isInteger(turn)) {
      const work = Promise.all([
        // 舊紀錄忘不掉（存檔失敗）也要照樣判斷是誰寫的
        forget(gameId, turn).catch(error => host.log('warn', '舊的裁定紀錄清不掉（gameId ' + gameId + '）：' + error.message)),
        wroteThis(gameId),
      ]).then(async ([, mine]) => {
        if (mine) return
        const list = suspects.get(gameId) || readSuspects((await store.read(gameId)).data)
        await setSuspects(gameId, [...list.filter(at => at !== turn), turn])
      }).catch(error => host.log('warn', '看不出第 ' + turn + ' 輪是誰重新生成的（gameId ' + gameId + '）：' + error.message))
      deciding.set(gameId, work)
      work.finally(() => { if (deciding.get(gameId) === work) deciding.delete(gameId) })
      await work
    }
    // 回退、重生成、分支：紀錄可能作廢，畫面重查（架構 §5.2）
    if (gameId && live) live.bump(gameId, 'records', 'volumes', 'status')
    if (!gameId) return
    if (kind === 'edit') return carry(gameId)
    if (kind === 'undo-rollback') {
      // 回退時清掉的日誌放回來：那幾輪還沒寫回的變化，之後才補得上
      await store.update(gameId, undoRollbackJournal)
      // 撤銷回退：原本的紀錄又讀得到了，重新記住最新一輪
      const state = await host.getTurnState({ gameId }).catch(() => null)
      const read = state && Number.isInteger(state.turn) ? await host.readTurnData({ gameId, turn: state.turn }).catch(() => null) : null
      const record = read && read.turn === state.turn ? readRecord(read.data) : null
      if (!record) return
      keep(gameId, read.turn, read.textVersion, record)
      // 回退時存檔裡的那一份也忘掉了，重啟後編輯正文還要靠它搬紀錄
      await store.update(gameId, data => withLastRecord(data, { turn: read.turn, textVersion: read.textVersion, record })).catch(error => {
        host.log('warn', '撤銷回退後，最近一輪的裁定紀錄存不進本局資料（gameId ' + gameId + '）：' + error.message)
      })
      return
    }
    if (kind !== 'rollback' || !Number.isInteger(turn)) return
    // 「回退一步」時宿主給的是被回退掉的那一輪，不是剩下的最新一輪
    const state = await host.getTurnState({ gameId }).catch(() => null)
    const gone = !(await host.readTurn({ gameId, turn }).catch(() => true)) && !(state && state.turn === turn)
    // 輪號可能跳過號，剩下的最新一輪要用讀的；還在結算的那一輪只有 getTurnState 看得到
    const rest = gone ? [state && state.turn, await beforeOf(gameId, turn)].filter(at => Number.isInteger(at) && at < turn) : []
    const left = !gone ? turn : rest.length ? Math.max(...rest) : turn - 1
    await forget(gameId, left + 1)
    const mem = pending.get(gameId)
    if (mem && mem.turn > left) pending.delete(gameId)
    await store.update(gameId, data => rollbackJournal(data, left))
  }

  return {
    /** 寫作器回傳正文前呼叫：記下這一輪由本插件寫（記憶體標記）。 */
    mark(gameId, entry) {
      const value = { ...entry, journalTurn: entry.turn, wasDefault: entry.reason && entry.reason !== 'normal' ? defaultNow() : null }
      pending.set(gameId, value)
    },
    /** 最近一輪結算完的是哪一輪（{ turn, breakWhen }|null）。 */
    settledInfo: gameId => settled.get(gameId) || null,
    /** 這一局有沒有寫完、還沒結算的輪（A3「變量結算中」）。 */
    pending: gameId => pending.has(gameId),
    /** 這一局的記憶體標記（寫作器看直通是不是重寫了還沒寫回的輪）。 */
    pendingFor: gameId => pending.get(gameId) || null,
    resolveSuspects,
    section,
    after,
    timeline,
    /** 編輯正文後宿主會對新版本再發一次 onTurnSettled：漏掉編輯通知時由這裡補存。 */
    carry,
    findOurs,
  }
}
