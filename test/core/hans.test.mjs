// 介面語言（M10b，架構.md §7.6）：兩份字串表對齊、繁轉簡不漏字、作者寫的名字和路徑不動、照瀏覽器選語言。

import { test, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { STRINGS, t, setLanguage, currentScript, browserScript, onLanguage, ownText, messageText, cacheText } from '../../src/client/strings.js'
import { STRINGS_HANS } from '../../src/client/strings-hans.js'
import { toHans, messageToHans } from '../../src/client/hans.js'
import { FIELDS, GROUPS, TEXT_GROUPS, LAYER_LABEL, shownField, matches, textLabel, layerLabel } from '../../src/client/settings-fields.js'
import { KNOWN_PLUGINS } from '../../lib/core/known-plugins.js'

afterEach(() => setLanguage('hant'))

// GB2312 收的都是簡體用字；後、於、著等幾個字 GB2312 也收，另外列
const decoder = new TextDecoder('gb18030')
const SIMPLIFIED = new Set()
for (let high = 0xb0; high <= 0xf7; high++) for (let low = 0xa1; low <= 0xfe; low++) SIMPLIFIED.add(decoder.decode(Uint8Array.of(high, low)))
const NOT_HANS = '後於著乾隻裡裏麽徵榖閤瞭'
const leftover = text => [...new Set([...text].filter(char => /[\u4e00-\u9fff]/.test(char) && (!SIMPLIFIED.has(char) || NOT_HANS.includes(char))))].join('')

const vars = text => [...text.matchAll(/\{(\w+)\}/g)].map(match => match[1]).sort()

test('兩份字串表：鍵、順序、代入的變數都一樣', () => {
  assert.deepEqual(Object.keys(STRINGS_HANS), Object.keys(STRINGS))
  for (const [key, text] of Object.entries(STRINGS)) assert.deepEqual(vars(STRINGS_HANS[key]), vars(text), key)
})

test('簡體字串表沒有漏轉的繁體字，用詞照 DSH', () => {
  for (const [key, text] of Object.entries(STRINGS_HANS)) if (key !== 'set.language.hant') assert.equal(leftover(text), '', key + '：' + text)
  assert.equal(STRINGS_HANS['set.title.user'], '插件设置')
  for (const word of ['设定', '储存', '呼叫', '快取', '载入', '资讯', '介面', '预设正文', '润饰', '套用']) {
    for (const [key, text] of Object.entries(STRINGS_HANS)) assert.ok(!text.includes(word), key + ' 還有「' + word + '」')
  }
})

/** 原始碼裡字串常值的中文（不含註解行）。 */
function literals(url) {
  const out = []
  for (const line of readFileSync(url, 'utf8').split(/\r?\n/)) {
    if (/^\s*(\/\/|\*|\/\*)/.test(line)) continue
    for (const match of line.replace(/\s\/\/ .*$/, '').matchAll(/'((?:\\.|[^'\\])*)'|`((?:\\.|[^`\\])*)`/g)) out.push(match[1] ?? match[2])
  }
  return out
}

test('後端和畫面寫死的中文：轉換表沒有漏字（缺的字要加進 hans.js 的 CHAR_PAIRS）', () => {
  const root = new URL('../../', import.meta.url)
  const missing = new Set()
  for (const dir of ['lib/core/', 'lib/app/', 'lib/host/', 'src/client/']) {
    for (const name of readdirSync(new URL(dir, root))) {
      if (!name.endsWith('.js') || name.startsWith('hans') || name.startsWith('strings')) continue
      for (const text of literals(new URL(dir + name, root))) for (const char of leftover(toHans(text))) missing.add(char)
    }
  }
  assert.deepEqual([...missing], [])
})

test('後端訊息：作者寫的名字、內容和路徑原樣，其他轉簡體', () => {
  const cases = [
    ['沒有「體力變化」這個名字（不是保留根名、前面的階段或局部名字）', '没有「體力變化」这个名字（不是保留根名、前面的阶段或局部名字）'],
    ['判斷 路線判斷.選擇 的作答不合法（漏答），用 default', '判断 路線判斷.選擇 的作答不合法（漏答），用 default'],
    ['階段 體力結算：整段裁定時限到了，全部用 default', '阶段 體力結算：整段裁定时限到了，全部用 default'],
    ['mvu.主角.體力 要是整數，算出來是 1.5', 'mvu.主角.體力 要是整数，算出来是 1.5'],
    ['stages[0].steps[2]：collect 收到上限 500 筆就停了', 'stages[0].steps[2]：collect 收到上限 500 条就停了'],
    ['需要清單，拿到 "體力「不足」"', '需要清单，拿到 "體力「不足」"'],
    ['快取斷在「④ 開頭」（內容不同），前面 10／20 位元組', '缓存断在「④ 開頭」（内容不同），前面 10／20 字节'],
    ['外部段落：【隊伍狀態】', '外部段落：【隊伍狀態】'],
    ['判定 路線判斷 第 1 批', '判定 路線判斷 第 1 批'],
    ['找不到 @.體力 和 @{讓價}', '找不到 @.體力 和 @{讓價}'],
    ['沒有「甲「內層」乙」這個階段', '没有「甲「內層」乙」这个阶段'],
    ['訊息被截斷「體力變', '消息被截断「體力變'],
  ]
  for (const [text, expected] of cases) assert.equal(messageToHans(text), expected)
})

test('預設分兩個意思：酒館預設是预设，其他是默认', () => {
  assert.equal(toHans('這局沒有綁定酒館預設，用預設模板'), '这局没有绑定酒馆预设，用默认模板')
  assert.equal(toHans('標題：預設規則'), '标题：预设规则')
})

test('照瀏覽器語言：台灣、香港、澳門或標明繁體用繁體，其他用簡體', () => {
  for (const tag of ['zh-TW', 'zh-HK', 'zh-mo', 'zh-Hant', 'zh-Hant-CN']) assert.equal(browserScript(tag), 'hant', tag)
  for (const tag of ['zh', 'zh-CN', 'zh-SG', 'zh-Hans-HK', 'en-US', 'ja', '', undefined]) assert.equal(browserScript(tag), 'hans', String(tag))
})

test('切換語言：t 換表、通知畫面；字體沒變不通知', () => {
  setLanguage('hant')
  let calls = 0
  const off = onLanguage(() => { calls++ })
  assert.equal(t('set.search'), '搜尋設定')
  assert.equal(ownText('介面語言'), '介面語言')
  assert.equal(messageText('沒有給值'), '沒有給值')
  setLanguage('hans')
  assert.equal(calls, 1)
  assert.equal(currentScript(), 'hans')
  assert.equal(t('set.search'), '搜索设置')
  assert.equal(t('set.count', { layer: '本局', n: 2 }), '本局设了 2 项')
  assert.equal(ownText('介面語言'), '界面语言')
  assert.equal(messageText('沒有給值'), '没有给值')
  setLanguage('hans')
  assert.equal(calls, 1)
  off()
  setLanguage('hant')
  assert.equal(calls, 1)
})

test('快取說明：段落名稱也轉，預設條目名不動', () => {
  const text = '快取斷在「歷史 玩家（第 2 輪）」（新增），前面 10／20 位元組（50%）可重用'
  assert.equal(cacheText((setLanguage('hant'), text)), text)
  setLanguage('hans')
  assert.equal(cacheText(text), '缓存断在「历史 玩家（第 2 轮）」（新增），前面 10／20 字节（50%）可重用')
  assert.match(cacheText('快取斷在「預設 front「寫作風格」」（內容不同），前面 0／9 位元組（0%）可重用'), /「预设 front「寫作風格」」（内容不同）/)
  assert.equal(cacheText('第一次送出，沒有上一輪可比（共 9 位元組）'), '第一次送出，没有上一轮可比（共 9 字节）')
})

test('設定欄位：名稱和說明照語言顯示，搜尋繁體簡體都找得到', () => {
  setLanguage('hans')
  for (const field of FIELDS) {
    const shown = shownField(field)
    assert.equal(leftover([shown.label, shown.hint || '', shown.unit || ''].join('')), '', field.path)
  }
  for (const text of [...GROUPS, ...TEXT_GROUPS].map(item => item.title).concat(Object.values(LAYER_LABEL), KNOWN_PLUGINS.flatMap(item => [item.name, item.note]))) assert.equal(leftover(ownText(text)), '', text)
  const judge = FIELDS.find(field => field.path === 'timeouts.judgeCall')
  assert.equal(textLabel('timeouts.judgeCall'), '单次模糊调用')
  for (const query of ['单次模糊调用', '單次模糊呼叫', 'judgeCall']) assert.ok(matches(judge, query), query)
  assert.equal(layerLabel('builtin'), '内置')
  const preset = { kind: 'preset', path: 'presetEntries.a', label: '寫作風格' }
  assert.equal(shownField(preset).label, '寫作風格')
})
