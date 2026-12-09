import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { collectSchemaFiles, schemaModuleSource } from '../src/collect.ts'

function layer(root: string, files: Record<string, string> | null) {
  const dir = mkdtempSync(join(root, 'layer-'))
  if (files) {
    mkdirSync(join(dir, 'server/db/schema'), { recursive: true })
    for (const [name, body] of Object.entries(files)) writeFileSync(join(dir, 'server/db/schema', name), body)
  }
  return dir
}

test('collects schema files per layer in layer order, alphabetically within, skipping tests and declarations', () => {
  const root = mkdtempSync(join(tmpdir(), 'cwdb-'))
  const app = layer(root, { 'tasks.ts': '', 'projects.ts': '', 'projects.test.ts': '', 'types.d.ts': '', 'notes.md': '' })
  const auth = layer(root, { 'auth.ts': '' })
  const none = layer(root, null)
  const files = collectSchemaFiles([app, none, auth, app])
  assert.deepEqual(files.map(f => f.slice(root.length + 1).replace(/layer-\w+\//, '')), [
    'server/db/schema/projects.ts', 'server/db/schema/tasks.ts', 'server/db/schema/auth.ts',
  ])
})

test('generates an aggregate module that re-exports every file (extension stripped)', () => {
  const source = schemaModuleSource(['/a/server/db/schema/auth.ts', '/b/server/db/schema/media.ts'])
  assert.match(source, /export \* from "\/a\/server\/db\/schema\/auth"/)
  assert.match(source, /export \* from "\/b\/server\/db\/schema\/media"/)
  assert.ok(source.trim().endsWith('export {}'))
})
