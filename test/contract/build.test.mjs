// build.mjs：拒絕不允許的寫法、CSS 檢查、產出能在模擬的 __ModuleLoader__ 裡載入。

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseModule, checkCss, build, BuildError } from '../../build.mjs'

test('允許的三種寫法', () => {
  const module = parseModule('src/client/a.js', [
    "import { x, y as z } from './b.js'",
    'export function f() { return x + z }',
    'export const c = 1',
  ].join('\n'))
  assert.deepEqual(module.exports, ['f', 'c'])
  assert.deepEqual(module.imports, [{ file: 'src/client/b.js', names: [['x', 'x'], ['y', 'z']] }])
  assert.match(module.body, /const \{ x, y: z \} = __m_src_client_b/)
})

for (const [label, line] of [
  ['export default', 'export default 1'],
  ['export *', "export * from './b.js'"],
  ['預設 import', "import x from './b.js'"],
  ['import * as', "import * as x from './b.js'"],
  ['非相對路徑', "import { x } from 'react'"],
  ['多行 import', 'import {'],
  ['動態 import', "const m = import('./b.js')"],
  ['export async function', 'export async function f() {}'],
  ['export let', 'export let a = 1'],
]) {
  test('拒絕：' + label, () => {
    assert.throws(() => parseModule('src/client/a.js', 'const q = 1\n' + line), error => error instanceof BuildError && /a\.js:2/.test(error.message))
  })
}

test('CSS 檢查', () => {
  assert.deepEqual(checkCss('.pj-a { color: var(--dsh-tavern-text); }'), [])
  assert.equal(checkCss('.foo { color: inherit; }').length, 1)
  assert.equal(checkCss('.pj-a { color: #fff; }').length, 1)
  assert.equal(checkCss('.pj-a { background: rgba(0,0,0,.2); }').length, 1)
})

test('建置產出能載入並回傳插件物件', () => {
  const output = build()
  let loaded = null
  const fakeWindow = { __ModuleLoader__: { load: spec => { loaded = spec } } }
  new Function('window', output)(fakeWindow)
  assert.equal(loaded.id, 'dsh-tavern-prejudge')
  const plugin = loaded.factory(() => ({}))
  assert.equal(plugin.name, 'dsh-tavern-prejudge')
  assert.equal(typeof plugin.apply, 'function')
  plugin.apply({}) // 沒有 tavernUi 時不能丟錯
})
