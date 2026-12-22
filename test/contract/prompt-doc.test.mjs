// docs/提示詞結構.md 和程式一致：文字鍵齊全、末段順序、大綱範例、預設數字。

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { DEFAULT_TEXTS } from '../../lib/core/texts.js'
import { DEFAULT_SETTINGS } from '../../lib/core/settings.js'
import { buildWriterRequest } from '../../lib/core/writer-request.js'
import { POLISH_DEFAULT_MAX, renderDefaultOutline } from '../../lib/core/outline.js'

const DOC = readFileSync(new URL('../../docs/提示詞結構.md', import.meta.url), 'utf8').replace(/\r\n/g, '\n')

test('每個文字鍵都有寫到，也沒有寫到不存在的鍵', () => {
  const keys = []
  const walk = (node, path) => { for (const [key, value] of Object.entries(node)) typeof value === 'string' ? keys.push([...path, key].join('.')) : walk(value, [...path, key]) }
  walk(DEFAULT_TEXTS, [])
  assert.deepEqual(keys.filter(key => !DOC.includes('`' + key + '`')), [])
  const groups = Object.keys(DEFAULT_TEXTS).join('|')
  const notTexts = ['outline.template', 'polish.max', 'polish.context']
  const written = [...DOC.matchAll(new RegExp('`((?:' + groups + ')\\.[A-Za-z.]+)`', 'g'))].map(match => match[1])
  assert.deepEqual(written.filter(key => !keys.includes(key) && !notTexts.includes(key)), [])
})

test('④ 本輪末段的順序和程式一樣', () => {
  const entry = (content, role) => ({ key: content, name: content, role, content, marker: null })
  const build = extra => buildWriterRequest({
    texts: DEFAULT_TEXTS, preset: { ok: true, front: [], middle: [entry('中', 'system')], back: [entry('後', 'system')], prefill: [], skipped: [] },
    context: [{ id: 'x', kind: 'script', text: '劇本' }], history: [{ role: 'assistant', text: '開場' }], input: '輸入',
    externalSections: [{ title: '【甲】', text: '段落' }], reference: '參考', guidance: '意見', ...extra,
  }).parts.filter(part => part.inTail).map(part => part.id.split(':')[1])
  const rows = [...DOC.slice(DOC.indexOf('### 2.2'), DOC.indexOf('### 2.3')).matchAll(/^\| \d \| (.+?) \|/gm)].map(match => match[1])
  const names = { lead: '開頭', preset: '預設區', script: '劇本與指引', input: '玩家輸入', external: '外部段落', reference: '參考資料', outline: '大綱', fallback: '大綱', guidance: '修改意見', back: '預設 back' }
  const positions = ids => ids.map(id => rows.findIndex(row => row.startsWith(names[id])))
  assert.deepEqual(positions(build({ declared: false })), [0, 1, 2, 3, 4, 5, 6, 7, 8])
  assert.deepEqual(positions(build({ declared: true, outline: '大綱' })), [0, 1, 4, 5, 6, 7, 8])
})

test('大綱範例就是程式排出來的樣子', () => {
  const text = renderDefaultOutline({ texts: DEFAULT_TEXTS, input: '我蹲下來挖那叢銀葉草。', events: [
    { need: 'must', text: '阿青壓低聲音提醒附近有動靜' },
    { need: 'must', tone: 'good', text: '玩家挖到兩株完整的銀葉草' },
    { need: 'never', text: '阿青獨自離開' },
    { need: 'end', text: '灌木叢裡傳來一聲低吼' },
  ] })
  assert.ok(DOC.includes('```text\n' + text + '\n```'), text)
})

test('預設數字一致', () => {
  const { low, high, keep, summaryTotal, maxVolumes } = DEFAULT_SETTINGS.history
  for (const value of [low, high, keep, summaryTotal]) assert.ok(DOC.includes('| ' + value.toLocaleString('en-US') + ' |'), String(value))
  assert.ok(DOC.includes('超過 ' + maxVolumes + ' 卷'))
  assert.ok(DOC.includes('沒寫是 ' + POLISH_DEFAULT_MAX + ' 字'))
})
