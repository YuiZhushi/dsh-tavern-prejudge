// 規則編輯器用的 core：JSON 位置、原文檢查、規則摘要、草稿（介面.md §8.3、§8.4）。

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { locateJson, nodeOfPath } from '../../lib/core/json-locate.js'
import { checkRuleText, settingKeyErrors, formatRuleText } from '../../lib/core/rule-text.js'
import { summarizeRules, countSteps } from '../../lib/core/rule-summary.js'
import { readDraft, withDraft } from '../../lib/core/drafts.js'
import { starterDeclaration, starterText } from '../../lib/core/starters.js'

test('locateJson：記下每個節點的行號，路徑寫法和載入檢查一樣', () => {
  const text = '{\n  "stages": [\n    { "id": "a",\n      "steps": [1, 2] }\n  ],\n  "const": { "x.y": 1 }\n}'
  const parsed = locateJson(text)
  assert.equal(parsed.ok, true)
  assert.equal(parsed.nodes.get('stages').line, 2)
  assert.equal(parsed.nodes.get('stages[0].id').line, 3)
  assert.equal(parsed.nodes.get('stages[0].steps[1]').line, 4)
  assert.equal(parsed.root.children.length, 2)
  assert.deepEqual(parsed.value.stages[0].steps, [1, 2])
  // 找不到的路徑落在上一層
  assert.equal(nodeOfPath(parsed.nodes, 'stages[0].when').path, 'stages[0]')
  assert.equal(nodeOfPath(parsed.nodes, 'materials.x').path, '')
})

test('locateJson：語法錯誤給中文說明和行、欄', () => {
  const cases = [
    ['{\n  "a": 1,\n}', /最後一項後面不能有逗號/, 3],
    ['{\n  "a": 1\n  "b": 2\n}', /少了逗號/, 3],
    ["{ 'a': 1 }", /雙引號/, 1],
    ['{ "a": 1, "a": 2 }', /重複/, 1],
    ['', /空的/, 1],
    ['{ "a": "x\ny" }', /沒有結尾的引號/, 1],
    ['{ "a": 1 } x', /多的內容/, 1],
  ]
  for (const [text, pattern, line] of cases) {
    const parsed = locateJson(text)
    assert.equal(parsed.ok, false, text)
    assert.match(parsed.error.message, pattern, text)
    assert.equal(parsed.error.line, line, text)
  }
})

test('checkRuleText：語法錯誤只有一條；載入檢查的錯誤標上行號', () => {
  const syntax = checkRuleText('{ "format": }')
  assert.ok(syntax.syntax)
  assert.equal(syntax.errors.length, 1)
  assert.match(syntax.errors[0].message, /JSON 語法錯誤.*第 1 行/)

  const text = '{\n  "format": "dsh-prejudge",\n  "version": 1,\n  "stages": [\n    { "id": "a", "type": "fuzzy" }\n  ]\n}'
  const checked = checkRuleText(text, { hasMvu: true })
  assert.equal(checked.ok, false)
  assert.ok(checked.errors.every(item => item.line === 5), JSON.stringify(checked.errors))

  const ok = checkRuleText(starterText('simple'), { hasMvu: true })
  assert.equal(ok.ok, true, JSON.stringify(ok.errors))
})

test('規則原文只放規則：設定在卡片、本局都算錯誤，提示去哪一頁改', () => {
  assert.deepEqual(settingKeyErrors({ stages: [], polish: { guide: 'x' } }), [])
  const errors = settingKeyErrors({ stages: [], texts: {}, polish: { enabled: true, guide: 'x' } }, 'game')
  assert.deepEqual(errors.map(item => item.path), ['texts', 'polish.enabled'])
  assert.match(errors[0].message, /本局頁/)
  assert.match(settingKeyErrors({ texts: {} }, 'card')[0].message, /卡片頁/)
  const text = formatRuleText({ ...starterDeclaration('blank'), texts: { writer: { lead: 'x' } } })
  const card = checkRuleText(text, {}, 'card')
  assert.equal(card.ok, false)
  assert.equal(card.errors[0].path, 'texts')
  const game = checkRuleText(text, {}, 'game')
  assert.equal(game.ok, false)
  assert.equal(game.errors[0].path, 'texts')
  assert.equal(game.errors[0].line, 5)
})

test('規則摘要：階段、題數或步數（含巢狀）、條件、材料、呼叫估算', () => {
  const declaration = starterDeclaration('simple')
  const summary = summarizeRules(declaration, { ok: true, errors: [], warnings: [] }, { polish: { enabled: false }, timeouts: { judgeTotal: 120, polish: 40 } })
  assert.equal(summary.status, 'ok')
  assert.deepEqual(summary.stages.map(stage => [stage.id, stage.type, stage.count, stage.hasWhen]), [
    ['route', 'fuzzy', 1, false], ['haggle', 'fuzzy', 2, true], ['settle', 'program', 1 + 4 + 1 + 3, true],
  ])
  assert.equal(summary.materials, 5)
  assert.equal(summary.fuzzyCalls, 2)
  assert.equal(summary.slowest, 120)
  assert.equal(summary.outline, 'builtin')
  assert.equal(summary.breakWhen, false)
  const polished = summarizeRules({ ...declaration, outline: { template: 'x' }, volumes: { breakWhen: '@{true}' } }, { ok: true, errors: [], warnings: [{}] }, { polish: { enabled: true }, timeouts: { judgeTotal: 100, polish: 30 } })
  assert.equal(polished.status, 'warn')
  assert.equal(polished.slowest, 130)
  assert.equal(polished.outline, 'custom')
  assert.equal(polished.breakWhen, true)
  assert.equal(summarizeRules(declaration, { ok: false, errors: [{}], warnings: [] }).status, 'error')
  assert.equal(summarizeRules(null, null), null)
  assert.equal(countSteps([{ if: 'x', then: [{}, {}], else: [{}] }, { switch: 'y', cases: { a: [{}] }, default: [{}] }, { repeat: 2, do: [{}] }]), 9)
})

test('草稿：卡片以卡片 ID、本局以本局 ID 區分；刪掉後清乾淨', () => {
  let data = withDraft({ settings: { a: 1 } }, 'card', 'c1', { text: '{}', at: 5 })
  data = withDraft(data, 'game', 'g1', { text: '[', at: 6 })
  assert.deepEqual(readDraft(data, 'card', 'c1'), { text: '{}', at: 5 })
  assert.deepEqual(readDraft(data, 'game', 'g1'), { text: '[', at: 6 })
  assert.equal(readDraft(data, 'card', 'g1'), null)
  assert.equal(withDraft(data, 'card', 'nope', null), null)
  data = withDraft(withDraft(data, 'card', 'c1', null), 'game', 'g1', null)
  assert.deepEqual(data, { settings: { a: 1 } })
})
