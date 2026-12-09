import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { checkRoleCreate, checkRoleDelete, planRolePermissions } from '../src/roleRules.ts'

const catalog = { projects: ['archive'] }
const editor = { name: 'editor', permissions: [{ entity: 'projects', action: 'view' }, { entity: 'legacy', action: 'view' }] }

describe('checkRoleCreate', () => {
  it('accepts a new simple name', () => {
    assert.equal(checkRoleCreate('content-editor', ['admin', 'user']), null)
  })
  it('rejects names that are not lowercase-hyphenated, and duplicates', () => {
    for (const bad of ['', 'Editor', 'editor role', '1editor', 'a:b', 'x'.repeat(49)]) assert.equal(checkRoleCreate(bad, [])?.status, 422, bad)
    assert.equal(checkRoleCreate('user', ['admin', 'user'])?.status, 409)
  })
})

describe('checkRoleDelete', () => {
  it('refuses a missing role, the protected roles, and a role users still hold', () => {
    assert.equal(checkRoleDelete(null, 0)?.status, 404)
    assert.equal(checkRoleDelete({ name: 'admin' }, 0)?.status, 400)
    assert.equal(checkRoleDelete({ name: 'user' }, 0)?.status, 400)
    assert.match(checkRoleDelete({ name: 'editor' }, 2)!.message, /2 users have this role/)
  })
  it('allows an unheld custom role', () => {
    assert.equal(checkRoleDelete({ name: 'editor' }, 0), null)
  })
})

describe('planRolePermissions', () => {
  it('refuses a missing role and the superadmin', () => {
    assert.deepEqual(planRolePermissions(null, [], catalog), { refusal: { status: 404, message: 'Role not found' } })
    assert.equal('refusal' in planRolePermissions({ name: 'admin', permissions: [] }, [], catalog), true)
  })
  it('stores declared pairs, deduped', () => {
    assert.deepEqual(planRolePermissions(editor, ['projects:archive', 'projects:archive', 'users:view'], catalog), {
      permissions: [{ entity: 'projects', action: 'archive' }, { entity: 'users', action: 'view' }],
    })
  })
  it('refuses a malformed string and a new undeclared pair', () => {
    assert.equal((planRolePermissions(editor, ['projects'], catalog) as { refusal: { status: number } }).refusal.status, 422)
    assert.match((planRolePermissions(editor, ['tasks:view'], catalog) as { refusal: { message: string } }).refusal.message, /not a declared permission/)
  })
  it('keeps an undeclared pair the role already holds, so saving never drops it silently', () => {
    assert.deepEqual(planRolePermissions(editor, ['legacy:view'], catalog), { permissions: [{ entity: 'legacy', action: 'view' }] })
  })
  it('accepts any well-formed pair while no catalog is declared', () => {
    assert.deepEqual(planRolePermissions(editor, ['billing:refund'], {}), { permissions: [{ entity: 'billing', action: 'refund' }] })
  })
})
