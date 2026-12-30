// 瀏覽器端：用建置出來的 client.js，在模擬的 DSH 環境裡 apply，確認各項註冊、出錯不丟出，
// 再用一個極簡的假 React（直接呼叫元件函式、展開成文字）檢查各畫面畫出的內容。

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { turnText, rangeText } from '../../src/client/parts.js'
import { createStore, createHooks } from '../../src/client/store.js'
import { createUi } from '../../src/client/ui.js'
import { createVolumes as createVolumeViews, windowProgress, volumeEndingAt } from '../../src/client/volumes.js'
import { createSettings, allowResult, checkLine, useDraft } from '../../src/client/settings.js'
import { createRulesArea, summaryLines, draftTime } from '../../src/client/rules-area.js'
import { createRuleEditor, lineStarts, cursorOf, lineMarks, treeLabel, treeMatches } from '../../src/client/rule-editor.js'
import { locateJson } from '../../lib/core/json-locate.js'
import { createTemplate, templateViews, layersOf, fullText } from '../../src/client/template.js'
import { FIELDS, groupsFor, sourceAt, overriddenBy, fieldOnLayer, parseNumber, modelKey, modelFromKey, sectionFields, matches, textLabel } from '../../src/client/settings-fields.js'

// 介面語言預設照瀏覽器：測試固定成台灣，不受跑測試的電腦影響（簡體另外測）
Object.defineProperty(globalThis, 'navigator', { value: { language: 'zh-TW' }, configurable: true, writable: true })

function loadClient() {
  let loaded = null
  const output = readFileSync(new URL('../../client.js', import.meta.url), 'utf8')
  new Function('window', output)({ __ModuleLoader__: { load: spec => { loaded = spec } } })
  return loaded
}

// 極簡 React：createElement 只記結構；hooks 回傳初值；useEffect 立刻執行（讓 store 訂閱、查詢）
const Fragment = Symbol('Fragment')
const fakeReact = {
  Fragment,
  // 和 React 一樣：一個子元素時直接放，沒有時是 undefined
  createElement: (type, props, ...children) => ({ type, props: { ...(props || {}), children: children.length > 1 ? children : children[0] } }),
  useState: initial => [typeof initial === 'function' ? initial() : initial, () => {}],
  useReducer: (fn, initial) => [initial, () => {}],
  useRef: initial => ({ current: initial }),
  useCallback: fn => fn,
  // 執行後立刻清掉（計時器不留著，測試才結束得了；store 的資料不靠訂閱保留）
  useEffect: fn => { const cleanup = fn(); if (typeof cleanup === 'function') cleanup() },
}

/** 把元素展開成文字（函式元件直接呼叫）。 */
function text(node) {
  if (node === null || node === undefined || node === false || node === true) return ''
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(text).join('')
  if (typeof node.type === 'function') return text(node.type(node.props))
  const children = node.props.children
  const body = text(typeof children === 'function' ? '' : children)
  // 折疊區塊預設收合時沒有 body；這裡只看看得到的部分
  return body
}

const tick = () => new Promise(resolve => setTimeout(resolve, 0))

function makeCtx(answers = {}) {
  const registered = { panels: [], sections: [], composers: [], turnViews: [], actions: [], slots: [], calls: [], watchers: new Map() }
  const tavernUi = {
    callHost: async (name, args) => {
      registered.calls.push({ name, args })
      const key = name.replace('dsh-tavern-prejudge/', '')
      const value = answers[key]
      return typeof value === 'function' ? value(args) : value ?? null
    },
    registerPanel: spec => registered.panels.push(spec),
    registerStatusSection: spec => registered.sections.push(spec),
    registerComposerSlot: spec => registered.composers.push(spec),
    registerTurnView: spec => registered.turnViews.push(spec),
    registerMessageAction: spec => registered.actions.push(spec),
    watchState: (gameId, name, listener) => { registered.watchers.set(gameId + ':' + name, listener); listener(null); return () => {} },
    openPanel: async () => true,
  }
  const ctx = {
    tavernUi,
    slots: { inject: (name, make) => { registered.slots.push({ name, entry: make() }) }, register: (meta, render) => ({ meta, render }) },
    effect: fn => fn(),
  }
  return { ctx, registered }
}

const STATUS = {
  isDefault: true, mode: 'active', reason: null, warnings: 0, missed: null, latestTurn: 4, textVersion: 'v4', busy: false, generating: null, settling: false,
  last: { turn: 4, kind: 'normal', reused: false, rejudge: 0, events: 3, changes: 2, stages: 2, calls: 1, seconds: 8.4 },
  display: { turnSummary: true, streamPreview: true, previewInterval: 0.5, fullRecord: false },
}

test('apply：註冊側欄面板、狀態頁一節、輸入框上方、每輪下方、重新裁定按鈕、插件設定區', () => {
  const plugin = loadClient().factory(name => name === 'react' ? fakeReact : null)
  assert.deepEqual(plugin.inject, ['tavernUi', 'slots'])
  const { ctx, registered } = makeCtx()
  plugin.apply(ctx)
  assert.equal(registered.panels[0].id, 'prejudge')
  assert.equal(registered.panels[0].title, '正文前裁定')
  assert.equal(registered.sections[0].id, 'status')
  assert.deepEqual(registered.composers[0].modes, ['play'])
  assert.equal(registered.turnViews[0].placement, 'after')
  assert.equal(registered.actions[0].label, '重新裁定')
  const { meta, render } = registered.slots[0].entry
  assert.equal(meta.id, 'dsh-tavern-prejudge')
  assert.equal(typeof render({ view: 'summary' }), 'string')
})

test('壞掉的宿主接口：apply 不丟錯', () => {
  const plugin = loadClient().factory(() => fakeReact)
  assert.doesNotThrow(() => plugin.apply({ tavernUi: {}, slots: { inject: () => { throw new Error('壞了') } } }))
  assert.doesNotThrow(() => plugin.apply({ tavernUi: {} }))
  assert.doesNotThrow(() => plugin.apply({ tavernUi: { registerPanel: () => { throw new TypeError('壞了') } } }))
})

test('A1：預設生成器時畫狀態一行和上一輪摘要；不是預設時整節隱藏', async () => {
  const plugin = loadClient().factory(() => fakeReact)
  let { ctx, registered } = makeCtx({ status: STATUS })
  plugin.apply(ctx)
  const Section = registered.sections[0].render
  Section({ gameId: 'g' })
  await tick()
  const shown = text(Section({ gameId: 'g' }))
  assert.match(shown, /● 裁定中 · 卡片規則/)
  assert.match(shown, /上一輪：正常 · 3 個事件 · 8\.4 秒/)
  assert.match(shown, /面板 ›/)

  ;({ ctx, registered } = makeCtx({ status: { ...STATUS, isDefault: false } }))
  plugin.apply(ctx)
  registered.sections[0].render({ gameId: 'g' })
  await tick()
  assert.equal(registered.sections[0].render({ gameId: 'g' }), null)
})

test('介面語言：status 帶回簡體後，畫面和後端訊息都變簡體（M10b D1、D2）', async () => {
  const plugin = loadClient().factory(() => fakeReact)
  const { ctx, registered } = makeCtx({ status: { ...STATUS, display: { ...STATUS.display, language: 'hans' } } })
  plugin.apply(ctx)
  const Section = registered.sections[0].render
  Section({ gameId: 'g' })
  await tick()
  const shown = text(Section({ gameId: 'g' }))
  assert.match(shown, /● 裁定中 · 卡片规则/)
  assert.match(shown, /上一轮：正常 · 3 个事件/)
})

test('介面語言：從 status、settings 取值；舊資料沒有這一項時不動', async () => {
  const { languageOf } = await import('../../src/client/store.js')
  assert.equal(languageOf('status', { display: { language: 'hans' } }), 'hans')
  assert.equal(languageOf('settings', { value: { display: { language: 'hant' } } }), 'hant')
  assert.equal(languageOf('settings', { value: { display: {} } }), null)
  assert.equal(languageOf('rule', { display: { language: 'hans' } }), null)
  assert.equal(languageOf('status', null), null)
})

test('A5：只在最新一輪、生效中、沒在生成時出現', async () => {
  const plugin = loadClient().factory(() => fakeReact)
  const { ctx, registered } = makeCtx({ status: STATUS })
  plugin.apply(ctx)
  const action = registered.actions[0]
  assert.equal(action.when({ gameId: 'g', turn: 4, settled: true }), false, '還沒查過狀態')
  await tick()
  assert.equal(action.when({ gameId: 'g', turn: 4, settled: true }), true)
  assert.equal(action.when({ gameId: 'g', turn: 3, settled: true }), false, '較舊的輪')
  assert.equal(action.when({ gameId: 'g', turn: 4, settled: false }), false, '還沒寫完')
  await action.run({ gameId: 'g', turn: 4, settled: true })
  assert.deepEqual(registered.calls.find(call => call.name.endsWith('/rejudge')).args, { gameId: 'g', turn: 4, textVersion: 'v4' })
})

test('A2：生成中出現進度，寫作時有預覽；結束後消失', async () => {
  const plugin = loadClient().factory(() => fakeReact)
  const { ctx, registered } = makeCtx({ status: STATUS })
  plugin.apply(ctx)
  const render = () => text(registered.composers[0].render({ sessionId: 'g' }))
  assert.equal(render(), '', '沒在生成')
  const push = registered.watchers.get('g:pj-progress')
  push({ phase: 'ruling', stage: { index: 1, count: 3, id: 'fight', label: '戰鬥判定', type: 'fuzzy', batch: { no: 1, total: 2 } }, done: 1, count: 3, startedAt: Date.now() })
  assert.match(render(), /◐ 裁定中 · 階段 2\/3：戰鬥判定（模糊，第 1 批）/)
  push({ phase: 'writing', chars: 640, text: '她低下頭。', startedAt: Date.now(), done: 3, count: 3 })
  assert.match(render(), /✎ 寫作中 · 已寫 640 字/)
  assert.match(render(), /她低下頭。/)
  push(null)
  assert.equal(render(), '')
})

test('A3：本輪裁定收合成一行；直通輪沒有；結算中寫「變量結算中」', async () => {
  const plugin = loadClient().factory(() => fakeReact)
  const record = { kind: 'normal', events: [{ need: 'must', text: '採到藥草' }], settle: { changes: [{ path: '背包.藥草', kind: 'set', from: '1', to: '3' }] } }
  const { ctx, registered } = makeCtx({
    status: { ...STATUS, settling: true, latestTurn: 5 },
    record: args => args.turn === 4 ? { state: 'ok', turn: 4, record, summary: { kind: 'normal', events: 1, changes: 1, rejudge: 1, reused: false } }
      : args.turn === 5 ? { state: 'none', reason: 'waiting', turn: 5 } : { state: 'none', reason: 'passthrough', turn: args.turn },
  })
  plugin.apply(ctx)
  const view = turn => registered.turnViews[0].render({ gameId: 'g', turn, settled: true, streaming: false, greeting: false })
  for (const turn of [3, 4, 5]) text(view(turn))
  await tick()
  assert.match(text(view(4)), /本輪裁定 · 正常第 2 次裁定 · 1 個事件 · 改了 1 個變量/)
  assert.equal(text(view(3)), '')
  assert.match(text(view(5)), /變量結算中/)
  assert.equal(text(registered.turnViews[0].render({ gameId: 'g', turn: 1, settled: true, greeting: true })), '', '開場白沒有 A3')
  assert.equal(registered.turnViews[0].render({ gameId: 'g', turn: 6, settled: false, greeting: false }), null, '還沒寫完的輪沒有')
})

const VOLUMES = {
  newer: false, base: { turn: 6, textVersion: 'v6' }, coveredTo: 5,
  overview: { no: null, from: 1, to: 2, floors: { from: 1, to: 2 }, tokens: 300, text: '總覽', milestones: '- 約定', context: '脈絡', edited: false },
  volumes: [{ no: 3, from: 3, to: 5, floors: { from: 3, to: 4 }, layers: 3, tokens: 120, text: '第三卷的摘要', edited: true, cutTurn: 8 }],
  summaryTokens: 420, window: { from: 6, to: 8, floors: { from: 5, to: 7 }, tokens: 1800, layers: 3 },
  history: { keep: 1500, low: 2500, high: 4000, summaryTotal: 1500, maxVolumes: 3 }, bytes: 900,
  job: { running: false, phase: null, failures: 0, stopped: false, lastError: null, dropped: null },
}

test('紀錄 › 前情：窗口、進度、總覽兩欄與各卷（最新一卷展開）、摘要總量、生成中、停止後的重試', async () => {
  const { ctx } = makeCtx({ status: STATUS, volumes: VOLUMES })
  const store = createStore(ctx.tavernUi)
  const hooks = createHooks(fakeReact, store)
  const ui = createUi(fakeReact, ctx.tavernUi)
  const { VolumesTab } = createVolumeViews(fakeReact, { ui, store, hooks })
  const render = () => text(fakeReact.createElement(VolumesTab, { gameId: 'g', anchor: null }))
  render()
  await tick()
  const shown = render()
  assert.match(shown, /原文窗口：第 5～7 輪 · 約 1,800 tokens/)
  assert.match(shown, /距下次可切卷還差約 700 tokens/)
  assert.match(shown, /建議把酒館的自動壓縮設成手動/)
  assert.match(shown, /《前情總覽》 · 300 tokens · 涵蓋第 1～2 輪/)
  assert.match(shown, /第 3 卷 · 第 3～4 輪 · 120 tokens/)
  assert.match(shown, /已手動修改/)
  assert.match(shown, /第三卷的摘要/, '最新一卷預設展開')
  assert.doesNotMatch(shown, /脈絡/, '總覽預設收合')
  assert.match(shown, /摘要總量：420 \/ 1,500 tokens · 1 \/ 3 卷/)

  const { ctx: busyCtx } = makeCtx({ status: STATUS, volumes: { ...VOLUMES, job: { running: true, phase: { kind: 'merge' }, failures: 3, stopped: true, lastError: { message: '連不上' }, dropped: { from: 1, to: 2, floors: { from: 1, to: 2 } } } } })
  const busyStore = createStore(busyCtx.tavernUi)
  const busyViews = createVolumeViews(fakeReact, { ui: createUi(fakeReact, busyCtx.tavernUi), store: busyStore, hooks: createHooks(fakeReact, busyStore) })
  const busy = () => text(fakeReact.createElement(busyViews.VolumesTab, { gameId: 'g', anchor: null }))
  busy()
  await tick()
  const busyShown = busy()
  assert.match(busyShown, /正在整理《前情總覽》…/)
  assert.match(busyShown, /正在整理摘要，稍後再改/)
  assert.match(busyShown, /摘要連續 3 輪失敗，已停止自動重試.*連不上/)
  assert.match(busyShown, /重新生成摘要/)
  assert.match(busyShown, /第 1～2 輪沒有摘要/)
})

test('前情的進度文字與 A4 找卷', () => {
  const history = { low: 2500, high: 4000 }
  assert.match(windowProgress({ tokens: 1000 }, history).line, /還差約 1,500/)
  assert.match(windowProgress({ tokens: 3000 }, history).line, /等段落結束.*1,000/)
  assert.match(windowProgress({ tokens: 4200 }, history).line, /已到上限/)
  assert.equal(windowProgress({ tokens: 5000 }, history).percent, 100)
  assert.equal(volumeEndingAt(VOLUMES, 5).no, 3)
  assert.equal(volumeEndingAt(VOLUMES, 2), null, '併進總覽的卷不畫')
})

test('D3 確認框：焦點在第一個按鈕；按鈕、Esc（宿主關掉）都會回傳', async () => {
  let opened = null
  const tavernUi = { openOverlay: spec => { opened = spec; return { close: () => spec.onClose() } } }
  const ui = createUi(fakeReact, tavernUi)
  const waiting = ui.confirm({ title: '重新生成？', body: '會花額度', actions: [{ value: 'cancel', label: '取消' }, { value: 'go', label: '重新生成', primary: true }] })
  const dialog = opened.render({ close: () => {} })
  const shown = text(dialog)
  assert.match(shown, /重新生成？會花額度取消重新生成/)
  opened.onClose()
  assert.deepEqual(await waiting, { value: 'cancel', checked: false })
  const second = ui.confirm({ title: 'x', actions: [{ value: 'cancel', label: '取消' }, { value: 'go', label: '好' }] })
  const tree = opened.render({ close: () => {} })
  // 找到「好」按鈕按下去
  const find = node => {
    if (!node || typeof node !== 'object') return null
    if (Array.isArray(node)) { for (const item of node) { const hit = find(item); if (hit) return hit } return null }
    if (typeof node.type === 'function') return find(node.type(node.props))
    if (node.type === 'button' && node.props.children === '好') return node
    return find(node.props && node.props.children)
  }
  find(tree).props.onClick()
  assert.equal((await second).value, 'go')
  assert.deepEqual(await createUi(fakeReact, {}).confirm({ title: 'x', actions: [{ value: 'no', label: '不' }] }), { value: 'no', checked: false })
})

test('A4：卷涵蓋的最後一輪下方畫分隔線；其他輪沒有', async () => {
  const plugin = loadClient().factory(() => fakeReact)
  const { ctx, registered } = makeCtx({ status: STATUS, volumes: VOLUMES, record: { state: 'none', reason: 'passthrough' } })
  plugin.apply(ctx)
  const view = turn => registered.turnViews[0].render({ gameId: 'g', turn, settled: true, streaming: false, greeting: false })
  text(view(5))
  await tick()
  assert.match(text(view(5)), /── 第 3 卷結束 · 第 3～4 輪 ──/)
  assert.doesNotMatch(text(view(4)), /卷結束/)
  assert.ok(registered.calls.some(call => call.name === 'dsh-tavern-prejudge/volumes'))
})

test('面板：紀錄、本局、卡片、插件四頁；預設在紀錄；沒有紀錄時是空狀態；沒有底部的啟用入口', async () => {
  const plugin = loadClient().factory(() => fakeReact)
  const { ctx, registered } = makeCtx({ status: STATUS, turns: { latest: 1, items: [{ turn: 1, input: '', summary: null }] } })
  plugin.apply(ctx)
  const render = () => text(registered.panels[0].render({ gameId: 'g' }))
  render()
  await tick()
  const shown = render()
  assert.match(shown, /正文前裁定/)
  assert.match(shown, /紀錄/)
  assert.match(shown, /這局還沒有裁定紀錄/)
  for (const tab of ['本局', '卡片', '插件']) assert.match(shown, new RegExp(tab))
  assert.doesNotMatch(shown, /啟用/)
})

test('紀錄 › 裁定：輪次、摘要、事件、階段卡（暗骰遮住、用了預設答案）', async () => {
  const plugin = loadClient().factory(() => fakeReact)
  const record = {
    kind: 'normal', rejudge: 0, masked: true, calls: 1, ms: 8400,
    events: [{ need: 'must', text: '史萊姆撲了過來' }, { need: 'never', text: '不提前男友' }],
    order: [{ id: 'route', type: 'fuzzy', label: '判斷行動', ms: 1200 }, { id: 'fight', type: 'program', ms: 3, trace: [{ at: 'stages[1].do[0]', type: 'roll', label: null }] }],
    stages: { route: { type: 'fuzzy', results: { action: 'fight' }, meta: { action: { usedDefault: true } } }, fight: { type: 'program', results: { 反擊: '●●' } } },
    rolls: [{ name: '反擊', stage: 'fight', step: 'x', dice: '1d6', total: '●●', secret: true, masked: true }],
    settle: { changes: [] },
  }
  const { ctx, registered } = makeCtx({
    status: STATUS,
    turns: { latest: 4, pages: 1, more: true, items: [{ turn: 4, floor: 2, input: '我打史萊姆', summary: { kind: 'normal', events: 2, changes: 0, rejudge: 0 } }, { turn: 1, floor: 1, input: '', summary: null }] },
    record: { state: 'ok', turn: 4, input: '我打史萊姆', record, raw: null, summary: { kind: 'normal', events: 2, changes: 0, rejudge: 0, stages: 2, calls: 1, seconds: 8.4 } },
    'last-request': { state: 'ok', generating: false, at: Date.now(), presetBound: false, passthrough: false, notes: [], cache: '第一次送出', list: [{ id: 'writer', label: '寫作', chars: 12, tree: [{ id: 'system', label: 'system', chars: 12, cached: null, children: [{ id: 'system:writer', label: '⓪ 插件寫作規範', chars: 12, cached: null, text: '寫作規範' }] }] }] },
  })
  plugin.apply(ctx)
  const panel = () => text(registered.panels[0].render({ gameId: 'g' }))
  panel()
  await tick()
  panel()
  await tick()
  const shown = panel()
  assert.match(shown, /「我打史萊姆」/)
  assert.match(shown, /史萊姆撲了過來/)
  assert.match(shown, /第 2 輪/, '以樓層數為主')
  assert.match(shown, /DSH 第 4 號/, '真實輪號另外附上')
  assert.doesNotMatch(shown, /第 4 輪/)
  assert.match(shown, /載入更早/)
  assert.match(shown, /必須/)
  assert.match(shown, /禁止/)
  assert.match(shown, /1 判斷行動/)
  assert.match(shown, /（使用預設答案）/)
  assert.match(shown, /🎲 1d6 = ●●（暗骰）/)
  assert.match(shown, /已遮住，可在設定開啟/)
})

test('A2 預覽高度：預設三行；切成一行時只顯示最後一行有字的行', async () => {
  const store = new Map()
  globalThis.localStorage = { getItem: key => store.has(key) ? store.get(key) : null, setItem: (key, value) => store.set(key, String(value)) }
  const plugin = loadClient().factory(() => fakeReact)
  const { ctx, registered } = makeCtx({ status: STATUS })
  plugin.apply(ctx)
  text(registered.composers[0].render({ sessionId: 'g' }))
  const push = registered.watchers.get('g:pj-progress')
  push({ phase: 'writing', chars: 9, text: '第一行\n第二行\n\n', startedAt: Date.now(), done: 1, count: 1 })
  const tree = registered.composers[0].render({ sessionId: 'g' })
  assert.match(text(tree), /一行三行完整/)
  assert.match(text(tree), /第一行\n第二行/)
  localStorage.setItem('dsh-tavern-prejudge:composerPreview', JSON.stringify('one'))
  const one = text(registered.composers[0].render({ sessionId: 'g' }))
  assert.ok(one.endsWith('第二行'), one)
  assert.doesNotMatch(one, /第一行/)
  push(null)
  delete globalThis.localStorage
})

test('版本表：這局第一次收到推送時每一項都算變了（宿主一開始給 null）', async () => {
  const { changedKeys } = await import('../../src/client/store.js')
  assert.deepEqual(changedKeys(null, { request: 1, status: 2 }), ['request', 'status'])
  assert.deepEqual(changedKeys({ request: 1, status: 2 }, { request: 2, status: 2 }), ['request'])
  assert.deepEqual(changedKeys({ request: 1 }, null), [])
})

// ---- B2～B4 設定分頁（M7） ----

const SETTINGS = (layer, extra = {}) => ({
  inGame: true,
  layers: {
    user: { values: { display: { turnSummary: false } }, readOnly: false },
    card: { values: { texts: { writer: { lead: '卡片引導' } } }, declared: true, writable: true, revision: 3, cardId: 'c', used: true },
    game: { values: { texts: { writer: { lead: '本局引導' } } }, readOnly: false },
  },
  value: { texts: { writer: { lead: '本局引導' } }, display: { turnSummary: false } },
  sources: { 'texts.writer.lead': 'game', 'display.turnSummary': 'user' },
  models: { inGame: true, catalog: [], background: { provider: 'p', model: '後台' }, foreground: { provider: 'p', model: '前台' } },
  preset: { bound: false, entries: [] }, plugins: [], pluginMaterials: [], busy: false,
  defaults: { available: true, active: true, hostRegex: false },
  ...extra,
})

function settingsViews(answers) {
  const { ctx } = makeCtx(answers)
  const store = createStore(ctx.tavernUi)
  const ui = createUi(fakeReact, ctx.tavernUi)
  const hooks = createHooks(fakeReact, store)
  const opened = []
  const rulesArea = createRulesArea(fakeReact, { ui, store, hooks, editor: { open: args => opened.push(args) } })
  return createSettings(fakeReact, { ui, store, hooks, rulesArea })
}

// 本局、卡片頁先查 status，回來後才查 settings，所以要畫三次
async function renderTwice(element) {
  for (let i = 0; i < 2; i += 1) { text(element); await tick() }
  return text(element)
}

test('插件頁有「介面語言」，本局頁沒有；選簡體後整頁變簡體', async () => {
  const { setLanguage } = await import('../../src/client/strings.js')
  const answers = { settings: SETTINGS('user', { layers: { ...SETTINGS('user').layers, user: { values: { display: { language: 'auto' } }, readOnly: false } } }) }
  const views = settingsViews(answers)
  const focus = 'display.language'
  assert.match(await renderTwice(fakeReact.createElement(views.PluginTab, { gameId: 'g', focus })), /介面語言[\s\S]*自動[\s\S]*繁體[\s\S]*简体/)
  assert.doesNotMatch(await renderTwice(fakeReact.createElement(views.SettingsForm, { gameId: 'g', layer: 'game', focus })), /简体/)
  setLanguage('hans')
  try {
    const shown = text(fakeReact.createElement(settingsViews(answers).PluginTab, { gameId: 'g' })) + await renderTwice(fakeReact.createElement(views.PluginTab, { gameId: 'g', focus }))
    assert.match(shown, /界面语言/)
    assert.match(shown, /正文由谁写/)
    assert.match(shown, /插件设置/)
  } finally { setLanguage('hant') }
})

test('欄位目錄：每一層的區塊照介面 §8.2.1；writer.system 卡片層不能設；模型只在用戶層和本局層', () => {
  const titles = layer => groupsFor(layer).map(group => group.title)
  assert.deepEqual(titles('user'), ['模型', '潤飾', '外部插件', '寫作', '提示詞文字', '時限與呼叫上限', '歷史壓縮', '顯示', '安全上限'])
  assert.deepEqual(titles('card'), ['潤飾', '外部插件', '提示詞文字'])
  assert.deepEqual(titles('game'), ['模型', '潤飾', '外部插件', '寫作', '提示詞文字', '時限與呼叫上限', '歷史壓縮', '顯示', '安全上限'])
  const system = FIELDS.find(field => field.path === 'texts.writer.system')
  assert.equal(fieldOnLayer(system, 'card'), false)
  assert.equal(fieldOnLayer(system, 'game'), true)
  assert.equal(fieldOnLayer(FIELDS.find(field => field.path === 'models.judge'), 'card'), false)
  assert.ok(FIELDS.every(field => Array.isArray(field.layers) && field.layers.length), '每個欄位都有可設的層')
})

test('欄位工具：來源往上找、被上層蓋掉、數字範圍、模型鍵、放行表結果', () => {
  assert.equal(sourceAt({ texts: 'card' }, 'texts.writer.lead'), 'card')
  assert.equal(sourceAt({}, 'texts.writer.lead'), 'builtin')
  assert.equal(overriddenBy('user', 'game', true), 'game')
  assert.equal(overriddenBy('user', 'user', true), null)
  assert.equal(overriddenBy('card', 'game', false), null, '這一層沒設就不算被蓋掉')
  assert.equal(overriddenBy('game', 'game', true), null)
  const field = { min: 5, max: 300 }
  assert.deepEqual(parseNumber('30', field), { ok: true, value: 30 })
  assert.equal(parseNumber('3', field).ok, false)
  assert.equal(parseNumber('abc', field).ok, false)
  assert.deepEqual(modelFromKey(modelKey({ provider: 'p', model: 'm' })), { provider: 'p', model: 'm' })
  assert.equal(modelFromKey(''), null)
  assert.equal(allowResult(undefined, 'writer'), 'block')
  assert.equal(allowResult(undefined, 'judge'), 'allow')
  assert.equal(allowResult('allow', 'writer'), 'allow')
  assert.equal(allowResult(undefined, 'writer', 'dsh-tavern-growth'), 'allow')
  assert.equal(allowResult(undefined, 'polish', 'dsh-tavern-growth'), 'block')
  assert.equal(sectionFields(['x']).length, 4)
  assert.equal(checkLine(null), '沒有聲明')
  assert.equal(checkLine({ ok: false, errors: [{}, {}], warnings: [] }), '2 個錯誤')
  assert.equal(checkLine({ ok: true, errors: [], warnings: [{}] }), '規則有效 · 1 個警告')
})

const SUMMARY = {
  status: 'ok', errors: 0, warnings: 0, materials: 5, polish: false, outline: 'builtin', breakWhen: false, fuzzyCalls: 2, slowest: 120,
  stages: [{ index: 0, id: 'route', type: 'fuzzy', count: 1, hasWhen: false }, { index: 1, id: 'settle', type: 'program', count: 9, hasWhen: true }],
}
const OK = { ok: true, errors: [], warnings: [], more: 0 }
const GAME_RULE = extra => ({ scope: 'game', declared: false, writable: true, cardName: '老周', text: null, check: null, summary: null, draft: null, copy: null, cardDeclared: true, manual: false, busy: false, ...extra })
const CARD_RULE = extra => ({ scope: 'card', declared: true, writable: true, revision: 3, cardId: 'c', cardName: '老周', text: '{}', check: OK, summary: SUMMARY, draft: null, usesCopy: false, busy: false, ...extra })

test('規則摘要的文字：計數、呼叫估算、階段清單、大綱', () => {
  const lines = summaryLines(SUMMARY)
  assert.equal(lines.counts, '2 個階段 · 5 份材料 · 潤飾關')
  assert.equal(lines.estimate, '預估每輪至少 2 次模糊呼叫，最慢約 120 秒')
  assert.deepEqual(lines.stages.map(stage => [stage.no, stage.id, stage.detail]), [[1, 'route', '模糊 · 1 題'], [2, 'settle', '程序 · 9 步 · 有條件']])
  assert.equal(lines.outline, '大綱：預設模板 · 分卷斷點：否')
  assert.equal(summaryLines({ ...SUMMARY, fuzzyCalls: 0 }).estimate, '沒有模糊階段，不呼叫判定模型')
  assert.equal(draftTime(new Date(2026, 11, 17, 14, 5).getTime()), '12/17 14:05')
})

test('B2 本局：跟著卡片、本局副本（摘要、編輯、過期）、卡片沒聲明（建立本局規則）', async () => {
  let views = settingsViews({ rule: GAME_RULE(), settings: SETTINGS('game') })
  let shown = await renderTwice(fakeReact.createElement(views.GameTab, { gameId: 'g' }))
  assert.match(shown, /跟著卡片/)
  assert.match(shown, /改寫本局規則/)
  assert.match(shown, /直通模式（這局暫停裁定）/)
  assert.match(shown, /本局設定/)
  assert.match(shown, /提示詞文字本局設了 1 項/)

  views = settingsViews({ rule: GAME_RULE({ declared: true, text: '{}', check: OK, summary: SUMMARY, copy: { turn: 3, floor: 2, createdAt: 0, stale: true }, manual: true, draft: { at: new Date(2026, 11, 17, 14, 30).getTime(), errors: 2, warnings: 0 } }), settings: SETTINGS('game') })
  shown = await renderTwice(fakeReact.createElement(views.GameTab, { gameId: 'g' }))
  assert.match(shown, /本局副本 · 第 2 輪建立/)
  assert.match(shown, /建立副本後卡片規則改過了/)
  assert.match(shown, /用卡片最新版重建/)
  assert.match(shown, /有效 2 個階段 · 5 份材料/)
  assert.match(shown, /編輯本局規則/)
  assert.match(shown, /有未生效的草稿：2 個錯誤 · 12\/17 14:30 存/)
  assert.match(shown, /繼續編輯/)

  views = settingsViews({ rule: GAME_RULE({ cardDeclared: false }), settings: SETTINGS('game') })
  shown = await renderTwice(fakeReact.createElement(views.GameTab, { gameId: 'g' }))
  assert.match(shown, /規則來源：卡片沒有聲明/)
  assert.match(shown, /建立本局規則只用在這一局，不改卡片/)
})

test('B3 卡片：有聲明時摘要和按鈕；有錯誤；沒聲明時建立規則；用副本；卡庫讀不到', async () => {
  let views = settingsViews({ rule: CARD_RULE(), settings: SETTINGS('card') })
  let shown = await renderTwice(fakeReact.createElement(views.CardTab, { gameId: 'g' }))
  assert.match(shown, /有效 2 個階段 · 5 份材料 · 潤飾關/)
  assert.match(shown, /1route模糊 · 1 題/)
  assert.match(shown, /編輯卡片規則/)
  assert.match(shown, /試跑/)
  assert.match(shown, /卡片設定/)
  assert.doesNotMatch(shown, /模型/, '卡片層沒有模型區')

  views = settingsViews({ rule: CARD_RULE({ check: { ok: false, errors: [{ path: 'stages[0]', message: '缺少 id' }], warnings: [], more: 0 }, summary: { ...SUMMARY, status: 'error', errors: 1 } }), settings: SETTINGS('card') })
  shown = await renderTwice(fakeReact.createElement(views.CardTab, { gameId: 'g' }))
  assert.match(shown, /有錯誤/)
  assert.match(shown, /本卡暫時以直通模式運作/)
  assert.match(shown, /1 個錯誤/)

  views = settingsViews({ rule: CARD_RULE({ declared: false, text: null, check: null, summary: null }), settings: SETTINGS('card', { layers: { ...SETTINGS().layers, card: { values: {}, declared: false, writable: true, revision: 3, used: false } } }) })
  shown = await renderTwice(fakeReact.createElement(views.CardTab, { gameId: 'g' }))
  assert.match(shown, /這張卡沒有裁定聲明，目前以直通模式運作/)
  assert.match(shown, /建立規則/)
  assert.match(shown, /卡片工作台請 Agent/)

  views = settingsViews({ rule: CARD_RULE({ usesCopy: true, writable: false }), settings: SETTINGS('card') })
  shown = await renderTwice(fakeReact.createElement(views.CardTab, { gameId: 'g' }))
  assert.match(shown, /這局使用本局副本，卡片規則在這局不生效/)
  assert.match(shown, /讀不到卡庫裡這張卡/)
})

test('規則編輯器的工具：行號、游標、行標記（錯誤優先）、樹的標籤和搜尋', () => {
  assert.deepEqual(lineStarts('a\nbc\n'), [0, 2, 5])
  assert.deepEqual(cursorOf('a\nbc', 3), { line: 2, col: 2 })
  const marks = lineMarks({ errors: [{ line: 2 }], warnings: [{ line: 2 }, { line: 3 }, { line: null }] })
  assert.equal(marks.get(2), 'error')
  assert.equal(marks.get(3), 'warn')
  const text = '{ "stages": [ { "id": "route", "type": "fuzzy" } ], "const": { "門檻": 60 } }'
  const { root, nodes } = locateJson(text)
  assert.deepEqual(treeLabel(nodes.get('stages[0]'), text), { key: '[0]', extra: 'route · fuzzy', count: 2, value: null })
  assert.deepEqual(treeLabel(nodes.get('const.門檻'), text), { key: '門檻', extra: '', count: null, value: '60' })
  assert.equal(treeMatches(root, '', text), null)
  const hit = treeMatches(root, 'fuzzy', text)
  assert.ok(hit.has('stages[0].type') && hit.has('stages[0]') && hit.has('stages'))
  assert.ok(!hit.has('const'))
})

test('B4 插件：頂端是「正文由誰寫」分段選擇，下面是插件設定；不在遊戲中也能開', async () => {
  const views = settingsViews({ settings: SETTINGS('user', { inGame: false, models: { inGame: false, catalog: [] } }) })
  const shown = await renderTwice(fakeReact.createElement(views.PluginTab, {}))
  assert.match(shown, /^⋯正文由誰寫本插件酒館原生/)
  assert.match(shown, /宿主正則關閉/)
  assert.doesNotMatch(shown, /設為預設正文生成器/)
  assert.match(shown, /插件設定/)
  assert.match(shown, /模型/)
  assert.match(shown, /顯示插件設了 1 項/)
})

test('搜尋：比對框下的快取提示，搜「快取」找得到 ⓪①②③', () => {
  const cached = FIELDS.filter(field => field.cache)
  assert.deepEqual(cached.map(field => field.path).sort(), ['texts.summary.prologueHeader', 'texts.writer.ack', 'texts.writer.lead', 'texts.writer.prologue', 'texts.writer.system'])
  const lead = FIELDS.find(field => field.path === 'texts.writer.lead')
  assert.equal(matches(lead, '快取'), false, '只看名稱時找不到')
  assert.equal(matches(lead, '快取', ['改這裡會讓 ①② 和之後的快取失效']), true)
  assert.equal(textLabel('texts.writer.lead'), '前置引導詞（①）')
})

const TEMPLATE = {
  mode: 'active',
  list: [
    { id: 'writer', label: '寫作', chars: 30, notes: ['本局沒有綁定酒館預設，只用插件寫作規範'], messages: [{ role: 'system', text: '寫作規範全文' }, { role: 'user', text: '本局的引導詞' }], tree: [
      { id: 'lead', label: '① 前置引導詞', chars: 6, text: '本局的引導詞', sources: [{ path: 'texts.writer.lead', layer: 'game' }] },
      { id: 'tail', label: '④ 本輪末段', chars: 10, children: [{ id: 'tail:outline', label: '④ 大綱', chars: 10, text: '〔事件〕', sources: [{ path: 'texts.outline.header', layer: 'builtin' }] }] },
    ] },
    { id: 'judge', label: '判定（一批）', chars: 5, tree: [] },
    { id: 'summary-volume', label: '分卷摘要：壓一卷', chars: 5, tree: [] },
    { id: 'summary-overview', label: '分卷摘要：合併前情總覽', chars: 5, tree: [] },
  ],
}

test('B5 模板：分段選擇照有的請求出現；結構樹標來源；摘要兩份併成一項', async () => {
  assert.deepEqual(templateViews(TEMPLATE.list).map(item => item.label), ['寫作', '判定', '分卷摘要'])
  assert.deepEqual(layersOf([{ layer: 'builtin' }, { layer: 'game' }, { layer: 'game' }]), ['game', 'builtin'])
  const { ctx } = makeCtx({ template: TEMPLATE })
  const store = createStore(ctx.tavernUi)
  const { TemplateTab } = createTemplate(fakeReact, { ui: createUi(fakeReact, ctx.tavernUi), hooks: createHooks(fakeReact, store) })
  const element = fakeReact.createElement(TemplateTab, { gameId: 'g', onGoto: () => {} })
  text(element)
  await tick()
  const shown = text(element)
  assert.match(shown, /寫作判定分卷摘要/)
  assert.match(shown, /完整結構/)
  assert.match(shown, /複製全部/)
  assert.match(shown, /這一局目前生效的模板/)
  assert.match(shown, /system寫作規範全文user本局的引導詞/, '預設是完整檢視')
  assert.doesNotMatch(shown, /① 前置引導詞/, '完整檢視不畫結構樹')
  assert.equal(fullText([{ role: 'system', text: 'a' }, { role: 'user', text: 'b' }]), '── system ──\na\n\n── user ──\nb')
  assert.match(shown, /本局沒有綁定酒館預設/)
})

test('模型列的推理強度：選了模型才查清單，推薦 high；沒選模型時停用；宿主沒清單時說明', async () => {
  const catalog = [{ provider: 'p', providerName: 'P', models: [{ id: 'think', name: '思考模型' }] }]
  const settings = SETTINGS('user', {
    layers: { ...SETTINGS('user').layers, user: { values: { models: { writer: { provider: 'p', model: 'think', reasoningEffort: 'high' } } }, readOnly: false } },
    value: { models: { writer: { provider: 'p', model: 'think', reasoningEffort: 'high' } } },
    sources: { 'models.writer': 'user' },
    models: { inGame: true, catalog, background: null, foreground: null },
  })
  const asked = []
  const views = settingsViews({ settings, 'model/reasoning': args => { asked.push(args); return { available: true, efforts: [{ id: 'low', name: '低' }, { id: 'high', name: '高' }] } } })
  // 搜尋「模型」打開模型區塊
  let shown = await renderTwice(fakeReact.createElement(views.PluginTab, { focus: 'models.writer' }))
  shown = await renderTwice(fakeReact.createElement(views.PluginTab, { focus: 'models.writer' }))
  assert.ok(asked.length >= 1 && asked.every(args => args.provider === 'p' && args.model === 'think'), '只查選了的那個模型')
  assert.match(shown, /思考模型▾高▾/, '模型旁邊是推理強度選單，顯示已設的「高」')
  const none = settingsViews({ settings, 'model/reasoning': { available: false, efforts: [] } })
  const element = fakeReact.createElement(none.PluginTab, { focus: 'models.writer' })
  await renderTwice(element)
  shown = await renderTwice(element)
  assert.match(shown, /這個 DSH 版本沒提供推理強度清單/)
  const judge = settingsViews({ settings, 'model/reasoning': { available: true, efforts: [] } })
  const judgeElement = fakeReact.createElement(judge.PluginTab, { focus: 'models.judge' })
  await renderTwice(judgeElement)
  assert.match(await renderTwice(judgeElement), /跟著上面的模型/, '沒選模型的列強度停用')
})

// ---- M8b：預覽、試跑的小工具（src/client/tryrun.js） ----
import { previewOptions, initialAnswer, answerValue, defaultText } from '../../src/client/tryrun.js'
import { starterDeclaration as starterForTryrun } from '../../lib/core/starters.js'

test('試跑：每題預先填好 default；列舉題沒 fields 時一行一項', () => {
  assert.equal(initialAnswer({ type: 'single', default: 'other' }), 'other')
  assert.deepEqual(initialAnswer({ type: 'multi', default: ['a'] }), ['a'])
  assert.deepEqual(initialAnswer({ type: 'multi', default: null }), [])
  assert.equal(initialAnswer({ type: 'fill', default: null }), '')
  assert.equal(initialAnswer({ type: 'list', fields: null, default: ['甲', '乙'] }), '甲\n乙')
  assert.deepEqual(answerValue({ type: 'list', fields: null }, ' 甲 \n\n乙'), ['甲', '乙'])
  assert.deepEqual(initialAnswer({ type: 'list', fields: { name: { type: 'fill' } }, default: [{ name: 'x' }] }), [{ name: 'x' }])
  assert.equal(defaultText({ type: 'single', options: { other: '其他' }, default: 'other' }), '其他')
  assert.equal(defaultText({ type: 'multi', options: { a: '甲', b: '乙' }, default: ['a', 'b'] }), '甲、乙')
  assert.equal(defaultText({ type: 'fill', default: '' }), null)
})

test('預覽：下拉列出每份材料、大綱模板、frontstage normal 和 fallback', () => {
  const options = previewOptions(starterForTryrun('simple'))
  assert.deepEqual(options.map(item => item.value), ['material:最近劇情', 'material:老周性格', 'material:目前狀態', 'material:讓價標準', 'material:召回世界書', 'outline', 'frontstage:normal', 'frontstage:fallback'])
  assert.equal(options[2].label, 'note『目前狀態』')
  assert.equal(options[5].label, '大綱模板（預設）')
  assert.deepEqual(previewOptions(null), [])
})

test('放行表（M9a）：已知插件只列它有的對象；舞台和指引沒有「放在」；中文名稱搜得到', () => {
  const fields = sectionFields(['dsh-tavern:stage', 'dsh-tavern-growth', 'tavern:guide', 'other-plugin'])
  const of = plugin => fields.filter(field => field.plugin === plugin).map(field => field.kind === 'placement' ? 'placement' : field.target)
  assert.deepEqual(of('dsh-tavern:stage'), ['writer'])
  assert.deepEqual(of('dsh-tavern-growth'), ['writer', 'polish', 'judge', 'placement'])
  assert.deepEqual(of('tavern:guide'), ['writer', 'judge'])
  assert.deepEqual(of('other-plugin'), ['writer', 'polish', 'judge', 'placement'])
  assert.ok(fields.some(field => field.plugin === 'tavern:guide' && matches(field, '指引')))
  assert.ok(fields.some(field => field.plugin === 'dsh-tavern:stage' && matches(field, 'dsh-tavern:stage')))
})

test('status 重新掛上時重查（M9a：敘事阻尼器開關改了，切回來就更新），2 秒內不重複查', async () => {
  let damper = true
  const { ctx, registered } = makeCtx({ status: () => ({ isDefault: true, mode: 'active', damper }), turns: { items: [] } })
  const store = createStore(ctx.tavernUi)
  const off = store.subscribe('status', { gameId: 'g' }, () => {})
  await new Promise(resolve => setTimeout(resolve, 0))
  assert.equal(store.peek('status', { gameId: 'g' }).data.damper, true)
  off()
  damper = false
  store.subscribe('status', { gameId: 'g' }, () => {})
  await new Promise(resolve => setTimeout(resolve, 0))
  const count = registered.calls.filter(call => call.name.endsWith('/status')).length
  assert.equal(count, 1, '2 秒內不重查')
  store.peek('status', { gameId: 'g' }).fetchedAt -= 3000
  store.subscribe('status', { gameId: 'g' }, () => {})
  await new Promise(resolve => setTimeout(resolve, 0))
  assert.equal(store.peek('status', { gameId: 'g' }).data.damper, false)
  // 其他查詢不受影響
  const before = registered.calls.length
  store.subscribe('turns', { gameId: 'g' }, () => {})
  await new Promise(resolve => setTimeout(resolve, 0))
  store.peek('turns', { gameId: 'g' }).fetchedAt -= 3000
  store.subscribe('turns', { gameId: 'g' }, () => {})
  await new Promise(resolve => setTimeout(resolve, 0))
  assert.equal(registered.calls.length, before + 1)
})

test('打字途中底下的值在別處改過：提醒一次，再存就蓋過去；沒改過、自己存好的不提醒', () => {
  let state = null
  const ref = { current: null }
  const React = { useState: () => [state, next => { state = next }], useRef: () => ref }
  const at = value => useDraft(React, value)
  assert.equal(at('原本').changed(), false, '沒在打字')
  at('原本').setDraft('我')
  at('原本').setDraft('我打的')
  assert.equal(at('原本').changed(), false)
  assert.equal(at('別處改的').changed(), true)
  assert.equal(at('別處改的').changed(), false, '提醒過了')
  at('我打的').setDraft('我打的字')
  assert.equal(at('我打的').changed(), false, '底下是自己剛存的')
  at('我打的').setDraft(null)
  at('新的').setDraft('又打')
  assert.equal(at('新的').changed(), false, '重新開始打字')
})

test('輪號：有樓層數寫「第 N 輪」；算不出來（讀不到歷史、那一輪已回退）寫 DSH 輪號', () => {
  assert.equal(turnText(3, 10), '第 3 輪')
  assert.equal(turnText(null, 10), 'DSH 第 10 號')
  assert.equal(turnText(undefined, null), 'DSH 第 — 號')
  assert.equal(rangeText({ from: 4, to: 9, floors: { from: 3, to: 5 } }), '第 3～5 輪')
  assert.equal(rangeText({ from: 4, to: 9, floors: null }), 'DSH 第 4～9 號')
})
