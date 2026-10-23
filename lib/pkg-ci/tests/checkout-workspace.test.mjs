import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { describe, it } from 'node:test'
import { fileURLToPath } from 'node:url'

const SCRIPT = join(dirname(fileURLToPath(import.meta.url)), '..', 'scripts', 'checkout-workspace.mjs')
const gitEnv = { ...process.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t' }

/** A "GitHub" on disk: <base>/<owner>/<repo>.git, each a one-commit repo holding `files`. */
function remote(base, repo, files) {
  const dir = join(base, 'acme', `${repo}.git`)
  mkdirSync(dir, { recursive: true })
  for (const [name, text] of Object.entries(files)) writeFileSync(join(dir, name), text)
  execFileSync('git', ['init', '-q', '-b', 'main'], { cwd: dir })
  execFileSync('git', ['add', '.'], { cwd: dir })
  execFileSync('git', ['commit', '-q', '-m', 'chore: seed'], { cwd: dir, env: gitEnv })
}

function setup(repos) {
  const base = mkdtempSync(join(tmpdir(), 'cw-ci-remote-'))
  remote(base, 'cw-workspace', { 'repos.json': JSON.stringify(repos), 'pnpm-workspace.yaml': 'packages: [lib/*]\n' })
  remote(base, 'cw-b', { 'b.txt': 'from the remote b' })
  const work = mkdtempSync(join(tmpdir(), 'cw-ci-run-'))
  mkdirSync(join(work, 'caller'))
  writeFileSync(join(work, 'caller', 'a.txt'), 'from the run under test')
  return { base, work }
}

const run = (base, work, callerDir) => spawnSync('node', [SCRIPT, join(work, 'ws')], {
  cwd: work, encoding: 'utf8',
  env: { ...gitEnv, OWNER: 'acme', GIT_BASE_URL: `file://${base}`, CALLER: 'caller', CALLER_DIR: callerDir },
})

describe('checkout-workspace', () => {
  it('assembles the workspace: the repo under test in place, its siblings cloned', () => {
    const { base, work } = setup({ 'lib/pkg-a': 'cw-a', 'lib/pkg-b': 'cw-b' })
    const r = run(base, work, 'lib/pkg-a')
    assert.equal(r.status, 0, r.stderr)
    assert.equal(readFileSync(join(work, 'ws/lib/pkg-a/a.txt'), 'utf8'), 'from the run under test')
    assert.equal(readFileSync(join(work, 'ws/lib/pkg-b/b.txt'), 'utf8'), 'from the remote b')
    assert.ok(existsSync(join(work, 'ws/pnpm-workspace.yaml')))
    assert.equal(existsSync(join(work, 'caller')), false, 'the checkout was moved, not copied')
  })
  it('refuses a repo that repos.json does not list', () => {
    const { base, work } = setup({ 'lib/pkg-b': 'cw-b' })
    const r = run(base, work, 'lib/pkg-a')
    assert.notEqual(r.status, 0)
    assert.match(r.stderr, /lib\/pkg-a is not in repos\.json/)
  })
})
