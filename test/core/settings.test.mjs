// 三層設定合併（設計.md §9.1、§9.2）。

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mergeSettings, sourceOf, sectionAllowed, cardSettingsOf, DEFAULT_SETTINGS, SETTING_LAYERS } from '../../lib/core/settings.js'

test('沒有任何層：全是內建值', () => {
  const { value, sources, warnings } = mergeSettings()
  assert.deepEqual(value, DEFAULT_SETTINGS)
  assert.equal(warnings.length, 0)
  assert.equal(sourceOf(sources, 'timeouts.judgeTotal'), 'builtin')
})

test('內建值不會被合併改到', () => {
  mergeSettings({ user: { timeouts: { judgeTotal: 300 } } })
  assert.equal(DEFAULT_SETTINGS.timeouts.judgeTotal, 120)
})

test('優先順序：本局 > 卡片 > 用戶 > 內建，逐鍵覆蓋', () => {
  const { value, sources } = mergeSettings({
    user: { texts: { outline: { header: 'U', footer: 'UF' } }, polish: { enabled: true } },
    card: { texts: { outline: { header: 'C' } } },
    game: { texts: { outline: { header: 'G' } } },
  })
  assert.equal(value.texts.outline.header, 'G')
  assert.equal(value.texts.outline.footer, 'UF')
  assert.equal(value.texts.outline.empty, DEFAULT_SETTINGS.texts.outline.empty)
  assert.equal(value.polish.enabled, true)
  assert.equal(sourceOf(sources, 'texts.outline.header'), 'game')
  assert.equal(sourceOf(sources, 'texts.outline.footer'), 'user')
  assert.equal(sourceOf(sources, 'polish.enabled'), 'user')
})

test('每個鍵只能在允許的層設定', () => {
  const { value, warnings } = mergeSettings({ card: { timeouts: { judgeTotal: 300 }, models: { judge: null } } })
  assert.equal(value.timeouts.judgeTotal, 120)
  assert.equal(warnings.length, 2)
  assert.ok(warnings.every(item => item.layer === 'card'))
  for (const layers of Object.values(SETTING_LAYERS)) assert.ok(layers.every(layer => ['user', 'card', 'game'].includes(layer)))
})

test('卡片不能設插件寫作規範（texts.writer.system）', () => {
  const { value, warnings } = mergeSettings({ card: { texts: { writer: { system: '卡', lead: '卡的引導' } } } })
  assert.equal(value.texts.writer.system, DEFAULT_SETTINGS.texts.writer.system)
  assert.equal(value.texts.writer.lead, '卡的引導')
  assert.equal(warnings.length, 1)
  const game = mergeSettings({ game: { texts: { writer: { system: '本局' } } } })
  assert.equal(game.value.texts.writer.system, '本局')
})

test('卡片的 polish 只取 enabled，其他欄位是規則', () => {
  const { value } = mergeSettings({ card: { polish: { enabled: true, materials: ['x'] } } })
  assert.deepEqual(value.polish, { enabled: true })
})

test('數字超出範圍、型別錯、不認得的鍵：忽略並提醒', () => {
  const { value, warnings } = mergeSettings({ user: { timeouts: { judgeTotal: 5000, polish: 'x' }, bogus: 1, calls: { nope: 2 } } })
  assert.equal(value.timeouts.judgeTotal, 120)
  assert.equal(value.timeouts.polish, 40)
  assert.equal(warnings.length, 4)
})

test('limits 範圍照 limits.js', () => {
  assert.equal(mergeSettings({ user: { limits: { loop: 1000 } } }).value.limits.loop, 1000)
  assert.equal(mergeSettings({ user: { limits: { loop: 1001 } } }).value.limits.loop, 200)
})

test('模型設定整筆覆蓋，格式錯就忽略', () => {
  const good = mergeSettings({ user: { models: { judge: { provider: 'p', model: 'm' } } } })
  assert.deepEqual(good.value.models.judge, { provider: 'p', model: 'm' })
  assert.equal(good.value.models.writer, null)
  const game = mergeSettings({ user: { models: { judge: { provider: 'p', model: 'm', reasoningEffort: 'low' } } }, game: { models: { judge: { provider: 'q', model: 'n' } } } })
  assert.deepEqual(game.value.models.judge, { provider: 'q', model: 'n' })
  const bad = mergeSettings({ user: { models: { judge: { model: 'm' } } } })
  assert.equal(bad.value.models.judge, null)
  assert.equal(bad.warnings.length, 1)
})

test('放行：判定預設放行，寫作、潤飾預設屏蔽', () => {
  const { value } = mergeSettings()
  assert.equal(sectionAllowed(value, 'judge', 'other'), true)
  assert.equal(sectionAllowed(value, 'writer', 'other'), false)
  assert.equal(sectionAllowed(value, 'polish', 'other'), false)
})

test('放行：成長記錄對寫作預設放行，任何一層屏蔽都擋得下；潤飾仍預設屏蔽', () => {
  const id = 'dsh-tavern-growth'
  assert.equal(sectionAllowed(mergeSettings().value, 'writer', id), true)
  assert.equal(sectionAllowed(mergeSettings().value, 'polish', id), false)
  for (const layer of ['user', 'card', 'game']) {
    const { value } = mergeSettings({ [layer]: { allowSections: { writer: { [id]: 'block' } } } })
    assert.equal(sectionAllowed(value, 'writer', id), false, layer)
  }
})

test('放行：卡片放行蓋過預設；值不合法就忽略', () => {
  const { value, warnings } = mergeSettings({ card: { allowSections: { writer: { a: 'allow', b: 'yes' } } } })
  assert.equal(sectionAllowed(value, 'writer', 'a'), true)
  assert.equal(sectionAllowed(value, 'writer', 'b'), false)
  assert.equal(warnings.length, 1)
})

test('放行：玩家在用戶層屏蔽，卡片放行也蓋不過；本局層可以再放行', () => {
  const blocked = mergeSettings({ user: { allowSections: { writer: { a: 'block' } } }, card: { allowSections: { writer: { a: 'allow' } } } })
  assert.equal(sectionAllowed(blocked.value, 'writer', 'a'), false)
  assert.equal(sourceOf(blocked.sources, 'allowSections.writer.a'), 'user')
  const reopened = mergeSettings({
    user: { allowSections: { writer: { a: 'block' } } },
    card: { allowSections: { writer: { a: 'allow' } } },
    game: { allowSections: { writer: { a: 'allow' } } },
  })
  assert.equal(sectionAllowed(reopened.value, 'writer', 'a'), true)
})

test('從聲明取出設定部分', () => {
  const decl = { format: 'dsh.prejudge', version: 1, stages: [], texts: { need: { must: '一定' } }, polish: { enabled: true }, timeouts: {} }
  assert.deepEqual(cardSettingsOf(decl), { texts: { need: { must: '一定' } }, polish: { enabled: true }, timeouts: {} })
  assert.deepEqual(cardSettingsOf(null), {})
})

test('介面語言：預設 auto，只放用戶層，值只能是 auto／hant／hans', () => {
  assert.equal(DEFAULT_SETTINGS.display.language, 'auto')
  const user = mergeSettings({ user: { display: { language: 'hans' } } })
  assert.equal(user.value.display.language, 'hans')
  assert.equal(user.sources['display.language'], 'user')
  const game = mergeSettings({ user: { display: { language: 'hans' } }, game: { display: { language: 'hant', turnSummary: false } } })
  assert.equal(game.value.display.language, 'hans')
  assert.equal(game.value.display.turnSummary, false)
  assert.equal(game.warnings[0].path, 'display.language')
  const wrong = mergeSettings({ user: { display: { language: 'en' } } })
  assert.equal(wrong.value.display.language, 'auto')
  assert.equal(wrong.warnings.length, 1)
})
