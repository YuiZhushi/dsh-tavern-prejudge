// core/settle.js、core/record.js（設計.md §7、架構.md §4.3）。

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildOps, applyOps, opPaths, bodyHash, pointerSegments, restorePaths } from '../../lib/core/settle.js'
import { buildRecord, slimRecord, fitRecord, prevFromRecord, readJournal, putEntry, dropAfter, deferredCandidates, bumpRejudge, rejudgeOf, readRecord } from '../../lib/core/record.js'
import { jsonBytes } from '../../lib/core/hash.js'
import { rulingScope } from '../../lib/app/ruling.js'
import { parseFormula, evaluate } from '../../lib/core/formula.js'

test('buildOps：set／add 同一路徑只留一項、用工作副本的最終值；push／put／remove 各自一項', () => {
  const working = { a: { n: 9 }, list: [1, 2, 3], bag: { x: 1, y: 2 } }
  const changes = [
    { op: 'add', path: 'mvu.a.n', segments: ['a', 'n'], before: 5, after: 7 },
    { op: 'add', path: 'mvu.a.n', segments: ['a', 'n'], before: 7, after: 10 },
    { op: 'push', path: 'mvu.list', segments: ['list', 2], before: null, after: 3 },
    { op: 'put', path: 'mvu.bag.y', segments: ['bag', 'y'], before: null, after: 2 },
    { op: 'remove', path: 'mvu.bag.z', segments: ['bag', 'z'], before: { k: 1 }, after: null },
  ]
  const ops = buildOps(changes, working)
  assert.deepEqual(ops.map(op => op.op + ' ' + op.path), ['set mvu.a.n', 'push mvu.list', 'put mvu.bag.y', 'remove mvu.bag.z'])
  assert.equal(ops[0].value, 9) // maxStep 夾過之後的最終值，不是最後一筆 after
  assert.deepEqual(ops[1].segments, ['list'])
  assert.deepEqual(opPaths(ops), ['a.n', 'list', 'bag.y', 'bag.z'])
})

test('applyOps：push／put／remove 只動那一項，書記對同一容器其他項目的更新保留', () => {
  const settled = { a: { n: 1 }, list: [0, 'scribe', 1, 2], bag: { x: 'scribe', z: { k: 1 } } }
  const ops = [
    { op: 'set', path: 'mvu.a.n', segments: ['a', 'n'], value: 9 },
    { op: 'push', path: 'mvu.list', segments: ['list'], value: 3 },
    { op: 'put', path: 'mvu.bag.y', segments: ['bag', 'y'], value: 2 },
    { op: 'remove', path: 'mvu.bag.z', segments: ['bag', 'z'], before: { k: 1 } },
  ]
  assert.deepEqual(applyOps(settled, ops), [])
  assert.deepEqual(settled, { a: { n: 9 }, list: [0, 'scribe', 1, 2, 3], bag: { x: 'scribe', y: 2 } })
})

test('applyOps：清單的 remove 先找刪之前的那一項（書記插了東西也刪對）；找不到就提醒', () => {
  const root = { list: ['new', 'a', 'b'] }
  applyOps(root, [{ op: 'remove', path: 'mvu.list[0]', segments: ['list', 0], before: 'a' }])
  assert.deepEqual(root.list, ['new', 'b'])
  const notes = applyOps({ gone: null }, [{ op: 'set', path: 'mvu.gone.x', segments: ['gone', 'x'], value: 1 }, { op: 'push', path: 'mvu.nope', segments: ['nope'], value: 1 }])
  assert.equal(notes.length, 2)
})

test('跳過段落、正文雜湊、宿主的 JSON Pointer', () => {
  assert.equal(bodyHash('一 二\n三'), bodyHash('一二三'))
  assert.notEqual(bodyHash('一二三'), bodyHash('一二四'))
  assert.deepEqual(pointerSegments('/stat_data/阿青/a~1b/0'), ['阿青', 'a/b', '0'])
  const target = { a: { b: 9, c: 1 } }
  restorePaths(target, { a: { b: 2 } }, [['a', 'b'], ['a', 'c']])
  assert.deepEqual(target, { a: { b: 2 } })
})

const RULING = {
  kind: 'normal', calls: 2, rolls: [{ dice: '1d6', total: 3 }], events: [{ text: '採到 3 株' }], changes: [], suggestion: '- 寫溪水聲', notes: ['提醒'],
  stages: { route: { type: 'fuzzy', results: { action: 'gather' }, meta: { action: { reason: '玩家說採藥', usedDefault: false, batch: 1 } } }, settle: { type: 'program', results: { g: 3 }, meta: null } },
  dev: { stages: [{ id: 'route', type: 'fuzzy', batches: [{ no: 1, qids: ['action'], model: 'p/m', user: '題目原文' }] }] },
}

test('裁定紀錄：詳細版有理由、題目原文、大綱；精簡版只留值和 usedDefault', () => {
  const record = buildRecord({ turn: 3, reason: 'normal', ruling: RULING, outline: '【本輪大綱】', ruleHash: 'r', inputHash: 'i', ops: [{ op: 'set', path: 'mvu.a' }] })
  assert.equal(record.v, 1)
  assert.equal(record.stages.route.meta.action.reason, '玩家說採藥')
  assert.equal(record.questions[0].prompt, '題目原文')
  assert.equal(record.outline, '【本輪大綱】')
  const slim = slimRecord(record)
  assert.equal(slim.detail, false)
  assert.deepEqual(slim.stages.route.meta, { action: { usedDefault: false } })
  for (const key of ['outline', 'suggestion', 'questions', 'notes']) assert.equal(slim[key], undefined)
  assert.deepEqual(slim.ops, record.ops)
  assert.ok(jsonBytes(slim) < jsonBytes(record))
  const fallback = buildRecord({ turn: 3, ruling: { kind: 'fallback', error: { code: 'PJ_RULE_TYPE', message: 'x' }, notes: [] } })
  assert.equal(fallback.kind, 'fallback')
  assert.equal(prevFromRecord(fallback), null)
})

test('fitRecord：超過 60,000 位元組依序截短；prev 只讀值和 usedDefault；較新版紀錄讀不懂就當沒有', () => {
  const huge = buildRecord({ turn: 1, ruling: { ...RULING, dev: { stages: [{ id: 'route', type: 'fuzzy', batches: Array.from({ length: 30 }, (_, i) => ({ no: i, qids: [], user: '字'.repeat(4000) })) }] } } })
  const fitted = fitRecord(huge)
  assert.ok(jsonBytes(fitted) <= 60000)
  const prev = prevFromRecord(huge)
  assert.deepEqual(prev.results.route, { action: 'gather' })
  assert.deepEqual(prev.meta.route.action, { usedDefault: false })
  assert.equal(readRecord({ v: 99 }), null)
})

test('prev 在作用域裡：prev.階段id 讀值、usedDefault(prev.…) 讀紀錄', () => {
  const prev = { results: { route: { action: 'gather' } }, meta: { route: { action: { usedDefault: true } } } }
  const scope = rulingScope({ working: {}, start: {}, prev, inputText: '', turn: 2, constants: {}, paths: new Map(), stageStore: {}, optionPaths: null })
  assert.equal(evaluate(parseFormula("prev.route.action == 'gather'"), scope), true)
  assert.equal(evaluate(parseFormula('usedDefault(prev.route.action)'), scope), true)
  const empty = rulingScope({ working: {}, start: {}, prev: null, inputText: '', turn: 2, constants: {}, paths: new Map(), stageStore: {}, optionPaths: null })
  assert.equal(evaluate(parseFormula("prev.route.action ?? 'none'"), empty), 'none')
})

test('裁定日誌：新的一輪寫進來，較舊的瘦身；回退清掉之後的輪；順延候選只取比本輪早、停在 written 的', () => {
  const record = buildRecord({ turn: 2, ruling: RULING, outline: 'o' })
  let journal = readJournal({ journal: { entries: [{ turn: 2, state: 'written', ops: [], record, reuse: { sections: [{ text: '段落' }] }, bodyHash: 'h' }] } })
  journal = putEntry(journal, { turn: 3, state: 'ruled', ops: [], record })
  assert.equal(journal.entries[0].reuse, undefined)
  assert.equal(journal.entries[0].record.detail, false)
  assert.equal(journal.entries[1].record.detail, true)
  assert.deepEqual(deferredCandidates(journal, 3).map(entry => entry.turn), [2])
  assert.deepEqual(deferredCandidates(journal, 2), [])
  assert.deepEqual(dropAfter(journal, 2).entries.map(entry => entry.turn), [2])
})

test('重算序號：每輪各自加一，只留最近 20 輪', () => {
  let data = {}
  for (let turn = 1; turn <= 25; turn++) data = bumpRejudge(data, turn)
  data = bumpRejudge(data, 25)
  assert.equal(rejudgeOf(data, 25), 2)
  assert.equal(rejudgeOf(data, 1), 0)
  assert.equal(Object.keys(data.rejudge).length, 20)
})

// ---- 路徑歸屬（lib/core/owner.js）----
import { resolveOwnership, ownerOf, skipLists, skipText, buildGuard, enforceGuard } from '../../lib/core/owner.js'

test('ownerOf：看最接近的那一條', () => {
  const own = resolveOwnership({ auto: [['背包']], shared: [['背包', '藥水']], program: [['背包', '藥水', '數量']] })
  assert.equal(ownerOf(own, ['背包', '繩子']), 'program')
  assert.equal(ownerOf(own, ['背包', '藥水', '類型']), 'shared')
  assert.equal(ownerOf(own, ['背包', '藥水', '數量']), 'program')
  assert.equal(ownerOf(own, ['時間']), null)
  assert.deepEqual(own.program.map(item => item.join('.')), ['背包', '背包.藥水.數量'])
  assert.deepEqual(own.except.map(item => item.join('.')), ['背包.藥水'])
})

test('skipLists：本輪改到的 shared 加進跳過，被程序路徑蓋住的不重列；例外剛好被改到就不列例外', () => {
  const own = resolveOwnership({ auto: [['背包'], ['阿青', '信任']], shared: [['背包', '藥水'], ['阿青', '心情']] })
  assert.deepEqual(skipLists(own, [['背包', '繩子'], ['阿青', '心情']]), { skip: ['背包', '阿青.信任', '阿青.心情'], except: ['背包.藥水'] })
  assert.deepEqual(skipLists(own, [['背包', '藥水']]), { skip: ['背包', '阿青.信任', '背包.藥水'], except: [] })
  assert.deepEqual(skipLists(null, [['a', 'b']]), { skip: ['a.b'], except: [] })
  assert.equal(skipText({ skip: [], except: ['x'] }, { skip: '頭', except: '例外' }), '')
  assert.equal(skipText({ skip: ['a'], except: ['a.b'] }, { skip: '頭', except: '例外' }), '頭\n- a\n例外\n- a.b')
})

test('enforceGuard：程序路徑改回、例外保留、程序認定不存在的鍵刪掉；回傳改回的路徑', () => {
  const own = resolveOwnership({ auto: [['背包'], ['敵人', '史萊姆']], shared: [['背包', '藥水']] })
  const end = { 背包: { 小刀: 1, 藥水: 1 }, 敵人: {} }
  const guard = buildGuard(own, end)
  const root = { 背包: { 小刀: 1, 藥水: 5, 繩子: 1 }, 敵人: { 史萊姆: { 體力: 3 } }, 時間: '中午' }
  assert.deepEqual(enforceGuard(root, guard), ['背包', '敵人.史萊姆'])
  assert.deepEqual(root, { 背包: { 小刀: 1, 藥水: 5 }, 敵人: {}, 時間: '中午' })
  assert.deepEqual(enforceGuard(root, guard), [])
  assert.deepEqual(buildGuard(resolveOwnership({}), end), [])
})
