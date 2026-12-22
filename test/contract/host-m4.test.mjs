// M4 新增的 host 方法：同一套行為測試對假 host 和「真 host＋假 ctx.tavern」各跑一遍（架構.md §7.2）。

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHost } from '../../lib/host/index.js'
import { createFakeTavern } from '../fakes/tavern.js'
import { createFakeHost } from '../fakes/host.js'

const silent = { info() {}, warn() {}, error() {} }
const gate = variables => (variables.stat_data && variables.stat_data.hp > 100 ? [{ path: '/stat_data/hp', rule: 'max', message: 'hp 不能超過 100', current: 50, value: variables.stat_data.hp }] : [])
const games = {
  g: { card: { extensions: {} }, timeline: { 1: { textVersion: 'v1', variables: { stat_data: { hp: 1 } }, data: null }, 2: { textVersion: 'v2', variables: { stat_data: { hp: 50 } }, data: null } }, gate },
}

function variants() {
  return [
    ['假 host', () => ({ host: createFakeHost({ games }), timelineOf: host => host.state.games.g.timeline, sections: host => host.state.settlementSections, tasks: host => host.state.settlementTasks, logs: host => host.logs })],
    ['真 host＋假 ctx.tavern', () => {
      const tavern = createFakeTavern({ games })
      const logs = []
      const logger = { info: (...a) => logs.push({ level: 'info', message: a.slice(1).join(' ') }), warn: (...a) => logs.push({ level: 'warn', message: a.slice(1).join(' ') }), error() {} }
      return { host: createHost(tavern, { logger }), timelineOf: () => tavern.state.games.g.timeline, sections: () => tavern.state.settlementSections, tasks: () => tavern.state.settlementTasks, logs: () => logs }
    }],
  ]
}

for (const [label, make] of variants()) {
  test(label + '：setVariables 只能改最新一輪、版本要對；寫入閘門拒絕時丟 PJ_RULE_CHANGE_INVALID 並帶 failures', async () => {
    const { host, timelineOf } = make()
    await host.setVariables({ gameId: 'g', turn: 2, textVersion: 'v2', variables: { stat_data: { hp: 60 } } })
    assert.equal(timelineOf(host)[2].variables.stat_data.hp, 60)
    await assert.rejects(host.setVariables({ gameId: 'g', turn: 1, textVersion: 'v1', variables: { stat_data: {} } }), error => error.code === 'PJ_STALE')
    await assert.rejects(host.setVariables({ gameId: 'g', turn: 2, textVersion: 'old', variables: { stat_data: {} } }), error => error.code === 'PJ_STALE')
    await assert.rejects(host.setVariables({ gameId: 'g', turn: 2, textVersion: 'v2', variables: { stat_data: { hp: 999 } } }), error => {
      assert.equal(error.code, 'PJ_RULE_CHANGE_INVALID')
      assert.equal(error.detail.hostCode, 'DSH_MVU_WRITE_REJECTED')
      assert.deepEqual(error.detail.failures.map(item => [item.path, item.rule]), [['/stat_data/hp', 'max']])
      return true
    })
    assert.equal(timelineOf(host)[2].variables.stat_data.hp, 60)
  })

  test(label + '：saveTurnData／readTurnData 綁正文版本；讀「這一輪及之前最新的一筆」；超過 64 KB 丟 PJ_LIMIT_SIZE', async () => {
    const { host } = make()
    assert.equal(await host.readTurnData({ gameId: 'g', turn: 2 }), null)
    assert.deepEqual(await host.saveTurnData({ gameId: 'g', turn: 1, data: { a: 1 } }), { turn: 1, textVersion: 'v1' })
    assert.deepEqual(await host.readTurnData({ gameId: 'g', turn: 2 }), { turn: 1, textVersion: 'v1', data: { a: 1 } })
    await host.saveTurnData({ gameId: 'g', turn: 2, textVersion: 'v2', data: { b: 2 } })
    assert.equal((await host.readTurnData({ gameId: 'g', turn: 2 })).turn, 2)
    await assert.rejects(host.saveTurnData({ gameId: 'g', turn: 2, textVersion: 'old', data: {} }), error => error.code === 'PJ_STALE')
    await assert.rejects(host.saveTurnData({ gameId: 'g', turn: 9, data: {} }), error => error.code === 'PJ_STALE')
    await assert.rejects(host.saveTurnData({ gameId: 'g', turn: 2, data: { pad: '字'.repeat(30000) } }), error => error.code === 'PJ_LIMIT_SIZE')
  })

  test(label + '：結算段落出錯回空字串並記警告；結算任務的錯誤只記日誌', async () => {
    const { host, sections, tasks, logs } = make()
    assert.equal(host.settlementSection({ name: 'skip-paths', text: async ({ turn }) => { if (turn === 3) throw new Error('壞了'); return '段落 ' + turn } }), true)
    const section = sections(host).at(-1)
    assert.equal(await section.text({ gameId: 'g', turn: 2 }), '段落 2')
    assert.equal(await section.text({ gameId: 'g', turn: 3 }), '')
    assert.equal(host.settlementTask({ name: 'apply-changes', title: '寫回', phase: 'after', run: async () => { throw new Error('任務壞了') } }), true)
    await tasks(host).at(-1).run({ gameId: 'g', turn: 2 })
    assert.ok(logs(host).some(log => /結算說明段落 skip-paths 出錯/.test(log.message)))
    assert.ok(logs(host).some(log => /結算任務 apply-changes 失敗/.test(log.message)))
    assert.equal(host.onTimelineChanged(() => {}), true)
  })

  test(label + '：regenerateTurn 只能用於最新一輪', async () => {
    const { host } = make()
    assert.deepEqual(await host.regenerateTurn({ gameId: 'g', turn: 2, textVersion: 'v2' }), { turn: 2, textVersion: 'v2-r' })
    await assert.rejects(host.regenerateTurn({ gameId: 'g', turn: 1, textVersion: 'v1' }), error => error.code === 'PJ_STALE')
  })
}

test('真 host：宿主沒有結算接口時回 false；沒有 regenerateTurn 時丟 PJ_INTERNAL', async () => {
  const tavern = createFakeTavern({ games, capabilities: { bodyGeneration: 1 } })
  delete tavern.settlementSection
  delete tavern.settlementTask
  delete tavern.onTimelineChanged
  const host = createHost(tavern, { logger: silent })
  assert.equal(host.settlementSection({ name: 'x', text: () => '' }), false)
  assert.equal(host.settlementTask({ name: 'x', run() {} }), false)
  assert.equal(host.onTimelineChanged(() => {}), false)
  await assert.rejects(host.regenerateTurn({ gameId: 'g', turn: 2, textVersion: 'v2' }), error => error.code === 'PJ_INTERNAL')
})
