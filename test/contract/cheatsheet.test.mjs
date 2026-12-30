// docs/速查表.md：每段寫法都通過載入檢查，步驟、公式、材料實際跑一次；錯誤寫法真的出錯；步驟、題型、材料、函數沒有漏列。

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runRuling } from '../../lib/app/ruling.js'
import { COMMON_MATERIAL_KEYS, JUDGMENT_KEYS, JUDGMENT_TYPES, NEEDS, SOURCES, STEP_TYPES, TONES, TOP_KEYS, loadDeclaration, readInitvar } from '../../lib/core/declaration.js'
import { FUNCTION_NAMES, META_EXTENSIBLE, RESERVED_ROOTS } from '../../lib/core/formula.js'
import { buildMvuRules } from '../../lib/core/mvu-rules.js'
import { mergeSettings } from '../../lib/core/settings.js'
import { skillReferences } from '../../build.mjs'
import { createFakeHost } from '../fakes/host.js'

const text = name => readFileSync(new URL('../../' + name, import.meta.url), 'utf8').replace(/\r\n/g, '\n')
const SHEET = text('docs/速查表.md')
const SECTIONS = SHEET.split(/^## /m).slice(1)
const section = no => SECTIONS.find(part => part.startsWith(no + '. '))
// 表格的每一列：[[第一格的程式碼…], [第二格的…], …]，和原文
const rows = no => section(no).split('\n').filter(line => line.startsWith('| ') && !line.startsWith('| ---')).map(line => {
  const cells = line.slice(2, -2).split(' | ')
  return { cells, codes: cells.map(cell => [...cell.matchAll(/`([^`]+)`/g)].map(match => match[1])) }
})
const jsonIn = no => rows(no).flatMap(row => row.codes.flat().filter(code => code.startsWith('{')).map(code => JSON.parse(code)))
const [RULES, STAT] = [...section(1).matchAll(/```json\n([\s\S]*?)\n```/g)].map(match => JSON.parse(match[1]))
const WORLDBOOK = [{ title: '[裁定]老周', keys: ['渡口'], enabled: false, constant: false, content: '老周嘴硬心軟。' }]
const JUDGMENTS = jsonIn(3)
const STEPS = jsonIn(4)
const MATERIALS = Object.fromEntries(jsonIn(5).map((item, index) => ['材料' + index, item]))
const PATHS = section(6).slice(section(6).indexOf('| 路徑 |')).split('\n').map(line => /^\| `([^`]+)` \| `([^`]+)` \|$/.exec(line)).filter(Boolean).map(match => [match[1], match[2]])
const TEMPLATES = section(6).slice(0, section(6).indexOf('| 路徑 |')).split('\n').map(line => /^\| `([^`]+)` \| `([^`]+)` \|$/.exec(line)).filter(Boolean).map(match => [match[1], match[2]])
const FORMULAS = [...section(7).matchAll(/`([^`]+)` → `([^`]+)`/g)].map(match => [match[1], match[2]])

function rulesWith({ judgments = [], steps = [], materials = {}, context } = {}) {
  const rules = structuredClone(RULES)
  Object.assign(rules.materials, materials)
  rules.stages[0].judgments.push(...judgments)
  if (context) rules.stages.push({ id: 'look', type: 'fuzzy', judgments: [{ id: 'q', ask: '看完了嗎？', type: 'fill', context, default: '' }] })
  if (steps.length) rules.stages.push({ id: 'try', type: 'program', steps })
  return rules
}
const cardOf = (rules, stat = STAT) => ({ name: '老周', description: '賣茶的。', first_mes: '<initvar>' + JSON.stringify(stat) + '</initvar>', extensions: { 'dsh.prejudge': rules } })
const load = rules => loadDeclaration(rules, { hasMvu: true, initvar: readInitvar(cardOf(rules)), worldbook: WORLDBOOK })

async function run(rules, answers = {}, { forcedRoll, stat = STAT } = {}) {
  const card = cardOf(rules, stat)
  const asked = []
  const loaded = load(rules)
  assert.deepEqual(loaded.errors, [])
  const model = { provider: 'p', model: 'm' }
  const host = createFakeHost({ games: { g: { cardId: 'c', card, turnState: { turn: 2 }, foregroundModel: model, backgroundModel: model, preset: null, playMaterial: { worldbookEntries: WORLDBOOK }, data: null } } })
  const working = structuredClone(stat)
  const out = await runRuling({
    host, gameId: 'g', turn: 2, rawInput: '走', inputText: '走', loaded, settings: mergeSettings({}).value, working, start: structuredClone(stat), rules: buildMvuRules(readInitvar(card)),
    sources: { input: '走', history: [], worldbook: WORLDBOOK, card, recalled: '', sections: [], sectionAllowed: () => true },
    answerFuzzy: ({ stage, questions }) => { asked.push(...questions); return answers[stage.id] || answers[stage] || {} },
    ...(forcedRoll ? { forcedRoll } : {}),
  })
  return { ...out, working, asked }
}
const normal = out => assert.equal(out.kind, 'normal', out.error && out.error.message)
const literal = source => JSON.parse(source.replace(/'/g, '"'))

test('不超過 200 行；提到的章節在規格裡都有', () => {
  assert.ok(SHEET.trimEnd().split('\n').length <= 200, String(SHEET.trimEnd().split('\n').length))
  const headings = new Set([...text('docs/聲明規格.md').matchAll(/^#{2,3} (\d+(?:\.\d+)?)/gm)].map(match => match[1]))
  const used = [...SHEET.matchAll(/§(\d+(?:\.\d+)?)/g)].map(match => match[1])
  assert.ok(used.length > 20)
  assert.deepEqual(used.filter(no => !headings.has(no)), [])
})

test('完整的聲明沒有錯誤，只有文中說明的提醒；照著跑得出結果', async () => {
  const { errors, warnings } = load(RULES)
  assert.deepEqual(errors, [])
  assert.deepEqual(warnings.map(item => item.path), ['settle.shared', 'const.天氣表', 'const.反應表'])  // 文中說明了是給後面用的
  const out = await run(RULES, { act: { kind: 'buy' } })
  normal(out)
  assert.equal(out.working.主角.銅板, 90)
  assert.deepEqual(out.events.map(event => event.text), ['老周收下 10 枚銅板'])
})

test('沒有漏列：頂層欄位、題型、步驟、材料、函數和它們的欄位', () => {
  const missing = (wanted, found) => wanted.filter(name => !found.has(name))
  assert.deepEqual(missing(TOP_KEYS, new Set(rows(1).flatMap(row => row.codes[0]))), [])
  assert.deepEqual(missing(JUDGMENT_TYPES, new Set(JUDGMENTS.map(item => item.type))), [])
  for (const type of JUDGMENT_TYPES) assert.deepEqual(missing(JUDGMENT_KEYS[type], new Set(JUDGMENTS.filter(item => item.type === type).flatMap(Object.keys))), [], type)
  assert.deepEqual(missing(JUDGMENT_KEYS.common, new Set([...RULES.stages[0].judgments, ...JUDGMENTS].flatMap(Object.keys))), [])
  // 每個步驟都要有自己的一列，欄位只算自己那幾列的；break、continue 只能放在迴圈裡，寫在說明欄
  for (const [type, { req, opt }] of Object.entries(STEP_TYPES)) {
    if (['break', 'continue'].includes(type)) { assert.ok(rows(4).some(row => row.codes[2] && row.codes[2].includes(type)), type); continue }
    const own = rows(4).filter(row => row.codes[0].includes(type)).map(row => JSON.parse(row.codes[1][0]))
    assert.ok(own.length, type)
    assert.deepEqual(missing([...req, ...opt], new Set(own.flatMap(Object.keys))), [], type)
  }
  const picks = STEPS.filter(step => step.pick)
  assert.ok(picks.some(step => !step.from.startsWith('@') && !step.count) && picks.some(step => step.from.startsWith('@')) && picks.some(step => step.count))
  for (const [from, { params }] of Object.entries(SOURCES)) {
    assert.ok(rows(5).some(row => row.codes[0].includes(from)), from)
    if (from !== 'growth') assert.deepEqual(missing(Object.keys(params), new Set(Object.values(MATERIALS).filter(item => item.from === from).flatMap(Object.keys))), [], from)
  }
  assert.deepEqual(missing(COMMON_MATERIAL_KEYS, new Set(Object.values(MATERIALS).flatMap(Object.keys))), [])
  const called = new Set(FORMULAS.map(([source]) => /^(\w+)\(/.exec(source)[1]))
  assert.deepEqual(missing(FUNCTION_NAMES, called), [])
})

test('每一題、每份材料單獨放進去都沒有錯誤', () => {
  for (const judgment of JUDGMENTS) assert.deepEqual(load(rulesWith({ judgments: [judgment] })).errors, [], judgment.id)
  for (const [name, material] of Object.entries(MATERIALS)) assert.deepEqual(load(rulesWith({ materials: { [name]: material }, context: [name] })).errors, [], material.from)
})

test('判斷、步驟、材料整份跑一輪：每一支都跑到，結果和寫的一樣', async () => {
  const rules = rulesWith({ judgments: JUDGMENTS, steps: STEPS, materials: MATERIALS, context: Object.keys(MATERIALS) })
  rules.outline = { template: '@{sys.input}\n' + Object.keys(MATERIALS).map(name => '〔' + name + '〕@[材料:' + name + ']').join('\n') }
  const texts = new Set()
  for (const die of [1, 3, 4, 6, 8, null]) {
    const out = await run(rules, { act: { kind: 'fight' } }, { forcedRoll: () => die })
    normal(out)
    out.events.forEach(event => texts.add(event.text))
    if (die === 3) assert.ok(out.events.some(event => event.text === '對方拔刀'))
    if (die === 8) assert.ok(out.events.some(event => event.text === '對方讓開路'))
    assert.ok(out.events.some(event => event.text === '1. 狼逼近') && out.events.some(event => event.text === '2. 熊逼近'))
    assert.ok(out.events.some(event => event.text === '第 2 聲鐘響' && event.group === '鐘聲'))
    assert.equal(out.working.老周.心情, '高興')
    assert.equal(out.working.老周.好感, 55)
    assert.deepEqual(out.working.背包, { $meta: { extensible: true }, 藥水: { 數量: 4 }, 鐵劍: { 數量: 2 } })
    assert.ok(out.working.敵人.some(item => item.名稱 === '蛇'))
    assert.ok(JSON.stringify(out.asked).includes('藥水（剩 2 個）'))
    assert.ok(out.asked.some(question => JSON.stringify(question).includes('狼會逃走嗎')))
    const sheet = no => out.outline.split('〔材料' + no + '〕')[1].split('〔材料')[0]
    const at = from => sheet(Object.values(MATERIALS).findIndex(item => item.from === from))
    assert.ok(/狼/.test(at('mvu')) && /熊/.test(at('mvu')))
    assert.match(at('note'), /還不熟/)
    assert.match(at('worldbook'), /老周嘴硬心軟/)
    assert.match(at('card'), /賣茶的/)
    assert.match(at('stage'), /kind：fight/)
  }
  assert.ok(texts.has('主角揮空了'))
  // continue 跳過血是 0 的
  const stat = structuredClone(STAT); stat.敵人[0].血 = 0
  const out = await run(rules, { act: { kind: 'fight' } }, { stat })
  normal(out)
  assert.ok(!out.events.some(event => event.text.includes('狼逼近')) && out.events.some(event => event.text === '2. 熊逼近'))
})

test('說明裡的寫法：強度、檔位、根名、可擴展標記、行內公式和骰式', async () => {
  const listed = (no, start) => [...section(no).split(start)[1].split(/[。|\n]/)[0].matchAll(/`([^`]+)`/g)].map(match => match[1])
  assert.deepEqual(listed(4, '`need`：'), NEEDS)
  assert.deepEqual(listed(4, '\n`tone`：'), TONES)
  const roots = section(6).split('其他開頭：')[1]
  for (const root of RESERVED_ROOTS) if (root !== 'mvu') assert.ok(roots.includes('`' + root) , root)
  assert.ok([...roots.matchAll(/`(\w+)/g)].every(match => RESERVED_ROOTS.includes(match[1])))
  assert.ok(section(4).includes('`"$meta": { "extensible": true }`') && section(4).includes('`"' + META_EXTENSIBLE + '"`'))
  // 第 2～4 節文字裡的公式、骰式、檢定結果，實際載入並跑一次
  const prose = [2, 3, 4].flatMap(no => section(no).split('\n').map(line => line.replace(/`\{ [^`]*`/g, '')))
  const codes = prose.flatMap(line => [...line.matchAll(/`([^`]+)`/g)].map(match => match[1]))
  const formulas = codes.filter(code => /^@\{[^…]*\}$/.test(code) || /^why\(/.test(code) || /^命中\./.test(code)).map(code => code.startsWith('@') ? code : '@{' + code + '}')
  const dice = codes.filter(code => /^\d+d\d+/.test(code))
  assert.ok(formulas.length >= 7 && dice.length === 2, JSON.stringify([formulas, dice]))
  const out = await run(rulesWith({ judgments: JUDGMENTS, steps: [
    STEPS.find(step => step.let === '加值'), STEPS.find(step => step.check === '命中'),
    ...formulas.map((value, index) => ({ let: 'f' + index, value })), ...dice.map((source, index) => ({ roll: 'd' + index, dice: source })),
  ] }), { act: { kind: 'buy' } })
  normal(out)
  const result = source => { const index = formulas.indexOf(source); assert.ok(index >= 0, source); return out.stages.try.results['f' + index] }
  assert.equal(result("@{prev.act.kind ?? 'other'}"), 'other')
  assert.equal(result("@{act.aim['狼']}"), 'no')
  assert.equal(result('@{act.kind}'), 'buy')
  assert.equal(typeof result('@{命中.ok}'), 'boolean')
  assert.equal(typeof result('@{命中.margin}'), 'number')
  assert.ok(TONES.includes(result('@{命中.tone}')))
})

test('@ 寫法、路徑、函數的結果和表上寫的一樣', async () => {
  assert.ok(TEMPLATES.length >= 5 && PATHS.length >= 6 && FORMULAS.length >= FUNCTION_NAMES.length)
  const values = [...PATHS, ...FORMULAS]
  const rules = rulesWith({ steps: values.map(([source], index) => ({ let: 'v' + index, value: '@{' + source + '}' })) })
  rules.outline = { template: '@{sys.input}\n' + TEMPLATES.map(([source]) => source).join('\n') }
  const out = await run(rules)
  normal(out)
  values.forEach(([source, want], index) => assert.deepEqual(out.stages.try.results['v' + index], literal(want), source))
  assert.equal(out.outline.trim(), ['走', ...TEMPLATES.map(([, want]) => want)].join('\n'))
})

test('說明裡的做法：編號的 each、分支裡的檢定、動態路徑的歸屬', async () => {
  const aim = structuredClone(JUDGMENTS.find(item => item.id === 'aim'))
  const key = JSON.parse('"' + /把 `key` 寫成 `([^`]+)`/.exec(section(3))[1] + '"')
  const read = /所以要寫 `([^`]+)`/.exec(section(3))[1]
  const plain = /在 `for` 裡是 `([^`]+)`/.exec(section(3))[1]
  const loop = source => ({ for: '@{mvu.敵人}', as: 'e', index: 'i', do: [{ event: '@{e.名稱}@{' + source + '}' }] })
  const texts = out => { normal(out); return out.events.map(event => event.text) }
  const stat = structuredClone(STAT); stat.敵人[1].名稱 = '狼'
  assert.deepEqual(texts(await run(rulesWith({ judgments: [aim], steps: [loop(plain)] }))), ['狼no', '熊no'])
  assert.deepEqual(texts(await run(rulesWith({ judgments: [aim], steps: [loop(plain)] }), {}, { stat })), ['狼', '狼'])
  assert.deepEqual(texts(await run(rulesWith({ judgments: [{ ...aim, each: { ...aim.each, key } }], steps: [loop(read)] }), {}, { stat })), ['狼no', '狼no'])
  assert.deepEqual(texts(await run(rulesWith({ judgments: [{ ...aim, each: { ...aim.each, key } }], steps: [loop("act.aim['狼0']"), loop("act.aim['熊1']")] }))), ['狼no', '熊no', '狼no', '熊no'])

  const check = { check: '命中', dice: '1d20', dc: 1 }
  const branch = (go, first, last) => rulesWith({ steps: [{ let: first, value: null }, { if: '@{' + go + '}', then: [check, ...last] }, { event: '檔位@{' + first + '}' }] })
  const save = [{ let: '結果', value: '@{命中.tone}' }]
  assert.match(texts(await run(branch(true, '結果', save)))[0], /檔位(great|good|mixed)/)
  assert.deepEqual(texts(await run(branch(false, '結果', save))), ['檔位'])
  assert.notDeepEqual(load(branch(true, '命中', [])).errors, [])

  const owned = path => { const rules = rulesWith({ steps: [{ for: '@{mvu.背包.$*}', as: 'k', do: [{ change: path, add: 1 }] }] }); rules.settle = {}; return JSON.stringify(load(rules).ownership.program) }
  assert.ok(owned(/整個容器都算（`([^`]+)`/.exec(section(1))[1]).includes('["背包"]'))
  assert.ok(!owned('mvu.背包.藥水.數量').includes('["背包"]'))
})

// 每一列要示範的錯：訊息要對得上，不能因為別的原因出錯
const MISTAKES = [/要是非/, /看不懂的字元「"」/, /一律從 mvu 開始/, /不是可擴展的物件/, /只能有固定的鍵和位置/, /拿到空值/, /「-」 需要數字/, /權重表請直接寫/, /變量和前面的結果要寫 @/, /max/]
test('常見的錯誤：錯的真的出那個錯，改過的沒問題', async () => {
  const mistakes = rows(8).filter(row => row.codes[0].length)
  assert.equal(mistakes.length, MISTAKES.length)
  for (const [index, { cells, codes }] of mistakes.entries()) {
    const [bad, good] = [JSON.parse(codes[0][0]), JSON.parse(codes[2][0])]
    const wrong = rulesWith({ steps: [bad] })
    if (cells[1] === '擋下') {
      const { errors } = load(wrong)
      assert.ok(errors.length, codes[0][0])
      for (const item of errors) assert.match(item.message, MISTAKES[index], codes[0][0])
    } else {
      assert.equal(cells[1], '中斷')
      const out = await run(wrong)
      assert.equal(out.kind, 'fallback', codes[0][0])
      assert.match(out.error.message, MISTAKES[index], codes[0][0])
    }
    normal(await run(rulesWith({ steps: [good] })))
  }
})

test('Skill 的副本：連結換成 Skill 裡的檔名，其餘和正本一樣', async () => {
  const copy = (await skillReferences())['skills/prejudge-card/references/cheatsheet.md']
  assert.ok(!/\]\([^)]*\.md\)/.test(copy))
  assert.ok(copy.includes('`spec.md`'))
  assert.ok(copy.endsWith(SHEET.slice(SHEET.indexOf('## 1.'))))
})

test('Skill 的參考檔：沒有指到 Skill 裡不存在的檔案', async () => {
  for (const [name, content] of Object.entries(await skillReferences())) assert.doesNotMatch(content, /\]\((?!https?:|#)[^)\s]*\.md[^)]*\)/, name)
})
