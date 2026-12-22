// 架構.md §2、§7.2 第 4 條：依賴方向與接線檢查，掃原始碼。
// - lib/app 不准 import lib/host
// - lib/ 底下不准 import test/
// - lib/core 只能 import lib/core，且不能用 Buffer、node:*、process、require
// - src/client 只能 import src/client 和 lib/core
// - 真 host 只在 index.mjs 建立

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { dirname, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseModule } from '../../build.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')

function walk(dir) {
  const out = []
  for (const name of readdirSync(join(ROOT, dir))) {
    const path = dir + '/' + name
    if (statSync(join(ROOT, path)).isDirectory()) out.push(...walk(path))
    else if (/\.(m?js)$/.test(name)) out.push(path)
  }
  return out
}

function importsOf(file) {
  const source = readFileSync(join(ROOT, file), 'utf8')
  const targets = []
  for (const match of source.matchAll(/^\s*import\b[^'"]*['"]([^'"]+)['"]/gm)) {
    const spec = match[1]
    targets.push(spec.startsWith('.') ? relative(ROOT, resolve(ROOT, dirname(file), spec)).split(sep).join('/') : spec)
  }
  return { source, targets }
}

test('lib/app 不 import lib/host', () => {
  for (const file of walk('lib/app')) {
    for (const target of importsOf(file).targets) assert.ok(!target.startsWith('lib/host'), file + ' import 了 ' + target)
  }
})

test('lib/ 不 import test/', () => {
  for (const file of walk('lib')) {
    for (const target of importsOf(file).targets) assert.ok(!target.startsWith('test/'), file + ' import 了 ' + target)
  }
})

test('lib/core 只依賴 lib/core，不用 Node 專屬的東西', () => {
  for (const file of walk('lib/core')) {
    const { source, targets } = importsOf(file)
    for (const target of targets) assert.ok(target.startsWith('lib/core/'), file + ' import 了 ' + target)
    const code = source.replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '')
    for (const banned of [/\bBuffer\b/, /['"]node:/, /\bprocess\./, /\brequire\s*\(/]) {
      assert.ok(!banned.test(code), file + ' 用了 ' + banned)
    }
  }
})

test('lib/core 和 src/client 只用三種 import／export 寫法', () => {
  for (const file of [...walk('lib/core'), ...walk('src/client')]) {
    assert.doesNotThrow(() => parseModule(file, readFileSync(join(ROOT, file), 'utf8')), file)
  }
})

test('src/client 只 import src/client 和 lib/core', () => {
  for (const file of walk('src/client')) {
    for (const target of importsOf(file).targets) {
      assert.ok(target.startsWith('src/client/') || target.startsWith('lib/core/'), file + ' import 了 ' + target)
    }
  }
})

test('真 host 只在 index.mjs 建立', () => {
  const files = [...walk('lib'), ...walk('src'), 'index.mjs']
  const creators = files.filter(file => /\bcreateHost\s*\(/.test(readFileSync(join(ROOT, file), 'utf8')) && file !== 'lib/host/index.js')
  assert.deepEqual(creators, ['index.mjs'])
})
