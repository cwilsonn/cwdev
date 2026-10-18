import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  DEFAULT_ROLE,
  NO_PERMISSIONS,
  OPERATIONS,
  SUPERADMIN_ROLE,
  SYSTEM_DOMAINS,
  isPermissionRequest,
  resolvedHasPermission,
  roleHasPermission,
  shellAllows,
  type ResolvedPermissions,
  type RoleWithPermissions,
} from '../src/rbac.ts'

const editor: RoleWithPermissions = {
  id: '1',
  name: 'editor',
  description: null,
  permissions: [{ domain: 'users', operation: 'view' }, { domain: 'roles', operation: 'view' }],
}
// Empty on purpose: the bypass must not depend on stored permissions.
const superadmin: RoleWithPermissions = { id: '2', name: SUPERADMIN_ROLE, description: null, permissions: [] }

const editorResolved: ResolvedPermissions = { role: 'editor', isSuperadmin: false, permissions: editor.permissions }
const superResolved: ResolvedPermissions = { role: SUPERADMIN_ROLE, isSuperadmin: true, permissions: [] }

describe('roleHasPermission', () => {
  it('grants an exact (domain, operation) match', () => assert.equal(roleHasPermission(editor, 'users', 'view'), true))
  it('denies an operation the role lacks', () => assert.equal(roleHasPermission(editor, 'users', 'delete'), false))
  it('denies an unknown domain', () => assert.equal(roleHasPermission(editor, 'billing', 'view'), false))
  it('does not match across domains or operations', () => assert.equal(roleHasPermission(editor, 'roles', 'users'), false))
  it('lets the superadmin role do anything, even with no stored permissions', () => {
    assert.equal(roleHasPermission(superadmin, 'billing', 'delete'), true)
  })
  it('denies a missing role', () => {
    assert.equal(roleHasPermission(null, 'users', 'view'), false)
    assert.equal(roleHasPermission(undefined, 'users', 'view'), false)
  })
})

describe('resolvedHasPermission (client side of the same rule)', () => {
  it('agrees with roleHasPermission for the editor', () => {
    for (const domain of [...SYSTEM_DOMAINS, 'billing']) {
      for (const op of OPERATIONS) {
        assert.equal(resolvedHasPermission(editorResolved, domain, op), roleHasPermission(editor, domain, op), `${domain}:${op}`)
      }
    }
  })
  it('agrees for the superadmin', () => assert.equal(resolvedHasPermission(superResolved, 'billing', 'delete'), roleHasPermission(superadmin, 'billing', 'delete')))
  it('grants nothing to nobody', () => {
    assert.equal(resolvedHasPermission(NO_PERMISSIONS, 'users', 'view'), false)
    assert.equal(resolvedHasPermission(null, 'users', 'view'), false)
  })
})

describe('shellAllows', () => {
  it('allows an unguarded item', () => assert.equal(shellAllows(NO_PERMISSIONS), true))
  it('checks a (domain, operation) pair', () => {
    assert.equal(shellAllows(editorResolved, { domain: 'users', operation: 'view' }), true)
    assert.equal(shellAllows(editorResolved, { domain: 'users', operation: 'delete' }), false)
  })
  it('denies what is not a pair, even for the superadmin', () => {
    assert.equal(shellAllows(superResolved, 'secret'), false)
    assert.equal(shellAllows(superResolved, null), false)
    assert.equal(shellAllows(superResolved, { domain: 'users' }), false)
    assert.equal(shellAllows(superResolved, 42), false)
  })
})

describe('constants', () => {
  it('keeps the model stable', () => {
    assert.equal(isPermissionRequest({ domain: 'a', operation: 'b' }), true)
    assert.deepEqual([...OPERATIONS], ['view', 'create', 'edit', 'delete'])
    assert.equal(DEFAULT_ROLE, 'user')
  })
})
