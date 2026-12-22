// 登記給宿主的 Skill 目錄（lib/host/skill-dir.js）：宿主監看時，插件資料夾仍搬得動（2026-12-22 用 ZIP 更新時報 EPERM）。

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, renameSync, watch, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { skillDirFor } from '../../lib/host/skill-dir.js'

function fixture() {
  const root = mkdtempSync(path.join(tmpdir(), 'pj-skill-'))
  const plugin = path.join(root, 'plugins', 'p'), skills = path.join(plugin, 'skills')
  mkdirSync(path.join(skills, 's', 'references'), { recursive: true })
  writeFileSync(path.join(skills, 's', 'SKILL.md'), '一')
  writeFileSync(path.join(skills, 's', 'references', 'a.md'), '二')
  return { root, plugin, skills, temp: path.join(root, '暫存') }
}

test('Windows：複製到暫存資料夾，重複執行會更新內容', () => {
  const { skills, temp } = fixture()
  const options = { version: '1.2.3', platform: 'win32', tmpdir: temp }
  const dir = skillDirFor(skills, options)
  assert.equal(dir, path.join(temp, 'dsh-tavern-prejudge', 'skills-1.2.3'))
  assert.equal(readFileSync(path.join(dir, 's', 'references', 'a.md'), 'utf8'), '二')
  writeFileSync(path.join(skills, 's', 'SKILL.md'), '新')
  assert.equal(skillDirFor(skills, options), dir)
  assert.equal(readFileSync(path.join(dir, 's', 'SKILL.md'), 'utf8'), '新')
})

test('宿主正在監看登記的目錄時，插件資料夾仍搬得動', async () => {
  const { skills, plugin, temp } = fixture()
  const watcher = watch(skillDirFor(skills, { version: '1', platform: 'win32', tmpdir: temp }), () => {})
  watcher.on('error', () => {})
  try {
    await new Promise(resolve => setTimeout(resolve, 100))
    renameSync(plugin, plugin + '-backup')
  } finally { watcher.close() }
})

test('其他系統用原本的目錄；複製失敗時退回原本的並提醒', () => {
  const { root, skills } = fixture()
  assert.equal(skillDirFor(skills, { version: '1', platform: 'linux', tmpdir: root }), skills)
  const blocked = path.join(root, 'file'); writeFileSync(blocked, '')
  const warnings = []
  assert.equal(skillDirFor(skills, { version: '1', platform: 'win32', tmpdir: blocked, warn: text => warnings.push(text) }), skills)
  assert.equal(warnings.length, 1)
})
