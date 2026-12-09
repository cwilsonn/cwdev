import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { findUp } from './hooks.mjs'

/** The workspace root above `from` (the directory with pnpm-workspace.yaml), or null. */
export const findWorkspaceRoot = from => findUp(from, 'pnpm-workspace.yaml')

/** The repos the hooks go into: the monorepo root, when it is a git repo. A list, so `install` reports what it touched. */
export function listRepos(root) {
  return existsSync(join(root, '.git')) ? [root] : []
}

const git = (repo, ...args) => execFileSync('git', ['-C', repo, ...args], { encoding: 'utf8' }).trim()

/** Point the repo's `core.hooksPath` at the shared hooks directory (a per-repo setting in .git/config, never committed). */
export function install(root, hooksDir) {
  const repos = listRepos(root)
  for (const repo of repos) git(repo, 'config', 'core.hooksPath', hooksDir)
  return repos
}

/** Remove that setting again. */
export function uninstall(root) {
  const repos = listRepos(root)
  for (const repo of repos) {
    try { git(repo, 'config', '--unset', 'core.hooksPath') }
    catch { /* not set */ }
  }
  return repos
}

/** `[repo, hooksPath | null]` for each repo. */
export function status(root) {
  return listRepos(root).map((repo) => {
    try { return [repo, git(repo, 'config', '--get', 'core.hooksPath')] }
    catch { return [repo, null] }
  })
}
