import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { checkBan, checkCreate, checkDelete, checkRoleChange, checkUnban } from '../src/userRules.ts'

const admin = { id: 'a1', role: 'admin' }
const manager = { id: 'm1', role: 'manager' }
const member = { id: 'u1', role: 'user', banned: false }
const otherAdmin = { id: 'a2', role: 'admin', banned: false }
const self = { id: 'a1', role: 'admin', banned: false }
const status = (r: { status: number } | null) => r?.status ?? null

describe('checkRoleChange', () => {
  it('lets a manager move a non-admin between non-admin roles', () => {
    assert.equal(checkRoleChange(manager, member, 'editor', ['a1']), null)
  })
  it('keeps granting and revoking admin to the superadmin', () => {
    assert.equal(status(checkRoleChange(manager, member, 'admin', ['a1'])), 403)
    assert.equal(status(checkRoleChange(manager, otherAdmin, 'user', ['a1', 'a2'])), 403)
    assert.equal(checkRoleChange(admin, member, 'admin', ['a1']), null)
    assert.equal(checkRoleChange(admin, otherAdmin, 'user', ['a1', 'a2']), null)
  })
  it('refuses self-demotion, a missing account, and demoting the last active admin', () => {
    assert.equal(status(checkRoleChange(admin, self, 'user', ['a1', 'a2'])), 400)
    assert.equal(status(checkRoleChange(admin, undefined, 'user', ['a1'])), 404)
    // The actor is an admin by role but banned meanwhile, so the target is the only active one.
    assert.equal(status(checkRoleChange(admin, otherAdmin, 'user', ['a2'])), 409)
  })
  it('treats an unassigned role as the default role', () => {
    assert.equal(checkRoleChange(manager, { id: 'u2', role: null, banned: null }, 'user', []), null)
  })
})

describe('checkBan / checkDelete', () => {
  it('refuses acting on oneself, on an admin without being one, and on the last active admin', () => {
    for (const check of [checkBan, checkDelete]) {
      assert.equal(status(check(admin, self, ['a1'])), 400)
      assert.equal(status(check(manager, otherAdmin, ['a1', 'a2'])), 403)
      assert.equal(status(check(admin, otherAdmin, ['a2'])), 409)
      assert.equal(check(admin, otherAdmin, ['a1', 'a2']), null)
      assert.equal(check(manager, member, ['a1']), null)
    }
  })
  it('lets a banned admin be deleted even when no active admin is left besides the actor', () => {
    assert.equal(checkDelete(admin, { ...otherAdmin, banned: true }, ['a1']), null)
  })
})

describe('checkUnban / checkCreate', () => {
  it('needs an admin to unban an admin or to create an admin', () => {
    assert.equal(status(checkUnban(manager, { ...otherAdmin, banned: true })), 403)
    assert.equal(checkUnban(manager, { ...member, banned: true }), null)
    assert.equal(status(checkCreate(manager, 'admin')), 403)
    assert.equal(checkCreate(manager, 'editor'), null)
    assert.equal(checkCreate(admin, 'admin'), null)
  })
})
