import assert from 'node:assert/strict'
import { it } from 'node:test'
import { DEFAULT_ROLE as authzDefault, SUPERADMIN_ROLE as authzSuperadmin } from '@cwdev/pkg-nuxt-layer-authz/rbac'
import { DEFAULT_ROLE, SUPERADMIN_ROLE } from '../src/roles.ts'

it('uses the same role names as the authz model', () => {
  assert.equal(DEFAULT_ROLE, authzDefault)
  assert.equal(SUPERADMIN_ROLE, authzSuperadmin)
})
