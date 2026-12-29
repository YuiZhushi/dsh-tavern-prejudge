// lib/core/yaml.js 和宿主的 yaml 套件對照（架構.md §7.6 M10a）。
// 我們讀得懂的，結果一定要和宿主一樣；宿主說有錯的，我們也不能讀出東西。我們刻意不支援的列在 UNSUPPORTED。
// 找不到宿主時只跑不需要宿主的部分。

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { parseYaml } from '../../lib/core/yaml.js'

// DSH 根目錄：DSH_HOME，沒設就從這個資料夾往上找
const YAML = 'apps/dsh-tavern/tavern-plugin/node_modules/yaml/dist/index.js'
function findHome(at) {
  if (existsSync(join(at, YAML))) return at
  return dirname(at) === at ? '' : findHome(dirname(at))
}
const PACKAGE = join(process.env.DSH_HOME || findHome(dirname(fileURLToPath(import.meta.url))), YAML)
const host = existsSync(PACKAGE) ? await import(pathToFileURL(PACKAGE)) : null
const hostParse = host && (host.parse || host.default.parse)

const SUPPORTED = [
  '時間: 清晨\n地點: 森林入口\n阿青:\n  信任: 40\n  心情: 平靜\n  $meta:\n    limits:\n      信任: { min: 0, max: 100, integer: true, clamp: true }\n主角:\n  體力: 80/100\n  攻擊: 2\n',
  '背包:\n  - 名稱: 小刀\n    耐久: 5\n  - 名稱: 藥水\n    數量: 1\n  - $__META_EXTENSIBLE__$\n',
  '背包:\n- a\n- b\n敵人: {}\n線索: []\n',
  '# 開頭註解\na: 1 # 尾註解\n\nb: "有 # 號"\nc: a#b\n',
  'a: yes\nb: no\nc: true\nd: False\ne: null\nf: ~\ng:\nh: ""\n',
  'a: 007\nb: -3\nc: +4\nd: 1.50\ne: .5\nf: 1e3\ng: 0x1F\nh: 0o17\ni: 1_000\nj: 12:30\nk: 2024-01-01\nl: 3.\n',
  "a: 'it''s'\nb: \"換\\n行\\t\\u963f \\\"x\\\"\"\n'引號鍵': 1\n\"b c\" : 2\n",
  'a: |\n  第一行\n  第二行\n    縮排\n\n  第三行\nb: |-\n  沒有結尾換行\nc: |+\n  保留\n\nd: 1\n',
  'a: >\n  一句\n  接一句\n\n  新段落\nb: >-\n  折行\n  文字\n',
  'a: |\n  最後一行沒有換行',
  'a: |+\n  保留到檔尾\n\n',
  '- - 1\n  - 2\n- - 3\n-\n  x: 1\n-\n- y:\n    z: 1\n',
  '{"a": {"b": [1, 2, {"c": null}]}, "d": "e",}',
  '{\n  // : 1, a: b\n}',
  'a: {b: 1, c: [x, "y", {z: }], }\n',
  'a: [\n  1,\n  2, # 註解\n  3\n]\nb: {\n    c: 1\n  }\n',
  'a:\n    b: 1\n    c:\n     d: 2\n',
  '---\na: 1\n',
  '1: 一\n2.0: 二\ntrue: 三\n',
  '網址: http://example.com:80/a\n時刻: 早上:八點\n全形：冒號: 1\n',
  'a: 有 空格 的 文字   \nb: -減號開頭\nc: 100%\nd: a, b\ne: [a b, c d]\n',
  '單一文字', '- 1\n', '', '# 只有註解\n', 'a:   # 註解\n  b: 1\n', 'a: "x"   # 註解\n', '   a: 1\n   b: 2\n',
  'a:\n  - 1\n  -   b: 1\n      c: 2\n',
  'a: |\n\n  前面有空行\nb: 1\n', 'a: >\n  x\n\n\n  y\n',
]
const INVALID = [
  'a: 1\na: 2\n', 'a: b: c\n', 'a: 1\n  b: 2\n', 'a:\n  b: 1\n c: 2\n', 'a: [1, 2\n', 'a: "沒結束\n', '{a: 1} b\n', 'a: "x" y\n',
  'a: 1\n文字\n', 'a: @x\n', 'a: `x\n', 'a: 1\n- b\n', '\ta: 1\n', 'a: "\\q"\n', 'a: {b: 1\nc: 2}\n', 'a: "x"#y\n',
]
const UNSUPPORTED = ['a: &x 1\nb: *x\n', 'a: !!str 1\n', '? a\n: 1\n', '<<: 1\n', 'a: 一行\n  接一行\n', 'a: "一行\n  接一行"\n', 'a: |2\n  x\n', 'a: .inf\n', '[a: 1]\n', '{a, b}\n', '%YAML 1.2\n---\na: 1\n', 'a: >\n  x\n    y\n', '__proto__: 1\n']

test('支援的寫法：和宿主的 yaml 套件結果一樣', { skip: !hostParse }, () => {
  for (const text of SUPPORTED) assert.deepEqual(parseYaml(text), hostParse(text), JSON.stringify(text))
})

test('宿主說有錯的、刻意不支援的：一律丟 YamlError，不猜', () => {
  for (const text of [...INVALID, ...UNSUPPORTED]) assert.throws(() => parseYaml(text), { name: 'YamlError' }, JSON.stringify(text))
  if (hostParse) for (const text of INVALID) assert.throws(() => hostParse(text), undefined, '宿主應該也不接受 ' + JSON.stringify(text))
})

test('隨機產生的變量：宿主套件印成 YAML，再讀回來一樣', { skip: !hostParse }, () => {
  const { stringify } = host.stringify ? host : host.default
  let seed = 7
  const random = n => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor(seed / 65536) % n }
  const words = ['阿青', '信任', 'a b', '80/100', '', 'yes', 'null', '12', '- x', 'a: b', '#井', '多\n行\n', "it's", '「引號」', '$meta', '0x1', '空格 ', '100%', '{x}', '兩行\n結尾']
  const make = depth => {
    const kind = random(depth > 3 ? 4 : 7)
    if (kind === 0) return random(2000) - 1000
    if (kind === 1) return random(2) === 1
    if (kind === 2) return random(4) ? random(1000) / 100 : null
    if (kind === 3) return words[random(words.length)]
    if (kind === 4) return Array.from({ length: random(4) }, () => make(depth + 1))
    return Object.fromEntries(Array.from({ length: random(5) }, (_, i) => [words[random(words.length)] + i, make(depth + 1)]))
  }
  for (let i = 0; i < 400; i++) {
    const value = { 根: make(0), 二: make(0) }
    const text = stringify(value, { lineWidth: 0 })
    let read
    try { read = parseYaml(text) } catch (error) { assert.fail(error.message + '\n' + text) }
    assert.deepEqual(read, value, text)
  }
})

test('隨機弄壞的文字：讀得出來就要和宿主一樣，不能只有我們接受', { skip: !hostParse }, () => {
  let seed = 11
  const random = n => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor(seed / 65536) % n }
  const bits = [' ', '  ', '\n', ':', ': ', '- ', '#', ' #', '"', "'", '{', '}', '[', ']', ',', '|', '>', 'x', '1', '~', '\t', '?', '\\']
  const wrong = []
  let compared = 0, refused = 0
  for (let i = 0; i < 20000; i++) {
    let text = SUPPORTED[random(SUPPORTED.length)]
    for (let n = 1 + random(3); n > 0; n--) {
      const at = random(text.length + 1)
      text = text.slice(0, at) + (random(3) ? bits[random(bits.length)] : '') + text.slice(at + random(3))
    }
    let mine
    try { mine = parseYaml(text) } catch (error) { if (error.name !== 'YamlError') throw error; refused++; continue }
    let theirs
    compared++
    try { theirs = hostParse(text, { logLevel: 'error' }) } catch (error) { wrong.push([text, mine, '宿主：' + error.message.split('\n')[0]]); continue }
    try { assert.deepEqual(mine, theirs) } catch { wrong.push([text, mine, theirs]) }
  }
  assert.ok(compared > 2000 && refused > 2000, '兩種情況都要比到夠多：' + compared + '、' + refused)
  assert.equal(wrong.length, 0, wrong.length + ' 個不同，例如：\n' + wrong.slice(0, 6).map(item => JSON.stringify(item)).join('\n'))
})
