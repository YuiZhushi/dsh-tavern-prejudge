// @ 模板（聲明規格.md §3.1、§3.2）。

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { compileTemplate, renderTemplate, templateParts, checkType, checkFieldShape, toText } from '../../lib/core/template.js'
import { createScope } from '../../lib/core/scope.js'

const scope = createScope({
  mvu: { 阿青: { 好感: 82, 心情: '生氣' }, 時間: '傍晚', 地點: '咖啡館', 背包: [{ 名: '鐵劍' }, { 名: '藥水' }] },
  const: { 邀約門檻: 60 },
  sys: { input: '你好', turn: 2 },
  events: [{ text: 'A' }, { text: 'B' }, { text: 'C' }],
  scan: { newPlaces: [{ 名稱: '工廠', 描述: '城北' }, { 名稱: '小屋', 描述: '海邊' }] },
})

function render(source, ctx) {
  return renderTemplate(compileTemplate(source), scope, ctx)
}

test('沒有 @ 是字面值；非文字照原樣', () => {
  assert.deepEqual(compileTemplate('普通文字'), { kind: 'literal', value: '普通文字' })
  assert.deepEqual(compileTemplate(3), { kind: 'literal', value: 3 })
  assert.deepEqual(compileTemplate(['a']), { kind: 'literal', value: ['a'] })
  assert.equal(render('寫 @@ 字元'), '寫 @ 字元')
})

test('整欄只有一個 @{…} 保留型別；混合時是文字', () => {
  assert.equal(render('@{mvu.阿青.好感}'), 82)
  assert.equal(render('@{mvu.阿青.好感 >= const.邀約門檻}'), true)
  assert.deepEqual(render('@{mvu.背包[*].名}'), ['鐵劍', '藥水'])
  assert.equal(render('好感 @{mvu.阿青.好感}'), '好感 82')
  assert.equal(render('@{mvu.阿青.好感} '), '82 ')
  assert.equal(render('物品：@{mvu.背包[*].名}'), '物品：鐵劍、藥水')
  assert.equal(render('沒有：@{mvu.沒有}。'), '沒有：。')
})

test('@if／@elif／@else 寫在同一行時照樣接起來', () => {
  assert.equal(render("阿青@if(mvu.阿青.心情 == '開心')很開心@elif(mvu.阿青.心情 == '生氣')在生氣@else有點累@end。"), '阿青在生氣。')
  assert.equal(render('@if(false)甲@end乙'), '乙')
  assert.equal(render('@if(mvu.阿青.好感 >= const.邀約門檻)她願意考慮。@else她傾向拒絕。@end'), '她願意考慮。')
})

test('換行規則：只有控制標籤的行整行拿掉', () => {
  assert.equal(render('@each(events as e)\n@{e.text}\n@end'), 'A\nB\nC\n')
  assert.equal(render('開頭\n@each(events as e)\n- @{e.text}\n@end\n結尾'), '開頭\n- A\n- B\n- C\n結尾')
  assert.equal(render('@each(events as e)@{e.text}、@end'), 'A、B、C、')
  assert.equal(render("@each(events as e, sep '、')@{e.text}@end"), 'A、B、C')
  assert.equal(render("@each(events as e, sep '\\n')@{e.text}@end"), 'A\nB\nC')
  assert.equal(render('甲\n  @if(true)  \n乙\n  @end\n丙'), '甲\n乙\n丙')
  assert.equal(render('甲\n@if(false)\n乙\n@end\n丙'), '甲\n丙')
})

test('@each 讀局部名字，可巢狀', () => {
  const source = '新地點：\n@each(scan.newPlaces as p)\n- @{p.名稱}：@{p.描述}\n@end'
  assert.equal(render(source), '新地點：\n- 工廠：城北\n- 小屋：海邊\n')
  assert.equal(render("@each(scan.newPlaces as p, sep '；')@{p.名稱}@each(events as e)@{e.text}@end@end"), '工廠ABC；小屋ABC')
  assert.equal(render('@each(mvu.沒有 as x)@{x}@end空'), '空')
})

test('@[\\d] 和 @[材料:名字]', () => {
  assert.equal(render('item_@[\\d]', { index: 2 }), 'item_2')
  assert.throws(() => render('item_@[\\d]'), error => error.code === 'PJ_RULE_TEMPLATE')
  assert.equal(render('前\n@[材料:性格]\n後', { material: name => '〔' + name + '〕' }), '前\n〔性格〕\n後')
  assert.throws(() => render('@[材料:性格]'), error => error.code === 'PJ_RULE_TEMPLATE')
})

test('寫法錯誤在編譯時擋下', () => {
  for (const bad of ['@if(true)沒有結尾', '@end', '@else', '@each(events)x@end', '@{1 +', '@{a @{b}}', 'a@b.com', '@if(true)x@else y@elif(true)z@end', '@[材料:]']) {
    assert.throws(() => compileTemplate(bad), error => error.code === 'PJ_RULE_LOAD_FAILED', bad)
  }
})

test('公式裡的 } 和 ) 在文字中不影響配對', () => {
  assert.equal(render("@{'a}b'}"), 'a}b')
  assert.equal(render("@if(mvu.地點 == '咖啡館)')x@else y@end"), ' y')
})

test('templateParts 收集公式、材料、局部名字', () => {
  const parts = templateParts(compileTemplate("@{mvu.a}@[材料:甲]@if(x)@[\\d]@end@each(events as e)@[材料:乙]@end"))
  assert.equal(parts.formulas.length, 3)
  assert.deepEqual(parts.materials, ['甲', '乙'])
  assert.equal(parts.usesIndex, true)
  assert.deepEqual(parts.locals, ['e'])
})

test('欄位型別檢查', () => {
  assert.equal(checkType(3, 'number'), 3)
  assert.throws(() => checkType('3', 'number', 'materials.甲.max'), error => error.code === 'PJ_RULE_TYPE' && /materials\.甲\.max/.test(error.message))
  assert.equal(checkFieldShape(compileTemplate('好感 @{x}'), 'bool') !== null, true)
  assert.equal(checkFieldShape(compileTemplate('@{x}'), 'bool'), null)
  assert.equal(checkFieldShape(compileTemplate(2), 'number'), null)
  assert.notEqual(checkFieldShape(compileTemplate('2'), 'number'), null)
  assert.equal(checkFieldShape(compileTemplate('混 @{x}'), 'text'), null)
})

test('toText', () => {
  assert.equal(toText(null), '')
  assert.equal(toText([1, 'a', true]), '1、a、true')
  assert.equal(toText({ a: 1 }), '{"a":1}')
})

test('物件、清單裡的值逐層代入，鍵名不代入', async () => {
  const { compileValue, renderValue } = await import('../../lib/core/template.js')
  const value = { '@{x}': '@{mvu.阿青.好感}', 說明: '第 @{sys.turn} 輪', 清單: ['@{mvu.時間}', 3, null, { 深: '@{const.邀約門檻 + 1}' }], 是: true }
  assert.deepEqual(renderValue(compileValue(value), scope), { '@{x}': 82, 說明: '第 2 輪', 清單: ['傍晚', 3, null, { 深: 61 }], 是: true })
  assert.equal(renderValue(compileValue('@{mvu.地點}'), scope), '咖啡館')
  assert.equal(renderValue(compileValue(5), scope), 5)
})

test('renderValue 也接受一般欄位的編譯結果', async () => {
  const { renderValue } = await import('../../lib/core/template.js')
  assert.equal(renderValue(compileTemplate('@{mvu.阿青.好感}'), scope), 82)
  assert.equal(renderValue(compileTemplate('好感 @{mvu.阿青.好感}'), scope), '好感 82')
})
