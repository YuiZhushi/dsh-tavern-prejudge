// 數字題 number（聲明規格 §4.1）：載入檢查、送模型的格式、答案解析、列舉欄位、整輪裁定、試跑作答。

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildJudgeRequest, extractAnswers, validateAnswer } from '../../lib/core/judge.js'
import { pendingQuestion, previewMessage } from '../../lib/core/tryrun.js'
import { DEFAULT_TEXTS } from '../../lib/core/texts.js'
import { runRuling } from '../../lib/app/ruling.js'
import { loadDeclaration, readInitvar } from '../../lib/core/declaration.js'
import { mergeSettings } from '../../lib/core/settings.js'
import { buildMvuRules } from '../../lib/core/mvu-rules.js'
import { answerValue, defaultText, initialAnswer } from '../../src/client/tryrun.js'
import { createFakeHost } from '../fakes/host.js'

const STAT = { 主角: { 金幣: 100 } }
const OFFER = { id: 'offer', ask: '玩家出價多少？', type: 'number', min: 0, max: 99999, allowNone: true, default: null }
const STAGES = [
  { id: 'talk', type: 'fuzzy', judgments: [OFFER] },
  { id: 'result', type: 'program', steps: [
    { if: '@{talk.offer == null}', then: [{ event: '沒出價' }, { stop: true }] },
    { if: '@{talk.offer > mvu.主角.金幣}', then: [{ event: '錢不夠' }], else: [{ event: '出價 @{talk.offer}' }, { change: 'mvu.主角.金幣', add: '@{-talk.offer}' }] },
  ] },
]
const cardOf = stages => ({ name: '測試', first_mes: '<initvar>' + JSON.stringify(STAT) + '</initvar>', extensions: { 'dsh.prejudge': { format: 'dsh-prejudge', version: 1, stages, frontstage: { normal: [], fallback: [] } } } })
const load = card => loadDeclaration(card.extensions['dsh.prejudge'], { hasMvu: true, initvar: readInitvar(card) })
const errorsOf = judgment => load(cardOf([{ id: 'talk', type: 'fuzzy', judgments: [judgment] }])).errors.map(item => item.path + '：' + item.message).join('\n')

async function run(answer, stages = STAGES) {
  const card = cardOf(stages)
  const loaded = load(card)
  assert.deepEqual(loaded.errors, [])
  const model = { provider: 'p', model: 'm' }
  const host = createFakeHost({ games: { g: { cardId: 'c', card, turnState: { turn: 2 }, foregroundModel: model, backgroundModel: model, preset: null, playMaterial: { worldbookEntries: [] }, data: null } } })
  let seen = null
  const result = await runRuling({
    host, gameId: 'g', turn: 2, rawInput: '買', inputText: '買', loaded, settings: mergeSettings({}).value,
    working: structuredClone(STAT), start: structuredClone(STAT), rules: buildMvuRules(readInitvar(card)),
    sources: { input: '買', history: [], worldbook: [], card, recalled: '', sections: [], sectionAllowed: () => true },
    answerFuzzy: async ({ questions }) => { seen = questions; return answer === undefined ? {} : { [questions[0].qid]: answer } },
  })
  return { result, seen }
}

test('載入檢查：範圍必填、只收固定數字；default 要在範圍裡', () => {
  assert.equal(errorsOf(OFFER), '')
  assert.equal(errorsOf({ ...OFFER, min: -5, max: 0.5, integer: false, default: 0.25 }), '')
  const { max, ...noMax } = OFFER
  assert.match(errorsOf(noMax), /number 必須寫 max/)
  assert.match(errorsOf({ ...OFFER, max: '@{mvu.主角.金幣}' }), /max 要寫固定的整數/)
  assert.match(errorsOf({ ...OFFER, max: 1.5 }), /"integer": false/)
  assert.match(errorsOf({ ...OFFER, min: 5, max: 1 }), /min 不能大於 max/)
  assert.match(errorsOf({ ...OFFER, integer: 'no' }), /integer 要寫 true 或 false/)
  assert.match(errorsOf({ ...OFFER, options: {} }), /沒有「options」/)
  assert.match(errorsOf({ ...OFFER, allowNone: false }), /得先打開 allowNone/)
  assert.match(errorsOf({ ...OFFER, default: -1 }), /不在 0～99999/)
  assert.match(errorsOf({ ...OFFER, default: 1.5 }), /要是整數/)
  for (const bad of ['5', '@{mvu.主角.金幣}', [], true]) assert.match(errorsOf({ ...OFFER, default: bad }), /固定的數字/, JSON.stringify(bad))
  assert.match(errorsOf({ id: 'l', ask: '？', type: 'list', default: [], fields: { 數量: { type: 'number', min: 1 } } }), /fields\.數量：number 必須寫 max/)
})

test('答案：數字、寫成文字的數字、沒提到；不合法的不夾回', () => {
  const question = (more = {}) => ({ qid: 'q', type: 'number', min: -5, max: 99, integer: true, judgment: { allowNone: true }, ...more })
  const read = (answer, more) => { const out = validateAnswer(question(more), { answer }); return out.ok ? out.value : out.problem }
  assert.equal(read(30), 30)
  assert.equal(read(' 30 '), 30)
  assert.equal(read('３０'), 30)
  assert.equal(read('-3'), -3)
  assert.equal(read('30.0'), 30)
  assert.ok(Object.is(read('-0'), 0))
  for (const none of [null, '', 'null']) assert.equal(read(none), null)
  assert.match(read(null, { judgment: {} }), /沒有回答數字/)
  assert.match(read(100), /不在 -5～99/)
  assert.match(read(1.5), /不是整數/)
  assert.equal(read(1.5, { integer: false }), 1.5)
  for (const bad of ['三十', '30 銅板', '0x10', '1e1', true, [5], {}, NaN]) assert.match(read(bad), /不是數字/, String(bad))
  assert.match(validateAnswer(question(), { reason: '沒寫答案' }).problem, /不是數字/)
})

test('送模型的題目：範圍、沒提到；工具型別；列舉的數字欄位', () => {
  const base = { key: null, ask: '多少？', context: [], reason: 0, options: null, fields: null }
  const { user, tool } = buildJudgeRequest({
    batch: { materials: [], questions: [
      { ...base, qid: 'offer', type: 'number', min: 0, max: 99, integer: true, judgment: { allowNone: true } },
      { ...base, qid: 'rate', type: 'number', min: 0, max: 1, integer: false, judgment: {} },
      { ...base, qid: 'items', type: 'list', min: 0, max: 3, judgment: {}, fields: { 數量: { type: 'number', min: 1, max: 9, integer: true, allowNone: true } } },
    ] },
    rendered: {}, order: [], texts: DEFAULT_TEXTS, input: '買', renderHeader: text => text,
  })
  assert.match(user, /id: offer｜數字｜整數，0～99｜沒提到寫 null/)
  assert.match(user, /id: rate｜數字｜可以有小數，0～1\n/)
  assert.match(user, /- 數量（數字，整數，1～9；沒提到寫 null）/)
  const type = id => tool.parameters.properties[id].properties.answer
  assert.equal(type('offer').type, 'string') // 可以沒提到：整數型別填不出 null
  assert.equal(type('rate').type, 'number')
  assert.equal(type('items').items.properties.數量.type, 'string')
})

test('列舉的數字欄位：轉成數字；不合法只丟那一項', () => {
  const notes = []
  const list = { qid: 'l', type: 'list', min: 0, max: 5, judgment: {}, fields: { 名: { type: 'fill', max: 5 }, 量: { type: 'number', min: 1, max: 9, integer: true, allowNone: true } } }
  const out = validateAnswer(list, { answer: [{ 名: '藥', 量: '3' }, { 名: '草', 量: 99 }, { 名: '繩', 量: null }, { 名: '石' }] }, notes)
  assert.deepEqual(out.value, [{ 名: '藥', 量: 3 }, { 名: '繩', 量: null }])
  assert.equal(notes.length, 2)
})

test('整輪：有出價、沒出價、超過身上的錢，三種分得開；不合法用 default 並提醒', async () => {
  const events = async answer => { const { result } = await run(answer); assert.equal(result.kind, 'normal'); return result.events.map(item => item.text) }
  assert.deepEqual(await events('30'), ['出價 30'])
  assert.deepEqual(await events(null), ['沒出價'])
  assert.deepEqual(await events(0), ['出價 0'])
  assert.deepEqual(await events(500), ['錢不夠'])
  const { result, seen } = await run('很多')
  assert.deepEqual(result.events.map(item => item.text), ['沒出價'])
  assert.ok(result.notes.some(note => /作答不合法（不是數字/.test(note)))
  assert.equal(result.stages.talk.meta.offer.usedDefault, true)
  assert.deepEqual([pendingQuestion(seen[0])].map(({ min, max, integer, allowNone }) => ({ min, max, integer, allowNone })), [{ min: 0, max: 99999, integer: true, allowNone: true }])
})

test('試跑畫面：預填、預設文字、送出的值', () => {
  const question = { type: 'number', min: 0, max: 9, integer: true, default: 0 }
  assert.equal(initialAnswer(question), '0')
  assert.equal(defaultText(question), '0')
  assert.equal(initialAnswer({ ...question, default: null }), '')
  assert.equal(defaultText({ ...question, default: null }), null)
  assert.equal(answerValue(question, '7'), '7')
  assert.equal(answerValue({ ...question, default: 1e-7 }, '1e-7'), 1e-7)
  assert.match(previewMessage('「>」 需要數字，拿到 "‹a.n：試跑後才有›"'), /先試跑一次/)
  assert.equal(previewMessage('別的錯'), '別的錯')
})

test('沒加引號的壞數字只影響那一題，不會讓整批作廢', () => {
  const read = text => extractAnswers({ text }, ['n', 'm'])
  for (const [bad, value] of [['30 銅板', '30 銅板'], ['1,000', '1,000'], ['+30', '+30'], ['.5', '.5'], ['３０', '３０'], ['50%', '50%']]) {
    assert.deepEqual(read('{"n":{"answer":' + bad + '},"m":{"answer":"a"}}'), { n: { answer: value }, m: { answer: 'a' } })
  }
  assert.deepEqual(read('{\n  "n": { "answer": 30 枚, "reason": "他說 30 枚" },\n  "m": { "answer": 5 }\n}'), { n: { answer: '30 枚', reason: '他說 30 枚' }, m: { answer: 5 } })
  assert.equal(read('{"n":{"answer":'), null)
})
