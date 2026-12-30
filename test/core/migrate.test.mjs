// 舊卡遷移（lib/core/migrate.js、check-card.mjs --migrate）。改前在 1.2.0 能跑的案例，都和 1.2.0 實際比對過結果。

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describeMigration, migrateCard } from '../../lib/core/migrate.js'

const STAT = { 老周: { 好感: 62 }, 'Lv.1': { 好感: 1 }, 隊: [{ 血: 3 }, { 血: 5 }], 區: { 北: { 隊: [{ 血: 1 }] } }, 表: { 1: 5, 2: 6 }, 背包: [{ 藥草: { count: 2 } }], 敵: { $meta: { extensible: true }, a: { b: 1 } }, 'OP-1': { 血: 5 } }
const cardOf = (stages, more = {}) => ({ data: { name: '舊卡', first_mes: '<initvar>' + JSON.stringify(STAT) + '</initvar>', extensions: { 'dsh.prejudge': { format: 'dsh-prejudge', version: 1, stages, ...more } } } })
const program = (...steps) => ({ id: 'a', type: 'program', steps })
/** 只有一個 change 的卡：回傳改後的路徑和說明。 */
function one(change, before = []) {
  const card = cardOf([program(...before, { change, add: 1 })])
  const original = JSON.stringify(card)
  const result = migrateCard(card)
  assert.equal(JSON.stringify(card), original, '不改傳入的卡')
  return [result.card.data.extensions['dsh.prejudge'].stages[0].steps.at(-1).change, result.notes.length]
}

/** 只有一條 mvu 材料路徑的卡；steps 是前面階段 a 的步驟。 */
function material(text, steps = [{ let: 'i', value: 0 }], more = {}) {
  const { card, changes, notes } = migrateCard(cardOf([program(...steps)], { ...more, materials: { m: { from: 'mvu', paths: [text] } } }))
  assert.equal(changes.length, card.data.extensions['dsh.prejudge'].materials.m.paths[0] === text ? 0 : 1)
  return [card.data.extensions['dsh.prejudge'].materials.m.paths[0], notes.length]
}

test('材料：方括號裡、@{…} 外面的計算，清單而且一定是數字才改', () => {
  assert.deepEqual(material('mvu.隊[@{a.i}+1].血'), ['mvu.隊[@{a.i + 1}].血', 0])
  assert.deepEqual(material('mvu.隊[(@{a.i})].血'), ['mvu.隊[@{a.i}].血', 0])
  assert.deepEqual(material('mvu.隊[2 - @{a.i + 1}].血'), ['mvu.隊[@{2 - (a.i + 1)}].血', 0])
  assert.deepEqual(material('mvu.隊[@{a.i}>0 ? 1 : 0].血'), ['mvu.隊[@{a.i>0 ? 1 : 0}].血', 0])
  assert.deepEqual(material("mvu.區.@{'北'}.隊[@{const.k}+0].血", [], { const: { k: 0 } }), ["mvu.區.@{'北'}.隊[@{const.k + 0}].血", 0])
  assert.deepEqual(material('mvu.隊[len(mvu.隊.$*)-@{a.i}].血'), ['mvu.隊[@{len(mvu.隊.$*)-a.i}].血', 0])
  assert.deepEqual(material("mvu.@{'區.北'}.隊[@{a.i}+0].血"), ['mvu.區.北.隊[@{a.i + 0}].血', 0], '一次改完')
})

test('材料：可能是文字、是非、空值、清單的只列位置', () => {
  for (const value of ['0', true, null, ['1'], '@{true}', '@{mvu.老周.好感}', '@{mvu.隊[*].血}']) assert.deepEqual(material('mvu.隊[@{a.i}+1].血', [{ let: 'i', value }]), ['mvu.隊[@{a.i}+1].血', 1], JSON.stringify(value))
  assert.equal(material('mvu.隊[@{a.i}+1].血', [{ let: 'i', value: 0 }, { let: 'i', value: '1' }])[1], 1, '有一處不是數字就不算數字')
  assert.equal(material('mvu.隊[@{i}+1].血')[1], 1, '材料裡單獨的名字是 each 的局部名字')
  assert.equal(material('mvu.隊[@{a.i}==1].血')[1], 1)
  for (const text of ['mvu.隊[@{0}@{a.i}+1].血', 'mvu.隊[@if(true)@{a.i}+1@else 0@end].血', 'mvu.隊[mvu.隊[@{a.i}].血-@{a.i}].血']) assert.deepEqual(material(text), [text, 1])
})

test('不是清單、不知道是什麼：只列位置；本來就是鍵名的不動', () => {
  assert.deepEqual(material('mvu.表[@{a.i}+1]'), ['mvu.表[@{a.i}+1]', 1])
  assert.deepEqual(one('@{pathOf(w)}.隊[(@{i})].血', [{ let: 'i', value: 0 }]), ['@{pathOf(w)}.隊[(@{i})].血', 1])
  for (const text of ['mvu.表[OP-@{a.i}]', 'mvu.表[第@{a.i}章]', "mvu.表['@{a.i}+1']", 'mvu.隊[@{a.i + 1}].血', 'mvu.隊[0].血', 'mvu.表.@{a.i}-1']) assert.deepEqual(material(text), [text, 0])
})

test('change：1.2.0 只能多寫括號，計算本來就會出錯，只列位置', () => {
  const number = [{ let: 'i', value: 0 }]
  assert.deepEqual(one('mvu.隊[(@{i})].血', number), ['mvu.隊[@{i}].血', 0])
  assert.deepEqual(one('mvu.隊[@{i}+1].血', number), ['mvu.隊[@{i}+1].血', 1])
  assert.deepEqual(one('mvu.隊[(@{i})].血', [{ let: 'i', value: 0 }, ...Array.from({ length: 40 }, () => ({ let: 'i', value: '@{i + 1}' }))]), ['mvu.隊[@{i}].血', 0], '重複改值很多次也算得完')
})

test('改完會多出載入錯誤的還原', () => {
  const stages = [{ id: 'y', type: 'program', steps: [{ let: '差', value: 1 }] }, program({ let: 'i', value: 0 }), { id: 'z', type: 'program', steps: [{ event: '@[材料:m]' }] }]
  const { card, changes, notes } = migrateCard(cardOf(stages, { materials: { m: { from: 'mvu', paths: ['mvu.隊[@{a.i}+差].血'] } } }))
  assert.deepEqual([changes.length, notes.length, card.data.extensions['dsh.prejudge'].materials.m.paths[0]], [0, 1, 'mvu.隊[@{a.i}+差].血'])
})

test('代入的文字裡有「.」：直接寫在路徑裡才改；初始變量有同名的鍵、之後可能新增的不動', () => {
  assert.deepEqual(one("mvu.@{'老周.好感'}"), ['mvu.老周.好感', 0])
  assert.deepEqual(one("mvu.@{'Lv.1'}.好感"), ["mvu.@{'Lv.1'}.好感", 0])
  assert.deepEqual(one("mvu.敵.@{'a.b'}"), ["mvu.敵.@{'a.b'}", 1])
  assert.deepEqual(one("mvu.@{'OP-1.血'}"), ["mvu.@{'OP-1.血'}", 1])
  assert.deepEqual(one('mvu.@{k}', [{ let: 'k', value: '老周.好感' }]), ['mvu.@{k}', 1])
  assert.deepEqual(one('mvu.@{k}.好感', [{ let: 'k', value: '老周' }]), ['mvu.@{k}.好感', 0])
  assert.equal(material('mvu.@{const.目標}', [], { const: { 目標: '老周.好感' } })[1], 1)
})

test('分支、迴圈裡的 change 和材料的 paths 都看；change 要寫的值不動', () => {
  const step = () => ({ change: 'mvu.隊[(@{n})].血', set: { change: 'mvu.隊[(@{n})].血' } })
  const { card, changes } = migrateCard(cardOf([program({ repeat: 2, as: 'n', do: [{ if: '@{true}', then: [step()], else: [step()] }, { switch: '@{n}', cases: { 1: [step()] }, default: [step()] }] })], { materials: { m: { from: 'mvu', paths: ['mvu.老周', 'mvu.隊[(@{1})]'] } } }))
  assert.deepEqual(changes.map(item => item.path), ['then[0]', 'else[0]'].map(at => 'stages[0].steps[0].do[0].' + at + '.change')
    .concat(['cases.1[0]', 'default[0]'].map(at => 'stages[0].steps[0].do[1].' + at + '.change'), 'materials.m.paths[1]'))
  const written = card.data.extensions['dsh.prejudge'].stages[0].steps[0].do[0].then[0]
  assert.deepEqual([written.change, written.set.change], ['mvu.隊[@{n}].血', 'mvu.隊[(@{n})].血'])
})

test('選項的 key 在 [*] 後面還有欄位：列出用到它的 pathOf，改過的不列', () => {
  const ask = key => ({ id: 'r', type: 'fuzzy', judgments: [{ id: 'u', ask: '?', type: 'single', options: { key, value: '@{mvu.背包[*].$0}' }, default: null }] })
  const steps = [{ change: '@{pathOf(r.u)}.count', add: -1 }, { change: '@{pathOf(r.u)}.$0.count', add: -1 }, { let: 'x', value: '@{r.u}' }, { change: '@{pathOf(x)}.count', add: -1 }]
  assert.deepEqual(migrateCard(cardOf([ask('@{mvu.背包[*].$0}'), program(...steps)])).notes.map(item => item.path), ['stages[1].steps[0].change', 'stages[1].steps[3].change'])
  const blood = migrateCard(cardOf([ask('@{mvu.隊[*].血}'), program({ change: '@{pathOf(r.u)}.血', add: 1 }, { event: '@{pathOf(r.u)}' }, { change: '@{pathOf(r.u)}', add: 1 })]))
  assert.deepEqual(blood.notes.map(item => item.path), ['stages[1].steps[2].change'])
  assert.match(blood.notes[0].message, /補上 \.血/)
  assert.deepEqual(migrateCard(cardOf([ask('@{mvu.背包.$*}'), program(...steps)])).notes, [])
})

test('現在的測試卡沒有要遷移的；沒有規則、認不出的卡也不出錯', () => {
  for (const name of ['forest-herbs', 'tea-shed', 'training-ground', 'forest-herbs-yaml']) {
    const { changes, notes } = migrateCard(JSON.parse(readFileSync(new URL('../cards/' + name + '.card.json', import.meta.url), 'utf8')))
    assert.deepEqual([changes, notes], [[], []], name)
  }
  // 用 let 存 pathOf、後面整項拿去刪：程式看不出作者要整項還是欄位，提醒確認
  const robot = migrateCard(JSON.parse(readFileSync(new URL('../cards/robot-station.card.json', import.meta.url), 'utf8')))
  assert.deepEqual([robot.changes, robot.notes.map(item => item.path)], [[], ['stages[2].steps[0].value']])
  for (const card of [null, {}, { name: 'x' }, { data: { name: 'x' } }]) assert.match(describeMigration(migrateCard(card)), /不用遷移/)
})

test('指令：另存新檔、不動原檔、不蓋掉已有的檔案', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'prejudge-migrate-'))
  try {
    const run = (...args) => spawnSync(process.execPath, ['check-card.mjs', ...args], { cwd: fileURLToPath(new URL('../../', import.meta.url)), encoding: 'utf8' })
    const [from, to, none] = ['old.json', 'new.json', 'none.json'].map(name => path.join(dir, name))
    const text = JSON.stringify(cardOf([program({ let: 'i', value: 0 }, { change: 'mvu.隊[(@{i})].血', add: 1 })])).replace('"name"', '"uid": 12345678901234567890,\n "name"')
    writeFileSync(from, text)
    assert.match(run(from, '--migrate', to).stdout, /改前：mvu\.隊\[\(@\{i\}\)\]\.血\n {4}改後：mvu\.隊\[@\{i\}\]\.血[\s\S]*已另存/)
    assert.equal(readFileSync(to, 'utf8'), text.replace('[(@{i})]', '[@{i}]'), '只換改到的那一段')
    assert.equal(readFileSync(from, 'utf8'), text)
    assert.equal(run(from, '--migrate', to).status, 2)
    assert.equal(run(from, '--migrate', from).status, 2)
    assert.equal(readFileSync(from, 'utf8'), text)
    assert.match(run(to, '--migrate', none).stdout, /不另存新檔/)
    assert.equal(existsSync(none), false)
    for (const args of [['--migrate'], ['--migrate', '--book'], ['--migrate', none, '--migrate', none], ['--migrate', path.join(dir, 'x', 'y.json')]]) assert.equal(run(from, ...args).status, 2)
    assert.equal(existsSync(none), false)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})
