import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { describe, it } from 'node:test'
import { fileURLToPath } from 'node:url'
import { install, listRepos, status, uninstall } from '../src/install.mjs'

const HOOKS = join(dirname(fileURLToPath(import.meta.url)), '..', 'hooks')
const env = { ...process.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t', CW_CI_SKIP: '' }
const git = (cwd, ...args) => spawnSync('git', args, { cwd, env, encoding: 'utf8' })

function workspace() {
  const root = mkdtempSync(join(tmpdir(), 'cw-ci-ws-'))
  writeFileSync(join(root, 'pnpm-workspace.yaml'), 'packages: [app/*, lib/*]\n')
  execFileSync('git', ['init', '-q'], { cwd: root })
  for (const dir of ['app/shop', 'lib/pkg-a', 'lib/pkg-b']) {
    mkdirSync(join(root, dir), { recursive: true })
    execFileSync('git', ['init', '-q'], { cwd: join(root, dir) })
  }
  mkdirSync(join(root, 'lib/not-a-repo'), { recursive: true })
  return root
}

describe('install', () => {
  const root = workspace()
  it('finds the root and every child that is its own git repo', () => {
    assert.deepEqual(listRepos(root).map(r => r.slice(root.length)), ['', '/app/shop', '/lib/pkg-a', '/lib/pkg-b'])
  })
  it('sets, reports and removes core.hooksPath in each', () => {
    install(root, HOOKS)
    assert.ok(status(root).every(([, path]) => path === HOOKS))
    uninstall(root)
    assert.ok(status(root).every(([, path]) => path === null))
  })
})

describe('the hooks, run by git in a repo', () => {
  const root = workspace()
  install(root, HOOKS)
  const repo = join(root, 'lib/pkg-a')
  writeFileSync(join(repo, 'file.txt'), 'x')
  git(repo, 'add', '.')

  it('commit-msg refuses a title that is not conventional', () => {
    const r = git(repo, 'commit', '-m', 'added a file')
    assert.notEqual(r.status, 0)
    assert.match(r.stderr, /not a conventional commit/)
  })
  it('commit-msg refuses a title over 100 characters', () => {
    const r = git(repo, 'commit', '-m', `feat: ${'x'.repeat(100)}`)
    assert.notEqual(r.status, 0)
    assert.match(r.stderr, /characters \(max 100\)/)
  })
  it('accepts a conventional commit', () => {
    const r = git(repo, 'commit', '-m', 'feat: add a file', '-m', 'A long body is fine, and is not measured.')
    assert.equal(r.status, 0, r.stderr)
  })
  it('CW_CI_SKIP=1 skips the hook once', () => {
    writeFileSync(join(repo, 'two.txt'), 'y')
    git(repo, 'add', '.')
    const r = spawnSync('git', ['commit', '-m', 'whatever'], { cwd: repo, env: { ...env, CW_CI_SKIP: '1' }, encoding: 'utf8' })
    assert.equal(r.status, 0, r.stderr)
  })
})
