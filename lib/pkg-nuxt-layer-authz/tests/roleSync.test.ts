import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { planRoleSync, validateRolesConfig, type ExistingRoles } from '../src/roleSync.ts'

const none: ExistingRoles = { roles: [], permissions: [] }
const config = { editor: { description: 'Edits', permissions: { articles: ['view', 'edit'], files: ['view'] } } }

describe('planRoleSync', () => {
  it('always creates the superadmin and default roles, even with no config', () => {
    const plan = planRoleSync({}, none)
    assert.deepEqual(plan.rolesToCreate.map(r => r.name).sort(), ['admin', 'user'])
    assert.deepEqual(plan.permissionsToAdd, [])
  })
  it('creates configured roles with their permissions', () => {
    const plan = planRoleSync(config, none)
    assert.ok(plan.rolesToCreate.some(r => r.name === 'editor' && r.description === 'Edits'))
    assert.deepEqual(plan.permissionsToAdd.map(p => `${p.roleName}:${p.domain}:${p.operation}`).sort(), ['editor:articles:edit', 'editor:articles:view', 'editor:files:view'])
  })
  it('lets the config describe and give permissions to the default role', () => {
    const plan = planRoleSync({ user: { permissions: { articles: ['view'] } } }, none)
    assert.equal(plan.rolesToCreate.filter(r => r.name === 'user').length, 1)
    assert.deepEqual(plan.permissionsToAdd, [{ roleName: 'user', domain: 'articles', operation: 'view' }])
  })
  it('only adds what is missing and is a no-op the second time', () => {
    const existing: ExistingRoles = {
      roles: [{ id: 'a', name: 'admin' }, { id: 'u', name: 'user' }, { id: 'e', name: 'editor' }],
      permissions: [{ roleId: 'e', domain: 'articles', operation: 'view' }],
    }
    const plan = planRoleSync(config, existing)
    assert.deepEqual(plan.rolesToCreate, [])
    assert.deepEqual(plan.permissionsToAdd.map(p => `${p.domain}:${p.operation}`).sort(), ['articles:edit', 'files:view'])
    const complete: ExistingRoles = { ...existing, permissions: [...existing.permissions, { roleId: 'e', domain: 'articles', operation: 'edit' }, { roleId: 'e', domain: 'files', operation: 'view' }] }
    assert.deepEqual(planRoleSync(config, complete), { rolesToCreate: [], permissionsToAdd: [] })
  })
  it('never removes anything (add-only)', () => {
    const existing: ExistingRoles = { roles: [{ id: 'e', name: 'editor' }], permissions: [{ roleId: 'e', domain: 'legacy', operation: 'delete' }] }
    const plan = planRoleSync({ editor: { permissions: { articles: ['view'] } } }, existing)
    assert.deepEqual(plan.permissionsToAdd, [{ roleName: 'editor', domain: 'articles', operation: 'view' }])
  })
  it('dedupes repeated operations', () => {
    const plan = planRoleSync({ editor: { permissions: { articles: ['view', 'view'] } } }, none)
    assert.equal(plan.permissionsToAdd.length, 1)
  })
})

describe('validateRolesConfig', () => {
  it('accepts nothing, and the documented shape', () => {
    assert.deepEqual(validateRolesConfig(undefined), {})
    assert.equal(validateRolesConfig(config), config)
  })
  it('rejects shapes that would silently do nothing', () => {
    for (const bad of [[], 'x', { editor: [] }, { editor: { permissions: ['view'] } }, { editor: { permissions: { articles: 'view' } } }, { editor: { permissions: { articles: [1] } } }, { editor: { description: 3 } }, { '': {} }]) {
      assert.throws(() => validateRolesConfig(bad), Error, JSON.stringify(bad))
    }
  })
})
