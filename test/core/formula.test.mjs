// 公式與路徑（聲明規格.md §3.3～§3.5）。

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseFormula, evaluate, evaluateRefs, evaluateItems, formulaRoots, formatPath, FUNCTION_NAMES } from '../../lib/core/formula.js'
import { createScope } from '../../lib/core/scope.js'

const MVU = {
  $meta: { strictSet: true },
  阿青: { 好感: 82, 心情: '開心', 體力: '62/100' },
  背包: [
    { item1: { name: '鐵劍', count: 1, 效果: { 攻擊: 3 } } },
    { item2: { name: '藥水', count: 3 } },
    '$__META_EXTENSIBLE__$',
  ],
  倉庫: { 鐵盾: { 類型: '防具', 耐久: 5 }, 長弓: { 類型: '武器', 耐久: 0 }, $meta: { extensible: true } },
  地點: '咖啡館',
  年齡: '17',
}

function scopeWith(extra = {}, judgment) {
  return createScope({ mvu: structuredClone(MVU), mvuStart: structuredClone(MVU), sys: { input: '你好', turn: 3 }, const: { 門檻: 60, 表: { a: 1 } }, prev: {}, ...extra }, { judgment })
}

function run(source, scope = scopeWith()) {
  return evaluate(parseFormula(source), scope)
}

test('字面值與運算', () => {
  assert.equal(run('1 + 2 * 3'), 7)
  assert.equal(run('(1 + 2) * 3'), 9)
  assert.equal(run('10 % 4'), 2)
  assert.equal(run('-3 + 1'), -2)
  assert.equal(run("'a\\'b'"), "a'b")
  assert.equal(run('true and not false'), true)
  assert.equal(run('1 < 2 ? \'是\' : \'否\''), '是')
  assert.deepEqual(run('[1, 2, 3]'), [1, 2, 3])
  assert.equal(run('null ?? 5'), 5)
  assert.equal(run('0 ?? 5'), 0)
  assert.equal(run('mvu.阿青.好感 >= const.門檻'), true)
})

test('型別錯誤：空值算術、文字算術、除以零', () => {
  assert.throws(() => run('mvu.阿青.不存在 + 1'), error => error.code === 'PJ_RULE_TYPE' && /\?\?/.test(error.message))
  assert.throws(() => run('mvu.年齡 + 1'), error => error.code === 'PJ_RULE_TYPE' && /num\(\)/.test(error.message))
  assert.equal(run('num(mvu.年齡) + 1'), 18)
  assert.throws(() => run('1 / 0'), error => error.code === 'PJ_RULE_DIV_ZERO')
  assert.equal(run('(mvu.阿青.不存在 ?? 0) + 1'), 1)
})

test('名字寫錯是錯誤；某一項剛好沒有欄位是空值', () => {
  assert.throws(() => run('mvux.a'), error => error.code === 'PJ_RULE_PATH_MISSING')
  assert.equal(run('mvu.阿青.不存在'), null)
  assert.equal(run('mvu.阿青.不存在.更深'), null)
})

test('語法錯誤與上限', () => {
  assert.throws(() => run('foo(1)'), /沒有 foo\(\) 這個函數或共用公式/) // 可能是共用公式，執行時才知道
  for (const bad of ['1 +', "'abc", 'a..b', 'len()', 'find(mvu, x)', 'mvu.**', '$0']) {
    assert.throws(() => parseFormula(bad), error => error.code === 'PJ_RULE_LOAD_FAILED', bad)
  }
  assert.throws(() => parseFormula('1+'.repeat(1001) + '1'), error => /2000/.test(error.message))
  assert.throws(() => parseFormula('('.repeat(45) + '1' + ')'.repeat(45)), error => /40/.test(error.message))
})

test('路徑片段：[n]、[*]、$n、$*', () => {
  assert.equal(run('mvu.背包[0].item1.name'), '鐵劍')
  assert.deepEqual(run('mvu.背包[*].$0'), ['item1', 'item2'], '跳過擴展標記')
  assert.deepEqual(run('mvu.背包[*].$0.name'), ['鐵劍', '藥水'])
  assert.deepEqual(run('mvu.倉庫.$*'), ['鐵盾', '長弓'], '跳過 $meta')
  assert.deepEqual(run('mvu.倉庫.$*.耐久'), [5, 0])
  assert.deepEqual(run('mvu.倉庫[*].類型'), ['防具', '武器'], '[*] 走物件的每一個值')
  assert.equal(run('mvu.$0'), '阿青', '$n 不算 $meta')
  assert.deepEqual(run("mvu.倉庫['鐵盾'].耐久"), 5)
  assert.deepEqual(run('mvu.$meta'), { strictSet: true }, '直接寫明 $meta 仍讀得到')
})

test('路徑片段：** 找到就不再往下', () => {
  const scope = scopeWith({ x: { a: { 效果: 1, b: { 效果: 2 } }, c: [{ d: { 效果: 3 } }] } })
  assert.deepEqual(run('x.**.效果', scope), [1, 3])
  assert.deepEqual(run('mvu.背包[*].**.攻擊'), [3])
  assert.equal(run("find(mvu.背包, '**.name')"), '鐵劍')
  assert.deepEqual(run("findAll(mvu.背包, '**.name')"), ['鐵劍', '藥水'])
  assert.equal(run("find(mvu.背包, '**.沒有')"), null)
})

test('** 筆數上限', () => {
  const many = { list: Array.from({ length: 250 }, (_, i) => ({ v: i })) }
  assert.throws(() => run('x.**.v', scopeWith({ x: many })), error => error.code === 'PJ_RULE_LOOP_LIMIT')
})

test('pathOf、keyOf', () => {
  assert.equal(run('pathOf(mvu.背包[1])'), 'mvu.背包[1]')
  assert.deepEqual(run('pathOf(mvu.倉庫[*])'), ['mvu.倉庫.鐵盾', 'mvu.倉庫.長弓'])
  assert.deepEqual(run('keyOf(mvu.倉庫[*])'), ['鐵盾', '長弓'])
  assert.deepEqual(run('keyOf(mvu.背包[*])'), [null, null], '清單裡的項目沒有鍵名')
  assert.equal(formatPath(['mvu', 'a b', 0, "it's"]), "mvu['a b'][0]['it\\'s']")
})

test('pathOf：經過 union 仍找得回原始路徑', () => {
  const scope = scopeWith()
  const items = evaluateItems(parseFormula('union(mvu.倉庫[*], mvu.背包[*])'), scope)
  assert.equal(items.length, 4)
  const local = scope.child({ w: items[1].value })
  assert.equal(evaluate(parseFormula('pathOf(w)'), local), 'mvu.倉庫.長弓')
  assert.equal(evaluate(parseFormula('keyOf(w)'), local), '長弓')
  assert.equal(evaluate(parseFormula('pathOf(w)'), scope.child({ w: items[3] })), 'mvu.背包[1]')
})

test('evaluateItems：清單、物件、空值', () => {
  const scope = scopeWith()
  assert.deepEqual(evaluateItems(parseFormula('mvu.倉庫'), scope).map(ref => ref.key), ['鐵盾', '長弓'])
  assert.deepEqual(evaluateItems(parseFormula('mvu.背包'), scope).map(ref => formatPath(ref.path)), ['mvu.背包[0]', 'mvu.背包[1]'])
  assert.deepEqual(evaluateItems(parseFormula('mvu.沒有'), scope), [])
  assert.throws(() => evaluateItems(parseFormula('mvu.地點'), scope), error => error.code === 'PJ_RULE_TYPE')
})

test('函數：沿用 dsh.rules 的部分', () => {
  assert.equal(run('count([1, 0, 2])'), 2)
  assert.equal(run('count([1, 2, 1], 1)'), 2)
  assert.equal(run('sum(mvu.倉庫.$*.耐久)'), 5)
  assert.equal(run("len('阿青你好')"), 4)
  assert.equal(run('len(mvu.背包)'), 2, '不算擴展標記')
  assert.equal(run('max(1, 5, 3)'), 5)
  assert.equal(run('clamp(150, 0, 100)'), 100)
  assert.equal(run("has(mvu.阿青.心情, '開')"), true, 'has 也接受文字')
  assert.equal(run("has(['a', 'b'], 'b')"), true)
  assert.equal(run("get(mvu.倉庫, '鐵盾', 0).耐久"), 5)
  assert.equal(run("get(mvu.倉庫, '沒有', 0)"), 0)
  assert.equal(run("join('第', 3, '回合')"), '第3回合')
  assert.deepEqual(run('union([1, 2], [2, 3])'), [1, 2, 3])
  assert.deepEqual(run('keys(mvu.倉庫)'), ['鐵盾', '長弓'])
  assert.deepEqual(run('range(3)'), [0, 1, 2])
  assert.deepEqual(run('slice([1, 2, 3, 4], 1, 3)'), [2, 3])
  assert.equal(run("slice('阿青你好', 0, 2)"), '阿青')
})

test('函數：本插件新增的部分', () => {
  assert.equal(run('round(2.5)'), 3)
  assert.equal(run("hasAny(['a', 'b'], ['x', 'b'])"), true)
  assert.equal(run("hasAll(['a', 'b'], ['a', 'x'])"), false)
  assert.equal(run("hasAny('今天下雨', ['雨', '雪'])"), true)
  assert.equal(run('cur(mvu.阿青.體力)'), 62)
  assert.equal(run('cap(mvu.阿青.體力)'), 100)
  assert.throws(() => run('cur(mvu.地點)'), error => error.code === 'PJ_RULE_TYPE')
  const list = "[{ 'x': 1 }]"
  assert.throws(() => parseFormula(list), '物件字面值不支援')
  const scope = scopeWith({ 隊: [{ 名: 'a', 速: 3 }, { 名: 'b', 速: 9 }, { 名: 'c' }, { 名: 'd', 速: 5 }] })
  assert.deepEqual(run("sortBy(隊, '速')[*].名", scope), ['a', 'd', 'b', 'c'])
  assert.deepEqual(run("sortBy(隊, '速', 'desc')[*].名", scope), ['b', 'd', 'a', 'c'], '沒有值的排最後')
  assert.equal(run("num(' 12 ')"), 12)
  assert.throws(() => run("num('abc')"), error => error.code === 'PJ_RULE_TYPE')
  assert.equal(run('text(5)'), '5')
  assert.equal(run('text(null)'), '')
})

test('why、usedDefault：只能直接寫判斷引用', () => {
  const metas = { 'route.kind': { reason: '玩家提到電影', usedDefault: false }, 'judge.accept': { reason: null, usedDefault: true } }
  const judgment = (root, segs) => metas[[root, ...segs.map(seg => seg.name ?? seg.value)].join('.')] || null
  const scope = scopeWith({ route: { kind: 'invite' }, judge: { accept: 'later' } }, judgment)
  assert.equal(run('why(route.kind)', scope), '玩家提到電影')
  assert.equal(run('usedDefault(judge.accept)', scope), true)
  assert.equal(run('usedDefault(route.kind)', scope), false)
  assert.equal(run('why(judge.沒有)', scope), null)
  for (const bad of ['why(1)', 'why(route)', 'why(mvu.a)', 'why(prev.route.kind)', 'why(route.kind[*])', 'usedDefault(prev.route)']) {
    assert.throws(() => parseFormula(bad), error => error.code === 'PJ_RULE_LOAD_FAILED', bad)
  }
  assert.doesNotThrow(() => parseFormula('usedDefault(prev.route.kind)'))
  assert.doesNotThrow(() => parseFormula('why(assess.danger[p.名稱])'))
})

test('formulaRoots 找出讀到的根名', () => {
  assert.deepEqual([...formulaRoots(parseFormula('mvu.a + len(prep.list) + get(const.t, p.名, 0)'))].sort(), ['const', 'mvu', 'p', 'prep'])
})

test('函數表和規格一致', () => {
  const spec = ['count', 'sum', 'len', 'max', 'min', 'abs', 'floor', 'ceil', 'clamp', 'has', 'get', 'join', 'union', 'keys', 'range', 'slice',
    'round', 'hasAny', 'hasAll', 'find', 'findAll', 'pathOf', 'keyOf', 'cur', 'cap', 'sortBy', 'num', 'text', 'why', 'usedDefault']
  assert.deepEqual([...FUNCTION_NAMES].sort(), [...spec].sort())
})

test('「.」後面可以接數字開頭或純數字的鍵；小數照舊', () => {
  const scope = createScope({ mvu: { 背包: { '3號鑰匙': { n: 1 }, 2: 5 } } })
  for (const [text, value] of [['mvu.背包.3號鑰匙.n', 1], ["mvu.背包['3號鑰匙'].n", 1], ['mvu.背包.2', 5], ['mvu.背包.2 + 1.5', 6.5], ['1.5 * 2', 3]]) {
    assert.equal(evaluate(parseFormula(text), scope), value, text)
  }
})

test('數字是鍵還是清單位置，看那一層實際是物件還是清單', () => {
  const scope = createScope({ mvu: { 表: { 2: { n: 5 }, 10: { n: 6 } }, 清單: ['a', 'b', 'c'] } })
  for (const text of ['mvu.表.2.n', 'mvu.表[2].n', "mvu.表['2'].n"]) {
    assert.equal(evaluate(parseFormula(text), scope), 5, text)
    assert.equal(formatPath(evaluateRefs(parseFormula(text), scope).refs[0].path), 'mvu.表.2.n', text)
  }
  for (const text of ['mvu.清單.1', 'mvu.清單[1]', "mvu.清單['1']"]) {
    assert.equal(evaluate(parseFormula(text), scope), 'b', text)
    assert.equal(formatPath(evaluateRefs(parseFormula(text), scope).refs[0].path), 'mvu.清單[1]', text)
  }
})
