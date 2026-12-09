import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { AUTH_DEFAULTS, PASSWORD_MIN_LENGTH_FLOOR, passwordPolicyWarnings, resolveAuthConfig } from '../src/config.ts'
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
    const c = resolveAuthConfig({ signUp: true, requireGlobalAuth: true, publicRoutes: ['/about'], homePath: '/projects', passwordPolicy: { minLength: 12, maxLength: 200, breachCheck: false } })
    assert.deepEqual(c, { ...AUTH_DEFAULTS, signUp: true, requireGlobalAuth: true, publicRoutes: ['/about'], homePath: '/projects', passwordPolicy: { minLength: 12, maxLength: 200, breachCheck: false } })
  })
  it('ignores values of the wrong type (an env override arrives untyped)', () => {
    const c = resolveAuthConfig({ signUp: 'yes', requireGlobalAuth: 1, publicRoutes: 'x', homePath: 'projects', passwordPolicy: { minLength: 'long', maxLength: null, breachCheck: 'yes' } })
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

describe('passwordPolicy (NIST SP 800-63B)', () => {
  it('defaults to 15 characters (a password used alone), 128 at most, with the breach check on', () => {
    assert.deepEqual(AUTH_DEFAULTS.passwordPolicy, { minLength: 15, maxLength: 128, breachCheck: true })
  })
  it('never accepts a minimum below 8 or a maximum below 64', () => {
    for (const minLength of [0, 7, 7.5, 129, '15', null]) assert.equal(resolveAuthConfig({ passwordPolicy: { minLength } }).passwordPolicy.minLength, 15, String(minLength))
    assert.equal(resolveAuthConfig({ passwordPolicy: { minLength: 8 } }).passwordPolicy.minLength, 8)
    for (const maxLength of [0, 63, 1025, 100.5, '200']) assert.equal(resolveAuthConfig({ passwordPolicy: { maxLength } }).passwordPolicy.maxLength, 128, String(maxLength))
    assert.equal(resolveAuthConfig({ passwordPolicy: { maxLength: 64 } }).passwordPolicy.maxLength, 64)
  })
  it('keeps the maximum at or above the minimum', () => {
    const p = resolveAuthConfig({ passwordPolicy: { minLength: 100, maxLength: 80 } }).passwordPolicy
    assert.equal(p.minLength, 100)
    assert.equal(p.maxLength, 128)
  })
  it('takes the options one by one and does not share the default object', () => {
    assert.deepEqual(resolveAuthConfig({ passwordPolicy: { breachCheck: false } }).passwordPolicy, { minLength: 15, maxLength: 128, breachCheck: false })
    assert.notEqual(resolveAuthConfig({}).passwordPolicy, AUTH_DEFAULTS.passwordPolicy)
  })
})

describe('passwordPolicyWarnings', () => {
  it('is silent for the defaults and for a stricter policy', () => {
    assert.deepEqual(passwordPolicyWarnings(undefined), [])
    assert.deepEqual(passwordPolicyWarnings({ passwordPolicy: { minLength: 20, maxLength: 200, breachCheck: true } }), [])
  })
  it('warns when the minimum is below the NIST floor, and names the floor', () => {
    const w = passwordPolicyWarnings({ passwordPolicy: { minLength: 12 } })
    assert.equal(w.length, 1)
    assert.match(w[0]!, new RegExp(`minLength is 12, below the ${PASSWORD_MIN_LENGTH_FLOOR}`))
    assert.equal(passwordPolicyWarnings({ passwordPolicy: { minLength: PASSWORD_MIN_LENGTH_FLOOR } }).length, 0)
  })
  it('warns when the breach check is off', () => {
    const w = passwordPolicyWarnings({ passwordPolicy: { breachCheck: false } })
    assert.equal(w.length, 1)
    assert.match(w[0]!, /breachCheck is off/)
  })
  it('warns about a value that was ignored instead of falling back silently', () => {
    assert.match(passwordPolicyWarnings({ passwordPolicy: { minLength: 3 } })[0]!, /minLength 3 is ignored.*using 15/)
    assert.match(passwordPolicyWarnings({ passwordPolicy: { maxLength: 10 } })[0]!, /maxLength 10 is ignored.*using 128/)
    assert.match(passwordPolicyWarnings({ passwordPolicy: { breachCheck: 'no' } })[0]!, /breachCheck "no" is ignored.*on/)
  })
  it('reports every problem, not only the first', () => {
    assert.equal(passwordPolicyWarnings({ passwordPolicy: { minLength: 10, breachCheck: false } }).length, 2)
  })
})

describe('makeAuthSchemas', () => {
  const policy = { minLength: 12, maxLength: 20 }
  it('uses the configured password length, both ends', () => {
    const s = makeAuthSchemas(policy)
    const register = (password: string) => s.register.safeParse({ name: 'A', email: 'a@b.co', password }).success
    assert.equal(register('1'.repeat(11)), false)
    assert.equal(register('1'.repeat(12)), true)
    assert.equal(register('1'.repeat(20)), true)
    assert.equal(register('1'.repeat(21)), false)
  })
  it('adds no composition rule: only length decides', () => {
    const s = makeAuthSchemas(policy)
    assert.equal(s.register.safeParse({ name: 'A', email: 'a@b.co', password: 'alllowercaseletters' }).success, true)
    assert.equal(s.register.safeParse({ name: 'A', email: 'a@b.co', password: 'correct horse battery' }).success, false)
    assert.equal(s.register.safeParse({ name: 'A', email: 'a@b.co', password: 'correct horse b' }).success, true)
  })
  it('does not apply the rule to the password typed at sign-in', () => {
    assert.equal(makeAuthSchemas(policy).login.safeParse({ email: 'a@b.co', password: 'short' }).success, true)
  })
  it('requires matching new passwords', () => {
    const s = makeAuthSchemas(policy)
    assert.equal(s.resetPassword.safeParse({ newPassword: 'longenough123', confirmPassword: 'different1234' }).success, false)
    assert.equal(s.resetPassword.safeParse({ newPassword: 'longenough123', confirmPassword: 'longenough123' }).success, true)
  })
})
