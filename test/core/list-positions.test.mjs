// 寫回時程序加進清單的項目不會改到別項（設計 §7.1、§7.3）：書記也動過同一個清單、巢狀清單、順延一輪和好幾輪。

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { applyOps, applyRounds, buildOps, neededLanded, variableChanges } from '../../lib/core/settle.js'

const clone = value => JSON.parse(JSON.stringify(value))
const push = (path, at, value) => ({ op: 'push', path: 'mvu.' + path.join('.'), segments: path, at, value })
const set = (path, value) => ({ op: 'set', path: 'mvu.' + path.join('.'), segments: path, value })
const remove = (path, before) => ({ op: 'remove', path: 'mvu.' + path.join('.'), segments: path, before })
const names = list => list.map(item => item.n + (item.hp ?? '')).join()

test('書記先加了項目：後面的修改、刪除都落在程序加的那一項', () => {
  const root = { l: [{ n: 'a' }, { n: '書' }] }
  assert.deepEqual(applyOps(root, [push(['l'], 1, { n: 'p', hp: 1 }), push(['l'], 2, { n: 'q', hp: 1 }), set(['l', 1, 'hp'], 5), set(['l', 2, 'hp'], 6)]), [])
  assert.equal(names(root.l), 'a,書,p5,q6')
  applyOps(root, [push(['l'], 1, { n: 'r' }), remove(['l', 1], { n: 'r' })])
  assert.equal(names(root.l), 'a,書,p5,q6')
})

test('巢狀清單由外往內換算；後來刪了前面的項目也對', () => {
  const root = { l: [{ n: 'a', bag: [] }, { n: '書', bag: ['x'] }] }
  applyOps(root, [push(['l'], 1, { n: 'p', bag: [] }), push(['l', 1, 'bag'], 0, { n: 'k' }), set(['l', 1, 'bag', 0, 'n'], 'k2'), remove(['l', 0], { n: 'a', bag: [] }), set(['l', 0, 'hp'], 3), push(['l', 0, 'bag'], 1, { n: 'm' }), set(['l', 0, 'bag', 1, 'n'], 'm2')])
  assert.deepEqual(root.l, [{ n: '書', bag: ['x'] }, { n: 'p', bag: [{ n: 'k2' }, { n: 'm2' }], hp: 3 }])
})

test('整個清單換掉後照新清單的位置；內容一樣的項目不會刪錯', () => {
  const root = { l: ['a', '書'] }
  applyOps(root, [push(['l'], 1, 'p'), set(['l'], ['p', 'z']), set(['l', 1], 'y')])
  assert.deepEqual(root.l, ['p', 'y'])
  // 書記刪了原本的「藥」，程序也加了一個「藥」再要刪原本的：不能刪到程序加的那個
  const same = { l: ['草'] }
  const notes = applyOps(same, [push(['l'], 2, '藥'), remove(['l', 1], '藥')])
  assert.deepEqual(same.l, ['草', '藥'])
  assert.match(notes[0], /已經不在/)
})

test('書記刪了項目，原本的項目對不上：不會寫到程序加的那一項，改成略過並提醒', () => {
  const root = { l: [{ n: 'a' }] }
  const notes = applyOps(root, [push(['l'], 2, { n: 'p', hp: 1 }), set(['l', 1, 'hp'], 9)])
  assert.equal(names(root.l), 'a,p1')
  assert.match(notes[0], /被書記改過/)
})

test('清單不在了：加不進去，後面指到那一項的修改也略過', () => {
  const root = { box: {} }
  assert.equal(applyOps(root, [push(['box', 'l'], 0, { n: 'p' }), set(['box', 'l', 0, 'hp'], 1)]).length, 2)
  assert.deepEqual(root, { box: {} })
})

test('順延：下一輪改上一輪加的項目，兩輪的書記都加了東西也對；上一輪作廢就略過', () => {
  const first = { turn: 2, ops: [push(['l'], 1, { n: 'p', hp: 1 })] }
  // 第 3 輪開始：第 2 輪的書記加了「書2」
  const start = { l: [{ n: 'a' }, { n: '書2' }] }
  const { landed } = applyRounds(start, [first])
  assert.deepEqual(landed, [[2, 0, ['l', 2]]])
  const second = { turn: 3, ops: [set(['l', 2, 'hp'], 7), push(['l'], 3, { n: 'q', hp: 1 }), set(['l', 3, 'hp'], 8)], landed: clone(landed) }
  const end = { l: [{ n: 'a' }, { n: '書2' }, { n: '書3' }] }
  const done = applyRounds(end, [first, second])
  assert.deepEqual(done.skipped, [])
  assert.equal(names(end.l), 'a,書2,書3,p7,q8')
  const alone = { l: [{ n: 'a' }, { n: '書2' }, { n: '書3' }] }
  assert.equal(applyRounds(alone, [second]).skipped.length, 1)
  assert.equal(names(alone.l), 'a,書2,書3,q8')
  // 變化清單列的也是那一項
  const lines = (index, extra) => variableChanges({ ops: [first, second][index].ops, placed: done.placed[index], later: done.placed.slice(index + 1).flat(), end, ...extra }).map(item => item.path + ' ' + item.kind + ' ' + (item.value ?? item.to))
  assert.deepEqual(lines(0), ['l push {"n":"p","hp":7}'])
  assert.deepEqual(lines(1), ['l.2.hp new 7', 'l push {"n":"q","hp":8}'])
})

test('刪原有的項目時，不會認到程序剛加、內容一樣的那一項', () => {
  const root = { l: ['草藥', '水'] } // 書記把「藥」改寫成「草藥」，沒有增刪
  applyOps(root, [push(['l'], 2, '藥'), remove(['l', 0], '藥')])
  assert.deepEqual(root.l, ['水', '藥'])
})

test('日誌只留這一輪用得到的位置', () => {
  const landed = [[2, 0, ['l', 3]], [2, 1, ['m', 1]], [2, 2, ['l', 4, 'bag', 0]]]
  assert.deepEqual(neededLanded(landed, [push(['l'], 5, 'x'), set(['n'], 1)]), [])
  assert.deepEqual(neededLanded(landed, [set(['l', 3, 'hp'], 1)]), [landed[0]])
  assert.deepEqual(neededLanded(landed, [set(['l', 4, 'bag', 0, 'n'], 1)]), [landed[0], landed[2]])
})

test('1.3.0 以前的日誌沒記位置：照原本的位置，不會出錯', () => {
  const root = { l: ['a'] }
  assert.deepEqual(applyRounds(root, [{ turn: 2, ops: [push(['l'], undefined, 'p')] }, { turn: 3, ops: [set(['l', 1], 'p2')] }]).skipped, [])
  assert.deepEqual(root.l, ['a', 'p2'])
})

// ---- 隨機：書記只往後加東西時，每一項的下場要和「照身分認」算出來的一樣 ----
function random(seed) {
  let state = seed
  return max => { state = (state * 1103515245 + 12345) % 2147483648; return Math.floor(state / 65536) % max }
}
/** 照裁定時的樣子跑一輪隨機的修改：改 working，回傳 change 清單。 */
function playRound(working, pick, label) {
  const changes = []
  const pathOf = segments => segments.reduce((text, key) => text + (typeof key === 'number' ? '[' + key + ']' : '.' + key), 'mvu')
  const note = (op, segments, before, after) => changes.push({ op, path: pathOf(segments), segments, before: clone(before ?? null), after: clone(after ?? null) })
  for (let step = 0; step < 14; step++) {
    const outer = working.l
    const at = pick(outer.length + 1)
    const nested = at < outer.length && pick(2) === 1
    const list = nested ? outer[at].bag : outer
    const base = nested ? ['l', at, 'bag'] : ['l']
    const kind = pick(5)
    if (kind <= 1 || !list.length) { const item = { n: label + step, hp: 0, bag: [] }; list.push(clone(item)); note('push', [...base, list.length - 1], null, item) }
    else if (kind <= 3) { const index = pick(list.length); const before = list[index].hp; list[index].hp = step + 100; note('set', [...base, index, 'hp'], before, step + 100) }
    else { const index = pick(list.length); const [gone] = list.splice(index, 1); note('remove', [...base, index], gone, null) }
  }
  return changes
}
const flat = (list, out = {}) => { for (const item of list) { out[item.n] = item.hp; flat(item.bag, out) } return out }

test('隨機五百局：順延一輪和兩輪，書記每輪都往各層清單加東西', () => {
  for (let seed = 1; seed <= 500; seed++) {
    const pick = random(seed)
    let saved = { l: ['a', 'b', 'c'].map(n => ({ n, hp: 1, bag: [{ n: n + '袋', hp: 1, bag: [] }] })) }
    const rounds = []
    const expected = {}
    const scribe = (root, turn) => { root.l.push({ n: '書' + turn, hp: -1, bag: [] }); for (const item of root.l.slice(0, 3)) if (item.n !== '書' + turn) item.bag.push({ n: '書' + turn + item.n, hp: -1, bag: [] }) }
    let last = null
    for (let turn = 2; turn <= 4; turn++) {
      const working = clone(saved)
      const { landed, skipped } = applyRounds(working, rounds)
      assert.deepEqual(skipped, [], 'seed ' + seed)
      const ops = buildOps(playRound(working, pick, 't' + turn + '_'))
      rounds.push(clone({ turn, ops, landed }))
      last = working
      scribe(saved, turn) // 這一輪沒寫回，只有書記的更新存下來
    }
    const end = clone(saved)
    const { skipped, placed } = applyRounds(end, rounds)
    const got = flat(end.l)
    Object.assign(expected, flat(last.l))
    for (const [name, hp] of Object.entries(expected)) if (!name.startsWith('書')) assert.equal(got[name], hp, 'seed ' + seed + ' ' + name)
    for (const name of Object.keys(got)) if (!name.startsWith('書')) assert.ok(name in expected, 'seed ' + seed + ' 多了 ' + name)
    assert.deepEqual(skipped.filter(text => !/已經不在/.test(text)), [], 'seed ' + seed)
    assert.deepEqual(placed.map(list => list.length), rounds.map(round => round.ops.length))
  }
})
