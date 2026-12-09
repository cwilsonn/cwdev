#!/usr/bin/env node
// Assembles the @cw workspace on a CI runner. Every package is its own git repo, and `workspace:*` siblings
// only resolve when the repos sit side by side under the workspace root, so a repo's CI cannot run on its own
// checkout. This clones the workspace repo, then every repo listed in its repos.json (path -> repo name), and
// puts the repo under test (already checked out by the workflow) in its place.
//
//   OWNER=<github org/user> TOKEN=<token able to read the repos> CALLER=<path of the checkout> CALLER_DIR=<its path in the workspace>
//   (GIT_BASE_URL overrides https://github.com, for tests)
//   node checkout-workspace.mjs <destination>
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, renameSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'

const { OWNER, TOKEN, CALLER, CALLER_DIR } = process.env
const dest = resolve(process.argv[2] ?? 'workspace')
for (const [name, value] of Object.entries({ OWNER, CALLER, CALLER_DIR })) if (!value) throw new Error(`${name} is required`)

// GIT_BASE_URL exists so the script can be tested against local repos; GitHub is the default.
const base = process.env.GIT_BASE_URL || 'https://github.com'
const authed = TOKEN && base.startsWith('https://') ? base.replace('https://', `https://x-access-token:${TOKEN}@`) : base
const clone = (repo, to) => execFileSync('git', ['clone', '--depth', '1', '--quiet', `${authed}/${OWNER}/${repo}.git`, to], { stdio: 'inherit' })

clone('cw-workspace', dest)
const repos = JSON.parse(readFileSync(join(dest, 'repos.json'), 'utf8'))
if (!(CALLER_DIR in repos)) throw new Error(`${CALLER_DIR} is not in repos.json`)

for (const [dir, repo] of Object.entries(repos)) {
  const to = join(dest, dir)
  mkdirSync(dirname(to), { recursive: true })
  if (dir === CALLER_DIR) renameSync(resolve(CALLER), to)
  else clone(repo, to)
}
console.log(`workspace assembled at ${dest} (${Object.keys(repos).length} repos, ${CALLER_DIR} from this run)`)
