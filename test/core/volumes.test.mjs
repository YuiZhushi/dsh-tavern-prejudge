import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  estimateTokens, layersOf, planCut, windowOf, appendVolume, emptyVolumes, normalizeVolumes, planMerge, applyMerge,
  fitBytes, byteLength, prologueText, windowHistory, capWindow, splitOverview, summaryTokens, volumeRequest, overviewRequest,
} from '../../lib/core/volumes.js'
import { DEFAULT_TEXTS } from '../../lib/core/texts.js'

const HISTORY = { keep: 30, low: 50, high: 80, summaryTotal: 60, maxVolumes: 3 }

function turns(count, size = 10) {
  // 每輪正文 size 個中文字，輸入 2 個中文字
  return Array.from({ length: count }, (_, index) => ({ turn: index + 1, input: index ? '前進' : '', text: '字'.repeat(size) }))
}

test('token 估算：中日韓 1 字 1 token，其他每 3.5 字元 1 token', () => {
  assert.equal(estimateTokens('你好世界'), 4)
  assert.equal(estimateTokens('abcdefg'), 2)
  assert.equal(estimateTokens('「好」'), 3)
  assert.equal(estimateTokens(''), 0)
  assert.equal(estimateTokens('a b c'), 1)
})

test('層：第 k 層是第 k 輪正文加第 k+1 輪輸入，最後一層只有正文', () => {
  const layers = layersOf(turns(3))
  assert.deepEqual(layers.map(item => item.tokens), [12, 12, 10])
  assert.equal(layers[0].input, '前進')
  assert.equal(layers[2].input, '')
})

test('切卷：未達下限不切；下限～上限看斷點；達上限一定切', () => {
  const layers = layersOf(turns(4)) // 12+12+12+10 = 46
  assert.equal(planCut({ layers, coveredTo: 0, history: HISTORY, breakWhen: true }), null)
  const five = layersOf(turns(5)) // 58
  assert.equal(planCut({ layers: five, coveredTo: 0, history: HISTORY, breakWhen: false }), null)
  assert.equal(planCut({ layers: five, coveredTo: 0, history: HISTORY, breakWhen: null }), null)
  const cut = planCut({ layers: five, coveredTo: 0, history: HISTORY, breakWhen: true })
  assert.equal(cut.reason, 'break')
  // 從最新往回留到至少 30：10+12+12=34 → 留 3 層，壓前 2 層
  assert.equal(cut.count, 2)
  assert.deepEqual([cut.from, cut.to], [1, 2])
  const eight = layersOf(turns(8)) // 94 ≥ 80
  const forced = planCut({ layers: eight, coveredTo: 0, history: HISTORY, breakWhen: false })
  assert.equal(forced.reason, 'force')
  assert.deepEqual([forced.from, forced.to], [1, 5])
})

test('切卷：存檔輪號跳號時，anchor 是卷之後第一個實際存在的輪', () => {
  assert.equal(planCut({ layers: layersOf(turns(8)), coveredTo: 0, history: HISTORY, breakWhen: false }).anchor, 6)
  const gap = turns(9).filter(item => item.turn !== 6)
  const cut = planCut({ layers: layersOf(gap), coveredTo: 0, history: HISTORY, breakWhen: false })
  assert.equal(cut.to, 5)
  assert.equal(cut.anchor, 7)
})

test('切卷：至少壓一層、至少留一層；已壓過的輪不算', () => {
  const big = [{ turn: 1, input: '', text: '字'.repeat(100) }, { turn: 2, input: '', text: '字'.repeat(100) }]
  const cut = planCut({ layers: layersOf(big), coveredTo: 0, history: HISTORY, breakWhen: false })
  assert.equal(cut.count, 1)
  assert.equal(planCut({ layers: layersOf(big), coveredTo: 1, history: HISTORY, breakWhen: true }), null)
  const window = windowOf(layersOf(turns(5)), 2)
  assert.deepEqual([window.from, window.to, window.layers], [3, 5, 3])
})

test('新卷、歸併、③ 前情', () => {
  let state = emptyVolumes()
  const plan = { count: 2, from: 1, to: 2 }
  state = appendVolume(state, plan, '第一卷摘要', { cutTurn: 5, model: 'm' })
  assert.equal(state.coveredTo, 2)
  assert.equal(state.volumes[0].no, 1)
  assert.equal(state.nextNo, 2)
  assert.match(prologueText(state, DEFAULT_TEXTS), /【第 1 卷（第 1～2 輪）】\n第一卷摘要/)
  assert.equal(prologueText(emptyVolumes(), DEFAULT_TEXTS), DEFAULT_TEXTS.writer.prologue)
  for (const [from, to] of [[3, 4], [5, 6], [7, 8]]) state = appendVolume(state, { count: 2, from, to }, '摘要' + from, { cutTurn: to + 2 })
  assert.equal(state.volumes.length, 4)
  const merge = planMerge(state, HISTORY)
  assert.equal(merge.count, 2)
  state = applyMerge(state, merge, '【里程碑與伏筆】\n- 甲\n【劇情脈絡】\n乙', { model: 'm' })
  assert.deepEqual([state.overview.from, state.overview.to, state.volumes.length], [1, 4, 2])
  assert.deepEqual(state.volumes.map(item => item.no), [3, 4])
  assert.equal(planMerge(state, HISTORY), null)
  assert.deepEqual(splitOverview(state.overview.text, DEFAULT_TEXTS), { milestones: '- 甲', context: '乙' })
  assert.deepEqual(splitOverview('沒有段名', DEFAULT_TEXTS), { milestones: '', context: '沒有段名' })
  assert.equal(summaryTokens(state), state.overview.tokens + state.volumes[0].tokens + state.volumes[1].tokens)
})

test('摘要總量超過上限也會歸併', () => {
  let state = appendVolume(emptyVolumes(), { count: 1, from: 1, to: 1 }, '字'.repeat(70), { cutTurn: 3 })
  assert.equal(planMerge(state, HISTORY).count, 1)
})

test('讀回的值整理成固定樣子；較新版標 newer', () => {
  const state = normalizeVolumes({ v: 1, coveredTo: 4, nextNo: 3, overview: null, volumes: [{ no: 2, from: 3, to: 4, layers: 2, text: '摘要', edited: true }] })
  assert.equal(state.volumes[0].tokens, 2)
  assert.equal(state.volumes[0].edited, true)
  assert.equal(normalizeVolumes(null).coveredTo, 0)
  assert.equal(normalizeVolumes({ v: 99, volumes: [] }).newer, true)
  assert.equal(normalizeVolumes({ volumes: [{ no: 1, from: 1, to: 6, text: 'x' }] }).coveredTo, 6)
})

test('大小檢查：超過就截短總覽開頭；沒有總覽就放不下', () => {
  const state = { ...emptyVolumes(), overview: { no: null, from: 1, to: 9, layers: 9, tokens: 0, text: '字'.repeat(30000), edited: false, cutTurn: null, model: null } }
  assert.ok(byteLength(state) > 60000)
  const fitted = fitBytes(state)
  assert.ok(byteLength(fitted.state) <= 60000)
  assert.ok(fitted.trimmed > 0)
  assert.ok(fitted.state.overview.text.endsWith('字'))
  const noOverview = { ...emptyVolumes(), volumes: [{ no: 1, from: 1, to: 2, layers: 2, tokens: 0, text: '字'.repeat(30000) }] }
  assert.equal(fitBytes(noOverview), null)
  assert.equal(fitBytes(emptyVolumes()).trimmed, 0)
})

test('寫作器的窗口：從第一則輪號 > coveredTo 的正文開始', () => {
  const history = [
    { role: 'assistant', text: '開場', turn: 1, greeting: true },
    { role: 'user', text: '一', turn: 2 },
    { role: 'assistant', text: '二', turn: 2 },
    { role: 'user', text: '三', turn: 3 },
    { role: 'assistant', text: '三', turn: 3 },
  ]
  assert.equal(windowHistory(history, 0).skipped, 0)
  const window = windowHistory(history, 2)
  assert.equal(window.skipped, 4)
  assert.equal(window.items[0].role, 'assistant')
  assert.equal(window.items[0].turn, 3)
  // 全都壓過了（不該發生）：不拿
  assert.equal(windowHistory(history, 9).skipped, 0)
})

test('窗口硬上限：丟掉最舊的層，回報丟掉的輪', () => {
  const items = [
    { role: 'assistant', text: '字'.repeat(40), turn: 3 }, { role: 'user', text: '走' },
    { role: 'assistant', text: '字'.repeat(40), turn: 4 }, { role: 'user', text: '走' },
    { role: 'assistant', text: '字'.repeat(40), turn: 5 },
  ]
  assert.equal(capWindow(items, 200).dropped, null)
  const capped = capWindow(items, 90)
  assert.deepEqual(capped.dropped, { from: 3, to: 3 })
  assert.equal(capped.items[0].turn, 4)
  // 至少留一層
  assert.equal(capWindow(items, 1).items[0].turn, 5)
})

test('摘要請求：原文標輪號，開場白註明', () => {
  const request = volumeRequest(DEFAULT_TEXTS, layersOf(turns(2)), '前一卷')
  assert.equal(request.system, DEFAULT_TEXTS.summary.volume)
  assert.match(request.messages[0].text, /【第 1 輪（開場白）】\n字+\n【玩家】前進/)
  assert.match(request.messages[0].text, /【上一卷摘要】/)
  const merge = overviewRequest(DEFAULT_TEXTS, null, [{ no: 1, from: 1, to: 2, text: 'A' }])
  assert.match(merge.messages[0].text, /【第 1 卷（第 1～2 輪）】\nA/)
})
