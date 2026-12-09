import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { findUp } from './hooks.mjs'

/** The workspace root above `from` (the directory with pnpm-workspace.yaml), or null. */
export const findWorkspaceRoot = from => findUp(from, 'pnpm-workspace.yaml')

/** The git repos of a workspace: the root itself and every `app/*` and `lib/*` directory that has its own `.git`. */
export function listRepos(root) {
  const repos = existsSync(join(root, '.git')) ? [root] : []
  for (const group of ['app', 'lib']) {
    const dir = join(root, group)
    if (!existsSync(dir)) continue
    for (const name of readdirSync(dir).sort()) {
      const path = join(dir, name)
      if (statSync(path).isDirectory() && existsSync(join(path, '.git'))) repos.push(path)
    }
  }
  return repos
}

const git = (repo, ...args) => execFileSync('git', ['-C', repo, ...args], { encoding: 'utf8' }).trim()

/** Point every repo's `core.hooksPath` at the shared hooks directory (a per-repo setting in .git/config, never committed). */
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
