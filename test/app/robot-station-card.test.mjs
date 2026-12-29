// 測試卡「維修站」：鍵名含 - 或空格、篩選過的清單當選項、清單刪除後位置往前移；卡片的自檢真的抓得到寫錯對象。

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createApp } from '../../lib/app/index.js'
import { runRuling } from '../../lib/app/ruling.js'
import { loadDeclaration, readInitvar } from '../../lib/core/declaration.js'
import { mergeSettings } from '../../lib/core/settings.js'
import { buildMvuRules } from '../../lib/core/mvu-rules.js'
import { buildOps, applyOps } from '../../lib/core/settle.js'
import { createFakeHost } from '../fakes/host.js'

const card = JSON.parse(readFileSync(new URL('../cards/robot-station.card.json', import.meta.url), 'utf8')).data
const START = readInitvar(card).value
const MODEL = { provider: 'p', model: 'm' }
const hostFor = (used, picks) => createFakeHost({ games: { g: { cardId: 'c', card: used, turnState: { turn: 2 }, foregroundModel: MODEL, backgroundModel: MODEL, preset: null, playMaterial: { worldbookEntries: [] }, data: null } },
  llm: call => (call.purpose === 'writer' ? { text: '正文。' } : { tool: { helper: { answer: picks.helper }, ticket: { answer: picks.ticket } } }) })

async function play(stat, turn, picks, declaration = card.extensions['dsh.prejudge']) {
  const loaded = loadDeclaration(declaration, { hasMvu: true, initvar: readInitvar(card) })
  assert.deepEqual(loaded.errors, [])
  const working = structuredClone(stat)
  const host = hostFor(card, picks)
  const result = await runRuling({
    host, gameId: 'g', turn, rawInput: '派工', inputText: '派工', loaded, settings: mergeSettings({}).value,
    working, start: structuredClone(stat), rules: buildMvuRules(readInitvar(card)),
    sources: { input: '派工', history: [], worldbook: [], card, recalled: '', sections: [], sectionAllowed: () => true },
  })
  assert.equal(result.kind, 'normal', result.error && result.error.message)
  return { working, result, host }
}
const board = stat => stat.工單.slice(1).filter(item => item.類型 === '工作').map(item => item.名 + item.剩).join()

test('維修站：只有一條提醒（故意沒用到的 const）', () => {
  const loaded = loadDeclaration(card.extensions['dsh.prejudge'], { hasMvu: true, initvar: readInitvar(card) })
  assert.deepEqual(loaded.errors, [])
  assert.deepEqual(loaded.warnings.map(item => item.message.includes('故意沒用到')), [true])
})

test('維修站：連玩六輪，選到的對象都對，自檢都是正確', async () => {
  const rounds = [
    ['RX-07', '擦鏡片', '修水泵2,擦鏡片1,理零件2,校天線2'],
    ['KM 12', '擦鏡片', '修水泵2,理零件2,校天線2'],
    ['KM 12', '校天線', '修水泵2,理零件2,校天線1'],
    [null, null, '修水泵2,理零件2,校天線1'],
    ['RX-07', '修水泵', '修水泵1,理零件2,校天線1'],
    ['RX-07', '校天線', '修水泵1,理零件2'],
  ]
  let stat = START
  for (const [index, [helper, ticket, expected]] of rounds.entries()) {
    const { working, result, host } = await play(stat, index + 2, { helper, ticket })
    assert.equal(board(working), expected)
    assert.equal(working.自檢.最近一次, '第 ' + (index + 2) + ' 輪：正確')
    if (index === 0) {
      assert.match(result.reference, /擦鏡片/)
      assert.doesNotMatch(result.reference, /修水泵|理零件/)
      const asked = JSON.stringify(host.state.modelCalls[0])
      assert.ok(asked.includes('阿銅') && asked.includes('小齒') && !asked.includes('老灰（電量'))
    }
    // 存檔照寫回清單重做，要和裁定結果一樣；下一輪從存檔開始，卡片自己也會核對
    const saved = structuredClone(stat)
    assert.deepEqual(applyOps(saved, buildOps(result.changes)), [])
    assert.deepEqual(saved, working)
    stat = saved
  }
  assert.deepEqual({ ...stat.自檢, 工單存檔: undefined }, { 正確輪數: 6, 錯誤輪數: 0, 最近一次: '第 7 輪：正確', 工單存檔: undefined })
  assert.deepEqual([stat.機器人['RX-07'].出勤, stat.機器人['RX-07'].電量, stat.機器人['KM 12'].出勤, stat.完工數, stat.工單.length], [3, 70, 2, 2, 3])
})

test('維修站：規則改成用舊的位置寫，自檢會抓到', async () => {
  const bad = structuredClone(card.extensions['dsh.prejudge'])
  bad.stages[2].steps.find(step => step.if === '@{pick.ticket != null}').then[0].change = 'mvu.工單[8].剩' // 撕掉第一張通知之前，擦鏡片的位置
  const { working } = await play(START, 2, { helper: null, ticket: '擦鏡片' }, bad)
  assert.equal(working.自檢.最近一次, '第 2 輪：有 2 個對象寫錯')
})

test('維修站：重新生成時，寫作請求和第一次一樣', async () => {
  const host = hostFor(card, { helper: 'KM 12', ticket: '理零件' })
  await createApp(host).start()
  const texts = []
  for (const reason of ['normal', 'regenerate']) {
    await host.state.generators.get('writer').generate({ materials: {
      schemaVersion: 1, gameId: 'g', operationId: reason, reason, input: { raw: '派工', text: '派工' },
      history: [{ role: 'assistant', text: '開場。', turn: 1, greeting: true }, { role: 'user', text: '派工', turn: 2 }],
      context: [], state: { variables: { stat_data: structuredClone(START) } }, identities: {},
    } })
    texts.push(JSON.stringify(host.state.modelCalls.filter(call => call.purpose === 'writer').pop().messages))
  }
  assert.match(texts[0], /理零件/)
  assert.equal(texts[1], texts[0])
  assert.ok(host.logs.some(log => /沿用本輪裁定/.test(log.message)))
})

test('維修站：存檔和上一輪裁定的不一樣時，自檢會抓到', async () => {
  const { working } = await play(START, 2, { helper: null, ticket: '擦鏡片' })
  working.工單.find(item => item.名 === '修水泵').剩 = 9
  const next = await play(working, 3, { helper: null, ticket: null })
  assert.equal(next.working.自檢.最近一次, '第 3 輪：有 1 個對象寫錯')
})
