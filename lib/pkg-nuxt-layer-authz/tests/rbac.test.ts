import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  DEFAULT_ROLE,
  OPERATIONS,
  SIGNED_OUT_PERMISSIONS,
  SUPERADMIN_ROLE,
  SYSTEM_DOMAINS,
  decideAccess,
  effectiveRoleName,
  isPermissionTuple,
  hasPermission,
  isSuperadminRole,
  pageDenial,
  entityOperationPermission,
  roleHasPermission,
  type RoleWithPermissions,
  type UserPermissions,
} from '../src/rbac.ts'

const editor: RoleWithPermissions = {
  id: '1',
  name: 'editor',
  description: null,
  permissions: [{ domain: 'users', operation: 'view' }, { domain: 'roles', operation: 'view' }],
}
// Empty on purpose: the bypass must not depend on stored permissions.
const superadmin: RoleWithPermissions = { id: '2', name: SUPERADMIN_ROLE, description: null, permissions: [] }

const editorUser: UserPermissions = { role: 'editor', isSuperadmin: false, permissions: editor.permissions }
const superadminUser: UserPermissions = { role: SUPERADMIN_ROLE, isSuperadmin: true, permissions: [] }

describe('roleHasPermission', () => {
  it('grants an exact (domain, operation) match', () => assert.equal(roleHasPermission(editor, 'users', 'view'), true))
  it('denies an operation the role lacks', () => assert.equal(roleHasPermission(editor, 'users', 'delete'), false))
  it('denies an unknown domain', () => assert.equal(roleHasPermission(editor, 'billing', 'view'), false))
  it('does not match a swapped domain and operation', () => assert.equal(roleHasPermission(editor, 'view', 'users'), false))
  it('lets the superadmin role do anything, even with no stored permissions', () => {
    assert.equal(roleHasPermission(superadmin, 'billing', 'delete'), true)
  })
  it('denies a missing role', () => {
    assert.equal(roleHasPermission(null, 'users', 'view'), false)
    assert.equal(roleHasPermission(undefined, 'users', 'view'), false)
  })
})

describe('hasPermission (the browser side of the same rule, and what the shell asks)', () => {
  it('agrees with roleHasPermission for the editor on every system domain and operation', () => {
    for (const domain of [...SYSTEM_DOMAINS, 'billing']) {
      for (const operation of OPERATIONS) {
        assert.equal(hasPermission(editorUser, { domain, operation }), roleHasPermission(editor, domain, operation), `${domain}:${operation}`)
      }
    }
  })
  it('agrees for the superadmin', () => {
    assert.equal(hasPermission(superadminUser, { domain: 'billing', operation: 'delete' }), roleHasPermission(superadmin, 'billing', 'delete'))
  })
  it('grants nothing to nobody', () => {
    assert.equal(hasPermission(SIGNED_OUT_PERMISSIONS, { domain: 'users', operation: 'view' }), false)
    assert.equal(hasPermission(null, { domain: 'users', operation: 'view' }), false)
  })
  it('is true when nothing is required, even for nobody', () => {
    assert.equal(hasPermission(SIGNED_OUT_PERMISSIONS), true)
    assert.equal(hasPermission(null), true)
  })
  it('denies what is not a pair, even for the superadmin', () => {
    assert.equal(hasPermission(superadminUser, 'secret'), false)
    assert.equal(hasPermission(superadminUser, null), false)
    assert.equal(hasPermission(superadminUser, { domain: 'users' }), false)
    assert.equal(hasPermission(superadminUser, 42), false)
  })
})

describe('role names', () => {
  it('falls back to the default role when none is assigned', () => {
    assert.equal(effectiveRoleName(undefined), DEFAULT_ROLE)
    assert.equal(effectiveRoleName(null), DEFAULT_ROLE)
    assert.equal(effectiveRoleName(''), DEFAULT_ROLE)
    assert.equal(effectiveRoleName('editor'), 'editor')
  })
  it('knows the superadmin role', () => {
    assert.equal(isSuperadminRole(SUPERADMIN_ROLE), true)
    assert.equal(isSuperadminRole('editor'), false)
    assert.equal(isSuperadminRole(null), false)
  })
  it('does not give a signed-out visitor the default role', () => assert.equal(SIGNED_OUT_PERMISSIONS.role, null))
})

describe('isPermissionTuple', () => {
  it('accepts a pair and rejects the rest', () => {
    assert.equal(isPermissionTuple({ domain: 'a', operation: 'b' }), true)
    assert.equal(isPermissionTuple({ domain: 'a' }), false)
    assert.equal(isPermissionTuple('a:b'), false)
    assert.equal(isPermissionTuple(null), false)
  })
})

describe('decideAccess (what requirePermission enforces)', () => {
  const roles: Record<string, RoleWithPermissions> = { editor }
  const loaded: string[] = []
  const loadRole = async (name: string) => { loaded.push(name); return roles[name] ?? null }

  it('answers 401 when nobody is signed in, without loading a role', async () => {
    loaded.length = 0
    assert.deepEqual(await decideAccess(null, 'users', 'view', loadRole), { allowed: false, status: 401, message: 'Unauthorized' })
    assert.deepEqual(loaded, [])
  })
  it('allows a role that has the permission', async () => {
    assert.deepEqual(await decideAccess({ role: 'editor' }, 'users', 'view', loadRole), { allowed: true })
  })
  it('answers 403 naming the missing permission', async () => {
    assert.deepEqual(await decideAccess({ role: 'editor' }, 'users', 'delete', loadRole), { allowed: false, status: 403, message: 'Forbidden: missing users:delete permission' })
  })
  it('answers 403 for a role that has no row, and for a user with no role (the default role has none either)', async () => {
    assert.equal((await decideAccess({ role: 'ghost' }, 'users', 'view', loadRole)).allowed, false)
    loaded.length = 0
    assert.equal((await decideAccess({ role: null }, 'users', 'view', loadRole)).allowed, false)
    assert.deepEqual(loaded, [DEFAULT_ROLE])
  })
  it('lets the superadmin through without a lookup', async () => {
    loaded.length = 0
    assert.deepEqual(await decideAccess({ role: SUPERADMIN_ROLE }, 'billing', 'delete', loadRole), { allowed: true })
    assert.deepEqual(loaded, [])
  })
})

describe('pageDenial', () => {
  const viewer: UserPermissions = { role: 'viewer', isSuperadmin: false, permissions: [{ domain: 'projects', operation: 'view' }] }
  const admin: UserPermissions = { role: 'admin', isSuperadmin: true, permissions: [] }
  const projectsView = { domain: 'projects', operation: 'view' }
  const usersView = { domain: 'users', operation: 'view' }

  it('opens a page that declares nothing, for anyone', () => {
    assert.equal(pageDenial(undefined, viewer), null)
    assert.equal(pageDenial(undefined, SIGNED_OUT_PERMISSIONS), null)
  })
  it('answers 401 when nobody is signed in', () => {
    assert.equal(pageDenial(projectsView, SIGNED_OUT_PERMISSIONS)?.status, 401)
    assert.equal(pageDenial(projectsView, null)?.status, 401)
  })
  it('answers 403 when the role lacks the permission, and lets a holder in', () => {
    assert.equal(pageDenial(usersView, viewer)?.status, 403)
    assert.equal(pageDenial(projectsView, viewer), null)
  })
  it('lets the superadmin through every pair', () => {
    assert.equal(pageDenial(usersView, admin), null)
  })
  it('requires every permission of a list', () => {
    assert.equal(pageDenial([projectsView, usersView], viewer)?.status, 403)
    assert.equal(pageDenial([projectsView, usersView], admin), null)
    assert.equal(pageDenial([projectsView], viewer), null)
  })
  it('fails closed on anything that is not a pair, even for the superadmin', () => {
    for (const bad of ['projects', null, 42, [], [undefined], [projectsView, 'x'], { domain: 'projects' }]) {
      assert.equal(pageDenial(bad, admin)?.status, 403, JSON.stringify(bad))
    }
  })
})

describe('entityOperationPermission', () => {
  it('maps reading to view and writing to create / edit / delete', () => {
    assert.deepEqual(['list', 'get', 'create', 'update', 'delete'].map(entityOperationPermission), ['view', 'view', 'create', 'edit', 'delete'])
  })
  it('knows nothing else, including names that exist on every object', () => {
    for (const op of ['remove', '', 'toString', '__proto__', 'constructor']) assert.equal(entityOperationPermission(op), undefined, op)
  })
})
