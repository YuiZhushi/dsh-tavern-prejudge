// 聲明解析與載入檢查（聲明規格.md §7）。

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { parseRangeKey } from '../../lib/core/ranges.js'
import { loadDeclaration, readInitvar, declarationError, activeJudgeEntries } from '../../lib/core/declaration.js'
import { starterDeclaration } from '../../lib/core/starters.js'

const MARKET = starterDeclaration('simple')

function base(extra = {}) {
  return { format: 'dsh-prejudge', version: 1, stages: [], ...extra }
}
function errorsOf(decl, env) {
  return loadDeclaration(decl, env).errors
}
function expectError(decl, pattern, env) {
  const errors = errorsOf(decl, env)
  assert.ok(errors.some(item => pattern.test(item.path + ' ' + item.message)), '沒有找到錯誤 ' + pattern + '；實際：' + JSON.stringify(errors, null, 1))
}
function expectOk(decl, env) {
  const result = loadDeclaration(decl, env)
  assert.deepEqual(result.errors, [], JSON.stringify(result.errors, null, 1))
  return result
}

test('規格附錄的市集討價還價範例通過檢查', () => {
  const result = expectOk(MARKET, { hasMvu: true })
  assert.ok(result.compiled.has('stages[2].steps[0].switch'))
  assert.ok(result.compiled.has('materials.讓價標準.text'))
})

test('最小聲明：空的 stages', () => {
  const result = expectOk(base())
  assert.equal(result.warnings.length, 0)
})

test('頂層：format、version、不認得的欄位', () => {
  expectError({ ...base(), format: 'dsh.prejudge' }, /^format/)
  expectError({ ...base(), version: 2 }, /請更新插件/)
  expectError({ ...base(), version: '1' }, /^version/)
  expectError({ ...base(), stagez: [] }, /^stagez/)
  expectError({ format: 'dsh-prejudge', version: 1 }, /stages 必須是陣列/)
  expectError(null, /物件/)
})

test('卡片不能設的設定只警告', () => {
  const result = loadDeclaration(base({ timeouts: { judgeTotal: 30 }, texts: { writer: { system: 'x' } } }))
  assert.equal(result.ok, true)
  assert.equal(result.warnings.length, 2)
})

test('階段：ID 格式、重複、保留名字、type、多餘欄位', () => {
  expectError(base({ stages: [{ id: 'a#1', type: 'program', steps: [] }] }), /階段 ID 必填/)
  expectError(base({ stages: [{ id: 'a', type: 'program', steps: [] }, { id: 'a', type: 'program', steps: [] }] }), /重複/)
  expectError(base({ stages: [{ id: 'mvu', type: 'program', steps: [] }] }), /保留名字/)
  expectError(base({ stages: [{ id: 'a', type: '模糊', judgments: [] }] }), /type 只能是/)
  expectError(base({ stages: [{ id: 'a', type: 'program', steps: [], judgments: [] }] }), /stages\[0\]\.judgments/)
})

const single = (extra = {}) => ({ id: 'k', ask: '問', type: 'single', options: { a: '甲', b: '乙' }, default: 'a', ...extra })

test('判斷：必填、題型、default 和題型對得上', () => {
  const stage = judgments => base({ stages: [{ id: 's', type: 'fuzzy', judgments }] })
  expectOk(stage([single()]))
  expectError(stage([single({ default: undefined })].map(j => { delete j.default; return j })), /default/)
  expectError(stage([single({ type: '單選' })]), /只接受英文/)
  expectError(stage([single({ default: 'c' })]), /不是選項 ID/)
  expectError(stage([single({ default: null })]), /allowNone/)
  expectOk(stage([single({ default: null, allowNone: true })]))
  expectError(stage([{ id: 'm', ask: '問', type: 'multi', options: { a: '甲' }, default: 'a' }]), /ID 清單/)
  expectError(stage([{ id: 'f', ask: '問', type: 'fill', default: [] }]), /要寫文字/)
  expectError(stage([{ id: 'l', ask: '問', type: 'list', default: '' }]), /列舉題/)
  expectError(stage([single({ allowNone: 'yes' })]), /allowNone/)
  expectError(stage([single({ max: 3 })]), /沒有「max」/)
  expectError(stage([single(), single()]), /重複/)
  expectError(stage([single({ id: 'k#1' })]), /判斷 ID/)
  expectError(stage([single({ reason: 0 })]), /reason/)
})

test('判斷：生成選項、@[\\d] 只能用在對的地方', () => {
  const stage = judgments => base({ stages: [{ id: 's', type: 'fuzzy', judgments }] })
  expectOk(stage([single({ options: { key: 'item_@[\\d]', value: '@{mvu.背包[*].$0}' }, default: null })]))
  expectError(stage([single({ ask: '第 @[\\d] 題' })]), /@\[\\d\]/)
})

test('判斷：each 的局部名字只在它的範圍內', () => {
  const decl = base({ stages: [
    { id: 'scan', type: 'fuzzy', judgments: [{ id: 'places', ask: '問', type: 'list', default: [] }] },
    { id: 'assess', type: 'fuzzy', judgments: [{ id: 'danger', ask: '「@{p}」危險嗎？', type: 'single', options: { safe: '安全' }, default: 'safe',
      each: { from: '@{scan.places}', as: 'p', key: '@{p}' }, when: '@{len(p) > 0}' }] },
    { id: 'out', type: 'program', steps: [{ for: '@{scan.places}', as: 'p', do: [{ let: 'd', value: '@{assess.danger[p]}' }] }] },
  ] })
  expectOk(decl)
  const bad = structuredClone(decl)
  bad.stages[2].steps.push({ let: 'x', value: '@{p}' })
  expectError(bad, /沒有「p」/)
  const missingKey = structuredClone(decl)
  delete missingKey.stages[1].judgments[0].each.key
  expectError(missingKey, /each 必須寫 key/)
})

test('名字：引用後面的階段、不存在的結果', () => {
  const decl = base({ stages: [
    { id: 'a', type: 'program', when: '@{b.x}', steps: [{ let: 'y', value: 1 }] },
    { id: 'b', type: 'program', steps: [{ let: 'x', value: '@{a.y + a.z}' }] },
  ] })
  const errors = errorsOf(decl)
  assert.ok(errors.some(item => item.path === 'stages[0].when' && /後面/.test(item.message)))
  assert.ok(errors.some(item => /沒有結果「z」/.test(item.message)))
  expectError(base({ stages: [{ id: 'a', type: 'program', steps: [{ let: 'x', value: '@{nope + 1}' }] }] }), /沒有「nope」/)
  expectOk(base({ stages: [{ id: 'a', type: 'program', steps: [{ let: 'x', value: '@{prev.a.x ?? 0}' }] }] }))
  expectError(base({ stages: [{ id: 'a', type: 'program', steps: [{ let: 'x', value: '@{prev.zz.x}' }] }] }), /prev\.zz/)
})

test('名字：本階段前面的步驟算出的名字讀得到，後面的讀不到', () => {
  expectOk(base({ stages: [{ id: 'a', type: 'program', steps: [{ roll: 'hit', dice: '1d20' }, { if: '@{hit > 10}', then: [{ let: 'big', value: true }] }, { let: 'z', value: '@{big ?? false}' }] }] }))
  expectError(base({ stages: [{ id: 'a', type: 'program', steps: [{ let: 'z', value: '@{later}' }, { let: 'later', value: 1 }] }] }), /沒有「later」/)
})

test('why／usedDefault 要指向模糊判斷；填空題不能用 == 比對', () => {
  const decl = extra => base({ stages: [
    { id: 'r', type: 'fuzzy', judgments: [single(), { id: 'note', ask: '寫一句', type: 'fill', default: '' }] },
    { id: 'p', type: 'program', steps: [{ let: 'x', value: extra }] },
  ] })
  expectOk(decl('@{why(r.k)}'))
  expectOk(decl('@{usedDefault(r.k) or len(r.note) > 0}'))
  expectError(decl('@{why(p.x)}'), /模糊階段/)
  expectError(decl('@{why(r.nope)}'), /沒有判斷/)
  expectError(decl("@{r.note == '好'}"), /填空題/)
  expectOk(decl("@{has(r.note, '好')}"))
})

test('程序步驟：類型鍵、多餘欄位、必填、迴圈', () => {
  const steps = list => base({ stages: [{ id: 'a', type: 'program', steps: list }] })
  expectError(steps([{ let: 'x', flag: 'y', value: 1 }]), /只能有一個類型鍵/)
  expectError(steps([{ value: 1 }]), /沒有類型鍵/)
  expectError(steps([{ if: '@{true}', then: [], esle: [] }]), /沒有「esle」/)
  expectError(steps([{ roll: 'x' }]), /必須寫 dice/)
  expectError(steps([{ break: true }]), /只能出現在迴圈/)
  expectOk(steps([{ repeat: 3, as: 'i', do: [{ if: '@{i > 1}', then: [{ break: true }] }] }]))
  expectError(steps([{ while: '@{true}', do: [] }]), /必須寫上限/)
  expectError(steps([{ while: '@{true}', max: '@{3}', do: [] }]), /只能寫字面值/)
  expectError(steps([{ let: 'mvu', value: 1 }]), /保留根名/)
  expectError(steps([{ let: 'a', value: 1 }]), /和階段 ID 重複/)
  expectError(steps([{ table: 't', from: '沒有', key: 1 }]), /沒有「沒有」這張表/)
  expectError(steps([{ event: '甲', need: 'should' }]), /只能是 must/)
  expectError(steps([{ event: '甲', tone: '好 @{1}' }]), /單獨一個/)
  expectError(steps([{ stop: 1 }]), /stop/)
  expectError(steps([{ if: '好 @{true}', then: [] }]), /只能寫字面值或單獨一個/)
})

test('程序步驟：上限超過目前生效的值只警告', () => {
  const result = loadDeclaration(base({ stages: [{ id: 'a', type: 'program', steps: [
    { while: '@{true}', max: 500, do: [] },
    { collect: 'c', from: '@{[]}', as: 'w', max: 900 },
  ] }] }))
  const limitWarnings = r => r.warnings.filter(item => /上限/.test(item.message))
  assert.equal(result.ok, true)
  assert.equal(limitWarnings(result).length, 2)
  const raised = loadDeclaration(base({ stages: [{ id: 'a', type: 'program', steps: [{ while: '@{true}', max: 500, do: [] }] }] }), { limits: { loop: 600 } })
  assert.equal(limitWarnings(raised).length, 0)
})

test('程序步驟：巢狀深度上限', () => {
  let inner = [{ let: 'x', value: 1 }]
  for (let i = 0; i < 13; i++) inner = [{ if: '@{true}', then: inner }]
  expectError(base({ stages: [{ id: 'a', type: 'program', steps: inner }] }), /巢狀超過 12 層/)
})

test('change：只有一種操作、目標從 mvu 開始、clamp、put', () => {
  const steps = list => base({ stages: [{ id: 'a', type: 'program', steps: list }] })
  expectOk(steps([{ change: 'mvu.好感', add: 3, clamp: [0, 100] }]))
  expectOk(steps([{ collect: 'w', from: '@{mvu.背包[*]}', as: 'x' }, { for: '@{w}', as: 'i', do: [{ change: '@{pathOf(i)}', remove: true }] }]))
  expectError(steps([{ change: 'mvu.好感', add: 3, set: 1 }]), /只能有一種操作/)
  expectError(steps([{ change: 'mvuStart.好感', set: 1 }]), /唯讀/)
  expectError(steps([{ change: 'sys.a', set: 1 }]), /從 mvu 開始/)
  expectError(steps([{ change: 'mvu.背包[*].count', add: 1 }]), /\[\*\]/)
  expectError(steps([{ change: 'mvu.好感', push: 1, clamp: [0, 1] }]), /clamp 只能用在/)
  expectError(steps([{ change: 'mvu.好感', add: 1, clamp: [5, 1] }]), /\[最小, 最大\]/)
  expectError(steps([{ change: 'mvu.地點', put: '咖啡館' }]), /put 必須寫 value/)
  expectError(steps([{ change: 'mvu.好感', add: '三' }]), /add 要寫數字/)
  expectError(steps([{ change: 'mvu.好感', add: 1 }]), /沒有 MVU/, { hasMvu: false })
})

test('材料：來源、參數、必填', () => {
  const mat = materials => base({ materials })
  expectOk(mat({ 甲: { from: 'story', turns: 3, max: 1000, label: '最近', priority: 2 } }))
  expectError(mat({ 甲: { from: 'books' } }), /不認得的來源/)
  expectError(mat({ 甲: { from: 'story', paths: [] } }), /沒有「paths」/)
  expectError(mat({ 甲: { from: 'story', turns: 30 } }), /1～20/)
  expectError(mat({ 甲: { from: 'worldbook' } }), /至少要寫 match 或 titles/)
  expectError(mat({ 甲: { from: 'mvu' } }), /必須寫 paths/)
  expectError(mat({ 甲: { from: 'mvu', paths: ['sys.input'] } }), /從 mvu 開始/)
  expectError(mat({ 甲: { from: 'card', fields: ['first_mes'] } }), /fields 只能用/)
  expectError(mat({ 甲: { from: 'growth', relations: 'all' } }), /relations/)
  expectError(mat({ 甲: { from: 'note' } }), /必須寫 text/)
  expectError(mat({ 甲: { from: 'stage', stage: '沒有' } }), /沒有「沒有」這個階段/)
  expectError(mat({ 甲: { from: 'story', max: '一千' } }), /max/)
  expectError(mat({ 'a]b': { from: 'story' } }), /不能含「\]」/)
})

test('材料：嵌入不存在、循環嵌入', () => {
  expectError(base({ materials: { 甲: { from: 'note', text: '@[材料:乙]' } } }), /不存在的材料「乙」/)
  expectError(base({ materials: { 甲: { from: 'note', text: '@[材料:乙]' }, 乙: { from: 'note', text: '@[材料:甲]' } } }), /循環嵌入/)
})

test('材料：用在判斷時，依賴的階段要在前面、自由名字要由 each 提供', () => {
  const decl = base({
    materials: {
      地點: { from: 'worldbook', match: '@{[p]}' },
      前置: { from: 'stage', stage: 'prep', pick: ['x'] },
    },
    stages: [
      { id: 'early', type: 'fuzzy', judgments: [single({ context: ['前置'] })] },
      { id: 'prep', type: 'program', steps: [{ let: 'x', value: 1 }] },
      { id: 'late', type: 'fuzzy', judgments: [single({ context: ['前置', '地點'], each: { from: '@{[1]}', as: 'p', key: '@{text(p)}' } })] },
    ],
  })
  const errors = errorsOf(decl)
  assert.ok(errors.some(item => item.path === 'stages[0].judgments[0].context[0]' && /還沒跑到/.test(item.message)))
  assert.equal(errors.length, 1, JSON.stringify(errors))
  const noEach = structuredClone(decl)
  delete noEach.stages[2].judgments[0].each
  expectError(noEach, /只有 each 的局部名字/)
  expectError(base({ materials: { 前置: { from: 'stage', stage: 'prep', pick: ['nope'] } }, stages: [{ id: 'prep', type: 'program', steps: [] }] }), /沒有結果「nope」/)
})

test('frontstage：只接受物件、不能放的材料、同一清單重複', () => {
  const materials = { 劇情: { from: 'story' }, 狀態: { from: 'note', text: 'x' }, 前置: { from: 'stage', stage: 'a' } }
  const stages = [{ id: 'a', type: 'program', steps: [] }]
  expectError(base({ materials, stages, frontstage: ['狀態'] }), /不能直接寫陣列/)
  expectError(base({ materials, stages, frontstage: { normal: ['劇情'] } }), /不能放 story/)
  expectError(base({ materials, stages, frontstage: { normal: ['狀態', '狀態'] } }), /出現兩次/)
  expectError(base({ materials, stages, frontstage: { normal: ['input'] } }), /不能放 input/)
  const result = loadDeclaration(base({ materials, stages, frontstage: { normal: ['狀態'], fallback: ['前置'] } }))
  assert.equal(result.ok, true)
  assert.ok(result.warnings.some(item => /永遠空白/.test(item.message)))
  const noFallback = loadDeclaration(base({ materials, stages, frontstage: { normal: ['狀態'] } }), { initvar: { kind: 'json', value: { a: 1 } } })
  assert.ok(noFallback.warnings.some(item => /沒有寫 fallback.*約 7 字/.test(item.message)))
})

test('大綱模板：沒引用 sys.input 警告；可以讀 events', () => {
  const result = loadDeclaration(base({ outline: { template: '@each(events as e)@{e.text}@end' } }))
  assert.equal(result.ok, true)
  assert.ok(result.warnings.some(item => /sys\.input/.test(item.message)))
  const good = loadDeclaration(base({ outline: { template: '@{sys.input}\n@each(events as e)@{e.text}@end' } }))
  assert.equal(good.warnings.length, 0)
  expectError(base({ outline: { template: 'x', foo: 1 } }), /outline 沒有/)
})

test('潤飾與分卷', () => {
  expectOk(base({ polish: { enabled: true, guide: '偏重心理', max: 300, runWhenEmpty: false }, volumes: { breakWhen: '@{mvu.地點 != mvuStart.地點}' } }))
  expectError(base({ polish: { context: ['沒有'] } }), /沒有「沒有」這份材料/)
  expectError(base({ volumes: { breakWhen: '換卷' } }), /是非/)
})

test('const：範圍鍵重疊警告', () => {
  assert.deepEqual(parseRangeKey('2-5'), { low: 2, high: 5 })
  assert.deepEqual(parseRangeKey('10+'), { low: 10, high: Infinity })
  assert.deepEqual(parseRangeKey('-3'), { low: -Infinity, high: 3 })
  assert.equal(parseRangeKey('great'), null)
  const result = loadDeclaration(base({ const: { 表: { '1-5': 'a', '5-8': 'b', '9+': 'c' } } }))
  assert.equal(result.warnings.filter(item => /重疊/.test(item.message)).length, 1)
})

test('沒有 MVU 的卡引用 mvu 是錯誤', () => {
  expectError(base({ volumes: { breakWhen: '@{mvu.a != mvuStart.a}' } }), /沒有 MVU/, { hasMvu: false })
})

test('env：世界書、隱藏屬性、dsh.rules、初始變量', () => {
  const decl = base({ materials: {
    性格: { from: 'worldbook', titles: ['[裁定]阿青·性格', '[裁定]不存在'] },
    標準: { from: 'note', text: '好感 @{mvu.阿青.好感}' },
    狀態: { from: 'mvu', paths: ['mvu.阿青.好感', 'mvu.阿青.沒有'] },
  } })
  const env = {
    worldbook: [{ title: '[裁定]阿青·性格', enabled: true }],
    hiddenPaths: ['阿青.好感'],
    hasDshRules: true,
    initvar: { kind: 'json', value: { 阿青: { 好感: 50 } } },
  }
  const result = loadDeclaration(decl, env)
  assert.equal(result.ok, true, JSON.stringify(result.errors))
  const text = result.warnings.map(item => item.message).join('\n')
  assert.match(text, /找不到「\[裁定\]不存在」/)
  assert.match(text, /是啟用的/)
  assert.match(text, /隱藏數值 阿青\.好感/)
  assert.match(text, /dsh\.rules/)
  assert.match(text, /找不到「mvu\.阿青\.沒有」/)
  const yaml = loadDeclaration(decl, { initvar: { kind: 'unparsed' } })
  assert.equal(yaml.notices.length, 1)
})

test('readInitvar：讀法和宿主一致（開場白優先、每條 [initvar] 合併、程式碼框、YAML）', () => {
  assert.deepEqual(readInitvar({ first_mes: '開場<initvar>{"a":1}</initvar>' }), { kind: 'json', value: { a: 1 } })
  assert.deepEqual(readInitvar({ first_mes: '沒有', character_book: { entries: [{ comment: '[initvar]初始', content: '{"b":2}' }] } }), { kind: 'json', value: { b: 2 } })
  assert.deepEqual(readInitvar({ first_mes: '<initvar>a: 1</initvar>' }), { kind: 'json', value: { a: 1 } })
  assert.deepEqual(readInitvar({ first_mes: '開場<initvar>\n```yaml\n阿青:\n  信任: 40\n```\n</initvar>', character_book: { entries: [{ comment: '[initvar]', content: '{"b":2}' }] } }), { kind: 'json', value: { 阿青: { 信任: 40 } } })
  const book = (...entries) => ({ first_mes: '', character_book: { entries: entries.map(([comment, content]) => ({ comment, content })) } })
  assert.deepEqual(readInitvar(book(['[initvar]一', '{"a":1,"b":{"x":1}}'], ['[InitVar]二', '<initvar>\nb:\n  y: 2\n</initvar>'], ['說明 [initvar]', 'c: 3'])), { kind: 'json', value: { a: 1, b: { y: 2 } } })
  assert.deepEqual(readInitvar(book(['[initvar]一', 'a: 1'], ['[initvar]二', '<% if (x) { %>b: 1<% } %>'])), { kind: 'unparsed', value: { a: 1 } })
  assert.deepEqual(readInitvar({ first_mes: '<initvar>a: &x 1</initvar>' }), { kind: 'unparsed', value: {} })
  assert.deepEqual(readInitvar({ first_mes: '<initvar>- 1</initvar>' }), { kind: 'unparsed', value: {} })
  assert.equal(readInitvar({}), null)
})

test('activeJudgeEntries 與 declarationError', () => {
  assert.equal(activeJudgeEntries([{ title: '[裁定]甲', enabled: true }, { title: '[裁定]乙', enabled: false }, { title: '丙', enabled: true }]).length, 1)
  const error = declarationError(loadDeclaration(base({ format: 'x' })))
  assert.equal(error.code, 'PJ_RULE_LOAD_FAILED')
  assert.match(error.message, /format/)
})

test('測試卡「森林採集」通過檢查、沒有警告', () => {
  const card = JSON.parse(readFileSync(new URL('../cards/forest-herbs.card.json', import.meta.url), 'utf8')).data
  const worldbook = card.character_book.entries.map(entry => ({ title: entry.comment, enabled: entry.enabled }))
  const result = loadDeclaration(card.extensions['dsh.prejudge'], { hasMvu: true, initvar: readInitvar(card), worldbook })
  assert.deepEqual(result.errors, [])
  assert.deepEqual(result.warnings, [])
})

test('物件值逐層代入：裡面的名字也要核對', () => {
  const steps = value => base({ stages: [{ id: 'a', type: 'program', steps: [
    { for: '@{[1, 2]}', as: 'p', do: [{ change: 'mvu.地點', put: '@{text(p)}', value }] },
  ] }] })
  const ok = loadDeclaration(steps({ 編號: '@{p}', 標籤: ['第 @{sys.turn} 輪'] }))
  assert.deepEqual(ok.errors, [])
  assert.equal(ok.compiled.get('stages[0].steps[0].do[0].value').kind, 'object')
  expectError(steps({ 深: { 更深: '@{nope}' } }), /stages\[0\]\.steps\[0\]\.do\[0\]\.value\.深\.更深.*沒有「nope」/)
  expectError(steps({ 錯: '@{1 +' }), /value\.錯/)
})

test('M2 測試卡：無聲明版沒有聲明；有錯版只錯一個欄位', () => {
  const read = name => JSON.parse(readFileSync(new URL('../cards/' + name, import.meta.url), 'utf8')).data
  assert.equal(read('forest-herbs-plain.card.json').extensions['dsh.prejudge'], undefined)
  const broken = read('forest-herbs-broken.card.json')
  const result = loadDeclaration(broken.extensions['dsh.prejudge'], { hasMvu: true, initvar: readInitvar(broken) })
  assert.deepEqual(result.errors.map(error => error.path), ['stages[0].judgments[0].type'])
})

// ---- settle：路徑歸屬（規格 §1.6）----

function changeStage(steps) {
  return { id: 'go', type: 'program', steps }
}

test('settle：從 change 推出程序管的路徑；put／push 取容器，動態目標取到 @ 之前', () => {
  const result = expectOk(base({
    stages: [changeStage([
      { let: 'who', value: '史萊姆' },
      { change: 'mvu.阿青.信任', add: 1 },
      { change: 'mvu.背包', put: '藥草', value: 1 },
      { change: 'mvu.敵人.@{who}.體力', add: -1 },
      { change: 'mvu.隊伍[0].體力', add: -1 },
    ])],
  }), { hasMvu: true })
  assert.deepEqual(result.ownership.program.map(item => item.join('.')), ['背包', '敵人', '隊伍', '阿青.信任'])
  assert.deepEqual(result.ownership.except, [])
})

test('settle：動態鍵名的三種寫法都推得出歸屬；鍵名只寫了一半時不算進去', () => {
  const owned = change => expectOk(base({ stages: [changeStage([{ let: 'k', value: 'x' }, { change, add: 1 }])] }), { hasMvu: true }).ownership.program.map(item => item.join('.'))
  for (const change of ['mvu.敵人.@{k}.體力', "mvu.敵人['@{k}'].體力", 'mvu.敵人[@{k}].體力', 'mvu.敵人.第@{k}隻.體力', "mvu.敵人['a.@{k}'].體力"]) assert.deepEqual(owned(change), ['敵人'], change)
  assert.deepEqual(owned('mvu.第@{k}章.進度'), [])
  assert.deepEqual(owned('mvu.a.b@if(true).v@else.w@end'), ['a.b'])
  assert.deepEqual(owned('mvu.a.b@if(true)c.v@else.w@end'), ['a'])
})

test('change 的動態目標：@ 前面寫錯時載入就警告（1.x 相容，不擋整張卡）', () => {
  const errorsOf = change => expectOk(base({ stages: [changeStage([{ let: 'k', value: 'x' }, { change, add: 1 }])] }), { hasMvu: true }).warnings.map(item => item.message).join()
  assert.match(errorsOf('mvu.敵人.OP-012.@{k}'), /不是路徑；鍵名有空格或符號時/)
  assert.match(errorsOf('mvu.敵人.舊 鑰匙.@{k}'), /不是路徑；鍵名有空格或符號時/)
  assert.match(errorsOf('敵人.@{k}.x'), /一律從 mvu 開始/)
  for (const change of ['mvu.敵人.OP-0@{k}.x', "mvu.敵人['OP-012'].@{k}", '@{k}', 'mvu.@{k}']) assert.doesNotMatch(errorsOf(change), /改到這裡的那一輪/, change)
  for (const pick of [true, { x: 1 }, 3]) assert.match(loadDeclaration(base({ materials: { m: { from: 'stage', stage: 'go', pick } }, stages: [changeStage([{ let: 'k', value: 'x' }])] })).errors.map(item => item.message).join(), /pick 要是名字清單/)
})

test('settle：目標從最上層就是動態的，提示推算不出歸屬', () => {
  const result = expectOk(base({ stages: [changeStage([{ let: 'p', value: 'mvu.a' }, { change: '@{p}', add: 1 }])] }), { hasMvu: true })
  assert.ok(result.notices.some(item => /推算不出歸屬/.test(item.message)))
  assert.deepEqual(result.ownership.program, [])
})

test('settle：shared、program 合進歸屬；細的為準；作者列的上層蓋過自動推出的', () => {
  const result = expectOk(base({
    stages: [changeStage([{ change: 'mvu.背包', put: 'x', value: 1 }, { change: 'mvu.阿青.信任', add: 1 }])],
    settle: { shared: ['背包.藥水', '阿青'], program: ['時間', '阿青.好感'] },
  }), { hasMvu: true })
  assert.deepEqual(result.ownership.program.map(item => item.join('.')), ['背包', '時間', '阿青.好感'])
  assert.deepEqual(result.ownership.except.map(item => item.join('.')), ['背包.藥水'])
  assert.ok(!result.ownership.program.some(item => item.join('.') === '阿青.信任'))
})

test('settle：寫法錯誤', () => {
  const stages = [changeStage([{ change: 'mvu.阿青.信任', add: 1 }])]
  expectError(base({ stages, settle: ['阿青'] }), /^settle settle 必須是物件/)
  expectError(base({ stages, settle: { owner: [] } }), /settle\.owner settle 只有 shared 和 program/)
  expectError(base({ stages, settle: { shared: '阿青' } }), /shared 要寫成路徑清單/)
  expectError(base({ stages, settle: { shared: ['mvu.阿青.信任'] } }), /不用寫 mvu\. 開頭，直接寫 "阿青\.信任"/)
  expectError(base({ stages, settle: { shared: ['阿青.@{x}'] } }), /不能用 @/)
  expectError(base({ stages, settle: { shared: ['隊伍[0]'] } }), /只能用 \. 接物件的鍵/)
  expectError(base({ stages, settle: { shared: ['阿青'], program: ['阿青'] } }), /同時列在 program 和 shared/)
  expectError(base({ settle: { shared: ['阿青'] } }), /沒有 MVU，不能寫 settle/, { hasMvu: false })
})

test('settle：警告初始變量裡沒有的路徑、沒有 change 會改到的 shared', () => {
  const initvar = { kind: 'json', value: { 阿青: { 信任: 1 } } }
  const result = expectOk(base({
    stages: [changeStage([{ change: 'mvu.阿青.信任', add: 1 }])],
    settle: { shared: ['阿青.信任', '天氣'], program: ['時間'] },
  }), { hasMvu: true, initvar })
  const messages = result.warnings.map(item => item.message)
  assert.ok(messages.some(text => /初始變量裡找不到「天氣」/.test(text)))
  assert.ok(messages.some(text => /初始變量裡找不到「時間」/.test(text)))
  assert.ok(messages.some(text => /「天氣」沒有 change 會改到/.test(text)))
  assert.ok(!messages.some(text => /「阿青\.信任」沒有 change/.test(text)))
})

test('試算：change、公式、@{…} 裡寫死的路徑找不到就提醒；可新增的容器底下不提醒', () => {
  const initvar = { kind: 'json', value: { 主角: { 體力: 5, 錢: null }, 背包: { $meta: { extensible: true }, 小刀: { 耐久: 1 } }, 清單: ['$__META_EXTENSIBLE__$'], '3號門': { 開: false } } }
  const load = steps => loadDeclaration({ format: 'dsh-prejudge', version: 1, stages: [{ id: 'go', type: 'program', steps }] }, { hasMvu: true, initvar })
    .warnings.filter(item => /初始變量裡找不到/.test(item.message)).map(item => item.path + '：' + item.message)
  assert.deepEqual(load([
    { change: 'mvu.主角.體刀', add: 1 },
    { let: 'a', value: '@{mvu.主角.體刀 + mvuStart.主角.體立 + mvu.主角.體刀}' },
    { event: '門：@{mvu.4號門.開}' },
  ]), [
    'stages[0].steps[0].change：初始變量裡找不到「mvu.主角.體刀」',
    'stages[0].steps[1].value：初始變量裡找不到「mvu.主角.體刀」',
    'stages[0].steps[1].value：初始變量裡找不到「mvuStart.主角.體立」',
    "stages[0].steps[2].event：初始變量裡找不到「mvu.4號門.開」",
  ])
  assert.deepEqual(load([
    { change: 'mvu.3號門.開', set: true },
    { change: 'mvu.背包.藥草.數量', set: 1 },
    { event: '@{mvu.背包.小刀.附魔}@{mvu.清單[0].名稱}@{mvu.主角.錢.金幣}@{mvu.主角.體力}' },
  ]), [])
})

test('push、put、remove 的目標沒有標可擴展：載入時提醒；看不準的不提醒（待修 17）', () => {
  const initvar = { kind: 'json', value: { 敵人: [{ 血: 1 }], 夥伴: ['$__META_EXTENSIBLE__$'], 背包: { $meta: { extensible: true }, 刀: { 耐久: 1 } }, 老周: { 錢: 1 }, 空: null } }
  const load = (steps, value = initvar) => loadDeclaration({ format: 'dsh-prejudge', version: 1, stages: [{ id: 'go', type: 'program', steps }] }, { hasMvu: true, initvar: value })
  const bad = [
    { change: 'mvu.敵人', push: { 血: 2 } },
    { change: 'mvu.老周', put: '信任', value: 1 },
    { change: 'mvu.老周.錢', remove: true },
    { change: 'mvu.背包.刀', put: '附魔', value: 1 },
  ]
  const result = load(bad)
  assert.equal(result.ok, true)
  const hits = list => list.warnings.filter(item => /沒有標可擴展/.test(item.message)).map(item => item.path)
  assert.deepEqual(hits(result), [0, 1, 2, 3].map(index => 'stages[0].steps[' + index + '].change'))
  assert.deepEqual(hits(load([
    { change: 'mvu.夥伴', push: 1 },
    { change: 'mvu.背包', put: '繩', value: 1 },
    { change: 'mvu.背包.刀', remove: true },
    { change: 'mvu.老周', put: '錢', value: 2 },
    { change: 'mvu.老周', put: '@{sys.input}', value: 2 },
    { change: 'mvu.@{sys.input}', push: 2 },
    { change: 'mvu.空', push: 2 },
    { change: 'mvu.老周.錢', add: 2 },
  ])), [])
  assert.deepEqual(hits(load(bad, { kind: 'unparsed', value: initvar.value })), [])
})

test('可擴展的提醒：別的步驟可能換掉那個容器、清單位置會變的都不提醒；鍵名寫數字也查', () => {
  const initvar = { kind: 'json', value: { 背包: { $meta: { extensible: true }, 刀: { 耐久: 1 } }, 老周: { 錢: 1 }, 敵人: [{ 血: 1 }], 列: ['$__META_EXTENSIBLE__$', { 血: 1 }] } }
  const hits = steps => loadDeclaration({ format: 'dsh-prejudge', version: 1, stages: [{ id: 'go', type: 'program', steps }] }, { hasMvu: true, initvar })
    .warnings.filter(item => /沒有標可擴展/.test(item.message)).length
  assert.equal(hits([{ change: 'mvu.背包', put: '刀', value: { 附魔: 0 } }, { change: 'mvu.背包.刀', put: '附魔', value: 1 }]), 0)
  assert.equal(hits([{ change: 'mvu.老周', set: { 信任: 0 } }, { change: 'mvu.老周', put: '信任', value: 1 }]), 0)
  assert.equal(hits([{ change: 'mvu.@{sys.input}', set: 1 }, { change: 'mvu.老周', put: '信任', value: 1 }]), 0)
  assert.equal(hits([{ change: 'mvu.老周@if(false).錢@end', set: { 信任: 0 } }, { change: 'mvu.老周', put: '信任', value: 1 }]), 0)
  assert.equal(hits([{ change: 'mvu.老周.錢', set: 3 }, { change: 'mvu.老周', put: '信任', value: 1 }]), 1)
  assert.equal(hits([{ change: 'mvu.列[0]', put: '附魔', value: 1 }]), 0)
  assert.equal(hits([{ change: 'mvu.敵人[0]', put: '附魔', value: 1 }]), 1)
  assert.equal(hits([{ change: 'mvu.老周', put: 5, value: 1 }]), 1)
})
