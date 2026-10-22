import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { AUTH_DEFAULTS, resolveAuthConfig } from '../src/config.ts'
import { makeAuthSchemas } from '../src/schemas.ts'
import { authPageRoutes } from '../src/pages.ts'

describe('resolveAuthConfig', () => {
  it('defaults are conservative', () => {
    assert.deepEqual(resolveAuthConfig(undefined), AUTH_DEFAULTS)
    assert.equal(AUTH_DEFAULTS.signUp, false)
    assert.equal(AUTH_DEFAULTS.requireGlobalAuth, false)
    assert.deepEqual(AUTH_DEFAULTS.publicRoutes, [])
  })
  it('takes configured values', () => {
    const c = resolveAuthConfig({ signUp: true, requireGlobalAuth: true, publicRoutes: ['/about'], homePath: '/projects', passwordMinLength: 12 })
    assert.deepEqual(c, { ...AUTH_DEFAULTS, signUp: true, requireGlobalAuth: true, publicRoutes: ['/about'], homePath: '/projects', passwordMinLength: 12 })
  })
  it('ignores values of the wrong type (an env override arrives untyped)', () => {
    const c = resolveAuthConfig({ signUp: 'yes', requireGlobalAuth: 1, publicRoutes: 'x', homePath: 'projects', passwordMinLength: 0 })
    assert.deepEqual(c, AUTH_DEFAULTS)
  })
  it('refuses a protocol-relative home path', () => {
    assert.equal(resolveAuthConfig({ homePath: '//evil.example' }).homePath, '/')
  })
  it('does not share the default array or the nested defaults', () => {
    const c = resolveAuthConfig({})
    assert.notEqual(c.publicRoutes, AUTH_DEFAULTS.publicRoutes)
    assert.notEqual(c.routes, AUTH_DEFAULTS.routes)
    assert.notEqual(c.pages, AUTH_DEFAULTS.pages)
    c.routes.login = '/mutated'
    assert.equal(AUTH_DEFAULTS.routes.login, '/auth/login')
  })
  it('takes one route or page and keeps the others at their defaults', () => {
    const c = resolveAuthConfig({ routes: { login: '/signin' }, pages: { profile: false } })
    assert.equal(c.routes.login, '/signin')
    assert.equal(c.routes.register, '/auth/register')
    assert.equal(c.pages.profile, false)
    assert.equal(c.pages.login, true)
  })
  it('ignores routes that are not same-origin paths, and allows no profile at all', () => {
    assert.equal(resolveAuthConfig({ routes: { login: 'signin', register: '//evil', forgotPassword: 3 } }).routes.login, '/auth/login')
    assert.equal(resolveAuthConfig({ routes: { register: '//evil' } }).routes.register, '/auth/register')
    assert.equal(resolveAuthConfig({ routes: { profile: false } }).routes.profile, false)
    assert.equal(resolveAuthConfig({ routes: { profile: 'account' } }).routes.profile, '/profile')
  })
})

describe('authPageRoutes', () => {
  const dir = '/views'
  it('registers every built-in page at its configured path', () => {
    const r = authPageRoutes(resolveAuthConfig({ routes: { login: '/signin', profile: '/account' } }), dir)
    assert.deepEqual(r.map(x => [x.name, x.path]), [['auth-login', '/signin'], ['auth-register', '/auth/register'], ['auth-forgot-password', '/auth/forgot-password'], ['auth-reset-password', '/auth/reset-password'], ['auth-profile', '/account']])
    assert.ok(r.every(x => x.file.startsWith('/views/')))
  })
  it('leaves out a page the app brings itself, and the profile when there is none', () => {
    assert.deepEqual(authPageRoutes(resolveAuthConfig({ pages: { profile: false } }), dir).map(x => x.name).includes('auth-profile'), false)
    assert.deepEqual(authPageRoutes(resolveAuthConfig({ routes: { profile: false } }), dir).map(x => x.name).includes('auth-profile'), false)
    assert.deepEqual(authPageRoutes(resolveAuthConfig({ pages: { login: false } }), dir).map(x => x.name).includes('auth-login'), false)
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
