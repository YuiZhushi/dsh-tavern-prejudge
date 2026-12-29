// 樓層數換算（lib/core/floors.js、設計.md §3.1）。

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { floorOf, hasTurn, relabelNote, relabelHistory, relabelRequests, mentionsTurn } from '../../lib/core/floors.js'

const TURNS = [1, 2, 8, 9, 15]
const floor = turn => floorOf(TURNS, turn)

test('樓層數：跳號不影響；還沒結算完的最新一輪、比存檔輪號小的劇情輪號也對得上', () => {
  assert.deepEqual(TURNS.map(floor), [1, 2, 3, 4, 5])
  assert.equal(floor(20), 6, '還在結算的最新一輪')
  assert.equal(floor(3), 3, '劇情輪號 3（存檔是 8）')
  assert.equal(floor(10), 5, '劇情輪號 10（存檔是 15）')
  assert.equal(floor(0), null)
  assert.equal(floor(null), null)
  assert.equal(hasTurn(TURNS, 8), true)
  assert.equal(hasTurn(TURNS, 7), false)
  assert.equal(hasTurn(TURNS, 99), false)
})

test('提醒裡的輪號換成樓層數；「」裡作者寫的名字、卷號、批號不動', () => {
  assert.equal(relabelNote('第 8、9 輪的變量變化沒寫進去，本輪補上', floor), '第 3、4 輪的變量變化沒寫進去，本輪補上')
  assert.equal(relabelNote('材料「第 8 輪比武」這一輪是空的；第 8 輪的正文', floor), '材料「第 8 輪比武」這一輪是空的；第 3 輪的正文')
  assert.equal(relabelNote('判定第 8 批、第 9 卷', floor), '判定第 8 批、第 9 卷')
  assert.equal(relabelNote('第 8 輪', () => null), '第 8 輪', '算不出來就照原樣')
  assert.equal(mentionsTurn(['沒有', '第 8、9 輪']), true)
  assert.equal(mentionsTurn(['沒有']), false)
  assert.equal(mentionsTurn(null), false)
})

test('提示詞結構的歷史段落名稱、快取說明裡引用的名稱', () => {
  assert.equal(relabelHistory('歷史 正文（第 8 輪）', floor), '歷史 正文（第 3 輪）')
  assert.equal(relabelHistory('快取斷在「歷史 玩家（第 9 輪）」（新增），前面 10／20 位元組', floor), '快取斷在「歷史 玩家（第 4 輪）」（新增），前面 10／20 位元組')
  assert.equal(relabelHistory('設定（第 8 輪）', floor), '設定（第 8 輪）')
  assert.equal(relabelHistory(null, floor), null)
  assert.equal(relabelHistory('歷史 正文（第 8 輪）', () => null), '歷史 正文（DSH 第 8 號）')
})

test('整份提示詞結構：已不在劇情裡的歷史段落寫 DSH 輪號，不和別的樓重號；內容不動', () => {
  const index = { floorOf: floor, has: turn => hasTurn(TURNS, turn) }
  const value = { turn: 16, cache: '快取斷在「歷史 正文（第 12 輪）」', notes: ['第 8 輪的變量變化還沒寫進去'], list: [{ id: 'writer', tree: [{ label: '歷史窗口（2 則）', children: [{ label: '歷史 正文（第 9 輪）', text: '（第 9 輪）' }, { label: '歷史 正文（第 12 輪）', text: 'x' }] }] }] }
  const shown = relabelRequests(value, index)
  assert.deepEqual(shown.list[0].tree[0].children, [{ label: '歷史 正文（第 4 輪）', text: '（第 9 輪）' }, { label: '歷史 正文（DSH 第 12 號）', text: 'x' }])
  assert.equal(shown.cache, '快取斷在「歷史 正文（DSH 第 12 號）」')
  assert.deepEqual(shown.notes, ['第 3 輪的變量變化還沒寫進去'])
  assert.equal(value.list[0].tree[0].children[0].label, '歷史 正文（第 9 輪）', '原本的不改')
})
