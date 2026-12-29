// 卡片工作台的「檢查聲明」（M9a，設計 §10.3）。
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { checkDeclarationText, describeCheck } from '../../lib/core/check-declaration.js'
import { STARTER_IDS, starterText } from '../../lib/core/starters.js'
import { checkRuleText } from '../../lib/core/rule-text.js'

const forest = JSON.parse(readFileSync(new URL('../cards/forest-herbs.card.json', import.meta.url), 'utf8')).data

test('三個起點都通過；和規則編輯器同樣的錯誤', () => {
  for (const id of STARTER_IDS) assert.equal(checkDeclarationText(starterText(id)).ok, true, id)
  const bad = JSON.stringify({ format: 'dsh-prejudge', version: 1, stages: [{ id: 'mvu', type: 'program', steps: [] }] })
  const tool = checkDeclarationText(bad)
  const editor = checkRuleText(bad, {}, 'card')
  assert.equal(tool.ok, false)
  assert.deepEqual(tool.errors, editor.errors)
})

test('卡片上的整份聲明可以帶卡片層設定；不能設在卡片的設定給提醒', () => {
  const declaration = forest.extensions['dsh.prejudge']
  assert.ok(declaration.polish && 'enabled' in declaration.polish, '測試卡帶 polish.enabled 設定')
  assert.equal(checkDeclarationText(JSON.stringify(declaration)).ok, true)
  const typo = checkDeclarationText(JSON.stringify({ ...declaration, stagess: [], polish: { enabled: true, foo: 1 } }))
  assert.deepEqual(typo.errors.map(item => item.path).sort(), ['polish.foo', 'stagess'], '打錯的欄位名要報錯，不能當成設定略過')
  const withModels = checkDeclarationText(JSON.stringify({ ...declaration, models: {} }))
  assert.equal(withModels.ok, true)
  assert.ok(withModels.warnings.some(item => item.path === 'models'))
})

test('語法錯誤、結果文字', () => {
  const syntax = checkDeclarationText('{ "format": ')
  assert.equal(syntax.ok, false)
  assert.match(describeCheck(syntax), /檢查沒通過：有 1 個錯誤[\s\S]*JSON 語法錯誤/)
  assert.match(describeCheck(checkDeclarationText(starterText('simple'))), /^檢查通過：沒有錯誤/)
})
