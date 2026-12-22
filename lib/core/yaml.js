// 小型 YAML 解析器，只給卡片的初始變量用（聲明規格.md §7「試算」、架構.md §7.6 M10a）。純函式，不帶別人的套件。
// 支援：巢狀的物件和清單、行內 { }／[ ]（可跨行）、單雙引號、數字、true／false、null／~、# 註解、|／> 多行文字。
// 看不懂的寫法一律丟錯（name 是 YamlError），不猜：錨點與別名（& *）、標籤（!）、? 鍵、<< 合併、沒加引號而換行的文字、多份文件、用 Tab 縮排。
// 純量的規則和宿主的 yaml 套件一樣（YAML 1.2 core）：yes／no 是文字；test/contract/yaml-host.test.mjs 逐條對照。

function yamlError(message) {
  const error = new Error(message)
  error.name = 'YamlError'
  return error
}

const MAX_DEPTH = 40
const ESCAPES = { 0: '\0', a: '\x07', b: '\b', e: '\x1b', f: '\f', n: '\n', r: '\r', t: '\t', v: '\v', N: '\x85', _: '\xa0', L: '\u2028', P: '\u2029', ' ': ' ', '"': '"', '/': '/', '\\': '\\', '\t': '\t' }
const HEX = { x: 2, u: 4, U: 8 }

function scalar(text) {
  if (/^(?:~|null|Null|NULL|)$/.test(text)) return null
  if (/^(?:true|True|TRUE)$/.test(text)) return true
  if (/^(?:false|False|FALSE)$/.test(text)) return false
  if (/^[-+]?[0-9]+$/.test(text)) return Number(text)
  if (/^0o[0-7]+$/.test(text)) return parseInt(text.slice(2), 8)
  if (/^0x[0-9a-fA-F]+$/.test(text)) return parseInt(text.slice(2), 16)
  if (/^[-+]?(?:\.[0-9]+|[0-9]+(?:\.[0-9]*)?)(?:[eE][-+]?[0-9]+)?$/.test(text)) return Number(text)
  if (/^(?:[-+]?\.(?:inf|Inf|INF)|\.nan|\.NaN|\.NAN)$/.test(text)) throw yamlError('不支援無限大和 NaN')
  return text
}

/** 解析 YAML 文字，回傳值；看不懂就丟錯（name 是 YamlError）。 */
export function parseYaml(input) {
  let src = String(input).replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')
  const starts = [0]
  for (let i = 0; i < src.length; i++) if (src[i] === '\n') starts.push(i + 1)
  let row = 0

  const endOf = index => (index + 1 < starts.length ? starts[index + 1] - 1 : src.length)
  const lineOf = offset => { let low = row; while (low + 1 < starts.length && starts[low + 1] <= offset) low++; return low }
  const fail = (message, index = row) => { throw yamlError('第 ' + (index + 1) + ' 行：' + message) }
  const indentOf = index => { let at = starts[index]; while (src[at] === ' ') at++; return at - starts[index] }
  const isBlank = index => /^[ \t]*(?:#.*)?$/.test(src.slice(starts[index], endOf(index)))

  /** 移到下一個有內容的行，回傳它的縮排；沒有了回傳 -1。 */
  function next() {
    while (row < starts.length && isBlank(row)) row++
    if (row >= starts.length) return -1
    const indent = indentOf(row)
    const at = starts[row] + indent
    if (src[at] === '\t') fail('不能用 Tab 縮排')
    if (indent === 0 && /^(?:---|\.\.\.)(?:[ \t]|$)/.test(src.slice(at, endOf(row)))) fail('不支援多份文件')
    return indent
  }
  const isDash = at => src[at] === '-' && (at + 1 >= src.length || /[ \t\n]/.test(src[at + 1]))

  function quoted(at) {
    const mark = src[at]
    let out = ''
    for (let i = at + 1; i < src.length; i++) {
      const char = src[i]
      if (char === '\n') fail('引號裡不能換行', lineOf(i))
      if (char === mark) {
        if (mark === "'" && src[i + 1] === "'") { out += "'"; i++; continue }
        return { value: out, end: i + 1 }
      }
      if (mark === '"' && char === '\\') {
        const code = src[++i]
        if (HEX[code]) {
          const digits = src.slice(i + 1, i + 1 + HEX[code])
          if (digits.length !== HEX[code] || !/^[0-9a-fA-F]+$/.test(digits) || parseInt(digits, 16) > 0x10ffff) fail('跳脫字元寫錯', lineOf(i))
          out += String.fromCodePoint(parseInt(digits, 16)); i += HEX[code]
        } else if (Object.prototype.hasOwnProperty.call(ESCAPES, code)) out += ESCAPES[code]
        else fail('看不懂的跳脫字元', lineOf(i))
        continue
      }
      out += char
    }
    return fail('引號沒有結束', lineOf(at))
  }

  /** 沒加引號的文字不能用這些開頭。 */
  function checkPlain(text, at) {
    if (/^[&*!|>%@`"'\[\]{},#]/.test(text) || /^[?:-](?:\s|$)/.test(text)) fail('不支援的寫法「' + text.slice(0, 12) + '」', lineOf(at))
  }
  function put(target, key, value, at) {
    if (key === null || key === '<<' || key === '__proto__') fail('不支援的鍵', lineOf(at))
    const name = String(key)
    if (Object.prototype.hasOwnProperty.call(target, name)) fail('鍵「' + name + '」重複', lineOf(at))
    target[name] = value
  }

  // ---- 行內寫法 { }、[ ]；parent 是外層的縮排，換行後要縮得比它多（最外層結尾的括號可以一樣） ----
  function flow(at, parent, depth, outer = false) {
    if (depth > MAX_DEPTH) fail('巢狀太深', lineOf(at))
    const skip = from => {
      let i = from
      for (;;) {
        while (src[i] === ' ' || src[i] === '\t') i++
        if (src[i] === '#' && (i === 0 || /\s/.test(src[i - 1]))) while (i < src.length && src[i] !== '\n') i++
        if (src[i] !== '\n') return i
        i++
        const line = lineOf(i)
        if (isBlank(line)) continue
        const indent = indentOf(line)
        const char = src[i + indent]
        if (indent < parent || (indent === parent && !(outer && (char === '}' || char === ']')))) fail('行內寫法的縮排不夠', line)
      }
    }
    const open = src[at]
    if (open === '"' || open === "'") return quoted(at)
    if (open !== '{' && open !== '[') {
      let end = at
      while (end < src.length && !/[\n,\[\]{}]/.test(src[end])
        && !(src[end] === ':' && (end + 1 >= src.length || /[\s,\[\]{}]/.test(src[end + 1])))
        && !(src[end] === '#' && /\s/.test(src[end - 1]))) end++
      const text = src.slice(at, end).trim()
      if (!text) fail('少了內容', lineOf(at))
      checkPlain(text, at)
      return { value: scalar(text), end, plain: text }
    }
    const close = open === '{' ? '}' : ']'
    const out = open === '{' ? {} : []
    let i = skip(at + 1)
    while (src[i] !== close) {
      if (i >= src.length) fail('括號沒有結束', lineOf(at))
      const item = flow(i, parent, depth + 1)
      const itemLine = lineOf(i)
      let after = skip(item.end)
      if (open === '{') {
        if (src[i] === '{' || src[i] === '[') fail('不支援的鍵', itemLine)
        if (src[after] !== ':' || lineOf(after) !== itemLine) fail('少了冒號', itemLine)
        const from = skip(after + 1)
        if (src[from] === ',' || src[from] === '}') { put(out, item.value, null, i); after = from }
        else {
          const value = flow(from, parent, depth + 1)
          put(out, item.value, value.value, i)
          after = skip(value.end)
        }
      } else out.push(item.value)
      if (src[after] === ',') i = skip(after + 1)
      else if (src[after] === close) i = after
      else fail('少了逗號或括號', lineOf(Math.min(after, src.length)))
    }
    return { value: out, end: i + 1 }
  }

  /** 引號或行內寫法之後，那一行只能剩註解。 */
  function finishLine(end) {
    row = lineOf(end)
    const rest = src.slice(end, endOf(row))
    if (!/^[ \t]*$|^[ \t]+#/.test(rest)) fail('後面多了內容')
    row++
  }

  // ---- 多行文字 | 和 > ----
  function blockText(at, parent) {
    const header = /^([|>])([+-]?)[ \t]*(?:[ \t]#.*)?$/.exec(src.slice(at, endOf(row)))
    if (!header) fail('不支援的多行文字寫法')
    row++
    const lines = []
    let indent = -1
    for (; row < starts.length; row++) {
      const line = src.slice(starts[row], endOf(row))
      if (/^ *$/.test(line)) {
        if (indent < 0 && line.length > parent + 1) fail('多行文字開頭的空行縮排太多')
        lines.push(indent >= 0 && line.length > indent ? line.slice(indent) : '')
        continue
      }
      const own = indentOf(row)
      if (line[own] === '\t' && (indent < 0 || own < indent)) fail('不能用 Tab 縮排')
      if (indent < 0) { if (own <= parent) break; indent = own }
      if (own < indent) { if (own > parent) fail('多行文字的縮排不一致'); break }
      lines.push(line.slice(indent))
    }
    let tail = 0
    while (lines.length && lines[lines.length - 1] === '') { lines.pop(); tail++ }
    // 檔案結尾的換行會多切出一個空行
    if (row >= starts.length && tail) tail--
    let text = ''
    if (header[1] === '|') text = lines.join('\n')
    else {
      if (lines.some(line => /^[ \t]/.test(line))) fail('不支援 > 裡再縮排')
      let blanks = 0
      lines.forEach((line, index) => {
        if (line === '') { blanks++; return }
        text += index === 0 ? '' : blanks ? '\n'.repeat(blanks) : ' '
        text += line
        blanks = 0
      })
    }
    if (header[2] === '-') return text
    if (header[2] === '+') return text + '\n'.repeat(lines.length ? tail + 1 : tail)
    return lines.length ? text + '\n' : ''
  }

  /** 這一行開頭是不是「鍵:」；是就回傳鍵和冒號後面的位置。 */
  function keyAt(at) {
    const end = endOf(row)
    if (src[at] === '"' || src[at] === "'") {
      const { value, end: after } = quoted(at)
      const match = /^[ \t]*:(?=[ \t]|$)/.exec(src.slice(after, end))
      return match ? { key: value, after: after + match[0].length } : null
    }
    if (src[at] === '{' || src[at] === '[') return null
    for (let i = at; i < end; i++) {
      if (src[i] === '#' && i > at && /[ \t]/.test(src[i - 1])) return null
      if (src[i] === ':' && (i + 1 >= end || /[ \t]/.test(src[i + 1]))) {
        const text = src.slice(at, i).trim()
        if (!text) fail('少了鍵')
        checkPlain(text, at)
        return { key: scalar(text), after: i + 1 }
      }
    }
    return null
  }

  /** 冒號或 - 後面的值；parent 是這個鍵的縮排。 */
  function valueAfter(from, parent, depth, inMap) {
    let at = from
    while (src[at] === ' ' || src[at] === '\t') at++
    if (at >= endOf(row) || (src[at] === '#' && at > from)) {
      const from = ++row
      const indent = next()
      for (let line = from; line < row; line++) if (/^ *\t/.test(src.slice(starts[line], endOf(line)))) fail('不能用 Tab 縮排', line)
      if (indent > parent) return node(indent, depth + 1)
      if (inMap && indent === parent && isDash(starts[row] + indent)) return list(indent, depth + 1)
      return null
    }
    return inline(at, parent, depth)
  }

  function inline(at, parent, depth) {
    const char = src[at]
    if (char === '|' || char === '>') return blockText(at, parent)
    if ('{["\''.includes(char)) {
      const { value, end } = flow(at, parent, depth + 1, true)
      finishLine(end)
      return value
    }
    const text = src.slice(at, endOf(row)).replace(/[ \t]#.*$/, '').trim()
    checkPlain(text, at)
    if (/:(?:[ \t]|$)/.test(text)) fail('一行只能有一個冒號，文字裡有冒號請加引號')
    row++
    const mark = row
    if (next() > parent) fail('沒加引號的文字不能換行')
    if (row > starts.length) row = mark
    return scalar(text)
  }

  function map(indent, depth) {
    const out = {}
    while (next() === indent) {
      const at = starts[row] + indent
      if (isDash(at)) fail('物件裡混了清單')
      const found = keyAt(at)
      if (!found) fail('少了冒號')
      put(out, found.key, valueAfter(found.after, indent, depth, true), at)
    }
    if (next() > indent) fail('縮排不一致')
    return out
  }

  function list(indent, depth) {
    const out = []
    while (next() === indent && isDash(starts[row] + indent)) {
      const at = starts[row] + indent
      let content = at + 1
      while (src[content] === ' ') content++
      if (src[content] === '\t') fail('不能用 Tab 縮排')
      const empty = content >= endOf(row) || src[content] === '#'
      // 「- 鍵: 值」「- - 值」：把 - 換成空白，後面就是縮排更深的一層
      if (!empty && (isDash(content) || keyAt(content))) {
        src = src.slice(0, at) + ' ' + src.slice(at + 1)
        out.push(node(indentOf(row), depth + 1))
      } else out.push(valueAfter(at + 1, indent, depth, false))
    }
    if (next() > indent) fail('縮排不一致')
    return out
  }

  function node(indent, depth) {
    if (depth > MAX_DEPTH) fail('巢狀太深')
    const at = starts[row] + indent
    if (isDash(at)) return list(indent, depth)
    if (keyAt(at)) return map(indent, depth)
    return inline(at, indent - 1, depth)
  }

  while (row < starts.length && isBlank(row)) row++
  if (row < starts.length && /^---[ \t]*$/.test(src.slice(starts[row], endOf(row)))) row++
  const indent = next()
  if (indent < 0) return null
  const value = node(indent, 0)
  if (next() >= 0) fail('縮排不一致')
  return value
}
