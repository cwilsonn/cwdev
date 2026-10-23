import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { decideGrant, parseAdminEmails } from '../src/bootstrap.ts'

describe('parseAdminEmails', () => {
  it('takes one email, a separated string, or a list; lowercased and deduped', () => {
    assert.deepEqual(parseAdminEmails('Me@Example.com').emails, ['me@example.com'])
    assert.deepEqual(parseAdminEmails('a@x.io, b@x.io;c@x.io  a@x.io').emails, ['a@x.io', 'b@x.io', 'c@x.io'])
    assert.deepEqual(parseAdminEmails(['a@x.io', 'A@X.IO', 'b@x.io']).emails, ['a@x.io', 'b@x.io'])
  })
  it('is empty for nothing', () => {
    for (const none of [undefined, null, '', '  ', [], 42, {}]) assert.deepEqual(parseAdminEmails(none), { emails: [], invalid: [] }, JSON.stringify(none))
  })
  it('reports what is not an email instead of using it', () => {
    assert.deepEqual(parseAdminEmails('a@x.io, nope, b@, @c.io, d@e'), { emails: ['a@x.io'], invalid: ['nope', 'b@', '@c.io', 'd@e'] })
  })
})

describe('decideGrant', () => {
  const user = (role: string | null, emailVerified: boolean) => ({ role, emailVerified })
  const operator = { create: false, requireVerified: false }
  const boot = { create: true, requireVerified: true }

  it('does nothing for an account that is already the superadmin', () => {
    assert.equal(decideGrant(user('admin', false), operator), 'already-admin')
    assert.equal(decideGrant(user('admin', true), boot), 'already-admin')
  })
  it('lets the operator promote an account whether or not its email is verified', () => {
    assert.equal(decideGrant(user('user', false), operator), 'promote')
    assert.equal(decideGrant(user(null, true), operator), 'promote')
  })
  it('promotes at boot only a verified account: an unverified one may have been registered by someone else', () => {
    assert.equal(decideGrant(user('user', true), boot), 'promote')
    assert.equal(decideGrant(user('user', false), boot), 'skip-unverified')
  })
  it('creates the account only when asked to, and otherwise reports there is none', () => {
    assert.equal(decideGrant(undefined, operator), 'not-found')
    assert.equal(decideGrant(undefined, { create: true, requireVerified: false }), 'create')
    assert.equal(decideGrant(undefined, boot), 'create')
  })
})
