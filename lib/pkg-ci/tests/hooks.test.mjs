import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, it } from 'node:test'
import { findStandardsChecker, findUp, planHook } from '../src/hooks.mjs'

const labels = steps => steps.map(s => s.label)

describe('planHook', () => {
  it('pre-push runs the typecheck, test and build scripts a repo declares, in that order', () => {
    assert.deepEqual(labels(planHook('pre-push', { scripts: { build: 'x', test: 'x', typecheck: 'x', lint: 'x' } })), ['typecheck', 'test', 'build'])
    assert.deepEqual(labels(planHook('pre-push', { scripts: { test: 'x' } })), ['test'])
    assert.deepEqual(planHook('pre-push', { scripts: {} }), [])
  })
  it('pre-commit runs the standards checker on the repo, or on app and lib at the workspace root', () => {
    const [repoStep] = planHook('pre-commit', { checker: '/c/check.mjs' })
    assert.deepEqual(repoStep.args, ['/c/check.mjs', '.'])
    const [rootStep] = planHook('pre-commit', { checker: '/c/check.mjs', isWorkspaceRoot: true })
    assert.deepEqual(rootStep.args, ['/c/check.mjs', 'app', 'lib'])
  })
  it('pre-commit does nothing when no checker is reachable, and other hooks plan nothing', () => {
    assert.deepEqual(planHook('pre-commit', { checker: null }), [])
    assert.deepEqual(planHook('commit-msg', { scripts: { test: 'x' } }), [])
  })
})

describe('finding things', () => {
  const root = mkdtempSync(join(tmpdir(), 'cw-ci-find-'))
  mkdirSync(join(root, 'lib/pkg-standards/bin'), { recursive: true })
  mkdirSync(join(root, 'lib/pkg-x/src'), { recursive: true })
  writeFileSync(join(root, 'pnpm-workspace.yaml'), 'packages: []\n')
  writeFileSync(join(root, 'lib/pkg-standards/bin/check.mjs'), '')

  it('findUp walks to the nearest directory holding the file', () => {
    assert.equal(findUp(join(root, 'lib/pkg-x/src'), 'pnpm-workspace.yaml'), root)
    assert.equal(findUp(join(root, 'lib/pkg-x'), 'does-not-exist-anywhere.json'), null)
  })
  it("uses the workspace's own standards checker", () => {
    assert.equal(findStandardsChecker(join(root, 'lib/pkg-x')), join(root, 'lib/pkg-standards/bin/check.mjs'))
  })
})
