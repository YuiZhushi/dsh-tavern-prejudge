// 「建立規則」的三種起點（設計.md §10.2）：都通過載入檢查，和規格附錄、測試卡一致。

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { STARTER_IDS, starterDeclaration, starterText } from '../../lib/core/starters.js'
import { loadDeclaration, readInitvar } from '../../lib/core/declaration.js'
import { rulesOf, settingsPartOf } from '../../lib/core/rules.js'

const SPEC = readFileSync(new URL('../../docs/聲明規格.md', import.meta.url), 'utf8').replace(/\r\n/g, '\n')
const forestCard = JSON.parse(readFileSync(new URL('../cards/forest-herbs.card.json', import.meta.url), 'utf8')).data

test('三種起點都通過載入檢查（有 MVU、帶初始變量）', () => {
  const initvar = readInitvar(forestCard)
  for (const id of STARTER_IDS) {
    const result = loadDeclaration(starterDeclaration(id), { hasMvu: true, initvar: id === 'complex' ? initvar : undefined })
    assert.deepEqual(result.errors, [], id + '：' + JSON.stringify(result.errors))
    assert.deepEqual(result.warnings, [], id + '：' + JSON.stringify(result.warnings))
  }
})

test('空白起點只有基本欄位', () => {
  assert.deepEqual(starterDeclaration('blank'), { format: 'dsh-prejudge', version: 1, stages: [] })
  assert.equal(starterDeclaration('nope'), null)
  assert.equal(starterText('nope'), null)
})

test('簡單起點和聲明規格附錄的 JSON 一樣', () => {
  const appendix = SPEC.slice(SPEC.indexOf('## 附錄'))
  const match = /```json\n"dsh\.prejudge": (\{[\s\S]*?\n\})\n```/.exec(appendix)
  assert.ok(match, '規格附錄找不到聲明')
  assert.deepEqual(starterDeclaration('simple'), JSON.parse(match[1]))
})

test('複雜起點和測試卡「森林採集」聲明裡的規則一樣；三種起點都沒有設定', () => {
  assert.deepEqual(starterDeclaration('complex'), rulesOf(forestCard.extensions['dsh.prejudge']))
  for (const id of STARTER_IDS) assert.deepEqual(settingsPartOf(starterDeclaration(id)), {}, id)
})

test('起點每次都是新的一份', () => {
  const a = starterDeclaration('simple')
  a.stages.length = 0
  assert.ok(starterDeclaration('simple').stages.length > 0)
  assert.equal(starterText('blank'), JSON.stringify({ format: 'dsh-prejudge', version: 1, stages: [] }, null, 2))
})
