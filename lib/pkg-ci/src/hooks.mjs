import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'

/** The scripts a repo may declare; the pre-push hook runs those that exist, in this order. */
export const PUSH_SCRIPTS = ['typecheck', 'test', 'build']

/** The nearest directory above `from` (or `from` itself) holding `file`, or null. */
export function findUp(from, file) {
  let dir = resolve(from)
  for (;;) {
    if (existsSync(join(dir, file))) return dir
    const parent = dirname(dir)
    if (parent === dir) return null
    dir = parent
  }
}

/** The standards checker: the workspace's own copy, else the installed `@cwdev/pkg-standards`; null when neither is there. */
export function findStandardsChecker(repo) {
  const workspace = findUp(repo, 'pnpm-workspace.yaml')
  const inWorkspace = workspace && join(workspace, 'lib/pkg-standards/bin/check.mjs')
  if (inWorkspace && existsSync(inWorkspace)) return inWorkspace
  const installed = findUp(repo, 'node_modules/@cwdev/pkg-standards/bin/check.mjs')
  return installed ? join(installed, 'node_modules/@cwdev/pkg-standards/bin/check.mjs') : null
}

/**
 * What a hook runs for a repo: `{ label, cmd, args }` steps. Which scripts apply is the repo's own business (its
 * package.json declares `typecheck`, `test`, `build`); nothing is guessed from the kind of package.
 * - pre-commit: the standards checker (instant), on the repo, or on `app lib` at the workspace root.
 * - pre-push: the repo's `typecheck`, `test` and `build` scripts that exist.
 * (commit-msg is not a plan: it checks the message file git hands it.)
 */
export function planHook(hook, { scripts = {}, checker = null, isWorkspaceRoot = false }) {
  if (hook === 'pre-commit') {
    return checker ? [{ label: 'standards', cmd: process.execPath, args: [checker, ...(isWorkspaceRoot ? ['app', 'lib'] : ['.'])] }] : []
  }
  if (hook === 'pre-push') {
    return PUSH_SCRIPTS.filter(name => scripts[name]).map(name => ({ label: name, cmd: 'pnpm', args: ['run', name] }))
  }
  return []
}

export function readScripts(repo) {
  const path = join(repo, 'package.json')
  return existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')).scripts ?? {} : {}
}

/** Run the steps of a hook in `repo`, stopping at the first failure. Returns the process exit code. */
export function runSteps(steps, repo, log = console.error) {
  for (const step of steps) {
    log(`cw-ci: ${step.label}`)
    const { status } = spawnSync(step.cmd, step.args, { cwd: repo, stdio: 'inherit' })
    if (status !== 0) {
      log(`cw-ci: ${step.label} failed. Fix it, or skip the hook once with CW_CI_SKIP=1 (CI will still check).`)
      return status ?? 1
    }
  }
  return 0
}
