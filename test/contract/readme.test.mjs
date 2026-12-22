// 說明文件（README.md）和打包（pack.mjs）：教學裡的規則要真的能用，ZIP 要符合宿主的分發規定（架構.md §7.6 M9b）。

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { crc32, inflateRawSync } from 'node:zlib'
import { loadDeclaration } from '../../lib/core/declaration.js'
import { STRINGS } from '../../src/client/strings.js'
import { STRINGS_HANS } from '../../src/client/strings-hans.js'
import { APP_VERSION } from '../../lib/app/index.js'
import { packEntries, zip } from '../../pack.mjs'

const root = new URL('../../', import.meta.url)
const text = name => readFileSync(new URL(name, root), 'utf8').replace(/\r\n/g, '\n')
const README = text('README.md')
const README_HANS = text('README.zh-Hans.md')

test('README 教學的規則：有沒有 MVU 都沒有錯誤和警告', () => {
  for (const readme of [README, README_HANS]) {
    const blocks = [...readme.matchAll(/```json\n([\s\S]*?)\n```/g)]
    assert.equal(blocks.length, 1)
    for (const hasMvu of [false, true]) {
      const result = loadDeclaration(JSON.parse(blocks[0][1]), { hasMvu })
      assert.deepEqual(result.errors, [])
      assert.deepEqual(result.warnings, [])
    }
  }
})

test('README 提到的介面字樣和字串表一致', () => {
  for (const key of ['set.defaults.title', 'set.defaults.plugin', 'set.defaults.native', 'rules.create', 'rules.start.blank', 'rules.start.go', 'editor.apply', 'editor.tab.tryrun', 'tryrun.mode.manual', 'tryrun.continue', 'action.rejudge', 'diag.copy', 'fallback.title', 'turn.title', 'panel.tab.records', 'panel.tab.template', 'panel.tab.game', 'panel.tab.card', 'panel.tab.plugin']) {
    assert.ok(README.includes(STRINGS[key]), key + '：' + STRINGS[key])
    assert.ok(README_HANS.includes(STRINGS_HANS[key]), key + '：' + STRINGS_HANS[key])
  }
})

test('簡體 README 和繁體版同樣的段落（只改一份時會失敗）', () => {
  const shape = readme => readme.split('\n').map(line => (/^(#+|\d+\.|-|\||```)/.exec(line) || [line ? '文' : ''])[0])
  assert.deepEqual(shape(README_HANS), shape(README))
  const links = readme => [...readme.matchAll(/\]\(([^)]+)\)/g)].map(match => match[1]).filter(link => !/^README/.test(link))
  assert.deepEqual(links(README_HANS), links(README))
})

test('版本號：package.json 和 APP_VERSION 一致', () => {
  assert.equal(JSON.parse(text('package.json')).version, APP_VERSION)
})

test('ZIP：只有執行檔、入口都在、內容解得回來，兩次打包相同', async () => {
  const entries = await packEntries()
  const names = entries.map(entry => entry.path)
  for (const name of ['package.json', 'index.mjs', 'client.js', 'README.md', 'README.zh-Hans.md', 'lib/app/index.js', 'skills/prejudge-card/SKILL.md']) assert.ok(names.includes('dsh-tavern-prejudge/' + name), name)
  assert.deepEqual(names.filter(name => /\/(test|src|dist|\.[^/]*)(\/|$)|(build|install|pack)\.mjs$/.test(name)), [])
  const bytes = zip(entries)
  assert.deepEqual(bytes, zip(await packEntries()))
  const end = bytes.length - 22
  assert.equal(bytes.readUInt32LE(end), 0x06054b50)
  assert.equal(bytes.readUInt16LE(end + 10), entries.length)
  let at = bytes.readUInt32LE(end + 16)
  for (const entry of entries) {
    const nameLength = bytes.readUInt16LE(at + 28), start = bytes.readUInt32LE(at + 42), size = bytes.readUInt32LE(at + 20)
    assert.equal(bytes.subarray(at + 46, at + 46 + nameLength).toString('utf8'), entry.path)
    const data = inflateRawSync(bytes.subarray(start + 30 + nameLength, start + 30 + nameLength + size))
    assert.ok(data.equals(entry.content), entry.path)
    assert.equal(bytes.readUInt32LE(at + 16), crc32(data))
    at += 46 + nameLength
  }
})
