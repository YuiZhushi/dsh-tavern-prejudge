// 把 src/client 和它用到的 lib/core 接成一個 client.js（架構.md §3）。
// 不依賴任何套件、不壓縮、不轉譯。原始碼只准三種 import／export 寫法：
//   1. import { a, b as c } from './x.js'   （單行、具名、相對路徑）
//   2. export function f(…)
//   3. export const c = …
// 其他寫法建置時直接拒絕並指出檔案和行號。
//   node build.mjs          重建 client.js
//   node build.mjs --check  確認 client.js 是用目前原始碼建出來的，並檢查 CSS

import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs'
import { dirname, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = dirname(fileURLToPath(import.meta.url))
const ENTRY = 'src/client/main.js'
const CSS_FILE = 'src/client/styles.css'
const OUT = 'client.js'
const PLUGIN_ID = 'dsh-tavern-prejudge'

const IMPORT_RE = /^import \{([^}]*)\} from '(\.{1,2}\/[^']+\.js)'\s*;?\s*$/
const EXPORT_FN_RE = /^export function ([A-Za-z_$][\w$]*)\s*\(/
const EXPORT_CONST_RE = /^export const ([A-Za-z_$][\w$]*)\s*=/

export class BuildError extends Error {}

function fail(file, line, message) {
  throw new BuildError(file + ':' + line + '  ' + message)
}

function moduleVar(file) {
  return '__m_' + file.replace(/\.js$/, '').replace(/[^A-Za-z0-9]/g, '_')
}

/** 解析一個原始檔：回傳 { imports: [{ file, names: [[from, to]] }], exports: [name], body }。 */
export function parseModule(file, source) {
  const lines = source.split(/\r?\n/)
  const imports = []
  const exports = []
  const out = []
  lines.forEach((line, index) => {
    const no = index + 1
    const trimmed = line.trim()
    if (/^import\b/.test(trimmed) || /^\s*import\s*\(/.test(line) || /\bimport\s*\(/.test(stripStrings(line))) {
      if (!/^import\b/.test(trimmed)) fail(file, no, '不准用動態 import()')
      const match = trimmed.match(IMPORT_RE)
      if (!match) fail(file, no, 'import 只准寫成單行的 import { a, b } from \'./x.js\'')
      const names = match[1].split(',').map(part => part.trim()).filter(Boolean).map(part => {
        const pieces = part.split(/\s+as\s+/)
        if (pieces.length > 2 || !pieces.every(name => /^[A-Za-z_$][\w$]*$/.test(name))) fail(file, no, '看不懂的 import 名稱：' + part)
        return [pieces[0], pieces[1] || pieces[0]]
      })
      if (!names.length) fail(file, no, 'import 至少要有一個名稱')
      const target = toPosix(relative(ROOT, resolve(ROOT, dirname(file), match[2])))
      imports.push({ file: target, names })
      out.push('const { ' + names.map(([from, to]) => from === to ? from : from + ': ' + to).join(', ') + ' } = ' + moduleVar(target))
      return
    }
    if (/^export\b/.test(trimmed)) {
      if (line !== trimmed) fail(file, no, 'export 必須寫在行首')
      let match = trimmed.match(EXPORT_FN_RE)
      if (match) { exports.push(match[1]); out.push(line.replace(/^export /, '')); return }
      match = trimmed.match(EXPORT_CONST_RE)
      if (match) { exports.push(match[1]); out.push(line.replace(/^export /, '')); return }
      fail(file, no, 'export 只准寫成 export function f(…) 或 export const c = …')
    }
    out.push(line)
  })
  return { imports, exports, body: out.join('\n') }
}

function stripStrings(line) {
  return line.replace(/'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|`(?:\\.|[^`\\])*`/g, '""').replace(/\/\/.*$/, '')
}

function toPosix(path) {
  return path.split(sep).join('/')
}

/** 從入口走過所有依賴，依依賴順序排好；有循環依賴就拒絕。 */
export function collect(entry, readSource) {
  const order = []
  const state = new Map()
  const parsed = new Map()
  function visit(file, chain) {
    if (state.get(file) === 'done') return
    if (state.get(file) === 'visiting') throw new BuildError('循環依賴：' + [...chain, file].join(' → '))
    state.set(file, 'visiting')
    const module = parseModule(file, readSource(file))
    parsed.set(file, module)
    for (const item of module.imports) {
      if (!item.file.startsWith('src/client/') && !item.file.startsWith('lib/core/')) {
        throw new BuildError(file + '  瀏覽器端只能用 src/client 和 lib/core 的檔案：' + item.file)
      }
      visit(item.file, [...chain, file])
      const target = parsed.get(item.file)
      for (const [name] of item.names) {
        if (!target.exports.includes(name)) throw new BuildError(file + '  ' + item.file + ' 沒有匯出 ' + name)
      }
    }
    state.set(file, 'done')
    order.push(file)
  }
  visit(entry, [])
  return order.map(file => ({ file, ...parsed.get(file) }))
}

/** 檢查 CSS：類名都要 pj- 前綴，不能寫死顏色（介面.md §1.1）。 */
export function checkCss(css) {
  const problems = []
  const noComments = css.replace(/\/\*[\s\S]*?\*\//g, '')
  const noVars = noComments.replace(/var\([^)]*\)/g, 'var()')
  for (const match of noVars.matchAll(/\.(-?[_a-zA-Z][\w-]*)/g)) {
    if (!match[1].startsWith('pj-')) problems.push('類名沒有 pj- 前綴：.' + match[1])
  }
  // 只看宣告的值，不看選擇器
  for (const decl of noVars.matchAll(/:\s*([^;{}]+);/g)) {
    const value = decl[1]
    if (/#[0-9a-fA-F]{3,8}\b/.test(value) || /\b(?:rgb|rgba|hsl|hsla)\s*\(/.test(value)) problems.push('寫死的顏色：' + value.trim())
  }
  return problems
}

export function build(readSource = file => readFileSync(join(ROOT, file), 'utf8')) {
  const modules = collect(ENTRY, readSource)
  const css = existsSync(join(ROOT, CSS_FILE)) ? readSource(CSS_FILE) : ''
  const cssProblems = checkCss(css)
  if (cssProblems.length) throw new BuildError(CSS_FILE + '\n  ' + cssProblems.join('\n  '))
  const parts = []
  parts.push('// 建置產出，不要手改。原始碼在 src/client 和 lib/core，用 node build.mjs 重建。')
  parts.push('window.__ModuleLoader__.load({')
  parts.push('  id: ' + JSON.stringify(PLUGIN_ID) + ',')
  parts.push('  factory: (__require) => {')
  parts.push('    const __PJ_CSS = ' + JSON.stringify(css) + '')
  for (const module of modules) {
    parts.push('    // ---- ' + module.file + ' ----')
    parts.push('    const ' + moduleVar(module.file) + ' = (() => {')
    parts.push(module.body.split('\n').map(line => line ? '      ' + line : line).join('\n'))
    parts.push('      return { ' + module.exports.join(', ') + ' }')
    parts.push('    })()')
  }
  parts.push('    return ' + moduleVar(ENTRY) + '.createClientPlugin(__require, __PJ_CSS)')
  parts.push('  },')
  parts.push('})')
  return parts.join('\n') + '\n'
}

// ---- 卡片工作台 Skill 的參考檔（M9a，設計 §10.3）----
// 從規格、速查表和起點產生，不手改：spec.md 來自 docs/聲明規格.md，cheatsheet.md 來自 docs/速查表.md（連結改成 Skill 裡的檔名），starters.md 來自 lib/core/starters.js。
const SKILL_REFS = 'skills/prejudge-card/references'
const SPEC_SOURCE = 'docs/聲明規格.md'
const CHEATSHEET_SOURCE = 'docs/速查表.md'
const STARTER_TITLES = { blank: '空白', simple: '簡單：市集討價還價', complex: '複雜：森林採集' }
const GENERATED = '<!-- 這個檔案由 build.mjs 產生，不要直接改。 -->\n\n'

export async function skillReferences() {
  const out = {}
  out[SKILL_REFS + '/spec.md'] = GENERATED + readFileSync(join(ROOT, SPEC_SOURCE), 'utf8').replace(/\r\n/g, '\n').replace('[速查表](速查表.md)', '`cheatsheet.md`')
  out[SKILL_REFS + '/cheatsheet.md'] = GENERATED + readFileSync(join(ROOT, CHEATSHEET_SOURCE), 'utf8').replace(/\r\n/g, '\n')
    .replace('[卡片作者指南](卡片作者指南.md)', '卡片作者指南（在 GitHub 倉庫的 `docs/`）').replace('[聲明規格](聲明規格.md)', '`spec.md`')
  const { STARTER_IDS, starterText } = await import('./lib/core/starters.js')
  out[SKILL_REFS + '/starters.md'] = GENERATED + '# 聲明的三種起點\n\n和遊戲中規則編輯器「建立規則」的起點一樣，三份都通過載入檢查。複製最接近的一份再改。\n\n'
    + STARTER_IDS.map(id => '## ' + (STARTER_TITLES[id] || id) + '\n\n```json\n' + starterText(id) + '\n```\n').join('\n')
  return out
}

async function main() {
  const check = process.argv.includes('--check')
  let output
  try {
    output = build()
  } catch (error) {
    if (error instanceof BuildError) { console.error('建置失敗：' + error.message); process.exit(1) }
    throw error
  }
  const target = join(ROOT, OUT)
  const refs = await skillReferences()
  if (check) {
    const current = existsSync(target) ? readFileSync(target, 'utf8') : ''
    if (current !== output) { console.error('client.js 不是用目前的原始碼建出來的，請執行 node build.mjs'); process.exit(1) }
    for (const [file, text] of Object.entries(refs)) {
      const path = join(ROOT, file)
      if (!existsSync(path) || readFileSync(path, 'utf8') !== text) { console.error(file + ' 不是用目前的規格、速查表和起點產生的，請執行 node build.mjs'); process.exit(1) }
    }
    console.log('client.js 和 Skill 參考檔是最新的')
    return
  }
  writeFileSync(target, output)
  mkdirSync(join(ROOT, SKILL_REFS), { recursive: true })
  for (const [file, text] of Object.entries(refs)) writeFileSync(join(ROOT, file), text)
  console.log('已寫入 ' + OUT + '、' + Object.keys(refs).join('、'))
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main()
