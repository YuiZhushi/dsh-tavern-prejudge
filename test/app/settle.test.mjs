// M4：結算與持久化（設計.md §7、§3.3）。用假 host 模擬宿主的落盤 → 書記 → after 任務。
// 架構.md §7.6 M4 清單「不在 DSH 測、由自動測試涵蓋」的項目都在這裡。

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { buildOps } from '../../lib/core/settle.js'
import { createApp } from '../../lib/app/index.js'
import { readInitvar } from '../../lib/core/declaration.js'
import { bodyHash } from '../../lib/core/settle.js'
import { JOURNAL_FIELD, readJournal, settleEntries, putEntry } from '../../lib/core/record.js'
import { DEFAULT_TEXTS } from '../../lib/core/texts.js'
import { createFakeHost } from '../fakes/host.js'

const card = name => JSON.parse(readFileSync(new URL('../cards/' + name + '.card.json', import.meta.url), 'utf8')).data
const forest = card('forest-herbs')
const plain = card('forest-herbs-plain')
const runtimeError = card('forest-herbs-runtime-error')
const INIT = readInitvar(forest).value
const STAT = INIT.stat_data || INIT
const MODEL = { provider: 'p', model: 'm' }
const GREETING = { role: 'assistant', text: '清晨的霧還沒散。', turn: 1, greeting: true }

const ANSWERS = { action: 'talk', tools: [], newPlaces: [], mood: '小心點', worth: 'yes', talkReact: 'warm' }

function answerer(answers, writer = turn => '第 ' + turn + ' 輪正文。') {
  let writes = 0
  return call => {
    if (call.purpose === 'writer') { writes += 1; return { text: typeof writer === 'function' ? writer(writes) : writer } }
    if (call.purpose === 'polish') return { text: '' }
    const qids = Object.keys(call.tools[0].parameters.properties)
    const out = {}
    for (const qid of qids) {
      const base = qid.replace(/#\d+$/, '')
      const value = typeof answers[base] === 'function' ? answers[base](call) : answers[base]
      if (value !== undefined) out[qid] = { answer: value }
    }
    return { tool: out }
  }
}

function makeHost(cardData, llm, extra = {}) {
  return createFakeHost({ games: { g: { cardId: 'c', card: cardData, turnState: { turn: 1 }, foregroundModel: MODEL, preset: null, playMaterial: { worldbookEntries: [] }, data: null, timeline: { 1: { textVersion: 'v1', variables: { stat_data: structuredClone(STAT) } } }, ...extra } }, llm })
}

async function boot(host) {
  const app = createApp(host)
  await app.start()
  return { app, generate: args => host.state.generators.get('writer').generate(args) }
}

/** materials：history 是本輪之前的劇情（不含本輪輸入），variables 是本輪開始前的 stat_data。 */
/** 宿主公開的 materials 沒有存檔輪號（body-generation-materials.js），插件從歷史、observeTurns、日誌推算。 */
function materials(input, { reason = 'normal', history = [GREETING], stat = STAT } = {}) {
  return {
    schemaVersion: 1, gameId: 'g', operationId: 'op', reason,
    input: { raw: input, text: input },
    history: reason === 'normal' ? [...history, { role: 'user', text: input }, { role: 'assistant', text: '', turn: 99 }] : history,
    context: [], state: { messageVariables: { stat_data: structuredClone(stat) } }, identities: {},
  }
}

/** 模擬宿主落盤 + 書記：在 timeline 加這一輪，書記改了 書記動 的路徑。 */
function commit(host, turn, text, { scribe = stat => { stat.時間 = '中午' }, base = STAT, version = 'v' + turn } = {}) {
  const stat = structuredClone(base)
  scribe(stat)
  host.state.games.g.timeline[turn] = { textVersion: version, variables: { stat_data: stat }, data: null }
  return { gameId: 'g', turn, textVersion: version, text, rawText: text, variables: { stat_data: structuredClone(stat) }, phase: 'after' }
}

const section = (host, args) => host.state.settlementSections.at(-1).text(args)
const after = (host, args) => host.state.settlementTasks.at(-1).run(args)
const judgeCalls = host => host.state.modelCalls.filter(call => call.purpose === 'judge').length
const statOf = (host, turn) => host.state.games.g.timeline[turn].variables.stat_data
const journalOf = host => readJournal(host.state.games.g.data).entries

test('寫回：書記跳過本輪 change 的路徑；after 用最終值覆蓋，書記對其他變量的更新保留；紀錄綁正文版本；日誌清空', async () => {
  const host = makeHost(forest, answerer(ANSWERS))
  const { generate } = await boot(host)
  const { text } = await generate({ materials: materials('和阿青聊天。') })
  assert.deepEqual(journalOf(host).map(entry => [entry.turn, entry.state]), [[2, 'written']])
  assert.equal(journalOf(host)[0].bodyHash, bodyHash(text))

  const skip = await section(host, { gameId: 'g', turn: 2, text })
  // 程序管的路徑（從 change 推出來）每輪都列
  assert.equal(skip, DEFAULT_TEXTS.settle.skip + '\n- 背包\n- 敵人\n- 已知地點\n- 地點\n- 主角.體力\n- 阿青.信任\n- 阿青.心情')

  // 書記沒聽話也改了信任：用最終值覆蓋，不會加兩次
  const args = commit(host, 2, text, { scribe: stat => { stat.時間 = '中午'; stat.阿青.信任 = 45; stat.阿青.衣著 = '淋濕的斗篷' } })
  await after(host, args)
  const stat = statOf(host, 2)
  assert.equal(stat.阿青.信任, 43)
  assert.equal(stat.阿青.心情, '愉快')
  assert.equal(stat.時間, '中午')
  assert.equal(stat.阿青.衣著, '淋濕的斗篷')
  const record = host.state.games.g.timeline[2].data
  assert.equal(record.kind, 'normal')
  assert.equal(record.detail, true)
  assert.equal(record.v, 1)
  assert.deepEqual(record.ops.map(op => op.op + ' ' + op.path), ['set mvu.阿青.信任', 'set mvu.阿青.心情'])
  assert.equal(journalOf(host).length, 0)
  assert.match(host.logs.find(log => /結算完成/.test(log.message)).message, /寫回 2 個路徑/)
})

test('別的局、直通卡：不注入跳過路徑、不寫回', async () => {
  const host = makeHost(plain, answerer(ANSWERS))
  const { generate } = await boot(host)
  const { text } = await generate({ materials: materials('和阿青聊天。') })
  assert.equal(await section(host, { gameId: 'g', turn: 2, text }), '')
  await after(host, commit(host, 2, text))
  assert.equal(host.state.variableWrites.length, 0)
  assert.equal(host.state.games.g.timeline[2].data, null)
  // 沒經過本插件的輪（例如酒館原生生成）
  assert.equal(await section(host, { gameId: 'g', turn: 3, text: '原生正文' }), '')
})

test('fallback 輪：不寫回本輪的變化，只存一筆標明 fallback 的紀錄', async () => {
  const host = makeHost(runtimeError, answerer({ ...ANSWERS, action: 'rest' }))
  const { generate } = await boot(host)
  const { text } = await generate({ materials: materials('休息一下。') })
  assert.equal(journalOf(host).length, 0)
  // fallback 輪程序沒有變化，程序管的路徑照樣叫書記跳過、守住本輪開始的值
  assert.match(await section(host, { gameId: 'g', turn: 2, text }), /- 主角\.體力/)
  await after(host, commit(host, 2, text))
  assert.equal(host.state.variableWrites.length, 0)
  const record = host.state.games.g.timeline[2].data
  assert.equal(record.kind, 'fallback')
  assert.equal(record.error.code, 'PJ_RULE_TYPE')
})

test('沿用只看記憶體：沒重啟時重生成沿用、不呼叫判定；重啟後重新裁定，骰子相同；變量只算一次', async () => {
  const host = makeHost(forest, answerer(ANSWERS))
  let { generate } = await boot(host)
  const first = await generate({ materials: materials('和阿青聊天。') })
  const per = judgeCalls(host)
  assert.ok(per >= 1)
  // 記憶體
  await generate({ materials: materials('和阿青聊天。', { reason: 'regenerate' }) })
  assert.equal(judgeCalls(host), per)
  assert.match(host.logs.filter(log => /裁定寫作完成/.test(log.message)).pop().message, /沿用本輪裁定（記憶體/)
  // 寫回之後重啟、再重生成：重新裁定（同一個重算序號，骰子一樣）
  await after(host, commit(host, 2, first.text))
  assert.equal(statOf(host, 2).阿青.信任, 43)
  ;({ generate } = await boot(host))
  const again = await generate({ materials: materials('和阿青聊天。', { reason: 'regenerate' }) })
  assert.equal(judgeCalls(host), per * 2)
  assert.doesNotMatch(host.logs.filter(log => /裁定寫作完成/.test(log.message)).pop().message, /沿用本輪裁定/)
  // 宿主給的是本輪開始前的變量，重新裁定也只算一次
  await after(host, commit(host, 2, again.text, { version: 'v2b' }))
  assert.equal(statOf(host, 2).阿青.信任, 43)
})

test('一般生成一律重新裁定；規則變了不沿用', async () => {
  const host = makeHost(forest, answerer(ANSWERS))
  const { generate } = await boot(host)
  await generate({ materials: materials('和阿青聊天。') })
  const per = judgeCalls(host)
  await generate({ materials: materials('和阿青聊天。') })
  assert.equal(judgeCalls(host), per * 2)
  host.state.games.g.card = structuredClone(forest)
  host.state.games.g.card.extensions['dsh.prejudge'].const = { ...(forest.extensions['dsh.prejudge'].const || {}), 新常數: 1 }
  await generate({ materials: materials('和阿青聊天。', { reason: 'regenerate' }) })
  assert.equal(judgeCalls(host), per * 3)
})

test('順延補寫：after 被跳過的那一輪，下一輪開始時套進工作副本、書記也跳過，下一輪 after 一起寫回', async () => {
  const host = makeHost(forest, answerer(ANSWERS))
  const { app, generate } = await boot(host)
  app.writer.observeTurn({ gameId: 'g', turn: 2, input: '和阿青聊天。' }) // 宿主準備請求時告知宿主輪號
  const t2 = await generate({ materials: materials('和阿青聊天。') })
  commit(host, 2, t2.text, { scribe: stat => { stat.時間 = '中午' } }) // 宿主跳過 after（後台任務最小字數）
  const history = [GREETING, { role: 'user', text: '和阿青聊天。', turn: 2 }, { role: 'assistant', text: t2.text, turn: 2 }]
  const t3 = await generate({ materials: materials('再聊一次。', { history, stat: statOf(host, 2) }) })
  // 第 3 輪的信任從 43 起算（補上第 2 輪）再 +3
  const skip = await section(host, { gameId: 'g', turn: 3, text: t3.text })
  assert.match(skip, /- 阿青\.信任/)
  await after(host, commit(host, 3, t3.text, { base: statOf(host, 2), scribe: stat => { stat.時間 = '傍晚' } }))
  assert.equal(statOf(host, 3).阿青.信任, 46)
  assert.equal(statOf(host, 3).時間, '傍晚')
  assert.deepEqual(journalOf(host).map(entry => [entry.turn, entry.state, entry.carriedIn]), [[2, 'carried', 3]])
  assert.match(host.logs.filter(log => /結算完成/.test(log.message)).pop().message, /第 2 輪的變量變化已在第 3 輪補上/)
  // 補存第 2 輪的紀錄
  assert.equal(host.state.games.g.timeline[2].data.kind, 'normal')
})

test('順延補寫：那一輪的正文被改過（雜湊對不上）就作廢，提醒「已無法補上」', async () => {
  const host = makeHost(forest, answerer(ANSWERS))
  const { generate } = await boot(host)
  const t2 = await generate({ materials: materials('和阿青聊天。') })
  commit(host, 2, t2.text)
  const history = [GREETING, { role: 'user', text: '和阿青聊天。', turn: 2 }, { role: 'assistant', text: '玩家改過的正文', turn: 2 }]
  const t3 = await generate({ materials: materials('再聊一次。', { history, stat: statOf(host, 2) }) })
  assert.ok(host.logs.some(log => /第 2 輪的變量變化已無法補上/.test(log.message)))
  await after(host, commit(host, 3, t3.text, { base: statOf(host, 2) }))
  assert.equal(statOf(host, 3).阿青.信任, 43)
})

test('多輪順延依輪號由小到大補寫', async () => {
  const host = makeHost(forest, answerer(ANSWERS))
  const { generate } = await boot(host)
  const t2 = await generate({ materials: materials('聊天一。') })
  commit(host, 2, t2.text)
  let history = [GREETING, { role: 'user', text: '聊天一。', turn: 2 }, { role: 'assistant', text: t2.text, turn: 2 }]
  const t3 = await generate({ materials: materials('聊天二。', { history, stat: statOf(host, 2) }) })
  commit(host, 3, t3.text, { base: statOf(host, 2) })
  history = [...history, { role: 'user', text: '聊天二。', turn: 3 }, { role: 'assistant', text: t3.text, turn: 3 }]
  const t4 = await generate({ materials: materials('聊天三。', { history, stat: statOf(host, 3) }) })
  await after(host, commit(host, 4, t4.text, { base: statOf(host, 3) }))
  assert.equal(statOf(host, 4).阿青.信任, 49)
  assert.match(host.logs.filter(log => /結算完成/.test(log.message)).pop().message, /第 2、3 輪的變量變化已在第 4 輪補上/)
})

test('用正文雜湊認領跳號的輪：記憶體和裁定日誌都認得', async () => {
  const host = makeHost(forest, answerer(ANSWERS))
  let { generate } = await boot(host)
  const t2 = await generate({ materials: materials('和阿青聊天。') })
  assert.match(await section(host, { gameId: 'g', turn: 3, text: t2.text }), /阿青\.信任/)
  // 重啟：靠日誌
  ;({ generate } = await boot(host))
  await after(host, commit(host, 3, t2.text))
  assert.equal(statOf(host, 3).阿青.信任, 43)
  assert.match(host.logs.filter(log => /結算完成/.test(log.message)).pop().message, /日誌第 2 輪用正文雜湊認領為第 3 輪/)
  assert.equal(journalOf(host).length, 0)
})

test('寫回被宿主拒絕：被拒的路徑還原成書記的值，其餘照寫，重送一次', async () => {
  let rejected = 0
  const gate = variables => {
    if (variables.stat_data.阿青.信任 === 43) { rejected += 1; return [{ path: '/stat_data/阿青/信任', rule: 'maxStep', message: '信任一次最多改 2' }] }
    return []
  }
  const host = makeHost(forest, answerer(ANSWERS), { gate })
  const { generate } = await boot(host)
  const { text } = await generate({ materials: materials('和阿青聊天。') })
  await after(host, commit(host, 2, text))
  assert.equal(rejected, 1)
  assert.equal(statOf(host, 2).阿青.信任, 40)
  assert.equal(statOf(host, 2).阿青.心情, '愉快')
  assert.deepEqual(host.state.games.g.timeline[2].data.settle.rejected.map(item => item.path), ['/stat_data/阿青/信任'])
  assert.ok(host.logs.some(log => /被宿主拒絕 1 處/.test(log.message)))
})

test('回退：被回退掉的輪次從日誌清掉', async () => {
  const host = makeHost(forest, answerer(ANSWERS))
  const { app, generate } = await boot(host)
  await generate({ materials: materials('和阿青聊天。') })
  assert.equal(journalOf(host).length, 1)
  await host.state.timelineHandlers.at(-1)({ gameId: 'g', kind: 'rollback', turn: 1 })
  assert.equal(journalOf(host).length, 0)
  assert.equal(app.settler.pendingFor('g'), null)
})

test('中途取消：這次記下的 ruled 一起清掉；再送同樣的輸入重新裁定、骰子一樣', async () => {
  const host = makeHost(forest, answerer({ ...ANSWERS, action: 'gather' }))
  const { generate } = await boot(host)
  const controller = new AbortController()
  host.state.modelCalls.length = 0
  const run = generate({ materials: materials('採藥。'), signal: controller.signal })
  // 判定回來之後、寫作之前取消
  const origin = host.streamModel
  host.streamModel = args => { if (args.purpose === 'writer') controller.abort(); return origin(args) }
  await assert.rejects(run, error => error.code === 'PJ_ABORTED')
  assert.equal(journalOf(host).length, 0)
})

test('上一輪的 prev：讀時間線上剛好是上一輪的紀錄', async () => {
  const host = makeHost(forest, answerer(ANSWERS))
  const { generate } = await boot(host)
  const t2 = await generate({ materials: materials('和阿青聊天。') })
  await after(host, commit(host, 2, t2.text))
  const reads = []
  const origin = host.readTurnData
  host.readTurnData = async args => { reads.push(args.turn); return origin(args) }
  const history = [GREETING, { role: 'user', text: '和阿青聊天。', turn: 2 }, { role: 'assistant', text: t2.text, turn: 2 }]
  await generate({ materials: materials('再聊一次。', { history, stat: statOf(host, 2) }) })
  assert.ok(reads.includes(2))
})

test('重新裁定並重生成：重算序號加一、寫一次性標記、請宿主重生成；下一次 generate 整套重跑並消費標記', async () => {
  const host = makeHost(forest, answerer(ANSWERS))
  const { generate } = await boot(host)
  const { text } = await generate({ materials: materials('和阿青聊天。') })
  const per = judgeCalls(host)
  await after(host, commit(host, 2, text))
  host.state.games.g.turnState = { turn: 2, textVersion: 'v2', busy: false, greeting: false }
  const out = await host.state.handlers.get('dsh-tavern-prejudge/rejudge')({ gameId: 'g' })
  assert.equal(out.textVersion, 'v2-r')
  assert.equal(host.state.games.g.data.rejudge['2'], 1)
  assert.deepEqual(host.state.games.g.data.forceRejudge, { turn: 2 })
  await generate({ materials: materials('和阿青聊天。', { reason: 'regenerate' }) })
  assert.equal(judgeCalls(host), per * 2)
  assert.equal(host.state.games.g.data.forceRejudge, undefined)
  assert.equal(journalOf(host)[0].rejudge, 1)
})

test('本局資料來自較新版插件：這局走直通，不寫日誌', async () => {
  const host = makeHost(forest, answerer(ANSWERS), { data: { v: 99 } })
  const { generate } = await boot(host)
  await generate({ materials: materials('和阿青聊天。') })
  assert.equal(judgeCalls(host), 0)
  assert.deepEqual(host.state.games.g.data, { v: 99 })
  assert.ok(host.logs.some(log => /較新版正文前裁定建立/.test(log.message)))
})

test('第 N−100 輪的紀錄改寫成精簡版；那一輪不在了就略過', async () => {
  const host = makeHost(forest, answerer(ANSWERS))
  const { app } = await boot(host)
  const detailed = { v: 1, turn: 1, kind: 'normal', detail: true, stages: { route: { type: 'fuzzy', results: {}, meta: { action: { reason: '理由', usedDefault: false } } } }, outline: '大綱', ops: [] }
  host.state.games.g.timeline[1].data = detailed
  host.state.games.g.timeline[101] = { textVersion: 'v101', variables: { stat_data: structuredClone(STAT) }, data: null }
  app.settler.mark('g', { turn: 101, kind: 'normal', bodyHash: bodyHash('正文'), ops: [], deferred: [], record: { ...detailed, turn: 101 } })
  await after(host, { gameId: 'g', turn: 101, textVersion: 'v101', rawText: '正文', variables: { stat_data: structuredClone(STAT) } })
  const old = host.state.games.g.timeline[1].data
  assert.equal(old.detail, false)
  assert.equal(old.outline, undefined)
  assert.deepEqual(old.stages.route.meta.action, { usedDefault: false })
  assert.equal(host.state.games.g.timeline[101].data.detail, true)
  // 第 102 輪：第 2 輪不存在，不報錯
  host.state.games.g.timeline[102] = { textVersion: 'v102', variables: { stat_data: structuredClone(STAT) }, data: null }
  app.settler.mark('g', { turn: 102, kind: 'normal', bodyHash: bodyHash('正文'), ops: [], deferred: [], record: { ...detailed, turn: 102 } })
  await after(host, { gameId: 'g', turn: 102, textVersion: 'v102', rawText: '正文', variables: { stat_data: structuredClone(STAT) } })
  assert.ok(!host.logs.some(log => /改精簡版失敗/.test(log.message)))
})

// ---- 路徑歸屬（設計 §7.1「路徑歸屬」）----

const withSettle = settle => {
  const data = structuredClone(forest)
  data.extensions['dsh.prejudge'].settle = settle
  return data
}

test('歸屬：程序沒改的輪，書記改了程序管的路徑會被改回，書記的路徑保留', async () => {
  const host = makeHost(forest, answerer({ ...ANSWERS, talkReact: 'normal' }))
  const { generate } = await boot(host)
  const { text } = await generate({ materials: materials('和阿青聊天。') })
  const args = commit(host, 2, text, { scribe: stat => { stat.時間 = '中午'; stat.阿青.信任 += 1; stat.主角.體力 = '70/100'; stat.背包.繩子 = { 類型: '道具' } } })
  await after(host, args)
  const stat = statOf(host, 2)
  assert.equal(stat.阿青.信任, STAT.阿青.信任)
  assert.equal(stat.主角.體力, STAT.主角.體力)
  assert.deepEqual(stat.背包, STAT.背包)
  assert.equal(stat.時間, '中午')
  assert.match(host.logs.find(log => /書記改了程序管的路徑/.test(log.message)).message, /背包、主角\.體力、阿青\.信任/)
  assert.deepEqual(host.state.games.g.timeline[2].data.settle.reverted, ['背包', '主角.體力', '阿青.信任'])
  assert.match(host.logs.find(log => /結算完成/.test(log.message)).message, /改回 3 個書記改過的程序路徑/)
})

test('歸屬：書記沒改程序路徑時不多寫一次', async () => {
  const host = makeHost(forest, answerer({ ...ANSWERS, talkReact: 'normal' }))
  const { generate } = await boot(host)
  const { text } = await generate({ materials: materials('和阿青聊天。') })
  await after(host, commit(host, 2, text))
  assert.equal(host.state.variableWrites.length, 0)
  assert.equal(statOf(host, 2).時間, '中午')
})

test('歸屬：shared 只在本輪程序改了它時跳過，其他輪書記照常更新', async () => {
  const card = withSettle({ shared: ['阿青.心情'] })
  // 第 2 輪：熱絡，程序改了心情 → 跳過，以程序為準
  const host = makeHost(card, answerer(ANSWERS))
  const { generate } = await boot(host)
  const first = await generate({ materials: materials('和阿青聊天。') })
  const skip = await section(host, { gameId: 'g', turn: 2, text: first.text })
  assert.match(skip, /- 阿青\.心情/)
  await after(host, commit(host, 2, first.text, { scribe: stat => { stat.阿青.心情 = '生氣' } }))
  assert.equal(statOf(host, 2).阿青.心情, '愉快')

  // 第 3 輪：普通，程序沒改心情 → 不列，書記的更新保留
  const host2 = makeHost(card, answerer({ ...ANSWERS, talkReact: 'normal' }))
  const boot2 = await boot(host2)
  const second = await boot2.generate({ materials: materials('和阿青聊天。') })
  const skip2 = await section(host2, { gameId: 'g', turn: 2, text: second.text })
  assert.doesNotMatch(skip2, /心情/)
  await after(host2, commit(host2, 2, second.text, { scribe: stat => { stat.阿青.心情 = '生氣' } }))
  assert.equal(statOf(host2, 2).阿青.心情, '生氣')
})

test('歸屬：程序路徑底下的 shared 例外列在第二段，書記對它的更新保留，同一容器其他項目改回', async () => {
  const card = withSettle({ shared: ['背包.藥水'] })
  const host = makeHost(card, answerer({ ...ANSWERS, talkReact: 'normal' }))
  const { generate } = await boot(host)
  const { text } = await generate({ materials: materials('和阿青聊天。') })
  const skip = await section(host, { gameId: 'g', turn: 2, text })
  assert.match(skip, new RegExp('- 背包[\\s\\S]*' + DEFAULT_TEXTS.settle.except + '\\n- 背包\\.藥水$'))
  await after(host, commit(host, 2, text, { scribe: stat => { stat.背包.藥水 = { 類型: '消耗品', 數量: 0 }; stat.背包.繩子 = { 類型: '道具' } } }))
  const stat = statOf(host, 2)
  assert.deepEqual(stat.背包.藥水, { 類型: '消耗品', 數量: 0 })
  assert.equal(stat.背包.繩子, undefined)
})

test('歸屬：作者列的上層蓋過自動推出的路徑；program 補列沒有 change 的路徑', async () => {
  const card = withSettle({ shared: ['阿青'], program: ['時間'] })
  const host = makeHost(card, answerer({ ...ANSWERS, talkReact: 'normal' }))
  const { generate } = await boot(host)
  const { text } = await generate({ materials: materials('和阿青聊天。') })
  const skip = await section(host, { gameId: 'g', turn: 2, text })
  assert.doesNotMatch(skip, /阿青/)
  assert.match(skip, /- 時間/)
  await after(host, commit(host, 2, text, { scribe: stat => { stat.時間 = '中午'; stat.阿青.信任 += 2 } }))
  const stat = statOf(host, 2)
  assert.equal(stat.時間, STAT.時間)
  assert.equal(stat.阿青.信任, STAT.阿青.信任 + 2)
})

test('歸屬：重啟後從裁定日誌讀回要守住的值', async () => {
  const host = makeHost(forest, answerer({ ...ANSWERS, talkReact: 'normal' }))
  const { generate } = await boot(host)
  const { text } = await generate({ materials: materials('和阿青聊天。') })
  assert.ok(journalOf(host)[0].guard.length)
  await boot(host) // 重啟：記憶體標記不見了
  assert.match(await section(host, { gameId: 'g', turn: 2, text }), /- 阿青\.信任/)
  await after(host, commit(host, 2, text, { scribe: stat => { stat.阿青.信任 += 1 } }))
  assert.equal(statOf(host, 2).阿青.信任, STAT.阿青.信任)
})

test('宿主輪號跳號（回退過）：紀錄存劇情輪號和存檔輪號；prev 讀歷史最後一則正文的存檔輪號；日誌記下 observeTurns 的存檔輪號', async () => {
  const host = makeHost(forest, answerer(ANSWERS))
  const { app, generate } = await boot(host)
  app.writer.observeTurn({ gameId: 'g', turn: 2, input: '和阿青聊天。' })
  const t2 = await generate({ materials: materials('和阿青聊天。') })
  await after(host, commit(host, 2, t2.text))
  // 回退過幾次：劇情第 3 輪在宿主是第 8 輪
  const history = [GREETING, { role: 'user', text: '和阿青聊天。', turn: 2 }, { role: 'assistant', text: t2.text, turn: 2 }]
  const reads = []
  const origin = host.readTurnData
  host.readTurnData = async args => { const out = await origin(args); reads.push({ asked: args.turn, story: out && out.data && out.data.turn }); return out }
  app.writer.observeTurn({ gameId: 'g', turn: 8, input: '再聊一次。' })
  const t3 = await generate({ materials: materials('再聊一次。', { history, stat: statOf(host, 2) }) })
  assert.ok(reads.some(item => item.asked === 2 && item.story === 2), JSON.stringify(reads))
  assert.equal(journalOf(host).at(-1).hostTurn, 8)
  await after(host, commit(host, 8, t3.text, { base: statOf(host, 2) }))
  const record = host.state.games.g.timeline[8].data
  assert.equal(record.turn, 3)
  assert.equal(record.hostTurn, 8)
  // 沒重啟時對它重生成：沿用記憶體
  const per = judgeCalls(host)
  await generate({ materials: materials('再聊一次。', { reason: 'regenerate', history }) })
  assert.equal(judgeCalls(host), per)
})

test('結算時清掉舊版留下的 applied 日誌', async () => {
  const host = makeHost(forest, answerer(ANSWERS))
  host.state.games.g.data = { ...(host.state.games.g.data || {}), journal: { entries: [{ turn: 1, state: 'applied', ops: [], record: null }] } }
  const { generate } = await boot(host)
  const { text } = await generate({ materials: materials('和阿青聊天。') })
  await after(host, commit(host, 2, text))
  assert.equal(journalOf(host).length, 0)
})

/** 模擬宿主編輯正文：換版本，舊版本上的紀錄讀不到；通知不帶輪號，之後對新版本再發一次 onTurnSettled。 */
async function editBody(host, turn, version) {
  Object.assign(host.state.games.g.timeline[turn], { textVersion: version, data: null })
  await host.state.timelineHandlers.at(-1)({ gameId: 'g', kind: 'edit' })
  await host.state.settledHandlers.at(-1)({ gameId: 'g', turn, textVersion: version, text: '改過', rawText: '改過' })
}

test('正文被編輯（例如自動校對插件）：裁定紀錄搬到新版本，連改兩次也在；重啟後靠備份', async () => {
  const host = makeHost(forest, answerer(ANSWERS))
  const { generate } = await boot(host)
  const { text } = await generate({ materials: materials('和阿青聊天。') })
  await after(host, commit(host, 2, text))
  const record = structuredClone(host.state.games.g.timeline[2].data)
  for (const version of ['v2-a', 'v2-b']) {
    await editBody(host, 2, version)
    assert.deepEqual(host.state.games.g.timeline[2].data, record)
  }
  assert.equal(host.logs.filter(log => /裁定紀錄已搬到新版本/.test(log.message)).length, 2)
  await boot(host)
  await editBody(host, 2, 'v2-c')
  assert.deepEqual(host.state.games.g.timeline[2].data, record)
  assert.equal(host.state.games.g.data.lastRecord.textVersion, 'v2-c')
})

test('重新生成、回退之後由別人寫的正文：編輯時不會補上舊紀錄', async () => {
  for (const kind of ['regenerate', 'rollback', 'none']) {
    const host = makeHost(forest, answerer(ANSWERS))
    const { generate } = await boot(host)
    const { text } = await generate({ materials: materials('和阿青聊天。') })
    await after(host, commit(host, 2, text))
    if (kind !== 'none') await host.state.timelineHandlers.at(-1)({ gameId: 'g', kind, turn: kind === 'rollback' ? 1 : 2 })
    await after(host, commit(host, 2, '原生寫的', { version: 'n2' }))
    assert.equal(host.state.games.g.data.lastRecord, undefined, kind)
    await editBody(host, 2, 'n2-a')
    assert.equal(host.state.games.g.timeline[2].data, null, kind)
  }
})

test('物件的鍵是數字：照鍵寫回，只管那個鍵，書記改同一個物件的其他鍵保留', async () => {
  const stat = { 任務: { 1: { 進度: 0 }, 2: { 進度: 0 } }, 清單: [{ n: 1 }, { n: 1 }] }
  const data = { name: '數字鍵', first_mes: '<initvar>' + JSON.stringify(stat) + '</initvar>', extensions: { 'dsh.prejudge': { format: 'dsh-prejudge', version: 1, stages: [{ id: 'go', type: 'program', steps: [
    { let: 'id', value: '@{2}' },
    { change: 'mvu.任務[2].進度', add: 1 },
    { change: 'mvu.任務.2.進度', add: 1 },
    { change: "mvu.任務['2'].進度", add: 1 },
    { change: 'mvu.任務[@{id}].進度', add: 1 },
    { change: 'mvu.清單[1].n', add: 1 },
    { change: 'mvu.清單.1.n', add: 1 },
  ] }] } } }
  for (const dynamic of [false, true]) {
    const cardData = structuredClone(data)
    if (!dynamic) cardData.extensions['dsh.prejudge'].stages[0].steps.splice(4, 1)
    const host = makeHost(cardData, answerer({}), { timeline: { 1: { textVersion: 'v1', variables: { stat_data: structuredClone(stat) } } } })
    const { generate } = await boot(host)
    const { text } = await generate({ materials: materials('走。', { stat }) })
    const skip = await section(host, { gameId: 'g', turn: 2, text })
    assert.match(skip, dynamic ? /\n- 任務(\n|$)/ : /\n- 任務\.2\.進度(\n|$)/)
    await after(host, commit(host, 2, text, { base: stat, scribe: value => { value.任務[1].進度 = 9 } }))
    assert.equal(statOf(host, 2).任務[2].進度, dynamic ? 4 : 3)
    assert.equal(statOf(host, 2).清單[1].n, 3)
    if (!dynamic) assert.equal(statOf(host, 2).任務[1].進度, 9)
    assert.ok(host.state.games.g.timeline[2].data.ops.some(op => op.path === 'mvu.任務.2.進度'))
  }
})

// ---- 同一輪又改清單項目、又刪前面的項目 ----
const MARK = '$__META_EXTENSIBLE__$'
const TEAM = { 隊: [MARK, { 名: 'a', 血: 10 }, { 名: 'b', 血: 20 }, { 名: 'c', 血: 30 }, { 名: 'd', 血: 40 }], 備註: '' }
const teamCard = (steps, meta) => ({ name: '清單', first_mes: '<initvar>' + JSON.stringify({ ...(meta ? { $meta: meta } : {}), ...TEAM }) + '</initvar>', extensions: { 'dsh.prejudge': { format: 'dsh-prejudge', version: 1, stages: [{ id: 'go', type: 'program', steps }], frontstage: { normal: [], fallback: [] } } } })
const team = stat => stat.隊.slice(1).map(item => item.名 + item.血).join()
const lines = changes => changes.map(item => [item.path, item.kind, item.from, item.to ?? item.value].join(' '))
async function playTeam(steps, { scribe = () => {}, meta } = {}) {
  const host = makeHost(teamCard(steps, meta), answerer({}), { timeline: { 1: { textVersion: 'v1', variables: { stat_data: structuredClone(TEAM) } } } })
  const { generate } = await boot(host)
  const { text } = await generate({ materials: materials('走。', { stat: TEAM }) })
  await after(host, commit(host, 2, text, { base: TEAM, scribe }))
  return { host, stat: statOf(host, 2), record: host.state.games.g.timeline[2].data }
}

test('先改清單項目、再刪前面的：存檔寫的是同一項；變化清單列出刪除，不列往前補位的', async () => {
  const { stat, record } = await playTeam([{ change: 'mvu.隊[2].血', add: -5 }, { change: 'mvu.隊[1]', remove: true }, { change: 'mvu.隊[2].血', add: -7 }])
  assert.equal(team(stat), 'b15,c23,d40')
  assert.deepEqual(lines(record.settle.changes), ['隊[2].血 set 20 15', '隊[1] delete {"名":"a","血":10} ', '隊[3].血 set 30 23'])
  const loop = await playTeam([
    { for: '@{mvu.隊[*]}', as: 'o', do: [{ change: '@{pathOf(o)}.血', add: -15 }] },
    { collect: '倒下', from: '@{mvu.隊[*]}', as: 'o', where: '@{o.血 <= 5}' },
    { for: '@{倒下}', as: 'o', do: [{ change: '@{pathOf(o)}', remove: true }] },
  ])
  assert.equal(team(loop.stat), 'c15,d25')
  assert.deepEqual(lines(loop.record.settle.changes), ['隊[3].血 set 30 15', '隊[4].血 set 40 25', '隊[1] delete {"名":"a","血":10} ', '隊[2] delete {"名":"b","血":20} '])
})

test('加進清單的項目：只列一行，值是最後的樣子；加了又刪列成新增又刪除', async () => {
  const { stat, record } = await playTeam([{ change: 'mvu.隊[1]', remove: true }, { change: 'mvu.隊', push: { 名: 'e', 血: 1 } }, { change: 'mvu.隊[4].血', add: 4 }])
  assert.equal(team(stat), 'b20,c30,d40,e5')
  assert.deepEqual(lines(record.settle.changes), ['隊[1] delete {"名":"a","血":10} ', '隊 push  {"名":"e","血":5}'])
  const gone = await playTeam([{ change: 'mvu.隊', push: { 名: 'e', 血: 1 } }, { change: 'mvu.隊[5]', remove: true }])
  assert.deepEqual(gone.record.settle.changes.map(item => item.path + item.kind), ['隊transient'])
})

test('maxStep：清單刪過前面的項目，仍拿同一項的開始值比', async () => {
  const meta = { limits: { '隊/*/血': { maxStep: 3, clamp: true } } }
  const { stat, record } = await playTeam([{ change: 'mvu.隊[2].血', add: -9 }, { change: 'mvu.隊[3].血', add: 1 }, { change: 'mvu.隊[1]', remove: true }], { meta })
  assert.equal(team(stat), 'b17,c31,d40')
  assert.deepEqual(lines(record.settle.changes), ['隊[2].血 set 20 17', '隊[3].血 set 30 31', '隊[1] delete {"名":"a","血":10} '])
})

test('清單刪過項目：重新生成後存檔一樣；順延到下一輪補寫也一樣', async () => {
  const card = teamCard([{ change: 'mvu.隊[2].血', add: -5 }, { change: 'mvu.隊[1]', remove: true }])
  const host = makeHost(card, answerer({}), { timeline: { 1: { textVersion: 'v1', variables: { stat_data: structuredClone(TEAM) } } } })
  const { generate } = await boot(host)
  await generate({ materials: materials('走。', { stat: TEAM }) })
  const again = await generate({ materials: materials('走。', { stat: TEAM, reason: 'regenerate', history: [GREETING, { role: 'user', text: '走。', turn: 2 }] }) })
  assert.ok(host.logs.some(log => /沿用本輪裁定/.test(log.message)))
  commit(host, 2, again.text, { base: TEAM, scribe: () => {} }) // after 被跳過
  const history = [GREETING, { role: 'user', text: '走。', turn: 2 }, { role: 'assistant', text: again.text, turn: 2 }]
  const third = await generate({ materials: materials('再走。', { history, stat: TEAM }) })
  await after(host, commit(host, 3, third.text, { base: TEAM, scribe: () => {} }))
  assert.equal(team(statOf(host, 3)), 'c25,d40')
  assert.deepEqual(lines(host.state.games.g.timeline[3].data.settle.changes), [
    // 第 2 輪扣過血的 b，第 3 輪被刪掉了：看刪除那一行
    '隊[1] delete {"名":"a","血":10} ', '隊[2].血 set 30 25', '隊[1] delete {"名":"b","血":15} ',
  ])
})

test('宿主拒絕清單裡的一項：清單刪過項目時整個還原，不會照位置蓋到別人；其他路徑照寫', async () => {
  let calls = 0
  const gate = ({ stat_data: stat }) => {
    calls += 1
    return stat.隊.length === 5 ? [] : [2, 3].map(index => ({ path: '/stat_data/隊/' + index + '/血', rule: 'maxStep', message: '超過' }))
  }
  const host = makeHost(teamCard([{ change: 'mvu.隊[2].血', add: -5 }, { change: 'mvu.隊[1]', remove: true }, { change: 'mvu.備註', set: '好' }]), answerer({}), { gate, timeline: { 1: { textVersion: 'v1', variables: { stat_data: structuredClone(TEAM) } } } })
  const { generate } = await boot(host)
  const { text } = await generate({ materials: materials('走。', { stat: TEAM }) })
  await after(host, commit(host, 2, text, { base: TEAM, scribe: () => {} }))
  assert.equal(calls, 2)
  assert.equal(team(statOf(host, 2)), 'a10,b20,c30,d40')
  assert.equal(statOf(host, 2).備註, '好')
  const { changes } = host.state.games.g.timeline[2].data.settle
  assert.deepEqual(changes.map(item => [item.path, item.from === item.to, !!item.rejected].join()), ['隊[2].血,true,true', '隊[1],true,true', '備註,false,false'])
})

test('變化清單：書記也加了項目時，列的仍是程序加的那一項；整個清單被換掉時只看換掉那一行', async () => {
  const { stat, record } = await playTeam([{ change: 'mvu.隊', push: { 名: 'e', 血: 1 } }], { scribe: value => { value.隊.push({ 名: '書', 血: 9 }) } })
  assert.match(team(stat), /e1/)
  assert.deepEqual(lines(record.settle.changes).filter(line => /push/.test(line)), ['隊 push  {"名":"e","血":1}'])
  const filtered = [
    { for: '@{mvu.隊[*]}', as: 'o', do: [{ change: '@{pathOf(o)}.血', add: -10 }] },
    { change: 'mvu.隊', push: { 名: 'e', 血: 7 } },
    { collect: '活', from: '@{mvu.隊[*]}', as: 'o', where: '@{o.血 > 0}' },
    { change: 'mvu.隊', set: '@{活}' },
  ]
  const { stat: kept, record: view } = await playTeam(filtered, { meta: { limits: { '隊/*/血': { maxStep: 12, clamp: true } } } })
  assert.equal(kept.隊.filter(item => item.名).map(item => item.名 + item.血).join(), 'b10,c20,d30,e7')
  assert.deepEqual(view.settle.changes.map(item => item.path + ' ' + item.kind), ['隊 push', '隊 set'])
})

test('迴圈很多輪、中間一直加紀錄：同一個值仍只留一項，紀錄存得下', () => {
  const changes = []
  for (let round = 0; round < 100; round++) {
    for (let index = 1; index <= 8; index++) changes.push({ op: 'add', path: 'mvu.敵[' + index + '].血', segments: ['敵', index, '血'], before: round, after: round + 1 })
    changes.push({ op: 'push', path: 'mvu.戰報', segments: ['戰報', round], before: null, after: '第 ' + round })
    changes.push({ op: 'put', path: 'mvu.狀態.x', segments: ['狀態', 'x'], before: null, after: round })
  }
  assert.equal(buildOps(changes).filter(op => op.op === 'set').length, 8)
})

// ---- 共同管的清單：程序加一項再改它，書記也往同一個清單加東西（待修 7） ----
const sharedTeam = (stages, settle = { shared: ['隊'] }) => {
  const data = teamCard([])
  Object.assign(data.extensions['dsh.prejudge'], { settle, stages: [{ id: 'go', type: 'program', steps: stages }] })
  return data
}
const JOIN = [
  { if: '@{len(mvu.隊) == 4}', then: [{ change: 'mvu.隊', push: { 名: 'e', 血: 1 } }, { change: 'mvu.隊[5].血', add: 4 }] },
  { collect: '新人', from: '@{mvu.隊[*]}', as: 'o', where: "@{o.名 == 'e'}" },
  { for: '@{新人}', as: 'o', do: [{ change: '@{pathOf(o)}.血', add: 10 }] },
]
const scribeAdds = name => value => { value.隊.push({ 名: name, 血: 9 }) }

test('共同管的清單：書記同一輪也加了項目，程序的修改仍落在自己加的那一項', async () => {
  const host = makeHost(sharedTeam(JOIN), answerer({}), { timeline: { 1: { textVersion: 'v1', variables: { stat_data: structuredClone(TEAM) } } } })
  const { generate } = await boot(host)
  const { text } = await generate({ materials: materials('走。', { stat: TEAM }) })
  await after(host, commit(host, 2, text, { base: TEAM, scribe: scribeAdds('書') }))
  assert.equal(team(statOf(host, 2)), 'a10,b20,c30,d40,書9,e15')
  assert.deepEqual(lines(host.state.games.g.timeline[2].data.settle.changes), ['隊 push  {"名":"e","血":15}'])
})

test('程序管的清單：書記加的項目照樣改回，變化清單列的值也對', async () => {
  const host = makeHost(sharedTeam(JOIN, {}), answerer({}), { timeline: { 1: { textVersion: 'v1', variables: { stat_data: structuredClone(TEAM) } } } })
  const { generate } = await boot(host)
  const { text } = await generate({ materials: materials('走。', { stat: TEAM }) })
  await after(host, commit(host, 2, text, { base: TEAM, scribe: scribeAdds('書') }))
  assert.equal(team(statOf(host, 2)), 'a10,b20,c30,d40,e15')
  assert.equal(host.state.games.g.timeline[2].data.settle.changes[0].value, '{"名":"e","血":15}')
})

for (const restart of [false, true]) test('順延：下一輪改上一輪加的項目，兩輪書記都加了東西' + (restart ? '；中間重啟過' : ''), async () => {
  const card = sharedTeam(JOIN)
  const host = makeHost(card, answerer({}), { timeline: { 1: { textVersion: 'v1', variables: { stat_data: structuredClone(TEAM) } } } })
  let { generate } = await boot(host)
  const second = await generate({ materials: materials('走。', { stat: TEAM }) })
  commit(host, 2, second.text, { base: TEAM, scribe: scribeAdds('書') }) // after 被跳過
  const base = statOf(host, 2)
  const history = [GREETING, { role: 'user', text: '走。', turn: 2 }, { role: 'assistant', text: second.text, turn: 2 }]
  if (restart) ({ generate } = await boot(host))
  const third = await generate({ materials: materials('再走。', { history, stat: base }) })
  assert.deepEqual(journalOf(host).at(-1).landed, [[2, 0, ['隊', 6]]])
  if (restart) await boot(host)
  await after(host, commit(host, 3, third.text, { base, scribe: scribeAdds('筆') }))
  assert.equal(team(statOf(host, 3)), 'a10,b20,c30,d40,書9,筆9,e25')
  assert.deepEqual(journalOf(host).map(entry => [entry.turn, entry.state, entry.carriedIn]), [[2, 'carried', 3]])
  assert.deepEqual(lines(host.state.games.g.timeline[3].data.settle.changes), ['隊 push  {"名":"e","血":25}', '隊[6].血 set 15 25'])
})

test('程序管的清單被書記刪改：存檔改回，變化清單照程序的結果列，不多提醒', async () => {
  const play = async (steps, scribe) => {
    const host = makeHost(sharedTeam(steps, {}), answerer({}), { timeline: { 1: { textVersion: 'v1', variables: { stat_data: structuredClone(TEAM) } } } })
    const { generate } = await boot(host)
    const { text } = await generate({ materials: materials('走。', { stat: TEAM }) })
    await after(host, commit(host, 2, text, { base: TEAM, scribe }))
    return { stat: statOf(host, 2), settle: host.state.games.g.timeline[2].data.settle }
  }
  const last = await play([{ change: 'mvu.隊[4].血', add: -5 }], value => { value.隊.pop() })
  assert.equal(team(last.stat), 'a10,b20,c30,d35')
  assert.equal(lines(last.settle.changes)[0], '隊[4].血 set 40 35')
  const middle = await play([{ change: 'mvu.隊', push: { 名: 'e', 血: 1 } }, { change: 'mvu.隊[4].血', add: -5 }], value => { value.隊.splice(2, 1) })
  assert.equal(team(middle.stat), 'a10,b20,c30,d35,e1')
  assert.ok(lines(middle.settle.changes).includes('隊[4].血 set 40 35'))
  assert.deepEqual(middle.settle.notes, [])
  const all = await play([{ change: 'mvu.隊', push: { 名: 'e', 血: 1 } }, { change: 'mvu.隊[5].血', add: 4 }], value => { delete value.隊 })
  assert.equal(team(all.stat), 'a10,b20,c30,d40,e5')
  assert.equal(all.settle.changes[0].value, '{"名":"e","血":5}')
})

test('順延補上的輪變了，重新生成時不沿用舊裁定：不會寫到書記的項目上', async () => {
  const host = makeHost(sharedTeam(JOIN), answerer({}), { timeline: { 1: { textVersion: 'v1', variables: { stat_data: structuredClone(TEAM) } } } })
  const { generate } = await boot(host)
  const second = await generate({ materials: materials('走。', { stat: TEAM }) })
  commit(host, 2, second.text, { base: TEAM, scribe: scribeAdds('書') })
  const base = statOf(host, 2)
  const history = [GREETING, { role: 'user', text: '走。', turn: 2 }, { role: 'assistant', text: second.text, turn: 2 }]
  await generate({ materials: materials('再走。', { history, stat: base }) })
  const edited = [...history.slice(0, 2), { role: 'assistant', text: '玩家改過的正文', turn: 2 }]
  const again = await generate({ materials: materials('再走。', { reason: 'regenerate', history: [...edited, { role: 'user', text: '再走。', turn: 3 }], stat: base }) })
  assert.ok(!host.logs.some(log => /沿用本輪裁定/.test(log.message)))
  await after(host, commit(host, 3, again.text, { base, scribe: scribeAdds('筆') }))
  assert.equal(team(statOf(host, 3)), 'a10,b20,c30,d40,書9,筆9')
})

test('測試卡 campfire-log：書記也加了一項，「完成」仍改在程序那一項', async () => {
  const data = card('campfire-log')
  const init = readInitvar(data).value
  const stat = init.stat_data || init
  const host = makeHost(data, answerer({}), { timeline: { 1: { textVersion: 'v1', variables: { stat_data: structuredClone(stat) } } } })
  const { generate } = await boot(host)
  const { text } = await generate({ materials: materials('坐下。', { stat }) })
  await after(host, commit(host, 2, text, { base: stat, scribe: value => { value.紀事.push({ 內容: '喝茶', 誰記的: '書記', 完成: '否' }) } }))
  assert.deepEqual(statOf(host, 2).紀事.filter(item => item.誰記的).map(item => item.誰記的 + item.完成), ['開場是', '書記否', '程序是'])
})

// ---- 順延補上以後重新生成（待修 9） ----
const said = (turn, input, text) => [{ role: 'user', text: input, turn }, { role: 'assistant', text, turn }]
/** 第 2 輪的 after 被跳過，第 3 輪補上並結算。回傳重寫第 3 輪、玩第 4 輪要用的東西。 */
async function carriedGame({ hostTurn = 2 } = {}) {
  const host = makeHost(forest, answerer(ANSWERS))
  const { app, generate } = await boot(host)
  app.writer.observeTurn({ gameId: 'g', turn: hostTurn, input: '聊天一。' })
  const t2 = await generate({ materials: materials('聊天一。') })
  commit(host, hostTurn, t2.text)
  const base = statOf(host, hostTurn)
  const history = [GREETING, ...said(hostTurn, '聊天一。', t2.text)]
  const t3 = await generate({ materials: materials('聊天二。', { history, stat: base }) })
  await after(host, commit(host, hostTurn + 1, t3.text, { base }))
  assert.equal(statOf(host, hostTurn + 1).阿青.信任, 46)
  return { host, base, history, turn: hostTurn + 1, generate, rewrite: args => args.generate({ materials: materials('聊天二。', { reason: 'regenerate', history, stat: base }) }) }
}

for (const restart of [false, true]) test('順延補上後重新生成同一輪：變化再補一次，連續兩次也一樣' + (restart ? '；重啟過' : ''), async () => {
  const game = await carriedGame()
  for (let round = 0; round < 2; round++) {
    const generate = restart ? (await boot(game.host)).generate : game.generate
    const { text } = await game.rewrite({ generate })
    await after(game.host, commit(game.host, 3, text, { base: game.base, version: 'r' + round }))
    assert.equal(statOf(game.host, 3).阿青.信任, 46)
  }
  // 往下玩：已經存進去的不會再補
  const t4 = await game.generate({ materials: materials('聊天三。', { history: [...game.history, ...said(3, '聊天二。', '第 3 輪正文')], stat: statOf(game.host, 3) }) })
  await after(game.host, commit(game.host, 4, t4.text, { base: statOf(game.host, 3) }))
  assert.equal(statOf(game.host, 4).阿青.信任, 49)
  // 回退到第 2 輪之後重寫第 3 輪：又要補
  delete game.host.state.games.g.timeline[4]
  await game.host.state.timelineHandlers.at(-1)({ gameId: 'g', kind: 'rollback', turn: 2 })
  const again = await game.generate({ materials: materials('換個話題。', { history: game.history, stat: game.base }) })
  await after(game.host, commit(game.host, 3, again.text, { base: game.base, version: 'x' }))
  assert.equal(statOf(game.host, 3).阿青.信任, 46)
})

test('重新生成的那一輪又沒寫回：下一輪把兩輪都補上', async () => {
  const { host, base, history, generate, rewrite } = await carriedGame()
  const { text } = await rewrite({ generate })
  commit(host, 3, text, { base }) // after 又被跳過
  const t4 = await generate({ materials: materials('聊天三。', { history: [...history, ...said(3, '聊天二。', text)], stat: base }) })
  await after(host, commit(host, 4, t4.text, { base }))
  assert.equal(statOf(host, 4).阿青.信任, 49)
})

test('重新生成的那一輪改成直通、又沒寫回：下一輪仍補得到', async () => {
  const { host, base, history, generate, rewrite } = await carriedGame()
  const card = host.state.games.g.card
  host.state.games.g.card = plain
  const { text } = await rewrite({ generate })
  commit(host, 3, text, { base })
  const t4 = await generate({ materials: materials('聊天三。', { history: [...history, ...said(3, '聊天二。', text)], stat: base }) })
  await after(host, commit(host, 4, t4.text, { base }))
  assert.equal(statOf(host, 4).阿青.信任, 43)
  host.state.games.g.card = card
})

test('重新生成中途失敗、原本那一輪還在：下一輪不會重複補', async () => {
  const { host, history, generate, rewrite } = await carriedGame()
  await rewrite({ generate }) // 寫完但宿主沒有收下：歷史裡還是原本的正文
  const t4 = await generate({ materials: materials('聊天三。', { history: [...history, ...said(3, '聊天二。', '原本的正文')], stat: statOf(host, 3) }) })
  await after(host, commit(host, 4, t4.text, { base: statOf(host, 3) }))
  assert.equal(statOf(host, 4).阿青.信任, 49)
})

test('宿主輪號跳過號：順延的那一輪照存檔輪號找正文', async () => {
  const { host } = await carriedGame({ hostTurn: 7 })
  assert.equal(host.state.games.g.timeline[7].data.kind, 'normal')
})

test('請求輪號比存檔輪號少一號：順延照樣補得上，紀錄存在實際的那一輪', async () => {
  const host = makeHost(forest, answerer(ANSWERS))
  const { app, generate } = await boot(host)
  app.writer.observeTurn({ gameId: 'g', turn: 1, input: '聊天一。' })
  const t2 = await generate({ materials: materials('聊天一。') })
  commit(host, 2, t2.text)
  const t3 = await generate({ materials: materials('聊天二。', { history: [GREETING, ...said(2, '聊天一。', t2.text)], stat: statOf(host, 2) }) })
  await after(host, commit(host, 3, t3.text, { base: statOf(host, 2) }))
  assert.equal(statOf(host, 3).阿青.信任, 46)
  assert.equal(host.state.games.g.timeline[2].data.kind, 'normal')
})

test('跳過號的局：重新生成的那一輪又沒寫回，下一輪兩輪都補上', async () => {
  const { host, base, history, turn, generate, rewrite } = await carriedGame({ hostTurn: 7 })
  const { text } = await rewrite({ generate })
  commit(host, turn, text, { base })
  const t4 = await generate({ materials: materials('聊天三。', { history: [...history, ...said(turn, '聊天二。', text)], stat: base }) })
  await after(host, commit(host, turn + 1, t4.text, { base }))
  assert.equal(statOf(host, turn + 1).阿青.信任, 49)
})

test('重寫的那一輪又沒寫回、正文再被編輯：提醒更早那輪可能也沒補上', async () => {
  const { host, base, history, generate, rewrite } = await carriedGame()
  const { text } = await rewrite({ generate })
  commit(host, 3, text, { base })
  await generate({ materials: materials('聊天三。', { history: [...history, ...said(3, '聊天二。', '玩家改過')], stat: base }) })
  assert.ok(host.logs.some(log => /第 3 輪的變量變化已無法補上；第 2 輪的變量變化可能也沒補上/.test(log.message)))
})

test('補過的輪留最近十次補寫，不看輪號差；沒有變化的也留；舊版的 applied 清掉', () => {
  const op = { op: 'set', path: 'mvu.a', segments: ['a'], value: 1 }
  const journal = { entries: [{ turn: 1, state: 'applied' }, { turn: 2, state: 'carried', carriedIn: 3, ops: [op] }, { turn: 40, state: 'written', bodyHash: 'h', ops: [op], record: { big: 1 } }, { turn: 41, state: 'written', ops: [] }, { turn: 42, state: 'written', ops: [op] }] }
  assert.deepEqual(settleEntries(journal, 42, [40, 41], 'x').entries.map(entry => [entry.turn, entry.state, entry.carriedHash, entry.record]), [[2, 'carried', undefined, undefined], [40, 'carried', 'x', undefined], [41, 'carried', 'x', undefined]])
  const many = { entries: Array.from({ length: 11 }, (_, i) => ({ turn: i * 2 + 2, state: 'carried', carriedIn: i * 2 + 3, ops: [op] })) }
  assert.deepEqual(settleEntries(many, 30, []).entries.map(entry => entry.turn), many.entries.slice(1).map(entry => entry.turn))
})

// ---- 還沒寫回的輪改用直通、fallback 重新生成（待修 12） ----
async function rewritten({ restart = false, broken = false, card = plain } = {}) {
  const host = makeHost(forest, answerer(ANSWERS))
  let { generate } = await boot(host)
  await generate({ materials: materials('聊天一。') })
  if (restart) generate = (await boot(host)).generate
  const start = host.state.games.g.timeline[1].variables.stat_data
  host.state.games.g.card = card
  const save = host.saveGameData
  if (broken) host.saveGameData = async () => { throw Object.assign(new Error('存不進去'), { code: 'PJ_INTERNAL' }) }
  const { text } = await generate({ materials: materials('聊天一。', { reason: 'regenerate', stat: start }) })
  host.saveGameData = save
  return { host, text, start }
}
for (const [label, options] of [['', {}], ['；重啟過', { restart: true }], ['；日誌刪不掉', { broken: true }]]) {
  test('還沒寫回的輪改用直通重新生成：舊裁定的變化不寫進新正文' + label, async () => {
    const { host, text, start } = await rewritten(options)
    if (options.restart) await boot(host)
    await after(host, commit(host, 2, text, { base: start }))
    assert.equal(statOf(host, 2).阿青.信任, 40)
    assert.equal(journalOf(host).length, 0)
    assert.equal(host.state.games.g.timeline[2].data ?? null, null)
  })
}

test('還沒寫回的輪改用直通重新生成、又沒寫回：下一輪不補，也不說有補', async () => {
  const { host, text, start } = await rewritten()
  commit(host, 2, text, { base: start })
  const { generate } = await boot(host)
  const t3 = await generate({ materials: materials('聊天二。', { history: [GREETING, ...said(2, '聊天一。', text)], stat: start }) })
  await after(host, commit(host, 3, t3.text, { base: start }))
  assert.equal(statOf(host, 3).阿青.信任, 40)
  assert.ok(!host.logs.some(log => /本輪補上|無法補上/.test(log.message)))
})

test('寫新的一輪時，日誌裡比它晚的舊輪一起清掉', () => {
  const journal = { entries: [{ turn: 2, state: 'carried', carriedIn: 3 }, { turn: 6, state: 'written' }] }
  assert.deepEqual(putEntry(journal, { turn: 3, state: 'ruled' }).entries.map(entry => entry.turn), [2, 3])
})

test('順延的那一輪後來重寫過：同一個輸入也不沿用以舊的為底的裁定', async () => {
  const host = makeHost(forest, answerer(ANSWERS))
  const { generate } = await boot(host)
  const first = await generate({ materials: materials('聊天一。') })
  commit(host, 2, first.text)
  const base = statOf(host, 2)
  const third = text => materials('聊天二。', { reason: 'regenerate', history: [GREETING, ...said(2, '聊天一。', text)], stat: base })
  await generate({ materials: { ...third(first.text), reason: 'normal' } })
  const before = judgeCalls(host)
  await generate({ materials: third(first.text) })
  assert.equal(judgeCalls(host), before) // 沒有變：沿用
  const field = host.state.games.g.data[JOURNAL_FIELD]
  field.entries.find(entry => entry.turn === 2).bodyHash = bodyHash('重寫過。')
  await generate({ materials: third('重寫過。') })
  assert.ok(judgeCalls(host) > before)
})

// ---- 順延日誌的大小 ----
test('補過的輪合計太大：從最舊的丟，最近一次補寫的一定留', () => {
  const big = (turn, kb) => ({ turn, state: 'carried', carriedIn: turn + 1, ops: [{ value: 'x'.repeat(kb * 1024) }] })
  const turns = entries => settleEntries({ entries }, 99, []).entries.map(entry => entry.turn)
  assert.deepEqual(turns([big(2, 20), big(4, 20), big(6, 20)]), [4, 6])
  assert.deepEqual(turns([big(2, 1), big(4, 100)]), [4])
})

test('每輪變化很大、隔輪沒寫回，連玩 40 輪：不會塞滿本局資料而漏變化', async () => {
  const data = structuredClone(plain)
  data.first_mes = '早安。'
  data.extensions = { ...(data.extensions || {}), 'dsh.prejudge': { format: 'dsh-prejudge', version: 1, stages: [{ id: 's', type: 'program', steps: [
    { change: 'mvu.次數', add: 1 }, { change: 'mvu.日誌', set: '字'.repeat(20 * 341) },
  ] }] } }
  const host = makeHost(data, answerer({}), { timeline: { 1: { textVersion: 'v1', variables: { stat_data: { 次數: 0, 日誌: '' } } } } })
  const { generate } = await boot(host)
  let history = [GREETING]
  for (let turn = 2; turn <= 41; turn++) {
    const stat = statOf(host, turn - 1)
    const { text } = await generate({ materials: materials('第 ' + turn + ' 句', { history, stat }) })
    const job = commit(host, turn, text, { base: stat })
    if (turn % 2) await after(host, job)
    history = [...history, ...said(turn, '第 ' + turn + ' 句', text)]
  }
  assert.equal(statOf(host, 41).次數, 40)
  assert.ok(!host.logs.some(log => /存不進/.test(log.message)))
})

test('本局資料存不下：丟掉備用的順延日誌再存，還沒寫回的保住', async () => {
  const host = makeHost(forest, answerer(ANSWERS))
  const { generate } = await boot(host)
  const data = host.state.games.g.data || {}
  host.state.games.g.data = { ...data, 佔位: 'x'.repeat(230 * 1024), [JOURNAL_FIELD]: { entries: [{ turn: 1, state: 'carried', carriedIn: 1, ops: [{ value: 'x'.repeat(24 * 1024) }] }] } }
  await generate({ materials: materials('聊天一。') })
  assert.deepEqual(journalOf(host).map(entry => [entry.turn, entry.state]), [[2, 'written']])
})

// ---- 1.5.1：日誌沒清成、撤銷回退、改用原生重新生成 ----
test('變量寫回了、日誌沒清成：下一輪只清日誌，不重複補（待修 14）', async () => {
  const host = makeHost(forest, answerer(ANSWERS))
  const { generate } = await boot(host)
  const t2 = await generate({ materials: materials('聊天一。') })
  const stuck = structuredClone(host.state.games.g.data)
  await after(host, commit(host, 2, t2.text))
  const stat = statOf(host, 2)
  host.state.games.g.data = stuck
  const { generate: again } = await boot(host)
  const t3 = await again({ materials: materials('聊天二。', { history: [GREETING, ...said(2, '聊天一。', t2.text)], stat }) })
  await after(host, commit(host, 3, t3.text, { base: stat }))
  assert.equal(statOf(host, 3).阿青.信任, 46)
  assert.equal(journalOf(host).length, 0)
})

test('撤銷回退：還沒寫回的變化回來，之後照樣補（待修 11）', async () => {
  const host = makeHost(forest, answerer(ANSWERS))
  const { app, generate } = await boot(host)
  app.writer.observeTurn({ gameId: 'g', turn: 2, input: '聊天一。' })
  const t2 = await generate({ materials: materials('聊天一。') })
  commit(host, 2, t2.text)
  const fire = host.state.timelineHandlers.at(-1)
  await fire({ gameId: 'g', kind: 'rollback', turn: 1 })
  assert.equal(journalOf(host).length, 0)
  await fire({ gameId: 'g', kind: 'undo-rollback' })
  assert.deepEqual(journalOf(host).map(entry => [entry.turn, entry.state]), [[2, 'written']])
  assert.equal(host.state.games.g.data.journalUndone, undefined)
  const base = statOf(host, 2)
  const t3 = await generate({ materials: materials('聊天二。', { history: [GREETING, ...said(2, '聊天一。', t2.text)], stat: base }) })
  await after(host, commit(host, 3, t3.text, { base }))
  assert.equal(statOf(host, 3).阿青.信任, 46)
})

test('回退之後玩了新的一輪：另存的那一份丟掉，撤銷通知來也不放回', async () => {
  const host = makeHost(forest, answerer(ANSWERS))
  const { generate } = await boot(host)
  const t2 = await generate({ materials: materials('聊天一。') })
  commit(host, 2, t2.text)
  await host.state.timelineHandlers.at(-1)({ gameId: 'g', kind: 'rollback', turn: 1 })
  assert.equal(host.state.games.g.data.journalUndone.entries.length, 1)
  await generate({ materials: materials('換一句。') })
  assert.equal(host.state.games.g.data.journalUndone, undefined)
})

for (const restart of [false, true]) test('還沒寫回的輪改用原生重新生成：不寫舊裁定的變化（待修 13）' + (restart ? '；重啟過' : ''), async () => {
  const host = makeHost(forest, answerer(ANSWERS))
  const { generate } = await boot(host)
  await generate({ materials: materials('聊天一。') })
  if (restart) await boot(host)
  const args = commit(host, 2, '酒館原生寫的正文。', { version: 'n' })
  // 宿主發出通知後不等它做完就開始結算
  const notified = host.state.timelineHandlers.at(-1)({ gameId: 'g', kind: 'regenerate', turn: 2 })
  await after(host, args)
  await notified
  assert.equal(statOf(host, 2).阿青.信任, 40)
  assert.equal(journalOf(host).length, 0)
})

test('用本插件重新生成：通知來了照樣寫回；別的插件改過正文也一樣', async () => {
  const host = makeHost(forest, answerer(ANSWERS))
  const { generate } = await boot(host)
  await host.setBodyGenerationDefaults({ name: 'writer', mode: 'plugin-direct' })
  await generate({ materials: materials('聊天一。') })
  await generate({ materials: materials('聊天一。', { reason: 'regenerate' }) })
  const notified = host.state.timelineHandlers.at(-1)({ gameId: 'g', kind: 'regenerate', turn: 2 })
  await after(host, commit(host, 2, '潤過的正文。', { version: 'r' }))
  await notified
  assert.equal(statOf(host, 2).阿青.信任, 43)
})

test('補過順延的輪改用原生重新生成：更早那一輪的變化之後再補', async () => {
  const { host, base, history, generate } = await carriedGame()
  const notified = host.state.timelineHandlers.at(-1)({ gameId: 'g', kind: 'regenerate', turn: 3 })
  await after(host, commit(host, 3, '原生正文。', { base, version: 'n' }))
  await notified
  const stat = statOf(host, 3)
  const t4 = await generate({ materials: materials('聊天三。', { history: [...history, ...said(3, '聊天二。', '原生正文。')], stat }) })
  await after(host, commit(host, 4, t4.text, { base: stat }))
  assert.equal(statOf(host, 4).阿青.信任, 46)
})

test('本插件重新生成的正文沒被宿主收下，之後改用原生重新生成：不寫舊裁定的變化', async () => {
  const host = makeHost(forest, answerer(ANSWERS))
  const { generate } = await boot(host)
  await generate({ materials: materials('聊天一。') })
  await host.setBodyGenerationDefaults({ name: 'writer', mode: 'plugin-direct' })
  await generate({ materials: materials('聊天一。', { reason: 'regenerate' }) }) // 寫完但沒收下，沒有通知
  await host.setBodyGenerationDefaults({ name: 'writer', mode: 'host' })
  const notified = host.state.timelineHandlers.at(-1)({ gameId: 'g', kind: 'regenerate', turn: 2 })
  await after(host, commit(host, 2, '原生正文。', { version: 'n' }))
  await notified
  assert.equal(statOf(host, 2).阿青.信任, 40)
})

test('改用原生重新生成、還沒結算就重啟：接著結算也不寫舊裁定的變化', async () => {
  const host = makeHost(forest, answerer(ANSWERS))
  const { generate } = await boot(host)
  await generate({ materials: materials('聊天一。') })
  const args = commit(host, 2, '原生正文。', { version: 'n' })
  await host.state.timelineHandlers.at(-1)({ gameId: 'g', kind: 'regenerate', turn: 2 })
  assert.deepEqual(host.state.games.g.data.journalSuspects, [2])
  await boot(host)
  await after(host, args)
  assert.equal(statOf(host, 2).阿青.信任, 40)
  assert.equal(host.state.games.g.data.journalSuspects, undefined)
})

test('補過順延的輪改用原生重新生成、宿主又跳過結算：下一輪仍補得到', async () => {
  const { host, base, history, generate } = await carriedGame()
  commit(host, 3, '原生正文。', { base, version: 'n' })
  await host.state.timelineHandlers.at(-1)({ gameId: 'g', kind: 'regenerate', turn: 3 })
  const t4 = await generate({ materials: materials('聊天三。', { history: [...history, ...said(3, '聊天二。', '原生正文。')], stat: base }) })
  await after(host, commit(host, 4, t4.text, { base }))
  assert.equal(statOf(host, 4).阿青.信任, 46)
})

test('直通那一輪補了順延、日誌沒清成：之後不重複補', async () => {
  const host = makeHost(forest, answerer(ANSWERS))
  const { generate } = await boot(host)
  const t2 = await generate({ materials: materials('聊天一。') })
  commit(host, 2, t2.text)
  const base = statOf(host, 2)
  host.state.games.g.card = plain
  const h2 = [GREETING, ...said(2, '聊天一。', t2.text)]
  const t3 = await generate({ materials: materials('聊天二。', { history: h2, stat: base }) })
  const stuck = structuredClone(host.state.games.g.data)
  await after(host, commit(host, 3, t3.text, { base }))
  assert.equal(statOf(host, 3).阿青.信任, 43)
  host.state.games.g.data = stuck
  host.state.games.g.card = forest
  const { generate: again } = await boot(host)
  const stat = statOf(host, 3)
  const t4 = await again({ materials: materials('聊天三。', { history: [...h2, ...said(3, '聊天二。', t3.text)], stat }) })
  await after(host, commit(host, 4, t4.text, { base: stat }))
  assert.equal(statOf(host, 4).阿青.信任, 46)
})

test('回退一步：宿主給的是被回退掉的那一輪；在那一輪補上的之後再補', async () => {
  const { host, base, history, generate } = await carriedGame()
  delete host.state.games.g.timeline[3]
  await host.state.timelineHandlers.at(-1)({ gameId: 'g', kind: 'rollback', turn: 3 })
  assert.deepEqual(journalOf(host).map(entry => [entry.turn, entry.state]), [[2, 'written']])
  // 接著用原生寫一輪，再換回本插件
  commit(host, 3, '原生正文。', { base, version: 'n' })
  const t4 = await generate({ materials: materials('聊天三。', { history: [...history, ...said(3, '換一句。', '原生正文。')], stat: base }) })
  await after(host, commit(host, 4, t4.text, { base }))
  assert.equal(statOf(host, 4).阿青.信任, 46)
})

test('重新生成寫到一半才把預設切回原生：宿主收下的仍是本插件寫的，照樣寫回', async () => {
  const host = makeHost(forest, answerer(ANSWERS))
  const { generate } = await boot(host)
  await host.setBodyGenerationDefaults({ name: 'writer', mode: 'host' })
  await generate({ materials: materials('聊天一。', { reason: 'regenerate' }) })
  const notified = host.state.timelineHandlers.at(-1)({ gameId: 'g', kind: 'regenerate', turn: 2 })
  await after(host, commit(host, 2, '正則改過的正文。', { version: 'r' }))
  await notified
  assert.equal(statOf(host, 2).阿青.信任, 43)
})

test('有可疑的輪、本局資料存不進去：正文照樣寫，順延也照樣算', async () => {
  const { host, base, history, generate } = await carriedGame()
  commit(host, 3, '原生正文。', { base, version: 'n' })
  await host.state.timelineHandlers.at(-1)({ gameId: 'g', kind: 'regenerate', turn: 3 })
  const save = host.saveGameData
  host.saveGameData = async () => { throw new Error('存不進去') }
  const t4 = await generate({ materials: materials('聊天三。', { history: [...history, ...said(3, '聊天二。', '原生正文。')], stat: base }) })
  host.saveGameData = save
  await after(host, commit(host, 4, t4.text, { base }))
  assert.equal(statOf(host, 4).阿青.信任, 46)
})

test('回退一步、輪號跳過號：在那一輪補上的之後照樣再補', async () => {
  const { host, base } = await carriedGame()
  const fire = host.state.timelineHandlers.at(-1)
  const games = host.state.games.g
  games.data.journal.entries.forEach(entry => { entry.carriedIn = 3 })
  delete games.timeline[3]
  await fire({ gameId: 'g', kind: 'rollback', turn: 7 })
  assert.deepEqual(journalOf(host).map(entry => [entry.turn, entry.state]), [[2, 'written']])
  assert.ok(base)
})

test('重新生成後宿主跳過結算、又馬上通知：舊紀錄不會搬到新正文，變化之後補', async () => {
  const host = makeHost(forest, answerer(ANSWERS))
  const { app, generate } = await boot(host)
  const t2 = await generate({ materials: materials('聊天一。') })
  await after(host, commit(host, 2, t2.text))
  const again = await generate({ materials: materials('聊天一。', { reason: 'regenerate' }) })
  commit(host, 2, again.text, { version: 'r' })
  const notified = host.state.timelineHandlers.at(-1)({ gameId: 'g', kind: 'regenerate', turn: 2 })
  await app.settler.carry('g')
  await notified
  const base = statOf(host, 2)
  const t3 = await generate({ materials: materials('聊天二。', { history: [GREETING, ...said(2, '聊天一。', again.text)], stat: base }) })
  await after(host, commit(host, 3, t3.text, { base }))
  assert.equal(statOf(host, 3).阿青.信任, 46)
})

test('重新生成的通知來時剛好存檔失敗一次：照樣認得出是別人寫的', async () => {
  const { host } = await carriedGame()
  const save = host.saveGameData
  let failed = 0
  host.saveGameData = async args => { if (!failed) { failed += 1; throw new Error('存不進去') } return save.call(host, args) }
  commit(host, 3, '原生正文。', { version: 'n' })
  await host.state.timelineHandlers.at(-1)({ gameId: 'g', kind: 'regenerate', turn: 3 })
  assert.equal(failed, 1)
  assert.deepEqual(host.state.games.g.data.journalSuspects, [3])
})

test('撤銷回退後，存檔裡重新記住最近一輪的裁定紀錄', async () => {
  const { host } = await carriedGame()
  const fire = host.state.timelineHandlers.at(-1)
  const turn = host.state.games.g.data.lastRecord.turn
  await fire({ gameId: 'g', kind: 'rollback', turn: turn - 1 })
  assert.equal(host.state.games.g.data.lastRecord, undefined)
  await fire({ gameId: 'g', kind: 'undo-rollback' })
  assert.equal(host.state.games.g.data.lastRecord.turn, turn)
})
