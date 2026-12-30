// 共用公式 formulas（聲明規格 §1.7）、不加 @ 就照字面（§3.5）：寫法、求值、pathOf、載入檢查、整輪裁定、預覽。

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createScope } from '../../lib/core/scope.js'
import { parseSignature } from '../../lib/core/formulas.js'
import { FUNCTION_NAMES, RESERVED_FUNCTIONS, evaluate, parseFormula } from '../../lib/core/formula.js'
import { checkCard } from '../../lib/core/check-card.js'
import { loadDeclaration, readInitvar } from '../../lib/core/declaration.js'
import { runRuling } from '../../lib/app/ruling.js'
import { mergeSettings } from '../../lib/core/settings.js'
import { buildMvuRules } from '../../lib/core/mvu-rules.js'
import { locateJson, nodeOfPath } from '../../lib/core/json-locate.js'
import { createFakeHost } from '../fakes/host.js'

const STAT = {
  主角: { 攻擊: 5 }, 老周: { 好感: 70 }, 包: { 劍: 3, 盾: 1 },
  隊: [{ 名稱: '阿青', 血: 3 }, { 名稱: '小月', 血: 9 }, { 名稱: '老周', 血: 1 }, '$__META_EXTENSIBLE__$'],
}
const program = (id, ...steps) => ({ id, type: 'program', steps })
const cardOf = (stages, more = {}) => ({ name: '測試', first_mes: '<initvar>' + JSON.stringify(STAT) + '</initvar>', extensions: { 'dsh.prejudge': { format: 'dsh-prejudge', version: 1, stages, frontstage: { normal: [], fallback: [] }, ...more } } })
const load = (stages, more, env = {}) => { const card = cardOf(stages, more); return loadDeclaration(card.extensions['dsh.prejudge'], { hasMvu: true, initvar: readInitvar(card), ...env }) }
const lines = list => list.map(item => item.path + '：' + item.message).join('\n')
const errorsOf = (...args) => lines(load(...args).errors)
const warningsOf = (...args) => { const loaded = load(...args); assert.deepEqual(loaded.errors, []); return lines(loaded.warnings) }
const letX = value => [program('s', { let: 'x', value })]

async function run(stages, more, worldbook = []) {
  const card = cardOf(stages, more)
  const loaded = load(stages, more)
  assert.deepEqual(loaded.errors, [])
  const model = { provider: 'p', model: 'm' }
  const host = createFakeHost({ games: { g: { cardId: 'c', card, turnState: { turn: 2 }, foregroundModel: model, backgroundModel: model, preset: null, playMaterial: { worldbookEntries: [] }, data: null } } })
  const working = structuredClone(STAT)
  const result = await runRuling({
    host, gameId: 'g', turn: 2, rawInput: '砍', inputText: '砍', loaded, settings: mergeSettings({}).value,
    working, start: structuredClone(STAT), rules: buildMvuRules(readInitvar(card)),
    sources: { input: '砍', history: [], worldbook, card, recalled: '', sections: [], sectionAllowed: () => true },
  })
  return { ...result, working }
}
const valueOf = async (formulas, value) => { const result = await run(letX(value), { formulas, const: { 門檻: 60 } }); assert.equal(result.kind, 'normal', JSON.stringify(result.error || result.notes)); return result.stages.s.results.x }

test('左邊的寫法：名字和參數；全形括號、數字開頭、保留字、內建函數、重複參數都擋下', () => {
  assert.deepEqual(parseSignature(' 傷害 ( 攻,防 ) '), { name: '傷害', params: ['攻', '防'] })
  assert.deepEqual(parseSignature('熟客()'), { name: '熟客', params: [] })
  for (const [bad, message] of [['傷害', /也要寫 \(\)/], ['傷害（攻）', /半形/], ['傷害(攻，防)', /半形/], ['3倍(x)', /數字開頭/], ['倍(3x)', /數字開頭/], ['not(x)', /保留字/], ['f(true)', /保留字/], ['max(x)', /內建函數/], ['f(mvu)', /保留根名/], ['f(x, x)', /重複/], ['f(x,)', /參數名「」/], ['()', /公式名「」/], ['f(x)(y)', /左邊要寫成/]]) assert.match(parseSignature(bad).problem, message, bad)
})

test('保留的函數名固定是 1.5.0 的名單：新增內建函數時不要加進 RESERVED_FUNCTIONS，要另外處理和卡片公式同名', () => {
  assert.deepEqual([...RESERVED_FUNCTIONS].sort(), [...FUNCTION_NAMES].sort())
})

test('求值：參數、巢狀、簡單門檻、change 之後讀到新的值', async () => {
  const formulas = { '傷害(攻, 防)': '@{max(攻 - 防, 1)}', '雙倍(攻, 防)': '@{傷害(攻, 防) * 2}', '熟客()': '@{mvu.老周.好感 >= const.門檻}' }
  assert.equal(await valueOf(formulas, '@{傷害(mvu.主角.攻擊, 2)}'), 3)
  assert.equal(await valueOf(formulas, '@{雙倍(傷害(9, 2), 1) + 1}'), 13)
  assert.equal(await valueOf(formulas, '@{熟客() ? "x" : 1}'.replace('"x"', "'x'")), 'x')
  const result = await run([program('s', { change: 'mvu.老周.好感', set: 10 }, { let: 'x', value: '@{熟客()}' })], { formulas, const: { 門檻: 60 } })
  assert.equal(result.stages.s.results.x, false)
})

test('公式裡看不到外面的局部名字，參數也不會漏到外面', async () => {
  const formulas = { '外(p)': '@{內(p + 1) + p}', '內(p)': '@{p * 10}' }
  assert.equal(await valueOf(formulas, '@{外(1)}'), 21)
  assert.match(errorsOf([program('s', { let: 'y', value: 1 }, { let: 'x', value: '@{f()}' })], { formulas: { 'f()': '@{y}' } }), /共用公式裡沒有「y」/)
})

test('參數指的是那一項：pathOf、keyOf 照樣能用，數字也行；回傳某一項也仍指那一項', async () => {
  const formulas = { '在哪(x)': '@{pathOf(x)}', '名(x)': '@{keyOf(x)}', '第一個(清單)': '@{清單[0]}', '挑(a, b, 要a)': '@{要a ? a : b}', '欄(x)': "@{join(pathOf(x), '.血')}" }
  assert.equal(await valueOf(formulas, '@{在哪(mvu.包.劍)}'), 'mvu.包.劍')
  assert.equal(await valueOf(formulas, '@{名(mvu.包.劍)}'), '劍')
  assert.equal(await valueOf(formulas, '@{pathOf(第一個(mvu.隊))}'), 'mvu.隊[0]')
  assert.equal(await valueOf(formulas, '@{pathOf(挑(mvu.包.劍, mvu.包.盾, false))}'), 'mvu.包.盾')
  assert.equal(await valueOf(formulas, '@{第一個(mvu.隊).名稱}'), '阿青')
  // 前面刪過一項，仍改到同一個人
  const steps = [
    { for: '@{mvu.隊}', as: 'w', do: [{ if: "@{w.名稱 == '老周'}", then: [{ let: 'p', value: '@{在哪(w)}' }, { let: 'q', value: '@{欄(w)}' }] }] },
    { change: 'mvu.隊[0]', remove: true },
    { change: '@{p}.血', add: 10 },
    { change: '@{q}', add: 100 },
  ]
  const result = await run([program('s', ...steps)], { formulas })
  assert.equal(result.kind, 'normal', JSON.stringify(result.error))
  assert.deepEqual(result.working.隊.slice(0, 2), [{ 名稱: '小月', 血: 9 }, { 名稱: '老周', 血: 111 }])
})

test('[*] 傳進去是一份清單；公式回傳清單可以 for、sum', async () => {
  const formulas = { '總血(隊)': '@{sum(隊)}', '活人()': '@{mvu.隊[*]}' }
  assert.equal(await valueOf(formulas, '@{總血(mvu.隊[*].血)}'), 13)
  assert.equal(await valueOf(formulas, '@{pathOf(活人()[1])}'), 'mvu.隊[1]')
  assert.deepEqual(await valueOf(formulas, '@{活人()[*].血}'), [3, 9, 1])
  const result = await run([program('s', { let: 'n', value: 0 }, { for: '@{活人()}', as: 'w', do: [{ change: '@{pathOf(w)}.血', add: 1 }] })], { formulas })
  assert.deepEqual(result.working.隊.slice(0, 3).map(item => item.血), [4, 10, 2])
})

test('出錯時寫出是哪個公式和步驟', async () => {
  const formulas = { '甲(x)': '@{乙(x)}', '乙(x)': '@{x - 1}' }
  const result = await run(letX('@{甲(mvu.主角.沒有 ?? null)}'), { formulas })
  assert.equal(result.kind, 'fallback')
  assert.match(result.error.message, /^階段 s（stages\[0\]\.steps\[0\]）：公式「甲」→「乙」：「-」 拿到空值/)
})

test('載入檢查：不存在、個數、忘記括號、讀不到的東西、整個階段和檢定不能當參數', () => {
  const formulas = { '傷害(攻, 防)': '@{max(攻 - 防, 1)}', '熟客()': '@{mvu.老周.好感 > 60}' }
  assert.match(errorsOf(letX('@{沒有(1)}'), { formulas }), /^stages\[0\]\.steps\[0\]\.value：沒有 沒有\(\) 這個函數或共用公式；這張卡的共用公式有 傷害、熟客/)
  assert.match(errorsOf(letX('@{傷害(1)}'), { formulas }), /傷害\(\) 要 2 個參數（傷害\(攻, 防\)），這裡寫了 1 個/)
  assert.match(errorsOf(letX('@{熟客}'), { formulas }), /「熟客」是共用公式，要寫成 熟客\(\)/)
  assert.match(errorsOf([program('a', { let: 'y', value: 1 }), program('s', { let: 'x', value: '@{傷害(a, 1)}' })], { formulas }), /整個階段「a」不能當參數/)
  assert.match(errorsOf([program('s', { check: 'hit', dice: '1d20', dc: 5 }, { let: 'x', value: '@{傷害(hit, 1)}' })], { formulas }), /「hit」是檢定結果/)
  const body = value => errorsOf([program('a', { let: 'y', value: 1 }), ...letX('@{f()}')], { formulas: { 'f()': value } })
  assert.match(body('@{a.y}'), /^formulas\.f\(\)：共用公式裡讀不到階段結果「a」/)
  assert.match(body('@{events}'), /當參數傳進來/)
  assert.match(body('@{why(a.y)}'), /不能用本輪的 why\(\)/)
  assert.match(body('@{prev.沒有.y}'), /沒有這個階段/)
  assert.match(body('文字 @{1}'), /右邊只能是單獨一個/)
  assert.match(body(5), /右邊只能是單獨一個/)
  assert.match(errorsOf([], { formulas: { 'f(x)': '@{x}', 'f(x, y)': '@{x}' } }), /定義了兩次/)
  assert.match(errorsOf([program('a')], { formulas: { 'f(a)': '@{a}' } }), /和階段 ID 重複/)
  assert.match(errorsOf([], { formulas: [] }), /formulas 必須是物件/)
  assert.match(errorsOf([], { texts: { judge: { questionsHeader: '@{熟客()}' } }, formulas }), /texts 的文字不能叫共用公式/)
  assert.match(errorsOf([program('s', { change: 'mvu.包[熟客()]', set: 1 })], { formulas }), /照字面，不能叫共用公式/)
})

test('繞回自己、爆量：載入時就擋下，而且很快', () => {
  assert.match(errorsOf([], { formulas: { 'a()': '@{b()}', 'b()': '@{a()}' } }), /繞回自己：a → b → a/)
  assert.match(errorsOf([], { formulas: { 'a(x)': '@{a(x - 1)}' } }), /繞回自己：a → a/)
  const deep = {}
  for (let i = 0; i < 60; i++) deep['f' + i + '()'] = '@{' + (i ? 'f' + (i - 1) + '() + f' + (i - 1) + '()' : '1') + '}'
  const began = Date.now()
  assert.match(errorsOf([], { formulas: deep }), /超過 200 次/)
  assert.ok(Date.now() - began < 1000)
})

test('一個接一個叫很多層：每個公式只算一次', async () => {
  const chain = { 'f0(x)': '@{pathOf(x)}' }
  for (let i = 1; i < 60; i++) chain['f' + i + '(x)'] = '@{x == null ? null : [f' + (i - 1) + '(x)][0]}'
  assert.equal(await valueOf(chain, '@{f59(mvu.包.劍)}'), 'mvu.包.劍')
})

test('檢查看得進公式裡：變量、const、沒有 MVU、sys.input、隱藏數值、沒用到的公式', () => {
  assert.match(warningsOf(letX('@{f()}'), { formulas: { 'f()': '@{mvu.沒有}' } }), /^formulas\.f\(\)：初始變量裡找不到「mvu.沒有」/)
  assert.doesNotMatch(warningsOf(letX('@{f()}'), { const: { k: 1 }, formulas: { 'f()': '@{const.k}' } }), /沒有任何地方用到/)
  assert.match(lines(loadDeclaration({ format: 'dsh-prejudge', version: 1, stages: [], formulas: { 'f()': '@{mvu.a}' } }, { hasMvu: false }).errors), /沒有 MVU/)
  const outline = { outline: { template: '@{玩家()}' }, formulas: { '玩家()': '@{內()}', '內()': '@{sys.input}' } }
  assert.doesNotMatch(warningsOf([], outline), /sys\.input/)
  const note = { materials: { n: { from: 'note', text: '@if(熟客())熟@end' } }, formulas: { '熟客()': '@{mvu.老周.好感 > 60}' } }
  assert.match(warningsOf([], note, { hiddenPaths: ['老周.好感'] }), /materials\.n\.text：note「n」引用了隱藏數值/)
  assert.match(warningsOf([], { formulas: { 'a()': '@{b()}', 'b()': '@{1}' } }), /沒有任何地方用到「a\(\)」\n.*沒有任何地方用到「b\(\)」/)
})

test('[裁定] 世界書條目：能叫公式；叫錯由卡片檢查報錯；只在條目裡用到也算用到', async () => {
  const entry = content => ({ comment: '[裁定] 規則', content, enabled: false, constant: true, keys: [] })
  const more = { materials: { 規則: { from: 'worldbook', titles: ['[裁定] 規則'] }, n: { from: 'note', text: '@[材料:規則]' } }, frontstage: { normal: ['n'], fallback: ['n'] }, formulas: { '熟客()': '@{mvu.老周.好感 > 60}' } }
  const result = await run([], more, [{ title: '[裁定] 規則', content: '@if(熟客())熟客價@else原價@end', enabled: false, keys: [] }])
  assert.match(result.reference, /熟客價/)
  const problems = content => { const card = cardOf([], more); card.character_book = { entries: [entry(content)] }; return checkCard({ spec: 'chara_card_v3', data: card }) }
  assert.doesNotMatch(lines(problems('@if(熟客())a@end').errors), /熟客/)
  assert.doesNotMatch(lines(problems('@if(熟客())a@end').warnings), /沒有任何地方用到/)
  assert.match(lines(problems('@if(熟人())a@end').errors), /「\[裁定\] 規則」：沒有 熟人\(\)/)
  assert.match(lines(problems('原價').warnings), /沒有任何地方用到「熟客\(\)」/)
})

test('動態 change 目標叫公式時，歸屬照樣推算得出來', () => {
  const formulas = { '熟客()': '@{mvu.老周.好感 > 60}' }
  assert.deepEqual(load([program('s', { change: 'mvu.主角@if(熟客()).攻擊@end', set: 1 })], { formulas }).ownership.program, load([program('s', { change: 'mvu.主角@if(true).攻擊@end', set: 1 })]).ownership.program)
})

test('材料路徑不加 @ 就照字面：名字寫錯給警告並提示；算得出來的給警告、照常能用', async () => {
  const more = (path, extra = {}) => ({ const: { k: 1 }, materials: { a: { from: 'mvu', paths: [path] } }, frontstage: { normal: ['a'], fallback: [] }, ...extra })
  assert.match(warningsOf([], more('mvu.包[劍]')), /方括號裡有「劍」，這裡沒有這個名字.*寫 \['劍'\] 或 \.劍/)
  assert.match(warningsOf([], more('mvu.@{const.k}[劍]')), /寫 \['劍'\] 或 \.劍/)
  const computed = warningsOf([], more('mvu.隊[const.k].名稱'))
  assert.match(computed, /materials\.a\.paths\[0\]：方括號裡沒有加 @/)
  assert.doesNotMatch(computed, /沒有任何地方用到/)
  assert.match((await run([], more('mvu.隊[const.k].名稱'))).reference, /小月/)
  assert.match(errorsOf([], more('mvu.隊[f()]', { formulas: { 'f()': '@{1}' } })), /不能叫共用公式/)
  for (const fine of ['mvu.隊[0].名稱', "mvu.包['劍']", 'mvu.隊[*].名稱', 'mvu.隊[@{const.k}].名稱', "mvu.包['@{const.k}']", "mvu['a[b]']"]) assert.doesNotMatch(warningsOf([], { ...more(fine) }), /方括號/, fine)
})

test('編輯器：錯誤位置跳得到那一條公式', () => {
  const text = JSON.stringify({ format: 'dsh-prejudge', version: 1, stages: [], formulas: { '傷害(攻, 防)': '@{攻 - x}' } }, null, 2)
  const [problem] = loadDeclaration(JSON.parse(text), {}).errors
  const node = nodeOfPath(locateJson(text).nodes, problem.path)
  assert.equal(node.path, 'formulas.傷害(攻, 防)', problem.path)
})

test('測試卡 tea-shed：沒有錯誤；公式讀到這一輪改過的好感', () => {
  const card = JSON.parse(readFileSync(new URL('../cards/tea-shed.card.json', import.meta.url), 'utf8'))
  const { errors, warnings } = checkCard(card)
  assert.deepEqual([lines(errors), lines(warnings)], ['', ''])
  const { formulas, compiled } = loadDeclaration(card.data.extensions['dsh.prejudge'], { hasMvu: true })
  const priceAt = 好感 => evaluate(parseFormula("總價('燒餅', 2)"), createScope({ mvu: { 阿蘭: { 好感 } }, const: card.data.extensions['dsh.prejudge'].const }, { formulas }))
  assert.ok(compiled.size)
  assert.deepEqual([priceAt(50), priceAt(60)], [40, 32])
})

test('那一項已經刪掉：清單和公式裡的 join(pathOf(…)) 不會變成內部錯誤', async () => {
  const steps = value => [program('s', { let: 'x', value: null }, { for: '@{mvu.隊}', as: 'w', do: [{ change: '@{pathOf(w)}', remove: true }, { let: 'x', value }, { break: true }] })]
  assert.deepEqual((await run(steps("@{[join(pathOf(w), '.血')]}"))).stages.s.results.x, ['.血'])
  assert.deepEqual((await run(steps('@{[text(pathOf(w))]}'))).stages.s.results.x, [''])
  assert.equal((await run(steps('@{欄(w)}'), { formulas: { '欄(w)': "@{join(pathOf(w), '.血')}" } })).stages.s.results.x, '.血')
})

test('pathOf(公式()[*]) 一層層叫也只算一次；回傳的每個路徑仍指那一項', async () => {
  const formulas = { 'f0()': '@{mvu.隊[*]}' }
  for (let i = 1; i <= 40; i++) formulas['f' + i + '()'] = '@{pathOf(f' + (i - 1) + '()[*])}'
  const began = Date.now()
  await run(letX('@{f40()}'), { formulas })
  assert.ok(Date.now() - began < 1000)
  assert.deepEqual(await valueOf(formulas, '@{f1()}'), ['mvu.隊[0]', 'mvu.隊[1]', 'mvu.隊[2]'])
  const result = await run([program('s', { let: 'p', value: '@{f1()}' }, { change: 'mvu.隊[0]', remove: true }, { change: '@{p[2]}.血', set: 77 })], { formulas })
  assert.equal(result.working.隊[1].血, 77)
})

test('整個階段當參數：prev、?? 和 ?: 裡的也認得；@each 的名字和階段同名時不算', () => {
  const formulas = { 'f(p)': '@{p}' }
  const a = program('a', { let: 'y', value: 1 })
  for (const arg of ['prev.a', 'a ?? 0', 'true ? a : 1']) assert.match(errorsOf([a, ...letX('@{f(' + arg + ')}')], { formulas }), /整個階段「(prev\.)?a」不能當參數/, arg)
  for (const arg of ['a.y', 'prev.a.y', 'a.y ?? 0']) assert.equal(errorsOf([a, ...letX('@{f(' + arg + ')}')], { formulas }), '', arg)
  assert.equal(errorsOf([a, program('s', { event: '@each(mvu.隊 as a)@{keyOf(f(a))}@end' })], { formulas }), '')
})

test('隱藏數值、sys.input 經過參數讀到也認得', () => {
  const note = { materials: { n: { from: 'note', text: '@{h(mvu.老周)}' } }, formulas: { 'h(x)': '@{x.好感}' } }
  assert.match(warningsOf([], note, { hiddenPaths: ['老周.好感'] }), /引用了隱藏數值 老周\.好感/)
  assert.doesNotMatch(warningsOf([], note, { hiddenPaths: ['老周.心情'] }), /隱藏數值/)
  assert.doesNotMatch(warningsOf([], { outline: { template: '@{輸入(sys)}' }, formulas: { '輸入(s)': '@{s.input}' } }), /sys\.input/)
})

test('幾千條公式一條叫一條：報錯，不會當掉；__proto__ 當參數名也能用', async () => {
  const formulas = {}
  for (let i = 8000; i > 0; i--) formulas['g' + i + '()'] = '@{g' + (i - 1) + '()}'
  formulas['g0()'] = '@{1}'
  assert.match(errorsOf([], { formulas }), /超過 200 次/)
  assert.equal(await valueOf(JSON.parse('{"f(__proto__)":"@{__proto__ + 1}"}'), '@{f(1)}'), 2)
})

test('find 的路徑文字、change 在 @ 前面的固定部分：叫了公式或打錯函數名，載入就報錯', () => {
  assert.match(errorsOf(letX("@{find(mvu.包, '[沒有(1)]')}")), /沒有 沒有\(\) 這個內建函數；find\(\) 的路徑文字裡不能叫共用公式/)
  const change = [program('s', { let: 'i', value: '血' }, { change: 'mvu.包[f(1)].@{i}', set: 1 })]
  assert.match(warningsOf(change), /沒有 f\(\) 這個函數/)
  assert.match(errorsOf(change, { formulas: { 'f(x)': '@{x}' } }), /照字面，不能叫共用公式/)
})

test('不加 @ 的方括號：1.4.0 能跑的寫法只警告、結果不變', async () => {
  const stages = [program('s', { check: 'hit', dice: '1d1', dc: 0 }, { let: 'n', value: 1 })]
  const more = path => ({ const: { k: 1 }, materials: { a: { from: 'mvu', paths: [path] } }, frontstage: { normal: ['a'], fallback: [] } })
  for (const path of ["mvu.隊[s.hit['ok'] ? 1 : 0].名稱", "mvu.隊[s.hit['total']].名稱", "mvu.隊[const['k']].名稱", 'mvu.隊[prev.gone.x ?? 1].名稱', 'mvu.隊[0+1].@{\'名稱\'}']) {
    assert.match(warningsOf(stages, more(path)), /方括號裡沒有加 @/, path)
    assert.match((await run(stages, more(path))).reference, /小月/, path)
  }
  for (const path of ["mvu.誌['[重要]@{s.n}']", "mvu.誌[ '[[重要]]' ]", 'mvu.誌[第@{s.n}章]', 'mvu.隊[@if(true)0@else1@end].名稱', "mvu.包@if(true)['劍']@end"]) assert.doesNotMatch(warningsOf(stages, more(path)), /方括號/, path)
  // 巢狀、引號裡有括號：名字照樣找得到
  assert.match(warningsOf([], more('mvu.隊[阿青[mvu.m[mvu.k]]].血')), /有「阿青」/)
  assert.match(errorsOf([], more("mvu.隊[沒有('[')].血")), /不能叫共用公式/)
  assert.match(errorsOf([], more('mvu.隊[沒有(mvu.m[mvu.m[0]])].血')), /不能叫共用公式/)
  // 和公式同名：提示寫固定的鍵，不叫人補 ()
  const same = warningsOf([], { ...more('mvu.隊[g]'), formulas: { 'g()': '@{1}' } })
  assert.match(same, /\['g'\] 或 \.g/)
  assert.doesNotMatch(same, /要寫成 g\(\)/)
})

test('不加 @ 的方括號：讀到還沒跑的階段、大綱的 events、引號跨 @if 分支，都不誤報', async () => {
  const late = [program('a', { let: 'y', value: 1 }), { id: 'q', type: 'fuzzy', judgments: [{ id: 'j', ask: '問', type: 'single', options: { a: '甲' }, default: 'a', context: ['a'] }] }, program('s', { let: 'n', value: 1 })]
  const more = (path, extra) => ({ materials: { a: { from: 'mvu', paths: [path] } }, frontstage: { normal: ['a'], fallback: [] }, ...extra })
  assert.match(warningsOf(late, more("mvu.隊[mvu.主角.攻擊 == 5 ? 0 : s.n].名稱")), /沒有加 @/)
  const outline = { outline: { template: '@{sys.input}@[材料:a]' }, frontstage: { normal: [], fallback: [] } }
  const stages = [program('s', { event: '下雨' })]
  for (const path of ['mvu.隊[len(events)].名稱', 'mvu.隊[@{len(events)}].名稱']) assert.match((await run(stages, more(path, outline))).outline, /小月/, path)
  assert.match(warningsOf(stages, more('mvu.隊[events]')), /有「events」/)
  assert.doesNotMatch(warningsOf([], more("mvu.誌['@if(true)甲[x]']@else乙[x]']@end")), /方括號/)
})
