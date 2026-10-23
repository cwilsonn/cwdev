import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

/**
 * Conventional Commits gate, no dependencies (node builtins only) so CI needs no install step. The rules are
 * mdpm's: `type(scope)?!?: description`, one of TYPES, a title of at most MAX_LENGTH characters.
 */
export const TYPES = ['feat', 'fix', 'docs', 'style', 'refactor', 'perf', 'test', 'build', 'ci', 'chore', 'revert']
export const MAX_LENGTH = 100

const SUBJECT = new RegExp(`^(${TYPES.join('|')})(\\([a-z0-9][a-z0-9._/-]*\\))?!?: \\S.*$`)
// Git-generated subjects that are not written by hand.
const EXEMPT = /^(Merge |Revert "|fixup! |squash! )/

/** Why a commit title is not acceptable, or null when it is. */
export function checkSubject(subject) {
  if (EXEMPT.test(subject)) return null
  if (!SUBJECT.test(subject)) {
    return `not a conventional commit (expected "<type>(<scope>)?: <description>", type one of ${TYPES.join(', ')})`
  }
  if (subject.length > MAX_LENGTH) return `title is ${subject.length} characters (max ${MAX_LENGTH})`
  return null
}

/** The first non-comment, non-blank line of a commit message file (what git uses as the title). */
export function subjectOfMessage(text) {
  return text.split('\n').find(line => line.trim() && !line.startsWith('#')) ?? ''
}

export const subjectFromFile = path => subjectOfMessage(readFileSync(path, 'utf8'))

/** Titles of the commits in a git range (`base..head`, or `HEAD` for all). */
export function subjectsInRange(range, cwd = process.cwd()) {
  return execFileSync('git', ['log', '--format=%s', range], { cwd, encoding: 'utf8' }).split('\n').filter(Boolean)
}

/** The failures among `subjects`: `[subject, reason]` pairs. */
export function failures(subjects) {
  return subjects.map(s => [s, checkSubject(s)]).filter(([, why]) => why)
}
