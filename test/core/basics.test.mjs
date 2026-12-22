// core 基礎：錯誤、上限、雜湊與亂數、版本升級。

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PjError, ERROR_CODES, KINDS, HOST_SAFE_TOKEN, toPjError, isPjError } from '../../lib/core/errors.js'
import { effectiveLimits, ADJUSTABLE_LIMITS } from '../../lib/core/limits.js'
import { utf8Bytes, jsonBytes, cyrb53, hashText, hashValue, createRng, diceSeed } from '../../lib/core/hash.js'
import { upgrade, stamp, DATA_KINDS } from '../../lib/core/versions.js'

test('錯誤碼都對應到七種 kind 之一，且符合宿主字元集', () => {
  assert.equal(KINDS.length, 7)
  for (const [code, kind] of Object.entries(ERROR_CODES)) {
    assert.ok(KINDS.includes(kind), code)
    assert.match(code, HOST_SAFE_TOKEN)
  }
})

test('PjError：未知錯誤碼一律當 bug', () => {
  const error = new PjError('NOPE', 'x')
  assert.equal(error.code, 'PJ_INTERNAL')
  assert.equal(error.kind, 'bug')
  assert.ok(isPjError(new PjError('PJ_STALE')))
  const wrapped = toPjError(new TypeError('boom'), 'judge:s1')
  assert.equal(wrapped.kind, 'bug')
  assert.equal(wrapped.stage, 'judge:s1')
  assert.equal(wrapped.detail.message, 'boom')
})

test('上限：預設值與夾回範圍', () => {
  const defaults = effectiveLimits()
  for (const [key, spec] of Object.entries(ADJUSTABLE_LIMITS)) assert.equal(defaults[key], spec.default)
  const clamped = effectiveLimits({ loop: 5, events: 9999, each: 31.6 })
  assert.equal(clamped.loop, ADJUSTABLE_LIMITS.loop.min)
  assert.equal(clamped.events, ADJUSTABLE_LIMITS.events.max)
  assert.equal(clamped.each, 32)
})

test('位元組用 UTF-8 計', () => {
  assert.equal(utf8Bytes('abc'), 3)
  assert.equal(utf8Bytes('阿青'), 6)
  assert.equal(jsonBytes({ a: '林' }), 11) // {"a":"林"}：8 個 ASCII＋3
})

test('雜湊：固定、鍵順序不影響', () => {
  assert.equal(cyrb53('hello'), cyrb53('hello'))
  assert.notEqual(cyrb53('hello'), cyrb53('hellp'))
  assert.equal(hashText('x').length, 14)
  assert.equal(hashValue({ a: 1, b: [1, { c: 2, d: 3 }] }), hashValue({ b: [1, { d: 3, c: 2 }], a: 1 }))
  assert.notEqual(hashValue({ a: 1 }), hashValue({ a: 2 }))
})

test('亂數：同種子同序列，不同種子不同序列，值在 [0,1)', () => {
  const a = createRng('seed'), b = createRng('seed'), c = createRng('seed2')
  const seqA = Array.from({ length: 20 }, a), seqB = Array.from({ length: 20 }, b), seqC = Array.from({ length: 20 }, c)
  assert.deepEqual(seqA, seqB)
  assert.notDeepEqual(seqA, seqC)
  for (const value of seqA) assert.ok(value >= 0 && value < 1)
})

test('亂數：大致均勻（擲 6 面骰 6000 次，每面 800～1200）', () => {
  const rng = createRng('uniform')
  const counts = [0, 0, 0, 0, 0, 0]
  for (let i = 0; i < 6000; i++) counts[Math.floor(rng() * 6)]++
  for (const count of counts) assert.ok(count > 800 && count < 1200, String(counts))
})

test('擲骰種子：重算序號或步驟不同就不同', () => {
  const base = { gameId: 'g', turn: 3, rawInput: '攻擊', rejudge: 0, stepPath: 's1.2', occurrence: 0 }
  assert.equal(diceSeed(base), diceSeed({ ...base }))
  assert.notEqual(diceSeed(base), diceSeed({ ...base, rejudge: 1 }))
  assert.notEqual(diceSeed(base), diceSeed({ ...base, stepPath: 's1.3' }))
  assert.notEqual(diceSeed(base), diceSeed({ ...base, occurrence: 1 }))
})

test('版本：stamp 與 upgrade', () => {
  assert.deepEqual(stamp('gameData', { a: 1 }), { a: 1, v: DATA_KINDS.gameData.current })
  assert.deepEqual(upgrade('gameData', null), { data: null, readOnly: false, from: null })
  const noVersion = upgrade('gameData', { a: 1 })
  assert.equal(noVersion.from, 1)
  assert.equal(noVersion.data.v, 1)
  const newer = upgrade('gameData', { v: 99 })
  assert.equal(newer.readOnly, true)
  assert.throws(() => upgrade('nope', {}))
})

test('版本：多步升級依序套用，缺步驟就報錯', () => {
  const kinds = {
    demo: { current: 3, steps: { 1: data => ({ ...data, b: 1 }), 2: data => ({ ...data, c: data.b + 1 }) } },
    broken: { current: 3, steps: { 1: data => data } },
  }
  assert.deepEqual(upgrade('demo', { v: 1, a: 0 }, kinds).data, { v: 3, a: 0, b: 1, c: 2 })
  assert.deepEqual(upgrade('demo', { v: 2, b: 5 }, kinds).data, { v: 3, b: 5, c: 6 })
  assert.throws(() => upgrade('broken', { v: 1 }, kinds), /v2→v3/)
})
