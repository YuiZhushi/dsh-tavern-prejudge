// 登記給宿主的 Skill 目錄（設計.md §10.3）。
// 宿主會一直監看登記的目錄；Windows 不准搬動「裡面有目錄正被監看」的資料夾，宿主更新插件時要先搬走舊資料夾備份，就會報 EPERM。
// 所以在 Windows 把 skills/ 複製到系統暫存資料夾，登記副本；其他系統沒有這個限制，直接用原本的。
// 副本照版本分開，每次啟動重寫一次；複製失敗就退回原本的目錄（Skill 能用，只是更新前要先停用插件）。

import { copyFileSync, mkdirSync, readdirSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

function copyTree(from, to) {
  mkdirSync(to, { recursive: true })
  for (const item of readdirSync(from, { withFileTypes: true })) {
    if (item.isDirectory()) copyTree(path.join(from, item.name), path.join(to, item.name))
    else copyFileSync(path.join(from, item.name), path.join(to, item.name))
  }
}

export function skillDirFor(source, { version, platform = process.platform, tmpdir = os.tmpdir(), warn = () => {} }) {
  if (platform !== 'win32') return source
  const copy = path.join(tmpdir, 'dsh-tavern-prejudge', 'skills-' + version)
  try {
    copyTree(source, copy)
    return copy
  } catch (error) {
    warn('Skill 複製到暫存資料夾失敗，改用插件資料夾裡的；更新插件前要先停用：' + error.message)
    return source
  }
}
