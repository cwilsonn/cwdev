import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { catalogEntities, inCatalog, validateActionCatalog } from '../src/catalog.ts'
import { validateInitialRoles } from '../src/initialRoles.ts'

const catalog = { projects: ['archive', 'export'], tasks: [] }

describe('validateActionCatalog', () => {
  it('accepts nothing as an undeclared catalog and an entity -> actions object', () => {
    assert.deepEqual(validateActionCatalog(undefined), {})
    assert.deepEqual(validateActionCatalog(catalog), catalog)
  })
  it('rejects the wrong shape and actions that cannot be written as entity:action', () => {
    assert.throws(() => validateActionCatalog(['projects']), /must be an object/)
    assert.throws(() => validateActionCatalog({ projects: 'archive' }), /list of action names/)
    assert.throws(() => validateActionCatalog({ projects: ['soft delete'] }), /not a valid permission/)
    assert.throws(() => validateActionCatalog({ projects: ['a:b'] }), /not a valid permission/)
  })
})

describe('inCatalog', () => {
  it('accepts every well-formed pair while no catalog is declared', () => {
    assert.equal(inCatalog({}, { entity: 'billing', action: 'refund' }), true)
  })
  it('accepts standard and declared custom actions of declared and system entities', () => {
    assert.equal(inCatalog(catalog, { entity: 'projects', action: 'archive' }), true)
    assert.equal(inCatalog(catalog, { entity: 'tasks', action: 'edit' }), true)
    assert.equal(inCatalog(catalog, { entity: 'users', action: 'delete' }), true)
  })
  it('rejects an undeclared entity, and a custom action on the wrong entity', () => {
    assert.equal(inCatalog(catalog, { entity: 'billing', action: 'view' }), false)
    assert.equal(inCatalog(catalog, { entity: 'tasks', action: 'archive' }), false)
  })
})

describe('catalogEntities', () => {
  it('lists the system entities first, then the declared ones, standard actions before custom ones', () => {
    assert.deepEqual(catalogEntities(catalog), [
      { entity: 'users', actions: ['view', 'create', 'edit', 'delete'], system: true },
      { entity: 'roles', actions: ['view', 'create', 'edit', 'delete'], system: true },
      { entity: 'projects', actions: ['view', 'create', 'edit', 'delete', 'archive', 'export'], system: false },
      { entity: 'tasks', actions: ['view', 'create', 'edit', 'delete'], system: false },
    ])
  })
  it('never hides a stored pair the catalog does not know', () => {
    const rows = catalogEntities(catalog, [{ entity: 'projects', action: 'legacy' }, { entity: 'billing', action: 'view' }])
    assert.ok(rows.find(r => r.entity === 'projects')!.actions.includes('legacy'))
    assert.deepEqual(rows.at(-1), { entity: 'billing', actions: ['view', 'create', 'edit', 'delete'], system: false })
  })
})

describe('validateInitialRoles with a catalog', () => {
  it('rejects a seeded permission the catalog does not declare, and accepts it without a catalog', () => {
    const config = { editor: { permissions: { tasks: ['archive'] } } }
    assert.throws(() => validateInitialRoles(config, catalog), /not declared in authz.actions/)
    assert.doesNotThrow(() => validateInitialRoles(config))
  })
})
