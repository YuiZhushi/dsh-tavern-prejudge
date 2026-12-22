// B5 模板分頁（介面.md §8.7）：這一局現在的設定會組出的提示詞結構，材料是〔 〕佔位。
// 兩種檢視：「完整」照送出的順序拼好整份訊息（預設，看總覽）；「結構」和「紀錄 › 提示詞」一樣是結構樹，
// 每段標用到的固定文字從哪一層來，點來源跳到那一層的分頁並搜尋那一項。

import { t, num, messageText } from './strings.js'
import { layerLabel, textLabel } from './settings-fields.js'

const LAYER_ORDER = ['game', 'card', 'user', 'builtin']

/** 分段選擇的選項：寫作、判定、潤飾、分卷摘要（後兩份摘要併成一項）。 */
export function templateViews(list) {
  const ids = (Array.isArray(list) ? list : []).map(item => item.id)
  const views = [{ value: 'writer', label: t('tpl.writer') }]
  if (ids.includes('judge')) views.push({ value: 'judge', label: t('tpl.judge') })
  if (ids.includes('polish')) views.push({ value: 'polish', label: t('tpl.polish') })
  if (ids.some(id => id.startsWith('summary'))) views.push({ value: 'summary', label: t('tpl.summary') })
  return views
}

/** 一段的來源層（去重，本局在前）。 */
export function layersOf(sources) {
  const set = new Set((sources || []).map(item => item.layer))
  return LAYER_ORDER.filter(layer => set.has(layer))
}

/** 完整檢視的純文字（複製全部用）：每則訊息前面一行角色。 */
export function fullText(messages) {
  return (Array.isArray(messages) ? messages : []).map(message => '── ' + message.role + ' ──\n' + message.text).join('\n\n')
}

export function createTemplate(React, { ui, hooks }) {
  const h = React.createElement
  const { Collapsible, RawText, Frame, Segmented, Tag, Button, Notice } = ui
  const { useQuery } = hooks

  function SourceTags({ sources }) {
    const layers = layersOf(sources)
    if (!layers.length) return null
    return h('span', { className: 'pj-tpl-tags' }, layers.map(layer => h(Tag, { key: layer, tone: layer === 'builtin' ? 'muted' : 'accent' }, layerLabel(layer))))
  }

  function SourceList({ sources, onGoto }) {
    if (!sources || !sources.length) return null
    return h('ul', { className: 'pj-tpl-sources' }, sources.map(item => h('li', { key: item.path },
      h('span', null, textLabel(item.path)), ' ',
      h(Button, { kind: 'link', onClick: () => onGoto(item.layer, item.path) }, t('tpl.from', { layer: layerLabel(item.layer) })))))
  }

  function Node({ node, depth, onGoto }) {
    const info = h('span', { className: 'pj-tree-info' }, t('prompt.chars', { n: num(node.chars) }), ' ', node.sources ? h(SourceTags, { sources: node.sources }) : null)
    const className = 'pj-tree-node' + (depth ? ' pj-tree-nested' : '')
    if (Array.isArray(node.children)) {
      return h(Collapsible, { title: messageText(node.label), info, className }, () => node.children.map(child => h(Node, { key: child.id, node: child, depth: depth + 1, onGoto })))
    }
    return h(Collapsible, { title: messageText(node.label), info, className: className + ' pj-tree-leaf' },
      () => h(React.Fragment, null, node.empty && !node.text ? h('p', { className: 'pj-muted' }, messageText(node.empty)) : h(RawText, { text: node.text || '' }), h(SourceList, { sources: node.sources, onGoto })))
  }

  function Tree({ entry, onGoto }) {
    return h('div', { className: 'pj-tree' }, entry.tree.map(node => h(Node, { key: node.id, node, depth: 0, onGoto })))
  }

  function Full({ entry }) {
    return h('div', { className: 'pj-tpl-full' }, (entry.messages || []).map((message, index) => h('div', { key: index, className: 'pj-tpl-message' },
      h('div', { className: 'pj-tpl-role' }, message.role),
      h(RawText, { text: message.text }))))
  }

  /** B5。onGoto(layer, path)：跳到那一層的分頁、搜尋那一項。 */
  function TemplateTab({ gameId, onGoto }) {
    const read = useQuery('template', { gameId })
    const [view, setView] = React.useState('writer')
    const [mode, setMode] = React.useState('full')
    const [copied, setCopied] = React.useState('')
    if (read.loading && !read.data) return h(Frame, { state: 'loading' })
    if (read.error && !read.data) return h(Frame, { state: 'error', message: read.error, onRetry: read.reload })
    const data = read.data
    if (!data || !Array.isArray(data.list)) return h(Frame, { state: 'loading' })
    const views = templateViews(data.list)
    const current = views.some(item => item.value === view) ? view : 'writer'
    const entries = current === 'summary' ? data.list.filter(item => item.id.startsWith('summary')) : data.list.filter(item => item.id === current)
    const writer = data.list.find(item => item.id === 'writer')
    const copyAll = async () => {
      const text = entries.map(entry => (entries.length > 1 ? '【' + messageText(entry.label) + '】\n' : '') + fullText(entry.messages)).join('\n\n')
      try {
        if (typeof navigator === 'undefined' || !navigator.clipboard || !navigator.clipboard.writeText) { setCopied(t('set.copy.noClipboard')); return }
        await navigator.clipboard.writeText(text)
        setCopied(t('set.copy.copied'))
      } catch (error) { setCopied(messageText((error && error.message) || String(error))) }
    }
    return h('div', { className: 'pj-tpl' },
      h(Segmented, { label: t('tpl.request'), size: 'mini', value: current, onChange: next => { setCopied(''); setView(next) }, options: views }),
      h('div', { className: 'pj-tpl-bar' },
        h(Segmented, { label: t('tpl.view'), size: 'mini', value: mode, onChange: setMode, options: [{ value: 'full', label: t('tpl.full') }, { value: 'tree', label: t('tpl.tree') }] }),
        mode === 'full' ? h(Button, { kind: 'small', onClick: copyAll }, t('tpl.copyAll')) : null),
      copied ? h('p', { className: 'pj-muted', role: 'status' }, copied) : null,
      h('p', { className: 'pj-muted' }, t(data.mode === 'active' ? 'tpl.intro' : 'tpl.introPassthrough')),
      current === 'writer' && writer && Array.isArray(writer.notes) && writer.notes.length
        ? h(Notice, { tone: 'info' }, writer.notes.map(messageText).join('；')) : null,
      entries.map(entry => h('section', { key: entry.id, className: 'pj-tpl-entry' },
        entries.length > 1 ? h('div', { className: 'pj-set-subtitle' }, messageText(entry.label) + ' · ' + t('prompt.chars', { n: num(entry.chars) })) : h('p', { className: 'pj-muted' }, t('prompt.total', { chars: num(entry.chars) })),
        mode === 'full' ? h(Full, { entry }) : h(Tree, { entry, onGoto }))))
  }

  return { TemplateTab }
}
