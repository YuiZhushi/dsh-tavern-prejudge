// 路徑裡的 @{…}、collect 清單的出處、動態選項的原始路徑（聲明規格 §3.5、§4.3），整輪跑一次。

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createApp } from '../../lib/app/index.js'
import { runRuling } from '../../lib/app/ruling.js'
import { loadDeclaration, readInitvar } from '../../lib/core/declaration.js'
import { mergeSettings } from '../../lib/core/settings.js'
import { buildMvuRules } from '../../lib/core/mvu-rules.js'
import { createFakeHost } from '../fakes/host.js'

const MODEL = { provider: 'p', model: 'm' }
const STAT = {
  幹員: {
    'OP-012': { 名稱: '甲', 在場: true, 快樂: 10 },
    "O'P. [3]": { 名稱: '乙', 在場: false, 快樂: 20 },
    'OP-034': { 名稱: '丙', 在場: true, 快樂: 30 },
  },
  背包: ['$__META_EXTENSIBLE__$', { 藥水: { 剩: 0 } }, { 鐵劍: { 剩: 3 } }, { 繩子: { 剩: 2 } }],
}

function cardOf(stages, more = {}) {
  return { name: '測試', first_mes: '<initvar>' + JSON.stringify(STAT) + '</initvar>', extensions: { 'dsh.prejudge': { format: 'dsh-prejudge', version: 1, stages, frontstage: { normal: [], fallback: [] }, ...more } } }
}
const hostFor = (card, llm) => createFakeHost({ games: { g: { cardId: 'c', card, turnState: { turn: 2 }, foregroundModel: MODEL, backgroundModel: MODEL, preset: null, playMaterial: { worldbookEntries: [] }, data: null } }, llm })
const answers = map => call => (call.purpose === 'writer' ? { text: '正文。' } : { tool: Object.fromEntries(Object.entries(map).map(([id, answer]) => [id, { answer }])) })

async function run(stages, map = {}, more, stat = STAT) {
  const card = cardOf(stages, more)
  if (stat !== STAT) card.first_mes = '<initvar>' + JSON.stringify(stat) + '</initvar>'
  const loaded = loadDeclaration(card.extensions['dsh.prejudge'], { hasMvu: true, initvar: readInitvar(card) })
  assert.deepEqual(loaded.errors, [])
  const working = structuredClone(stat)
  const host = hostFor(card, answers(map))
  const result = await runRuling({
    host, gameId: 'g', turn: 2, rawInput: '走', inputText: '走', loaded, settings: mergeSettings({}).value,
    working, start: structuredClone(stat), rules: buildMvuRules(readInitvar(card)),
    sources: { input: '走', history: [], worldbook: [], card, recalled: '', sections: [], sectionAllowed: () => true },
  })
  return { result, working, host, loaded }
}
const program = (id, ...steps) => ({ id, type: 'program', steps })
const single = (id, options) => ({ id, ask: '哪一個？', type: 'single', options, default: null })
const fuzzy = (id, ...judgments) => ({ id, type: 'fuzzy', judgments })
const COLLECT = { collect: '在場', from: '@{mvu.幹員[*]}', as: 'o', where: '@{o.在場}' }

test('路徑裡的 @{…} 是一個鍵名：含 -、引號、點、方括號都可以，三種寫法一樣', async () => {
  for (const key of ['OP-012', "O'P. [3]"]) {
    const { result, working } = await run([program('go',
      { let: 'k', value: key },
      { change: 'mvu.幹員.@{k}.快樂', add: 1 },
      { change: "mvu.幹員['@{k}'].快樂", add: 1 },
      { change: 'mvu.幹員[@{k}].快樂', add: 1 },
    )])
    assert.equal(result.kind, 'normal', result.error && result.error.message)
    assert.equal(working.幹員[key].快樂, STAT.幹員[key].快樂 + 3)
  }
})

test('路徑裡的 @{…}：和固定文字拼成一個鍵；清單位置照舊；值不能夾帶路徑', async () => {
  const { result, working } = await run([program('go',
    { let: 'n', value: '@{12}' }, { change: 'mvu.幹員.OP-0@{n}.快樂', add: 5 },
    { let: 'i', value: '@{2}' }, { change: 'mvu.背包.@{i}.鐵劍.剩', add: 1 }, { change: 'mvu.背包[@{i}].鐵劍.剩', add: 1 },
  )])
  assert.equal(result.kind, 'normal', result.error && result.error.message)
  assert.equal(working.幹員['OP-012'].快樂, 15)
  assert.equal(working.背包[2].鐵劍.剩, 5)
  const inject = await run([program('go', { let: 'k', value: 'OP-012.快樂' }, { change: 'mvu.幹員.@{k}', set: 0 })])
  assert.equal(inject.result.kind, 'fallback')
  assert.match(inject.result.error.message, /mvu\.幹員\['OP-012\.快樂'\]」不存在/)
})

test('路徑裡的 @{…} 是空的、是物件：錯誤說清楚；mvu 材料則略過那一條', async () => {
  const empty = await run([program('go', { let: 'k', value: null }, { change: 'mvu.幹員.@{k}.快樂', add: 1 })])
  assert.match(empty.result.error.message, /「mvu\.幹員\.@\{…\}\.快樂」代入的鍵名是空的/)
  const object = await run([program('go', { let: 'k', value: { a: 1 } }, { change: 'mvu.幹員.@{k}.快樂', add: 1 })])
  assert.match(object.result.error.message, /要是文字或數字/)
  const material = { materials: { 狀態: { from: 'mvu', paths: ['mvu.幹員.@{go.k}.快樂', 'mvu.幹員.@{go.none}.快樂'] } }, frontstage: { normal: ['狀態'], fallback: [] } }
  const { result } = await run([program('go', { let: 'k', value: 'OP-012' }, { let: 'none', value: null })], {}, material)
  assert.equal(result.kind, 'normal')
  assert.match(result.reference, /幹員\['OP-012'\]\.快樂：10/)
  assert.ok(result.notes.some(note => /略過這一條/.test(note)))
})

test('篩選過的清單當選項：keyOf 當 ID，pathOf 指回原本的 MVU 項目', async () => {
  for (const key of ['@{keyOf(prep.在場[*])}', '@{prep.在場[*].名稱}', '@[\\d]']) {
    const id = key.includes('keyOf') ? 'OP-034' : key.includes('名稱') ? '丙' : '1'
    const { result, working, host } = await run([
      program('prep', COLLECT),
      fuzzy('pick', single('who', { key, value: '@{prep.在場[*].名稱}' })),
      program('go', { change: '@{pathOf(pick.who)}.快樂', add: 7 }),
    ], { who: id })
    assert.equal(result.kind, 'normal', key + '：' + (result.error && result.error.message))
    assert.equal(host.state.modelCalls.length, 1, key)
    assert.equal(working.幹員['OP-034'].快樂, 37, key)
    assert.equal(working.幹員['OP-012'].快樂, 10, key)
  }
})

test('規格 §4.3 的例子：key 用 $0，寫回用 pathOf(…).$0.欄位；前面的項目先被刪掉也不會寫錯', async () => {
  const { result, working } = await run([
    fuzzy('act', single('use', { key: '@{mvu.背包[*].$0}', value: '@{mvu.背包[*].$0}（剩 @{mvu.背包[*].$0.剩} 個）' })),
    program('go',
      { change: 'mvu.背包[1]', remove: true },
      { change: '@{pathOf(act.use)}.$0.剩', add: -1 },
    ),
  ], { use: '鐵劍' })
  assert.equal(result.kind, 'normal', result.error && result.error.message)
  assert.deepEqual(working.背包.slice(1), [{ 鐵劍: { 剩: 2 } }, { 繩子: { 剩: 2 } }])
})

test('選到的清單項目整個被換掉後，pathOf 仍指到同一個位置', async () => {
  const { result, working } = await run([
    fuzzy('act', single('use', { key: '@{mvu.背包[*].$0}', value: '@{mvu.背包[*].$0}' })),
    program('go', { change: 'mvu.背包[2]', set: { 鐵劍: { 剩: 9 } } }, { change: '@{pathOf(act.use)}.鐵劍.剩', add: 1 }),
  ], { use: '鐵劍' })
  assert.equal(result.kind, 'normal', result.error && result.error.message)
  assert.equal(working.背包[2].鐵劍.剩, 10)
})

test('重新生成沿用裁定：大綱裡的 keyOf(collect 的項目) 和第一次相同', async () => {
  const card = cardOf([program('prep', COLLECT), fuzzy('act', single('use', { key: '@{mvu.背包[*].$0}', value: '@{mvu.背包[*].$0}' }))], { outline: { template: '@{sys.input}｜@each(prep.在場 as o, sep \'、\')@{keyOf(o)}@end｜@{pathOf(prep.在場[1])}｜@{pathOf(act.use)}' } })
  const host = hostFor(card, answers({ use: '鐵劍' }))
  const app = createApp(host)
  await app.start()
  const generator = host.state.generators.get('writer')
  const materials = reason => ({
    schemaVersion: 1, gameId: 'g', operationId: reason, reason, input: { raw: '走', text: '走' },
    history: [{ role: 'assistant', text: '開場。', turn: 1, greeting: true }, { role: 'user', text: '走', turn: 2 }],
    context: [], state: { variables: { stat_data: structuredClone(STAT) } }, identities: {},
  })
  const tail = () => host.state.modelCalls.filter(call => call.purpose === 'writer').pop().messages.slice(-1)[0].text
  for (const reason of ['normal', 'regenerate']) {
    await generator.generate({ materials: materials(reason) })
    assert.ok(tail().includes("走｜OP-012、OP-034｜mvu.幹員['OP-034']｜mvu.背包[2]"), reason + '\n' + tail())
  }
  assert.ok(host.logs.some(log => /沿用本輪裁定/.test(log.message)))
})

const TEAM = { 隊: ['$__META_EXTENSIBLE__$', { 名: 'a', 技: { 火: { 級: 1 } } }, { 名: 'b', 技: { 冰: { 級: 1 } } }, { 名: 'c', 技: { 冰: { 級: 5 } } }] }

test('前面的項目先被刪掉：清單項目裡面更深的內容也不會寫到別人身上', async () => {
  const remove = { change: 'mvu.隊[1]', remove: true }
  const levels = working => working.隊.slice(1).map(item => item.名 + Object.values(item.技)[0].級).join()
  const collected = await run([program('g', { collect: 'c', from: '@{mvu.隊[*].技}', as: 'o' }, remove), program('h', { change: '@{pathOf(g.c[1])}.冰.級', add: 10 })], {}, {}, TEAM)
  assert.equal(levels(collected.working), 'b11,c5')
  const option = await run([fuzzy('b', single('s', { key: '@[\\d]', value: '@{mvu.隊[*].技.$*}' })), program('h', remove, { change: '@{pathOf(b.s)}.級', add: 10 })], { s: '1' }, {}, TEAM)
  assert.equal(levels(option.working), 'b11,c5')
  const kept = await run([program('h', { let: 'p', value: '@{pathOf(mvu.隊[2].技)}' }, remove, { change: '@{p}.冰.級', add: 10 }, { change: 'mvu.隊[2].技.冰.級', add: 100 })], {}, {}, TEAM)
  assert.equal(levels(kept.working), 'b11,c105') // 直接寫的 [2] 是現在的第 2 項
})

test('整項換成文字或空值後，pathOf 仍指到那個位置；真的刪掉才算錯', async () => {
  const pick = fuzzy('a', single('u', { key: '@{mvu.隊[*].名}', value: '@{mvu.隊[*].名}' }))
  const swapped = await run([pick, program('h', { change: 'mvu.隊[2]', set: '碎' }, { change: 'mvu.隊[1]', remove: true }, { change: '@{pathOf(a.u)}', set: '粉' })], { u: 'b' }, {}, TEAM)
  assert.equal(swapped.result.kind, 'normal', swapped.result.error && swapped.result.error.message)
  assert.equal(swapped.working.隊[1], '粉')
  const gone = await run([pick, program('h', { change: 'mvu.隊[2]', set: '碎' }, { change: 'mvu.隊[2]', remove: true }, { change: '@{pathOf(a.u)}', set: '粉' })], { u: 'b' }, {}, TEAM)
  assert.match(gone.result.error.message, /已經被刪掉了/)
})

test('key 是 @[\\d]、value 夾著一般公式：照有 [*] 的清單算項數', async () => {
  for (const value of ['@{mvu.隊[1].名}的@{mvu.隊[*].名}', '@{mvu.隊[*].名}／共@{len(mvu.隊)}']) {
    const { result } = await run([fuzzy('b', single('s', { key: '@[\\d]', value })), program('h', { let: 'p', value: '@{pathOf(b.s)}' })], { s: '1' }, {}, TEAM)
    assert.equal(result.stages.h.results.p, 'mvu.隊[2]')
  }
})

test('sortBy、slice 直接吃容器：collect 的項目照樣記得原本的路徑', async () => {
  const { result, working } = await run([program('p', { collect: 'd', from: "@{sortBy(mvu.幹員 ?? [], '快樂', 'desc')}", as: 'o' }), program('h', { let: 'k', value: '@{keyOf(p.d[0])}' }, { change: '@{pathOf(p.d[0])}.快樂', add: 1 })])
  assert.equal(result.stages.h.results.k, 'OP-034')
  assert.equal(working.幹員['OP-034'].快樂, 31)
})

test('mvu 材料的動態路徑：** 後面、$@{n}、清單上找不到的鍵', async () => {
  const paths = ['mvu.幹員.**.@{g.k}', 'mvu.幹員.$@{g.n}.名稱', 'mvu.背包.@{g.k}', 'mvu.背包[@{g.minus}]']
  const { result } = await run([program('g', { let: 'k', value: '快樂' }, { let: 'n', value: '@{0}' }, { let: 'minus', value: '@{-1}' })], {}, { materials: { m: { from: 'mvu', paths } }, frontstage: { normal: ['m'], fallback: [] } })
  assert.equal(result.kind, 'normal', result.error && result.error.message)
  assert.match(result.reference, /幹員\['OP-034'\]\.快樂：30/)
  assert.match(result.reference, /幹員\['OP-012'\]\.名稱：甲/)
  assert.equal(result.notes.filter(note => /變量裡找不到/.test(note)).length, 2)
})

test('方括號裡和固定文字拼鍵名；帶引號的空鍵名也算錯', async () => {
  const stat = { 員: { 第1隻: 1, 'OP-1': 1, '': 1 } }
  const { working } = await run([program('h', { let: 'n', value: '@{1}' }, { let: 'k', value: 'OP' }, { change: 'mvu.員[第@{n}隻]', add: 1 }, { change: 'mvu.員[@{k}-@{n}]', add: 1 })], {}, {}, stat)
  assert.deepEqual(working.員, { 第1隻: 2, 'OP-1': 2, '': 1 })
  const empty = await run([program('h', { let: 'k', value: null }, { change: "mvu.員['@{k}']", set: 9 })], {}, {}, stat)
  assert.match(empty.result.error.message, /鍵名是空的/)
})

// ---- 清單有刪除時，pathOf 都要指到同一項 ----
const M = '$__META_EXTENSIBLE__$'
const FOUR = { 隊: [M, ...['a', 'b', 'c', 'd'].map(名 => ({ 名, 血: 10, 技: { 級: 1 } }))], 標籤: [M, '中毒', '流血', '灼傷', '祝福'], 組: [M, { 包: [M, { n: 1 }, { n: 2 }] }] }
const REMOVE_FIRST = { change: 'mvu.隊[1]', remove: true }
const ALL = { collect: 'c', from: '@{mvu.隊[*]}', as: 'o' }
const field = (working, name) => working.隊.slice(1).map(item => item.名 + (name === '級' ? item.技.級 : item[name])).join()

test('刪除前後混用較深和較淺的 pathOf：各寫各的', async () => {
  const mixed = await run([program('g', ALL), program('h', { change: '@{pathOf(g.c[1].技)}.級', add: 1 }, { change: '@{pathOf(g.c[0])}', remove: true }, { change: '@{pathOf(g.c[2])}.技.級', add: 100 })], {}, {}, FOUR)
  assert.equal(field(mixed.working, '級'), 'b2,c101,d1')
  const loop = (...body) => ({ for: '@{mvu.隊[*]}', as: 'o', do: body })
  const loops = await run([program('h', { change: 'mvu.隊[1].血', set: 0 }, loop({ change: '@{pathOf(o.技)}.級', add: 1 }), loop({ if: '@{o.血 == 0}', then: [{ change: '@{pathOf(o)}', remove: true }] }), loop({ change: '@{pathOf(o)}.技.級', add: 100 }))], {}, {}, FOUR)
  assert.equal(loops.result.kind, 'normal', loops.result.error && loops.result.error.message)
  assert.equal(field(loops.working, '級'), 'b102,c102,d102')
})

test('let 存下的路徑：兩個變量文字一樣也分得出是誰；同一個變量在迴圈裡重複用', async () => {
  const steps = [{ let: '甲', value: '@{pathOf(g.c[1])}' }, { change: '@{pathOf(g.c[0])}', remove: true }, { let: '乙', value: '@{pathOf(g.c[2])}' }, { let: '丙', value: '@{甲}' }]
  const hit = { change: '@{甲}.血', add: -5 }
  const same = await run([program('g', ALL), program('h', ...steps, hit, { change: '@{丙}.血', add: -1 })], {}, {}, FOUR)
  assert.equal(field(same.working, '血'), 'b4,c10,d10')
  const later = await run([program('g', ALL), program('h', ...steps), program('i', { change: '@{h.甲}.血', add: -5 }, { change: '@{h.乙}.血', add: -2 })], {}, {}, FOUR)
  assert.equal(field(later.working, '血'), 'b5,c8,d10')
  const loop = await run([program('h', { for: '@{mvu.隊[*]}', as: 'o', do: [{ let: 'p', value: '@{pathOf(o)}' }, { change: '@{p}.血', add: -1 }, { change: '@{p}', remove: true }] })], {}, {}, FOUR)
  assert.equal(loop.result.kind, 'normal', loop.result.error && loop.result.error.message)
  assert.equal(loop.working.隊.length, 1)
  // 收成清單也一樣
  const listed = await run([program('g', ALL), program('h', { let: '甲', value: ['@{pathOf(g.c[1])}'] }, REMOVE_FIRST, { let: '乙', value: ['@{pathOf(g.c[2])}'] }, { change: '@{甲[0]}.血', add: -5 })], {}, {}, FOUR)
  assert.equal(field(listed.working, '血'), 'b5,c10,d10')
})

test('存下的路徑換各種方式再取出來，都仍指那一項；直接寫的、湊出來的是當下的第幾項', async () => {
  const after = async (steps, change, more = {}) => {
    const { result, working } = await run([program('g', ALL), program('h', ...steps, REMOVE_FIRST, change)], {}, more, FOUR)
    assert.equal(result.kind, 'normal', result.error && result.error.message)
    return field(working, '血')
  }
  const b = 'b15,c10,d10'
  const path = '@{pathOf(g.c[1])}'
  assert.equal(await after([{ let: 'p', value: path + '.血' }], { change: '@{p}', add: 5 }), b)
  assert.equal(await after([{ let: 'p', value: "@{join(pathOf(g.c[1]), '.血')}" }], { change: '@{p}', add: 5 }), b)
  assert.equal(await after([{ let: 'p', value: { 誰: path } }], { change: '@{p.誰}.血', add: 5 }), b)
  assert.equal(await after([{ let: 'p', value: { 誰: path } }], { change: "@{get(p, '誰', null)}.血", add: 5 }), b)
  assert.equal(await after([{ let: 'p', value: '@{pathOf(g.c[*])}' }], { change: '@{slice(p, 1, 2)[0]}.血', add: 5 }), b)
  assert.equal(await after([{ let: 'p', value: path }], { change: '@{p ?? pathOf(g.c[3])}.血', add: 5 }), b)
  // 前面有沒有 pathOf 算過同一段文字都不影響
  const c = 'b10,c15,d10'
  const other = { let: 'z', value: path }
  assert.equal(await after([other, { let: 'q', value: 'mvu.隊[2]' }], { change: '@{q}.血', add: 5 }), c)
  assert.equal(await after([other, { let: 'i', value: '@{2}' }], { change: "@{join('mvu.隊[', i, ']')}.血", add: 5 }), c)
  assert.equal(await after([other, { table: 't', from: 'T', key: 'x' }], { change: '@{t}.血', add: 5 }, { const: { T: { x: 'mvu.隊[2]' } } }), c)
  // 清單裡第一個人已經被刪掉：說清楚，不會寫到補上來的人
  const gone = await run([program('g', ALL), program('h', { let: 'ps', value: '@{pathOf(g.c[*])}' }, REMOVE_FIRST, { for: '@{ps}', as: 'p', do: [{ change: '@{p}.血', add: -1 }] })], {}, {}, FOUR)
  assert.match(gone.result.error.message, /那一項已經被刪掉了/)
})

test('物件的鍵被刪掉：pathOf 是空值；外層換掉兩次、中間刪過一項，仍是同一個位置', async () => {
  const { result } = await run([program('g', { collect: 'c', from: '@{mvu.員[*]}', as: 'o' }, { change: 'mvu.員.甲', remove: true }, { if: '@{pathOf(c[0]) != null}', then: [{ change: '@{pathOf(c[0])}.血', add: 1 }] }, { let: 'k', value: '@{keyOf(c[0])}' })], {}, {}, { 員: { $meta: { extensible: true }, 甲: { 血: 1 }, 乙: { 血: 1 } } })
  assert.equal(result.kind, 'normal', result.error && result.error.message)
  assert.equal(result.stages.g.results.k, '甲')
  const pack = (...list) => ({ change: 'mvu.組[1]', set: { 包: [M, ...list.map(n => ({ n }))] } })
  const twice = await run([program('h', { let: 'p', value: '@{pathOf(mvu.組[1].包[2])}' }, pack(11, 12, 13), { change: 'mvu.組[1].包[1]', remove: true }, pack(21, 22, 23), { change: '@{p}.n', add: 100 })], {}, {}, FOUR)
  assert.deepEqual(twice.working.組[1].包.slice(1).map(item => item.n), [121, 22, 23])
})

test('文字項目連續刪除：迴圈和多選都刪對', async () => {
  const drop = { change: '@{pathOf(t)}', remove: true }
  const loop = await run([program('h', { for: '@{mvu.標籤[*]}', as: 't', do: [{ if: "@{t == '中毒' or t == '流血'}", then: [drop] }] })], {}, {}, FOUR)
  assert.deepEqual(loop.working.標籤.slice(1), ['灼傷', '祝福'])
  const multi = await run([fuzzy('f', { id: 'm', ask: '哪些？', type: 'multi', min: 0, max: 4, options: { key: '@{mvu.標籤[*]}', value: '@{mvu.標籤[*]}' }, default: [] }), program('h', { for: '@{f.m[*]}', as: 't', do: [drop] })], { m: ['中毒', '流血'] }, {}, FOUR)
  assert.equal(multi.result.kind, 'normal', multi.result.error && multi.result.error.message)
  assert.deepEqual(multi.working.標籤.slice(1), ['灼傷', '祝福'])
})

test('整項換掉又刪了前面的：材料讀到的、寫入的是同一項；巢狀清單接著用同一個位置', async () => {
  const pick = fuzzy('f', single('u', { key: '@{mvu.隊[*].名}', value: '@{mvu.隊[*].名}' }))
  const more = { materials: { m: { from: 'mvu', paths: ['@{pathOf(f.u)}.名'] } }, frontstage: { normal: ['m'], fallback: [] } }
  const swap = { change: 'mvu.隊[2]', set: { 名: 'B2', 血: 1, 技: { 級: 1 } } }
  const { result } = await run([pick, program('h', swap, REMOVE_FIRST, { let: 'p', value: '@{pathOf(f.u)}' })], { u: 'b' }, more, FOUR)
  assert.equal(result.stages.h.results.p, 'mvu.隊[1]')
  assert.match(result.reference, /隊\[1\]\.名：B2/)
  const gone = await run([pick, program('h', { change: 'mvu.隊[2]', remove: true })], { u: 'b' }, more, FOUR)
  assert.equal(gone.result.kind, 'normal', gone.result.error && gone.result.error.message)
  assert.doesNotMatch(gone.result.reference || '', /隊\[/)
  const nested = await run([program('h', { let: 'p', value: '@{pathOf(mvu.組[1].包[1])}' }, { change: 'mvu.組[1]', set: { 包: [M, { n: 5 }, { n: 6 }] } }, { change: '@{p}.n', add: 1 })], {}, {}, FOUR)
  assert.deepEqual(nested.working.組[1].包.slice(1), [{ n: 6 }, { n: 6 }])
})

test('@if 裡直接寫的位置是當下的第幾項；列舉題欄位的選項也能用 pathOf', async () => {
  const literal = await run([program('g', ALL), program('h', { let: 'z', value: '@{pathOf(g.c[1])}' }, REMOVE_FIRST, { change: '@if(true)mvu.隊[2]@end.血', add: -5 })], {}, {}, FOUR)
  assert.equal(field(literal.working, '血'), 'b10,c5,d10')
  const names = { key: '@{mvu.隊[*].名}', value: '@{mvu.隊[*].名}' }
  const listed = await run([fuzzy('f', { id: 'l', ask: '誰？', type: 'list', fields: { w: { type: 'single', options: names } }, default: [] }), program('h', { for: '@{f.l[*]}', as: 't', do: [{ change: '@{pathOf(t.w)}.血', add: -1 }] })], { l: [{ w: 'b' }, { w: 'd' }] }, {}, FOUR)
  assert.equal(listed.result.kind, 'normal', listed.result.error && listed.result.error.message)
  assert.equal(field(listed.working, '血'), 'a10,b9,c10,d9')
})

test('刪過項目後重新生成：存下的路徑、被刪掉的人的鍵名都和第一次相同', async () => {
  const stat = { 隊: FOUR.隊, 組: [M, { 成員: { 'A-1': { n: 1 } } }, { 成員: { 'B-2': { n: 1 } } }] }
  const card = cardOf([program('g', ALL, { collect: 'm', from: '@{mvu.組[*].成員[*]}', as: 'o' }, { let: 'p', value: '@{pathOf(c[1])}' }, { let: 'q', value: '@{pathOf(c[0])}.名' }, REMOVE_FIRST, { change: 'mvu.組[1]', remove: true })], {
    materials: { t: { from: 'mvu', paths: ['@{g.p}.名', '@{g.q}'] } },
    outline: { template: "@{sys.input}｜@[材料:t]｜@each(g.m as o)@{keyOf(o)}=@{pathOf(o)};@end" },
  })
  card.first_mes = '<initvar>' + JSON.stringify(stat) + '</initvar>'
  const host = hostFor(card, answers({}))
  await createApp(host).start()
  const generator = host.state.generators.get('writer')
  for (const reason of ['normal', 'regenerate']) {
    await generator.generate({ materials: {
      schemaVersion: 1, gameId: 'g', operationId: reason, reason, input: { raw: '走', text: '走' },
      history: [{ role: 'assistant', text: '開場。', turn: 1, greeting: true }, { role: 'user', text: '走', turn: 2 }],
      context: [], state: { variables: { stat_data: structuredClone(stat) } }, identities: {},
    } })
    const text = host.state.modelCalls.filter(call => call.purpose === 'writer').pop().messages.slice(-1)[0].text
    assert.ok(text.includes("走｜隊[1].名：b｜A-1=;B-2=mvu.組[1].成員['B-2'];"), reason + '\n' + text)
  }
  assert.ok(host.logs.some(log => /沿用本輪裁定/.test(log.message)))
})
