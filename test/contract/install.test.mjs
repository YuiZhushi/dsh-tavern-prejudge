import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, writeFile, readdir, readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { install, pluginsDir, RUNTIME_FILES } from '../../install.mjs'

test('安裝路徑：DSH_HOME 優先，否則往上三層', () => {
  assert.equal(pluginsDir({ DSH_HOME: '/x' }), path.join(path.resolve('/x'), 'profile-data', 'tavern', 'data', 'plugins'))
  assert.equal(pluginsDir({}, path.resolve('/a/b/c/d')), path.join(path.resolve('/a'), 'profile-data', 'tavern', 'data', 'plugins'))
})

test('只複製執行檔、清掉舊檔、保留 Tavern 產生的檔案', async () => {
  const root = await mkdtemp(path.join(tmpdir(), 'pj-install-'))
  const source = path.join(root, 'src'), plugins = path.join(root, 'plugins'), target = path.join(plugins, 'p')
  await mkdir(path.join(source, 'lib'), { recursive: true }); await mkdir(path.join(source, 'test'), { recursive: true }); await mkdir(path.join(source, 'skills', 's'), { recursive: true })
  for (const name of ['package.json', 'index.mjs', 'client.js', 'build.mjs', 'README.md', 'README.zh-Hans.md', 'LICENSE', 'lib/a.js', 'test/t.mjs', 'skills/s/SKILL.md']) await writeFile(path.join(source, name), name)
  await assert.rejects(install({ source, target, log: () => {} }), /找不到 DSH 插件資料夾/)
  await mkdir(target, { recursive: true })
  await writeFile(path.join(target, '.tavern-entry.mjs'), 'keep'); await writeFile(path.join(target, 'old.js'), 'stale')
  const result = await install({ source, target, log: () => {} })
  assert.equal(result.fresh, false)
  assert.deepEqual((await readdir(target)).sort(), ['.tavern-entry.mjs', ...RUNTIME_FILES].sort())
  assert.equal(await readFile(path.join(target, 'lib', 'a.js'), 'utf8'), 'lib/a.js')
  assert.equal(await readFile(path.join(target, '.tavern-entry.mjs'), 'utf8'), 'keep')
})
