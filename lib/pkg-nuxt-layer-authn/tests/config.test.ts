import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { AUTH_DEFAULTS, resolveAuthConfig } from '../src/config.ts'
import { makeAuthSchemas } from '../src/schemas.ts'

describe('resolveAuthConfig', () => {
  it('defaults are conservative', () => {
    assert.deepEqual(resolveAuthConfig(undefined), AUTH_DEFAULTS)
    assert.equal(AUTH_DEFAULTS.signUp, false)
    assert.equal(AUTH_DEFAULTS.requireGlobalAuth, false)
    assert.deepEqual(AUTH_DEFAULTS.publicRoutes, [])
  })
  it('takes configured values', () => {
    const c = resolveAuthConfig({ signUp: true, requireGlobalAuth: true, publicRoutes: ['/about'], homePath: '/projects', passwordMinLength: 12 })
    assert.deepEqual(c, { signUp: true, requireGlobalAuth: true, publicRoutes: ['/about'], homePath: '/projects', passwordMinLength: 12 })
  })
  it('ignores values of the wrong type (an env override arrives untyped)', () => {
    const c = resolveAuthConfig({ signUp: 'yes', requireGlobalAuth: 1, publicRoutes: 'x', homePath: 'projects', passwordMinLength: 0 })
    assert.deepEqual(c, AUTH_DEFAULTS)
  })
  it('refuses a protocol-relative home path', () => {
    assert.equal(resolveAuthConfig({ homePath: '//evil.example' }).homePath, '/')
  })
  it('does not share the default array', () => {
    assert.notEqual(resolveAuthConfig({}).publicRoutes, AUTH_DEFAULTS.publicRoutes)
  })
})

describe('makeAuthSchemas', () => {
  it('uses the configured password length', () => {
    const s = makeAuthSchemas(12)
    assert.equal(s.register.safeParse({ name: 'A', email: 'a@b.co', password: '12345678901' }).success, false)
    assert.equal(s.register.safeParse({ name: 'A', email: 'a@b.co', password: '123456789012' }).success, true)
  })
  it('requires matching new passwords', () => {
    const s = makeAuthSchemas(8)
    assert.equal(s.resetPassword.safeParse({ newPassword: 'longenough', confirmPassword: 'different1' }).success, false)
    assert.equal(s.resetPassword.safeParse({ newPassword: 'longenough', confirmPassword: 'longenough' }).success, true)
  })
})
