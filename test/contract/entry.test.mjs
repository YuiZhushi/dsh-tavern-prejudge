// index.mjs 接線：真的 apply 用假 ctx.tavern 跑一次，確認能載入、日誌沒有錯誤（M1 的完成條件）。

import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as entry from '../../index.mjs'
import { createApp } from '../../lib/app/index.js'
import { createFakeTavern } from '../fakes/tavern.js'
import { createFakeHost } from '../fakes/host.js'

test('入口匯出 name、inject、apply', () => {
  assert.equal(entry.name, 'dsh-tavern-prejudge')
  assert.equal(entry.inject.tavern.required, true)
  assert.equal(typeof entry.apply, 'function')
})

test('apply 在舊版宿主上不啟用也不丟錯', () => {
  assert.doesNotThrow(() => entry.apply({ tavern: { apiVersion: 2 } }))
  assert.doesNotThrow(() => entry.apply({}))
})

test('app 啟動：用假 host 載入成功、沒有錯誤日誌', async () => {
  const host = createFakeHost({ pluginData: { v: 1, settings: { polish: { enabled: true } } } })
  const result = await createApp(host).start()
  assert.equal(result.ok, true)
  assert.equal(host.logs.filter(log => log.level === 'error').length, 0)
  assert.ok(host.logs.some(log => /已載入/.test(log.message)))
})

test('app 啟動：插件資料來自較新版時只警告', async () => {
  const host = createFakeHost({ pluginData: { v: 99 } })
  const result = await createApp(host).start()
  assert.equal(result.ok, true)
  assert.ok(host.logs.some(log => log.level === 'warn' && /較新版/.test(log.message)))
})

test('app 啟動：設定有錯只警告不中止', async () => {
  const host = createFakeHost({ pluginData: { v: 1, settings: { timeouts: { judgeTotal: 'x' }, bogus: 1 } } })
  const result = await createApp(host).start()
  assert.equal(result.ok, true)
  assert.equal(host.logs.filter(log => log.level === 'warn').length, 2)
})

test('真的 apply 接上假 ctx.tavern', async () => {
  const tavern = createFakeTavern()
  entry.apply({ tavern })
  await new Promise(resolve => setTimeout(resolve, 10))
  assert.ok(tavern.calls.some(call => call.method === 'readPluginData'))
})
