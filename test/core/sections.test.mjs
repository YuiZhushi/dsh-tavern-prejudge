// 其他插件的段落：標題、每個插件有沒有帶入（lib/core/sections.js）。

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { externalOf, sectionTitle, reportSections, markPending } from '../../lib/core/sections.js'
import { mergeSettings } from '../../lib/core/settings.js'
import { otherText } from '../../src/client/panel.js'

const part = (plugin, name, text = '內容') => ({ origin: 'plugin', plugin, name, text })

test('標題：已知插件用中文名稱，送幾段時才加段落名；其他插件照舊', () => {
  const one = part('dsh-tavern-growth', 'tavern-plugin:dsh-tavern-growth:growth-status')
  const two = part('dsh-tavern-growth', 'tavern-plugin:dsh-tavern-growth:extra')
  assert.equal(sectionTitle(one, [one]), '【成長記錄】')
  assert.deepEqual([one, two].map(item => sectionTitle(item, [one, two])), ['【成長記錄：growth-status】', '【成長記錄：extra】'])
  assert.equal(sectionTitle(part('memory', 'recent')), '【memory：recent】')
})

test('只收其他插件有內容的段落', () => {
  assert.deepEqual(externalOf([part('dsh-tavern', 'x'), part('dsh-tavern-prejudge', 'x'), part('a', 'x', ' '), { origin: 'preset', text: 'x' }, null, part('b', 'x')]).map(item => item.plugin), ['b'])
  assert.deepEqual(externalOf(null), [])
})

test('每個插件的狀態：看過但這輪沒送、潤飾只列有這個對象的、放在預設區', () => {
  const { value, sources } = mergeSettings({ user: { allowSections: { writer: { memory: 'allow' } }, sectionPlacement: { memory: 'preset' } }, card: { allowSections: { polish: { 'dsh-tavern-growth': 'allow' } } } })
  const base = { settings: value, sources, read: true, sections: [part('memory', 'a', '12345'), part('memory', 'b', '678')], seen: ['old'] }
  const writer = Object.fromEntries(reportSections({ ...base, target: 'writer' }).map(row => [row.id, row]))
  assert.deepEqual(writer.memory, { id: 'memory', name: null, state: 'included', chars: 8, preset: true })
  assert.equal(writer.old.layer, 'builtin')
  assert.equal(writer['dsh-tavern-growth'].state, 'none')
  const polish = Object.fromEntries(reportSections({ ...base, target: 'polish' }).map(row => [row.id, row]))
  assert.equal(polish['tavern:guide'], undefined)
  assert.equal(polish.memory.state, 'blocked')
  assert.equal(polish['dsh-tavern-growth'].state, 'none')
  const later = mergeSettings().value
  assert.deepEqual(markPending(Object.values(polish), 'polish', later).map(row => row.pending || null), ['block', null, null])
})

test('畫面文字：每種狀態、每個原因都有字', () => {
  const rows = [{ state: 'included', chars: 1234, preset: true }, { state: 'blocked', layer: 'user' }, { state: 'blocked', layer: 'builtin' }, { state: 'none' }, ...['normal', 'missing', 'input', 'error'].map(reason => ({ state: 'unread', reason }))]
  for (const row of rows) assert.doesNotMatch(otherText(row), /prompt\.|undefined|\{/, JSON.stringify(row))
  assert.equal(otherText(rows[0]), '已帶入 · 1,234 字 · 放在預設區')
})
