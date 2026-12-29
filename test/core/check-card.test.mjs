// 整張卡的檢查（check-card.mjs、docs/卡片作者指南.md §7）。

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { loadDeclaration, programPathsIn } from '../../lib/core/declaration.js'
import { checkCard, compareCards, compareShape, describeCard, unwrapCard } from '../../lib/core/check-card.js'

const load = name => JSON.parse(readFileSync(new URL('../cards/' + name + '.card.json', import.meta.url), 'utf8'))
const messages = list => list.map(item => item.path + '：' + item.message).join('\n')
/** 以主測試卡為底，改一處。 */
function changed(edit) {
  const card = load('forest-herbs')
  edit(card.data)
  return card
}

test('測試卡：正常的 0 個錯誤，故意寫錯的抓得到', () => {
  for (const name of ['forest-herbs', 'forest-herbs-plain', 'forest-herbs-polish', 'forest-herbs-yaml', 'forest-herbs-hidden-status']) assert.deepEqual(checkCard(load(name)).errors, [], name)
  assert.match(messages(checkCard(load('forest-herbs-broken')).errors), /dsh\.prejudge\.stages\[0\]\.judgments\[0\]\.type/)
  assert.match(messages(checkCard(load('forest-herbs-plain')).warnings), /會走直通/)
})

test('外殼：工作區檔、標準卡、沒有 data 的舊卡；認不出就報錯', () => {
  const card = load('forest-herbs')
  const workspace = { kind: 'dsh-tavern-character-workspace', version: 1, raw: card, meta: { id: 'card-1' } }
  assert.equal(unwrapCard(workspace).id, 'card-1')
  assert.deepEqual(checkCard(workspace).errors, [])
  assert.equal(unwrapCard({ name: '舊卡' }).shell, 'v1')
  assert.equal(checkCard({ foo: 1 }).ok, false)
  assert.equal(checkCard(null).ok, false)
})

test('[裁定] 條目：啟用、含 EJS、模板寫錯都是錯誤；沒人用到是提醒', () => {
  const judge = (data, edit) => edit(data.character_book.entries.find(entry => entry.comment.startsWith('[裁定]')))
  assert.match(messages(checkCard(changed(data => judge(data, entry => { entry.enabled = true }))).errors), /是啟用的/)
  assert.match(messages(checkCard(changed(data => judge(data, entry => { entry.content = '<% if (1) { %>' }))).errors), /含 EJS/)
  assert.match(messages(checkCard(changed(data => judge(data, entry => { entry.content = '@{mvu.}' }))).errors), /@ 模板有錯/)
  const unused = changed(data => {
    data.extensions['dsh.prejudge'] = { format: 'dsh-prejudge', version: 1, materials: { a: { from: 'worldbook', titles: ['[裁定]沒有這條'] } }, stages: [] }
  })
  assert.match(messages(checkCard(unused).warnings), /沒有任何材料用到/)
  assert.match(messages(checkCard(unused).warnings), /世界書裡找不到「\[裁定\]沒有這條」/)
})

test('變量：路徑打錯、開場白結構不一致、讀不懂', () => {
  const wrongPath = checkCard(changed(data => { data.first_mes = data.first_mes.replace('"信任":40', '"信賴":40') }))
  assert.match(messages(wrongPath.warnings), /初始變量裡找不到/)
  const second = checkCard(changed(data => { data.alternate_greetings = [data.first_mes.replace('"時間":"清晨",', '').replace('"攻擊":2', '"攻擊":"2"'), '沒有變量的開場'] }))
  assert.match(messages(second.warnings), /alternate_greetings\[0\]：.*少了「時間」/)
  assert.match(messages(second.warnings), /alternate_greetings\[0\]：.*型別不同：「主角\.攻擊」/)
  assert.match(messages(second.warnings), /alternate_greetings\[1\]：沒有 <initvar>/)
  assert.match(messages(checkCard(changed(data => { data.first_mes = '早。<initvar><% x %></initvar>' })).errors), /初始變量讀不懂/)
  assert.deepEqual(compareShape({ a: { $meta: { extensible: true }, x: 1 } }, { a: { y: 2 } }), [])
})

test('寫作模型拿不到的東西：dsh.rules、工具、變量更新格式、沒有關鍵詞的條目、漏放 recalled', () => {
  const result = checkCard(changed(data => {
    data.extensions['dsh.rules'] = { format: 'dsh-rules' }
    data.system_prompt = '先用 query_lorebook 查資料，最後輸出 <UpdateVariable>'
    data.character_book.entries.push({ comment: '地點·山洞', content: '很暗。', keys: [], enabled: true }, { comment: '地點·村子', content: '很小。', keys: ['村子'], enabled: true })
    data.extensions['dsh.prejudge'].frontstage = { normal: [], fallback: [] }
  }))
  const text = messages(result.warnings)
  for (const expected of [/dsh\.rules 在本插件下不會執行/, /不能用工具/, /輸出變量更新/, /「地點·山洞」沒勾常駐也沒有關鍵詞/, /沒有放 recalled/]) assert.match(text, expected)
  assert.ok(!describeCard(result).includes('很暗'), '報告不引用內容')
})

test('舊寫法和面板：狀態塊、機率、缺面板正則', () => {
  const result = checkCard(changed(data => {
    data.system_prompt = '每次最後輸出 <status>{"好感":數字}</status>。有 30% 機率下雨。'
    data.first_mes += '\n<mvu-status/>'
    data.alternate_greetings = [data.first_mes.replace('<mvu-status/>', '')]
    data.extensions.regex_scripts = [{ findRegex: '/<mvu-status\\s*\\/>/g', promptOnly: true }]
  }))
  const text = messages(result.warnings)
  for (const expected of [/要求正文輸出標籤/, /有機率或擲骰/, /沒有顯示面板的正則/, /alternate_greetings\[0\]：沒有 <mvu-status\/>/]) assert.match(text, expected)
  assert.doesNotMatch(text, /從模型歷史移除/)
})

test('另外綁的世界書檔也算進來（ST 匯出格式）', () => {
  const card = changed(data => { data.character_book.entries = data.character_book.entries.filter(entry => !entry.comment.startsWith('[裁定]')) })
  assert.match(messages(checkCard(card).warnings), /世界書裡找不到/)
  const original = load('forest-herbs').data.character_book.entries.filter(entry => entry.comment.startsWith('[裁定]'))
  const book = { entries: Object.fromEntries(original.map((entry, index) => [index, { comment: entry.comment, key: entry.keys, content: entry.content, disable: true }])) }
  assert.doesNotMatch(messages(checkCard(card, { books: [book] }).warnings), /世界書裡找不到/)
})

test('和舊卡比：列出少掉、改過的名稱，副本沒換 id 會提醒', () => {
  const wrap = card => ({ raw: card, meta: { id: 'same' } })
  const after = changed(data => { data.character_book.entries.shift(); data.scenario = '改過'; data.character_book.entries[0].content += '。' })
  const diff = compareCards(wrap(load('forest-herbs')), wrap(after))
  assert.equal(diff.sameId, true)
  assert.deepEqual(diff.fields, ['scenario'])
  assert.deepEqual(diff.entriesRemoved, ['森林概況'])
  assert.equal(diff.entriesChanged.length, 1)
})

test('同一個變量由 change 和 [mvu_update] 同時管：提醒；shared、停用的條目、別的變量不提醒', () => {
  const card = (content, edit = () => {}) => changed(data => {
    data.character_book.entries.push({ comment: '[mvu_update]狀態更新規則', content, enabled: true, constant: true, keys: [] })
    data.extensions['dsh.prejudge'].stages.push({ id: 'extra', type: 'program', steps: [{ change: 'mvu.阿青.信任', add: 1 }] })
    edit(data)
  })
  const hit = item => /寫了 .*「阿青\.信任」.* 的更新規則/.test(messages(checkCard(item).warnings))
  for (const text of ['- 阿青.信任：聊得來 +1', '/阿青/信任 用 delta', "阿青['信任'] 改 1", '阿青:\n  心情: 照正文\n  信任: 聊得來 +1', '- 阿青：\n  - 信任：+1']) assert.ok(hit(card(text)), text)
  for (const text of ['阿青很信任主角。', '阿青:\n  心情: 照正文\n守衛:\n  信任: +1', '阿青.信任度：+1', '小阿青.信任：+1']) assert.ok(!hit(card(text)), text)
  assert.ok(!hit(card('阿青.信任：+1', data => { data.extensions['dsh.prejudge'].settle = { shared: ['阿青.信任'] } })))
  assert.ok(!hit(card('阿青.信任：+1', data => { data.character_book.entries.at(-1).enabled = false })))
})

test('[mvu_update] 的寫法：從最上層認起，不把別的變量當成同一個', () => {
  const root = { 體力: 1, 阿青: { 信任: 1, 體力: 1 }, 敵人: {}, 隊員: {}, 背包: {} }
  const found = (text, paths, except = []) => programPathsIn(text, { program: paths.map(path => path.split('.')), except: except.map(path => path.split('.')), shared: except.map(path => path.split('.')) }, root).length > 0
  for (const text of ['"path": "/體力", "value": -1', '- op: replace\n  path: /體力', "_.set('體力', 1, 2)", 'stat_data.體力 依傷勢', '- **體力**：受傷 -1', '變量更新規則:\n  體力:\n    check: 受傷']) assert.ok(found(text, ['體力']), text)
  for (const text of ['阿青:\n  體力: 受傷 -1', '"path": "/阿青/體力/當前"', '體力很重要', '最大體力：9', '`體力` 看情況']) assert.ok(!found(text, ['體力']), text)
  for (const text of ['- **阿青**：\n  - **信任**：+1', '1. 阿青：\n   - 信任：+1', '規則:\n  阿青.信任: +1', '"/stat_data/阿青/信任"', "stat_data['阿青']['信任']"]) assert.ok(found(text, ['阿青.信任']), text)
  for (const text of ['敵人:\n  阿青:\n    信任: +1', '/敵人/阿青/信任: +1', '敵人.阿青.信任: +1', "敵人['阿青'].信任"]) assert.ok(!found(text, ['阿青.信任']), text)
  for (const text of ['隊員.阿青.心情：照正文', '隊員:\n  阿青:\n    心情: 照正文', '/隊員/阿青/心情']) {
    assert.ok(!found(text, ['隊員'], ['隊員.阿青']), text)
    assert.ok(found(text, ['隊員'], ['隊員.小紅']), text)
  }
  for (const text of ["隊員.阿青['心情']: 照正文", "隊員:\n  阿青['心情']：照正文", '隊員:\n  阿青/心情: 照正文', '隊員.阿青（心情）：照正文']) assert.ok(!found(text, ['隊員'], ['隊員.阿青']), text)
  for (const text of ['- 阿青\n  - 體力：受傷 -1', '## 阿青\n- 體力：受傷 -1', '# 規則\n## 阿青\n體力：受傷 -1']) assert.ok(!found(text, ['體力']) && found(text, ['阿青.體力']), text)
  assert.ok(found('## 體力\n受傷就扣', ['體力']))
  const began = Date.now()
  found('-'.repeat(4000) + ' '.repeat(4000) + 'x\n' + '阿青 '.repeat(20000), ['阿青.信任', '體力'])
  assert.ok(Date.now() - began < 1000)
})

test('沒用到的 const：提醒；[裁定] 條目、查表、const[…] 用到的不提醒', () => {
  const unused = edit => messages(checkCard(changed(data => { data.extensions['dsh.prejudge'].const.多的 = 5; edit(data) })).warnings).includes('沒有任何地方用到「多的」')
  assert.ok(unused(() => {}))
  assert.ok(!unused(data => { data.character_book.entries.find(entry => entry.comment.startsWith('[裁定]')).content += '@{const.多的}' }))
  const step = value => data => data.extensions['dsh.prejudge'].stages.push({ id: 'extra', type: 'program', steps: [value] })
  assert.ok(!unused(step({ let: 'x', value: { a: '@{const.多的}' } })))
  assert.ok(!unused(step({ let: 'x', value: "@{const[sys.input]}" })))
  const load = env => loadDeclaration({ format: 'dsh-prejudge', version: 1, const: { X: 5 }, materials: { n: { from: 'worldbook', match: '@{sys.input}' } }, stages: [] }, env).warnings.some(item => item.path === 'const.X')
  assert.ok(load({ entries: [] }))
  assert.ok(!load({ entries: [], entriesPartial: true })) // 遊戲中只看得到卡內世界書，可能是外掛的條目在用
})

test('有 <initvar> 但沒有世界書：報錯；另外綁了世界書、沒有 MVU 的不報', () => {
  const hit = (card, options) => messages(checkCard(card, options).errors).includes('沒有世界書')
  const none = changed(data => { delete data.character_book })
  assert.ok(hit(none))
  assert.ok(hit(changed(data => { data.character_book.entries = [] })))
  assert.ok(!hit(none, { books: [{ entries: [{ comment: '概況', content: '森林' }] }] }))
  assert.ok(!hit(changed(data => { delete data.character_book; data.first_mes = '早安。' })))
  assert.deepEqual(checkCard(load('training-ground')).errors, [])
})

test('指令：結束碼 0／1／2', () => {
  const run = (...args) => spawnSync(process.execPath, ['check-card.mjs', ...args], { cwd: fileURLToPath(new URL('../../', import.meta.url)), encoding: 'utf8' })
  assert.equal(run('test/cards/forest-herbs.card.json').status, 0)
  assert.equal(run('test/cards/forest-herbs-broken.card.json').status, 1)
  assert.equal(run('沒有這個檔案.json').status, 2)
  assert.equal(run().status, 2)
  assert.match(run('test/cards/forest-herbs.card.json', '--old', 'test/cards/forest-herbs-plain.card.json').stdout, /和舊卡比/)
})
