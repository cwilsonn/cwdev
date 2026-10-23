import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  ACTIONS,
  DEFAULT_ROLE,
  SIGNED_OUT_PERMISSIONS,
  SUPERADMIN_ROLE,
  SYSTEM_ENTITIES,
  decideAccess,
  effectiveRoleName,
  entityOperationAction,
  hasPermission,
  isPermission,
  isSuperadminRole,
  pageDenial,
  parsePermission,
  permissionKey,
  permissionKeys,
  roleHasPermission,
  samePermissions,
  type RoleWithPermissions,
  type UserPermissions,
} from '../src/rbac.ts'

const editor: RoleWithPermissions = {
  id: '1',
  name: 'editor',
  description: null,
  permissions: [{ entity: 'users', action: 'view' }, { entity: 'roles', action: 'view' }],
}
// Empty on purpose: the bypass must not depend on stored permissions.
const superadmin: RoleWithPermissions = { id: '2', name: SUPERADMIN_ROLE, description: null, permissions: [] }

const editorUser: UserPermissions = { role: 'editor', isSuperadmin: false, permissions: permissionKeys(editor.permissions) }
const superadminUser: UserPermissions = { role: SUPERADMIN_ROLE, isSuperadmin: true, permissions: [] }

describe('the entity:action string', () => {
  it('is written and read back as the stored pair', () => {
    assert.equal(permissionKey('projects', 'edit'), 'projects:edit')
    assert.deepEqual(parsePermission('projects:edit'), { entity: 'projects', action: 'edit' })
    assert.deepEqual(parsePermission('projects:someCustomAction'), { entity: 'projects', action: 'someCustomAction' })
    assert.deepEqual(permissionKeys(editor.permissions), ['users:view', 'roles:view'])
  })
  it('rejects anything that is not exactly one entity and one action', () => {
    for (const bad of ['projects', ':edit', 'projects:', 'a:b:c', 'a b:c', 'a:b c', '', ' ', null, undefined, 42, {}, ['a:b'], { entity: 'a', action: 'b' }]) {
      assert.equal(isPermission(bad), false, JSON.stringify(bad))
      assert.equal(parsePermission(bad), null, JSON.stringify(bad))
    }
  })
})

describe('roleHasPermission', () => {
  it('grants an exact entity:action match', () => assert.equal(roleHasPermission(editor, 'users:view'), true))
  it('denies an action the role lacks', () => assert.equal(roleHasPermission(editor, 'users:delete'), false))
  it('denies an unknown entity', () => assert.equal(roleHasPermission(editor, 'billing:view'), false))
  it('does not match a swapped entity and action', () => assert.equal(roleHasPermission(editor, 'view:users'), false))
  it('lets the superadmin role do anything, even with no stored permissions', () => {
    assert.equal(roleHasPermission(superadmin, 'billing:delete'), true)
  })
  it('never grants a malformed permission, even to the superadmin', () => {
    assert.equal(roleHasPermission(superadmin, 'billing'), false)
    assert.equal(roleHasPermission(editor, 'users'), false)
  })
  it('denies a missing role', () => {
    assert.equal(roleHasPermission(null, 'users:view'), false)
    assert.equal(roleHasPermission(undefined, 'users:view'), false)
  })
})

describe('hasPermission (the browser side of the same rule, and what the UI asks)', () => {
  it('agrees with roleHasPermission for the editor on every system entity and action', () => {
    for (const entity of [...SYSTEM_ENTITIES, 'billing']) {
      for (const action of ACTIONS) {
        const permission = permissionKey(entity, action)
        assert.equal(hasPermission(editorUser, permission), roleHasPermission(editor, permission), permission)
      }
    }
  })
  it('agrees for the superadmin', () => {
    assert.equal(hasPermission(superadminUser, 'billing:delete'), roleHasPermission(superadmin, 'billing:delete'))
  })
  it('grants nothing to nobody', () => {
    assert.equal(hasPermission(SIGNED_OUT_PERMISSIONS, 'users:view'), false)
    assert.equal(hasPermission(null, 'users:view'), false)
  })
  it('is true when nothing is required, even for nobody', () => {
    assert.equal(hasPermission(SIGNED_OUT_PERMISSIONS), true)
    assert.equal(hasPermission(null), true)
  })
  it('requires every entry of a list', () => {
    assert.equal(hasPermission(editorUser, ['users:view', 'roles:view']), true)
    assert.equal(hasPermission(editorUser, ['users:view', 'roles:delete']), false)
    assert.equal(hasPermission(superadminUser, ['users:view', 'roles:delete']), true)
  })
  it('denies what is not an entity:action string or a list of them, even for the superadmin', () => {
    for (const bad of ['secret', '', null, 42, {}, { entity: 'users', action: 'view' }, [], ['users:view', 'secret'], [null]]) {
      assert.equal(hasPermission(superadminUser, bad), false, JSON.stringify(bad))
    }
  })
})

describe('samePermissions', () => {
  const a: UserPermissions = { role: 'editor', isSuperadmin: false, permissions: ['users:view', 'roles:view'] }
  it('ignores the order of the permissions', () => assert.equal(samePermissions(a, { ...a, permissions: ['roles:view', 'users:view'] }), true))
  it('sees a permission added, removed, or replaced', () => {
    assert.equal(samePermissions(a, { ...a, permissions: [...a.permissions, 'users:edit'] }), false)
    assert.equal(samePermissions(a, { ...a, permissions: ['users:view'] }), false)
    assert.equal(samePermissions(a, { ...a, permissions: ['users:view', 'users:edit'] }), false)
  })
  it('sees a role or superadmin change', () => {
    assert.equal(samePermissions(a, { ...a, role: 'viewer' }), false)
    assert.equal(samePermissions(a, { ...a, isSuperadmin: true }), false)
    assert.equal(samePermissions(SIGNED_OUT_PERMISSIONS, a), false)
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

describe('decideAccess (what requirePermission enforces)', () => {
  const roles: Record<string, RoleWithPermissions> = { editor }
  const loaded: string[] = []
  const loadRole = async (name: string) => { loaded.push(name); return roles[name] ?? null }

  it('answers 401 when nobody is signed in, without loading a role', async () => {
    loaded.length = 0
    assert.deepEqual(await decideAccess(null, 'users:view', loadRole), { allowed: false, status: 401, message: 'Unauthorized' })
    assert.deepEqual(loaded, [])
  })
  it('allows a role that has the permission', async () => {
    assert.deepEqual(await decideAccess({ role: 'editor' }, 'users:view', loadRole), { allowed: true })
  })
  it('answers 403 naming the missing permission', async () => {
    assert.deepEqual(await decideAccess({ role: 'editor' }, 'users:delete', loadRole), { allowed: false, status: 403, message: 'Forbidden: missing users:delete permission' })
  })
  it('answers 403 for a role that has no row, and for a user with no role (the default role has none either)', async () => {
    assert.equal((await decideAccess({ role: 'ghost' }, 'users:view', loadRole)).allowed, false)
    loaded.length = 0
    assert.equal((await decideAccess({ role: null }, 'users:view', loadRole)).allowed, false)
    assert.deepEqual(loaded, [DEFAULT_ROLE])
  })
  it('answers 403 for a malformed permission, even for the superadmin, without a lookup', async () => {
    loaded.length = 0
    const decision = await decideAccess({ role: SUPERADMIN_ROLE }, 'users', loadRole)
    assert.equal(decision.allowed, false)
    assert.equal(!decision.allowed && decision.status, 403)
    assert.deepEqual(loaded, [])
  })
  it('lets the superadmin through without a lookup', async () => {
    loaded.length = 0
    assert.deepEqual(await decideAccess({ role: SUPERADMIN_ROLE }, 'billing:delete', loadRole), { allowed: true })
    assert.deepEqual(loaded, [])
  })
})

describe('pageDenial', () => {
  const viewer: UserPermissions = { role: 'viewer', isSuperadmin: false, permissions: ['projects:view'] }
  const admin: UserPermissions = { role: 'admin', isSuperadmin: true, permissions: [] }
  const projectsView = 'projects:view'
  const usersView = 'users:view'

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
  it('lets the superadmin through every permission', () => {
    assert.equal(pageDenial(usersView, admin), null)
  })
  it('requires every permission of a list', () => {
    assert.equal(pageDenial([projectsView, usersView], viewer)?.status, 403)
    assert.equal(pageDenial([projectsView, usersView], admin), null)
    assert.equal(pageDenial([projectsView], viewer), null)
  })
  it('fails closed on anything that is not an entity:action string or a list of them, even for the superadmin', () => {
    for (const bad of ['projects', null, 42, [], [undefined], [projectsView, 'x'], { entity: 'projects', action: 'view' }, 'projects']) {
      assert.equal(pageDenial(bad, admin)?.status, 403, JSON.stringify(bad))
    }
  })
})

describe('entityOperationAction', () => {
  it('maps reading to view and writing to create / edit / delete', () => {
    assert.deepEqual(['list', 'get', 'create', 'update', 'delete'].map(entityOperationAction), ['view', 'view', 'create', 'edit', 'delete'])
  })
  it('knows nothing else, including names that exist on every object', () => {
    for (const op of ['remove', '', 'toString', '__proto__', 'constructor']) assert.equal(entityOperationAction(op), undefined, op)
  })
})
