#!/usr/bin/env node
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'
import { failures, subjectFromFile, subjectsInRange } from '../src/commits.mjs'
import { findStandardsChecker, planHook, readScripts, runSteps } from '../src/hooks.mjs'
import { findWorkspaceRoot, install, status, uninstall } from '../src/install.mjs'
import { createStaticServer } from '../src/static-server.mjs'

const HOOKS_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'hooks')
const USAGE = `cw-ci <command>

  check-commits <base>..<head>   check every commit title in a range (HEAD: all)
  check-commits --message "<t>"  check one title (a PR title)
  check-commits --file <path>    check a commit message file (the commit-msg hook)
  run <hook> [args]              commit-msg | pre-commit | pre-push, as git runs them
  install                        point every repo of the workspace at the shared hooks
  uninstall                      undo that
  status                         show each repo's hooks path
  serve [dir] [port]             serve a generated site (default .output/public, 4173) for the a11y gate`

const [command, ...args] = process.argv.slice(2)
const repoRoot = () => execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim()

function report(subjects) {
  const bad = failures(subjects)
  for (const [subject, why] of bad) console.error(`✗ ${subject}\n    ${why}`)
  if (bad.length) console.error(`\n${bad.length} invalid commit title(s). Titles: type(scope): description, at most 100 characters; put detail in the body.`)
  else console.log('✓ commit titles OK')
  return bad.length ? 1 : 0
}

function main() {
  if (command === 'check-commits') {
    const [flag, value] = args
    if (!flag) throw new Error('usage: check-commits <base>..<head> | --message <text> | --file <path>')
    if (flag === '--message') return report([value.split('\n')[0]])
    if (flag === '--file') return report([subjectFromFile(value)])
    return report(subjectsInRange(flag))
  }
  if (command === 'run') {
    const [hook, ...hookArgs] = args
    if (process.env.CW_CI_SKIP) return 0
    if (hook === 'commit-msg') return report([subjectFromFile(hookArgs[0])])
    const repo = repoRoot()
    const root = findWorkspaceRoot(repo)
    const steps = planHook(hook, { scripts: readScripts(repo), checker: findStandardsChecker(repo), isWorkspaceRoot: root === repo })
    return runSteps(steps, repo)
  }
  if (command === 'install' || command === 'uninstall' || command === 'status') {
    const root = findWorkspaceRoot(process.cwd()) ?? findWorkspaceRoot(HOOKS_DIR)
    if (!root) throw new Error('no pnpm-workspace.yaml found above here')
    const show = (repo, extra = '') => console.log(`${relative(root, repo) || '.'}${extra}`)
    if (command === 'status') for (const [repo, path] of status(root)) show(repo, `  ${path ?? '(no hooks)'}`)
    else for (const repo of (command === 'install' ? install(root, HOOKS_DIR) : uninstall(root))) show(repo)
    return 0
  }
  if (command === 'serve') {
    const [dir = '.output/public', port = '4173'] = args
    createStaticServer(dir).listen(Number(port), '127.0.0.1', () => console.log(`Serving ${dir} on http://127.0.0.1:${port}`))
    return null
  }
  console.error(USAGE)
  return command ? 1 : 0
}

// `null`: a long-running command (serve) keeps the process alive.
try { const code = main(); if (code !== null) process.exit(code) }
catch (error) { console.error(`cw-ci: ${error.message}`); process.exit(2) }
