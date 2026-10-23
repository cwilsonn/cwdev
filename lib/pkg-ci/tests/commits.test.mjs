import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { MAX_LENGTH, checkSubject, failures, subjectOfMessage } from '../src/commits.mjs'

describe('checkSubject', () => {
  it('accepts conventional titles, with scope and breaking marker', () => {
    for (const ok of ['feat: add a thing', 'fix(authn): handle the reset link', 'refactor(core)!: rename the contract', 'ci(deps): bump actions', 'docs(standards): x', 'chore: y', 'feat(a.b/c-d_e): ok'.replace('_', '-')]) {
      assert.equal(checkSubject(ok), null, ok)
    }
  })
  it('rejects a title that is not conventional', () => {
    for (const bad of ['added a thing', 'Feat: capital type', 'feat:no space', 'feat: ', 'feat(): empty scope', 'feat(Scope): uppercase scope', 'wip', 'unknown(scope): x']) {
      assert.match(checkSubject(bad) ?? '', /not a conventional commit/, bad)
    }
  })
  it(`rejects a title over ${MAX_LENGTH} characters and accepts exactly ${MAX_LENGTH}`, () => {
    const at = `feat: ${'x'.repeat(MAX_LENGTH - 6)}`
    assert.equal(at.length, MAX_LENGTH)
    assert.equal(checkSubject(at), null)
    assert.match(checkSubject(`${at}x`) ?? '', /101 characters/)
  })
  it('leaves the titles git writes alone', () => {
    for (const exempt of ['Merge branch main into x', 'Revert "feat: y"', 'fixup! feat: z', 'squash! feat: z']) assert.equal(checkSubject(exempt), null, exempt)
  })
})

describe('subjectOfMessage', () => {
  it('takes the first line that is not blank or a comment', () => {
    assert.equal(subjectOfMessage('\n# a comment\nfeat: real title\n\nbody'), 'feat: real title')
    assert.equal(subjectOfMessage('# only a comment\n'), '')
  })
  it('an empty message fails the check', () => assert.ok(checkSubject(subjectOfMessage('# nothing'))))
})

describe('failures', () => {
  it('pairs each bad title with its reason', () => {
    const bad = failures(['feat: fine', 'nope', `fix: ${'y'.repeat(120)}`])
    assert.deepEqual(bad.map(([s]) => s.slice(0, 4)), ['nope', 'fix:'])
  })
})
