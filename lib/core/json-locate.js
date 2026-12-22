// 規則編輯器用的 JSON 解析（介面.md §8.4.1、§8.4.2）：除了值，還記下每個節點在原文的位置。
// - 路徑寫法和載入檢查一樣：物件的鍵用「.」接，陣列用 [i]，例如 stages[1].steps[3].change；最上層是 ''。
// - 語法錯誤回傳中文說明和行、欄（都從 1 開始）。
// - 值另外用 JSON.parse 取，保證和宿主、載入檢查讀到的一樣。

const ESCAPES = { '"': '"', '\\': '\\', '/': '/', b: '\b', f: '\f', n: '\n', r: '\r', t: '\t' }

function childPath(parent, key, isIndex) {
  if (isIndex) return parent + '[' + key + ']'
  return parent ? parent + '.' + key : String(key)
}

/**
 * 解析原文。回傳：
 * - ok：true 時 value 是解析結果、root 是節點樹、nodes 是 路徑 → 節點
 * - ok：false 時 error 是 { message, line, col, offset }
 * 節點：{ path, key, kind（object／array／string／number／boolean／null）, start, end, line, endLine, children? }，
 * start、end 是原文的字元位置（end 不含）。
 */
export function locateJson(text) {
  const source = typeof text === 'string' ? text : ''
  const lineStarts = [0]
  for (let index = 0; index < source.length; index++) if (source[index] === '\n') lineStarts.push(index + 1)
  const lineOf = offset => {
    let low = 0
    let high = lineStarts.length - 1
    while (low < high) {
      const mid = (low + high + 1) >> 1
      if (lineStarts[mid] <= offset) low = mid
      else high = mid - 1
    }
    return low + 1
  }
  const nodes = new Map()
  let pos = 0

  class Fail extends Error {}
  const fail = (message, at = pos) => {
    const line = lineOf(at)
    const error = new Fail(message)
    error.info = { message, line, col: at - lineStarts[line - 1] + 1, offset: at }
    throw error
  }
  const space = () => { while (pos < source.length && ' \t\n\r'.includes(source[pos])) pos++ }
  const describe = () => (pos >= source.length ? '原文結束' : '「' + source[pos] + '」')

  function parseString() {
    const start = pos
    pos++
    let out = ''
    while (pos < source.length) {
      const char = source[pos]
      if (char === '"') { pos++; return { value: out, start } }
      if (char === '\n') fail('字串沒有結尾的引號', start)
      if (char === '\\') {
        const next = source[pos + 1]
        if (next === 'u') {
          const hex = source.slice(pos + 2, pos + 6)
          if (!/^[0-9a-fA-F]{4}$/.test(hex)) fail('\\u 後面要接 4 個十六進位數字')
          out += String.fromCharCode(parseInt(hex, 16))
          pos += 6
          continue
        }
        if (!Object.prototype.hasOwnProperty.call(ESCAPES, next)) fail('不認得的跳脫字元「\\' + (next || '') + '」')
        out += ESCAPES[next]
        pos += 2
        continue
      }
      if (char < ' ') fail('字串裡不能直接放控制字元（換行請寫 \\n）')
      out += char
      pos++
    }
    fail('字串沒有結尾的引號', start)
  }

  function node(path, key, kind, start) {
    const item = { path, key, kind, start, end: pos, line: lineOf(start), endLine: lineOf(Math.max(start, pos - 1)) }
    nodes.set(path, item)
    return item
  }

  function parseValue(path, key) {
    space()
    const start = pos
    const char = source[pos]
    if (char === '{') {
      pos++
      const children = []
      const seen = new Set()
      space()
      if (source[pos] === '}') { pos++; return Object.assign(node(path, key, 'object', start), { children }) }
      for (;;) {
        space()
        if (source[pos] !== '"') fail(source[pos] === '}' ? '最後一項後面不能有逗號' : '這裡要放用雙引號包住的鍵名，看到的是' + describe())
        const { value: name, start: keyStart } = parseString()
        if (seen.has(name)) fail('鍵名「' + name + '」重複了', keyStart)
        seen.add(name)
        space()
        if (source[pos] !== ':') fail('鍵名後面要接冒號「:」，看到的是' + describe())
        pos++
        children.push(parseValue(childPath(path, name, false), name))
        space()
        if (source[pos] === ',') { pos++; continue }
        if (source[pos] === '}') { pos++; break }
        fail('這裡少了逗號或「}」，看到的是' + describe())
      }
      return Object.assign(node(path, key, 'object', start), { children })
    }
    if (char === '[') {
      pos++
      const children = []
      space()
      if (source[pos] === ']') { pos++; return Object.assign(node(path, key, 'array', start), { children }) }
      for (;;) {
        space()
        if (source[pos] === ']') fail('最後一項後面不能有逗號')
        children.push(parseValue(childPath(path, children.length, true), children.length))
        space()
        if (source[pos] === ',') { pos++; continue }
        if (source[pos] === ']') { pos++; break }
        fail('這裡少了逗號或「]」，看到的是' + describe())
      }
      return Object.assign(node(path, key, 'array', start), { children })
    }
    if (char === '"') { parseString(); return node(path, key, 'string', start) }
    const number = /^-?(0|[1-9]\d*)(\.\d+)?([eE][+-]?\d+)?/.exec(source.slice(pos, pos + 64))
    if (number && number[0]) { pos += number[0].length; return node(path, key, 'number', start) }
    for (const [word, kind] of [['true', 'boolean'], ['false', 'boolean'], ['null', 'null']]) {
      if (source.startsWith(word, pos)) { pos += word.length; return node(path, key, kind, start) }
    }
    if (char === "'") fail('字串要用雙引號，不能用單引號')
    fail(pos >= source.length ? '原文在這裡就結束了，還少一個值' : '這裡要放一個值，看到的是' + describe())
  }

  try {
    space()
    if (pos >= source.length) fail('原文是空的')
    const root = parseValue('', null)
    space()
    if (pos < source.length) fail('值已經結束，後面還有多的內容：' + describe())
    return { ok: true, value: JSON.parse(source), root, nodes }
  } catch (error) {
    if (error instanceof Fail) return { ok: false, error: error.info }
    return { ok: false, error: { message: (error && error.message) || String(error), line: 1, col: 1, offset: 0 } }
  }
}

/**
 * 找路徑對應的節點：找不到就往上一層找（例如錯誤指向還不存在的欄位時，落在它的上層）。
 * 回傳節點或 null。
 */
export function nodeOfPath(nodes, path) {
  if (!nodes) return null
  let current = typeof path === 'string' ? path : ''
  for (;;) {
    if (nodes.has(current)) return nodes.get(current)
    if (!current) return null
    const cut = Math.max(current.lastIndexOf('.'), current.lastIndexOf('['))
    current = cut > 0 ? current.slice(0, cut) : ''
  }
}
