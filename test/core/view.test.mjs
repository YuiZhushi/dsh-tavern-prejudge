// 畫面用的資料整理（lib/core/view.js）和變量變化清單（lib/core/settle.js variableChanges）。

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { maskRecord, recordSummary, fallbackReason, promptTree, MASK, pathHidden } from '../../lib/core/view.js'
import { variableChanges, withFrom, previewValue } from '../../lib/core/settle.js'

test('遮蔽：暗骰換成 ●●（同階段 roll 存下的結果也換），隱藏路徑的前後值換成 ●●；完整模式不遮', () => {
  const record = {
    kind: 'normal',
    rolls: [{ name: '反擊', stage: 'fight', secret: true, faces: [4], total: 4 }, { name: '攻擊', stage: 'fight', secret: false, faces: [6], total: 6 }],
    stages: { fight: { type: 'program', results: { 反擊: 4, 攻擊: 6 } } },
    settle: { changes: [{ path: '阿青.好感', kind: 'set', from: '40', to: '43' }, { path: '主角.體力', kind: 'set', from: '80', to: '76' }] },
  }
  const masked = maskRecord(record, { hidden: [['阿青', '好感']] })
  assert.equal(masked.masked, true)
  assert.deepEqual([masked.rolls[0].total, masked.rolls[0].faces], [MASK, null])
  assert.equal(masked.rolls[1].total, 6)
  assert.equal(masked.stages.fight.results.反擊, MASK)
  assert.equal(masked.stages.fight.results.攻擊, 6)
  assert.deepEqual([masked.settle.changes[0].from, masked.settle.changes[0].to], [MASK, MASK])
  assert.equal(masked.settle.changes[1].to, '76')
  assert.equal(record.rolls[0].total, 4, '不改原物件')
  const full = maskRecord(record, { full: true, hidden: [['阿青', '好感']] })
  assert.equal(full.rolls[0].total, 4)
  assert.equal(full.masked, false)
})

test('隱藏路徑：* 配任何一段，底下的路徑也算', () => {
  assert.ok(pathHidden(['角色', '甲', '秘密'], [['角色', '*', '秘密']]))
  assert.ok(pathHidden(['秘密', '細節'], [['秘密']]))
  assert.ok(!pathHidden(['公開'], [['秘密']]))
})

test('摘要：事件數、變量數（還沒結算是 null）、重算序號；fallback 原因', () => {
  assert.deepEqual(recordSummary({ kind: 'normal', events: [1, 2], order: [{ id: 'a' }], rejudge: 1, ms: 8420, calls: 2 }),
    { kind: 'normal', reused: false, rejudge: 1, events: 2, changes: null, stages: 1, calls: 2, seconds: 8.4 })
  assert.equal(recordSummary({ kind: 'normal', settle: { changes: [{}, {}] } }).changes, 2)
  assert.deepEqual(fallbackReason({ kind: 'fallback', error: { code: 'PJ_RULE_TYPE', message: '不是數字' }, order: [{ id: 'fight', label: '戰鬥', failed: true }] }),
    { where: '階段 戰鬥', code: 'PJ_RULE_TYPE', message: '不是數字' })
})

test('變量變化：改之前→改之後、新增、刪除、加一項；已改回附書記的值；被拒絕；順延補上', () => {
  const start = { 主角: { 體力: 80 }, 敵人: {}, 背包: { 藥草: 1 } }
  const ops = withFrom([
    { op: 'set', path: 'mvu.主角.體力', segments: ['主角', '體力'], value: 76 },
    { op: 'put', path: 'mvu.敵人.史萊姆', segments: ['敵人', '史萊姆'], value: { 體力: 6 } },
    { op: 'remove', path: 'mvu.敵人.史萊姆', segments: ['敵人', '史萊姆'] },
    { op: 'set', path: 'mvu.背包.藥草', segments: ['背包', '藥草'], value: 3 },
    { op: 'push', path: 'mvu.日誌', segments: ['日誌'], value: '採到藥草' },
  ], start)
  const end = { 主角: { 體力: 76 }, 敵人: {}, 背包: { 藥草: 1 }, 日誌: ['採到藥草'] }
  const list = variableChanges({ ops, end, scribe: { 主角: { 體力: 70 } }, reverted: ['主角.體力', '阿青.信任'], rejected: [{ segments: ['背包', '藥草'] }] })
  const by = path => list.find(item => item.path === path)
  assert.deepEqual([by('主角.體力').kind, by('主角.體力').from, by('主角.體力').to, by('主角.體力').reverted, by('主角.體力').scribe], ['set', '80', '76', true, '70'])
  assert.deepEqual([by('敵人.史萊姆').kind, by('敵人.史萊姆').from], ['transient', null], '新增又刪除')
  assert.equal(by('背包.藥草').rejected, true)
  assert.deepEqual([by('日誌').kind, by('日誌').value], ['push', '採到藥草'])
  assert.equal(by('阿青.信任').kind, 'reverted', '書記改了但本輪程序沒動的路徑')
  const deferred = variableChanges({ ops: ops.slice(0, 1), end, scribe: {}, deferredFrom: 3 })
  assert.equal(deferred[0].deferredFrom, 3)
  assert.equal(previewValue('x'.repeat(200)).length, 121)
})

test('提示詞結構樹：system、歷史、本輪末段分組；斷點之前的標快取命中', () => {
  const parts = [
    { id: 'system:writer', role: 'system', label: '⓪', text: 'aa' },
    { id: 'lead', role: 'user', label: '①', text: 'b' },
    { id: 'history:0:2', role: 'assistant', label: '歷史', text: 'cc' },
    { id: 'tail', role: 'user', label: '④ 本輪末段', text: 'dd' },
    { id: 'tail:outline', role: 'user', label: '④ 大綱', text: 'dd', inTail: true },
  ]
  const tree = promptTree(parts, { breakAt: { index: 3 } })
  assert.deepEqual(tree.map(node => [node.id, node.cached]), [['system', true], ['lead', true], ['history', true], ['tail', false]])
  assert.equal(tree[3].children[0].id, 'tail:outline')
  assert.equal(promptTree(parts, { first: true })[0].cached, null, '第一次送出不知道快取')
})

test('遮蔽：隱藏的清單項目、含符號的鍵名也遮得住', () => {
  const changes = ['隊[2].血', '隊[1]', "人['OP-1'].祕密", '備註'].map(path => ({ path, kind: 'set', from: '1', to: '2' }))
  const out = maskRecord({ settle: { changes } }, { hidden: [['隊'], ['人', '*', '祕密']] })
  assert.deepEqual(out.settle.changes.map(item => item.to), ['●●', '●●', '●●', '2'])
  // 只藏每個人的血：整個人被刪掉的那一行也會帶出血量，整行遮住
  assert.deepEqual(maskRecord({ settle: { changes } }, { hidden: [['隊', '*', '血']] }).settle.changes.map(item => item.to), ['●●', '●●', '2', '2'])
})
