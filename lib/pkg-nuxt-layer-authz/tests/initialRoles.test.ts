import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { planInitialRoles, validateInitialRoles } from '../src/initialRoles.ts'

const config = { editor: { description: 'Edits', permissions: { articles: ['view', 'edit'], files: ['view'] } } }
const names = (roles: { name: string }[]) => roles.map(r => r.name)

describe('planInitialRoles', () => {
  it('always plans the superadmin and default roles, even with no config', () => {
    const plan = planInitialRoles({})
    assert.deepEqual(names(plan), ['admin', 'user'])
    assert.deepEqual(plan.map(r => r.permissions), [[], []])
    assert.ok(plan.every(r => r.description))
  })
  it('adds the configured roles after them, with their permissions as entity/action pairs', () => {
    const plan = planInitialRoles(config)
    assert.deepEqual(names(plan), ['admin', 'user', 'editor'])
    const editor = plan.find(r => r.name === 'editor')!
    assert.equal(editor.description, 'Edits')
    assert.deepEqual(editor.permissions, [{ entity: 'articles', action: 'view' }, { entity: 'articles', action: 'edit' }, { entity: 'files', action: 'view' }])
  })
  it('lets the config describe and give permissions to the default role, without a second copy of it', () => {
    const plan = planInitialRoles({ user: { description: 'Members', permissions: { articles: ['view'] } } })
    assert.deepEqual(names(plan), ['admin', 'user'])
    assert.deepEqual(plan[1], { name: 'user', description: 'Members', permissions: [{ entity: 'articles', action: 'view' }] })
  })
  it('dedupes repeated actions', () => {
    const editor = planInitialRoles({ editor: { permissions: { articles: ['view', 'view'] } } }).find(r => r.name === 'editor')!
    assert.equal(editor.permissions.length, 1)
  })
  it('keeps custom actions as they are written', () => {
    const editor = planInitialRoles({ editor: { permissions: { projects: ['archive', 'softDelete'] } } }).find(r => r.name === 'editor')!
    assert.deepEqual(editor.permissions.map(p => `${p.entity}:${p.action}`), ['projects:archive', 'projects:softDelete'])
  })
})

describe('validateInitialRoles', () => {
  it('accepts nothing, and the documented shape', () => {
    assert.deepEqual(validateInitialRoles(undefined), {})
    assert.equal(validateInitialRoles(config), config)
  })
  it('rejects shapes that would silently do nothing', () => {
    const bad = [[], 'x', { editor: [] }, { editor: { permissions: ['view'] } }, { editor: { permissions: { articles: 'view' } } }, { editor: { permissions: { articles: [1] } } }, { editor: { description: 3 } }, { ' ': {} }]
    for (const b of bad) assert.throws(() => validateInitialRoles(b), Error, JSON.stringify(b))
  })
  it('rejects a pair that could never be written as entity:action', () => {
    for (const permissions of [{ articles: [''] }, { articles: ['a:b'] }, { articles: ['a b'] }, { '': ['view'] }, { 'a:b': ['view'] }, { 'a b': ['view'] }]) {
      assert.throws(() => validateInitialRoles({ editor: { permissions } }), /not a valid permission/, JSON.stringify(permissions))
    }
  })
})
