// 作用域（聲明規格.md §3.4）：根名、階段結果、局部名字。局部名字用 child() 疊上去，用完就丟。
// 局部名字綁的是 Ref（值＋原始路徑），所以 pathOf(p) 找得回 p 在 MVU 裡的位置。

import { makeRef } from './formula.js'

/**
 * roots：{ mvu, mvuStart, prev, sys, const, events, 階段id: 結果, … }，值是一般的值。
 * options.judgment(root, segs) → { reason, usedDefault } | null：why()／usedDefault() 用。
 * options.paths：Map（路徑文字 → 物件），pathOf() 算出路徑時記下那一項本身；change 照它找出項目現在的位置
 *   （聲明規格 §3.5「pathOf 記的是那一項而不是數字位置」）。
 * options.optionPath(path, value) → 路徑文字 | null：判斷答案是生成選項的 ID 時，pathOf 回傳選項原本的路徑。
 */
export function createScope(roots, options = {}) {
  const rootRefs = new Map()
  for (const [name, value] of Object.entries(roots)) rootRefs.set(name, makeRef(value, [name]))
  const provenance = options.provenance || new WeakMap()
  return build(rootRefs, null, provenance, options.judgment || null, options.paths || null, options.optionPath || null)
}

function build(bindings, parent, provenance, judgment, paths, optionPath) {
  const scope = {
    provenance,
    judgment,
    paths,
    optionPath,
    resolve(name) {
      if (bindings.has(name)) return bindings.get(name)
      return parent ? parent.resolve(name) : undefined
    },
    has(name) {
      return Boolean(scope.resolve(name))
    },
    /** 疊一層局部名字：值可以是 Ref，或一般的值。 */
    child(locals = {}) {
      const map = new Map()
      for (const [name, value] of Object.entries(locals)) {
        map.set(name, isRef(value) ? value : makeRef(value, null))
      }
      return build(map, scope, provenance, judgment, paths, optionPath)
    },
    /** 在目前這一層設一個名字（程序階段的 let／roll…）。 */
    set(name, value) {
      bindings.set(name, isRef(value) ? value : makeRef(value, null))
    },
  }
  return scope
}

function isRef(value) {
  return value !== null && typeof value === 'object' && Object.prototype.hasOwnProperty.call(value, 'value') &&
    Object.prototype.hasOwnProperty.call(value, 'path') && Object.prototype.hasOwnProperty.call(value, 'holder')
}
