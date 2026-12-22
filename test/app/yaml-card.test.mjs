// 測試卡「YAML 變量版」「隱藏狀態欄版」：和主卡只差該差的地方；YAML 卡的上限和路徑檢查照常運作（架構.md §7.6 M10a A1～A3）。

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createApp } from '../../lib/app/index.js'
import { loadDeclaration, readInitvar } from '../../lib/core/declaration.js'
import { rulesOf } from '../../lib/core/rules.js'
import { createFakeHost } from '../fakes/host.js'

const card = name => JSON.parse(readFileSync(new URL('../cards/' + name + '.card.json', import.meta.url), 'utf8')).data
const main = card('forest-herbs')
const yaml = card('forest-herbs-yaml')
const hidden = card('forest-herbs-hidden-status')
const RULES = yaml.extensions['dsh.prejudge']

test('YAML 卡：變量和主卡一樣（只有體力不同），規則的檢查結果也一樣', () => {
  const expected = structuredClone(readInitvar(main).value)
  expected.主角.體力 = '98/100'
  assert.deepEqual(readInitvar(yaml), { kind: 'json', value: expected })
  assert.deepEqual(RULES, main.extensions['dsh.prejudge'])
  const result = loadDeclaration(RULES, { hasMvu: true, initvar: readInitvar(yaml) })
  assert.deepEqual([result.errors, result.warnings], [[], []])
  assert.deepEqual(result.notices, loadDeclaration(RULES, { hasMvu: true, initvar: readInitvar(main) }).notices)
  assert.ok(!result.notices.some(item => /initvar/.test(item.message)))
})

test('YAML 卡：路徑打錯一個字會提醒', () => {
  const rules = structuredClone(RULES)
  rules.materials.打錯 = { from: 'mvu', paths: ['mvu.阿青.信壬'] }
  rules.frontstage.normal.push('打錯')
  const result = loadDeclaration(rules, { hasMvu: true, initvar: readInitvar(yaml) })
  assert.ok(result.warnings.some(item => /找不到「mvu\.阿青\.信壬」/.test(item.message)))
})

test('YAML 卡：休息時體力停在上限', async () => {
  const host = createFakeHost({ games: { g: {
    cardId: 'c', card: structuredClone(yaml), cardRaw: { data: structuredClone(yaml) }, cardRevision: 1, turnState: {}, data: null,
    backgroundModel: { provider: 'p', model: 'm' }, playMaterial: { worldbookEntries: [] },
    timeline: { 1: { textVersion: 'v1', input: '', text: '清晨。', variables: { stat_data: readInitvar(yaml).value } } },
  } }, llm: [] })
  await createApp(host, { nowMs: () => 1000 }).start()
  const call = (name, args) => host.state.handlers.get('dsh-tavern-prejudge/' + name)(args)
  const { id } = await call('tryrun/start', { gameId: 'g', scope: 'card', text: JSON.stringify(rulesOf(RULES)), input: '我坐下來休息。', mode: 'manual' })
  for (let i = 0; i < 500; i++) {
    const state = await call('tryrun', { gameId: 'g', id })
    if (state && state.state === 'done') {
      const { record } = state.result
      assert.equal(record.kind, 'normal')
      assert.deepEqual(record.settle.changes.map(change => [change.path, change.to]), [['主角.體力', '100/100']])
      return
    }
    if (state && state.state === 'error') assert.fail(JSON.stringify(state.error))
    if (state && state.state === 'paused') {
      const answers = Object.fromEntries(state.pending.questions.map(question => [question.qid, question.options && question.options.rest ? 'rest' : question.default]))
      try { await call('tryrun/answer', { gameId: 'g', id, answers }) } catch (error) { if (error.code !== 'PJ_STALE') throw error }
    }
    await new Promise(resolve => setTimeout(resolve, 2))
  }
  assert.fail('試跑沒有結束')
})

test('隱藏狀態欄卡：規則和變量同主卡，正則會藏掉開場的狀態欄', () => {
  assert.deepEqual(readInitvar(hidden), readInitvar(main))
  assert.deepEqual(hidden.extensions['dsh.prejudge'], main.extensions['dsh.prejudge'])
  const [script] = hidden.extensions.regex_scripts
  assert.equal(script.promptOnly, true)
  const [, source, flags] = /^\/([\s\S]*)\/(\w*)$/.exec(script.findRegex)
  assert.match(hidden.first_mes, /HIDDEN-1/)
  assert.doesNotMatch(hidden.first_mes.replace(new RegExp(source, flags), ''), /HIDDEN/)
})
