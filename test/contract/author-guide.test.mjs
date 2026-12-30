// docs/卡片作者指南.md：範例通過載入檢查、整輪跑得出文件寫的結果；片段放進範例也沒有錯誤。CHANGELOG 最上面是目前版本。

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { APP_VERSION, createApp } from '../../lib/app/index.js'
import { loadDeclaration } from '../../lib/core/declaration.js'
import { STRINGS } from '../../src/client/strings.js'
import { createFakeHost } from '../fakes/host.js'

const text = name => readFileSync(new URL('../../' + name, import.meta.url), 'utf8').replace(/\r\n/g, '\n')
const GUIDE = text('docs/卡片作者指南.md')
const blocks = [...GUIDE.matchAll(/^( *)```json\n([\s\S]*?)\n\1```/gm)].map(match => match[2].trim())
const parsed = blocks.map(block => JSON.parse(block.startsWith('"') ? '{' + block + '}' : block))
const STAT = parsed.find(item => item.主角)
const RULES = parsed.find(item => item.format)
const WORLDBOOK = [{ title: '[裁定]守衛·性格', keys: [], enabled: false, constant: false, content: '守衛怕惹上司生氣。' }]
const check = (declaration, value = STAT) => loadDeclaration(declaration, { hasMvu: true, initvar: { kind: 'json', value }, worldbook: WORLDBOOK })

test('完整範例沒有錯誤也沒有警告', () => {
  const result = check(RULES)
  assert.deepEqual(result.errors, [])
  assert.deepEqual(result.warnings, [])
})

test('每個片段放進完整範例都沒有錯誤', () => {
  const pieces = parsed.filter(item => item !== STAT && item !== RULES)
  assert.equal(pieces.length, 9)
  for (const piece of pieces) {
    const rules = structuredClone(RULES)
    const stat = structuredClone(STAT)
    // 抽選的權重表和讀它的步驟、抽選的變量
    if (piece.天氣表) { rules.const = { ...rules.const, ...piece }; rules.stages[2].steps.push({ pick: '天氣', from: '天氣表' }, { event: '@{天氣}' }) }
    else if (Array.isArray(piece) && piece.some(step => step.pick)) { stat.森林敵人 = [{ 名稱: '狼', 血: 5 }]; rules.settle = { program: ['森林敵人'] }; rules.stages[2].steps.push(...piece) }
    else if (piece.settle) { rules.settle = piece.settle; stat.守衛.心情 = '平靜' }
    else if (piece.ask) rules.stages[1].judgments.push(piece)
    else rules.stages[2].steps.push(...(Array.isArray(piece) ? piece : [piece]))
    assert.deepEqual(check(rules, stat).errors, [], JSON.stringify(piece))
  }
})

async function run({ persuade, reason, die, rules = RULES }) {
  const card = { name: '守衛', description: '', first_mes: '', extensions: { 'dsh.prejudge': RULES } }
  const host = createFakeHost({ games: { g: {
    cardId: 'c', card, cardRaw: { data: structuredClone(card) }, cardRevision: 1, turnState: {}, data: null,
    backgroundModel: { provider: 'p', model: 'm' }, playMaterial: { worldbookEntries: WORLDBOOK },
    timeline: { 1: { textVersion: 'v1', input: '', text: '城門到了。', variables: { stat_data: structuredClone(STAT) } } },
  } }, llm: [] })
  const app = createApp(host, { nowMs: () => 1000 })
  await app.start()
  const call = (name, args) => host.state.handlers.get('dsh-tavern-prejudge/' + name)(args)
  const { id } = await call('tryrun/start', { gameId: 'g', scope: 'card', text: JSON.stringify(rules), input: '是隊長叫我來的，你要攔嗎？', mode: 'manual', dice: die === null ? {} : { 'result:stages[2].steps[1]': String(die) } })
  const answered = new Set()
  for (let i = 0; i < 500; i++) {
    const state = await call('tryrun', { gameId: 'g', id })
    if (state && state.state === 'error') assert.fail(JSON.stringify(state.error))
    if (state && state.state === 'done') return state.result.record
    if (state && state.state === 'paused' && !answered.has(state.pending.stage)) {
      answered.add(state.pending.stage)
      await call('tryrun/answer', { gameId: 'g', id, answers: state.pending.stage === 'route' ? { persuade } : { reason } })
    }
    await new Promise(resolve => setTimeout(resolve, 2))
  }
  assert.fail('試跑沒有結束')
}

test('完整範例跑一輪：成功、失敗、不需要裁定', async () => {
  const win = await run({ persuade: 'yes', reason: 'strong', die: 6 })
  assert.equal(win.kind, 'normal')
  assert.deepEqual(win.events.map(event => event.need), ['must', 'end'])
  assert.deepEqual(win.settle.changes.map(change => [change.path, change.to]), [['守衛.信任', '25']])
  const lose = await run({ persuade: 'yes', reason: 'bad', die: 13 })
  assert.deepEqual(lose.events.map(event => event.need), ['must', 'never'])
  assert.deepEqual(lose.settle.changes.map(change => [change.path, change.to]), [['守衛.信任', '15']])
  const idle = await run({ persuade: 'no', reason: 'weak', die: null })
  assert.equal(idle.kind, 'normal')
  assert.equal(idle.events.length, 0)
  // 不指定時真的擲，負的加值也不會出錯
  const rolled = await run({ persuade: 'yes', reason: 'bad', die: null })
  assert.equal(rolled.kind, 'normal')
  assert.ok(rolled.rolls[0].total >= 1 && rolled.rolls[0].total <= 20)
  // 加值直接寫進骰式的寫法也行
  const inline = structuredClone(RULES)
  inline.stages[2].steps.splice(1, 2, { roll: '總分', dice: '1d20 + @{mvu.主角.口才} + @{加值}' })
  const direct = await run({ persuade: 'yes', reason: 'bad', die: null, rules: inline })
  assert.equal(direct.kind, 'normal')
  assert.equal(direct.rolls[0].total, direct.rolls[0].faces[0] - 2)
})

test('指南提到的介面字樣和字串表一致；更新紀錄最上面是目前版本', () => {
  for (const key of ['set.defaults.title', 'set.defaults.plugin', 'fallback.title', 'editor.tab.errors', 'editor.tab.preview', 'editor.tab.tryrun', 'tryrun.mode.manual', 'panel.tab.card', 'panel.tab.plugin', 'panel.tab.records']) assert.ok(GUIDE.includes(STRINGS[key]), key + '：' + STRINGS[key])
  assert.equal(/^## (\S+?)（/m.exec(text('CHANGELOG.md'))[1], APP_VERSION)
})
