import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { accessFor, carryRedirect, matchesRoute, redirectFor, safeRedirect } from '../src/access.ts'
import { AUTH_DEFAULTS } from '../src/config.ts'

const routes = AUTH_DEFAULTS.routes
const off = { requireGlobalAuth: false, publicRoutes: [] as string[], homePath: '/', signUp: true, routes }
const global = { ...off, requireGlobalAuth: true }

describe('matchesRoute', () => {
  it('matches exact paths and ignores a trailing slash', () => {
    assert.equal(matchesRoute('/about', ['/about']), true)
    assert.equal(matchesRoute('/about/', ['/about']), true)
  })
  it('is segment-aware', () => {
    assert.equal(matchesRoute('/about-us', ['/about']), false)
    assert.equal(matchesRoute('/documents', ['/docs/**']), false)
    assert.equal(matchesRoute('/about/team', ['/about']), false)
  })
  it('matches a /** pattern on its base and below', () => {
    assert.equal(matchesRoute('/docs', ['/docs/**']), true)
    assert.equal(matchesRoute('/docs/a/b', ['/docs/**']), true)
    assert.equal(matchesRoute('/anything', ['/**']), true)
  })
})

describe('accessFor', () => {
  it('page meta wins over everything', () => {
    assert.equal(accessFor('/x', true, off), 'required')
    assert.equal(accessFor('/x', false, global), 'public')
    assert.equal(accessFor('/x', 'guest', global), 'guest')
    assert.equal(accessFor('/auth/login', false, global), 'public')
  })
  it('without meta: open by default, required under requireGlobalAuth', () => {
    assert.equal(accessFor('/x', undefined, off), 'public')
    assert.equal(accessFor('/x', undefined, global), 'required')
  })
  it('publicRoutes keep pages open under requireGlobalAuth', () => {
    assert.equal(accessFor('/about', undefined, { ...global, publicRoutes: ['/about'] }), 'public')
    assert.equal(accessFor('/about-us', undefined, { ...global, publicRoutes: ['/about'] }), 'required')
  })
  it('the sign-in family is guest-only, but the reset page opens for everyone', () => {
    assert.equal(accessFor('/auth/login', undefined, off), 'guest')
    assert.equal(accessFor('/auth/reset-password', undefined, global), 'public')
    assert.equal(accessFor('/authors', undefined, global), 'required')
  })
  it('ignores an unknown meta value', () => {
    assert.equal(accessFor('/x', 'admin', global), 'required')
  })
})

describe('redirectFor', () => {
  const base = { path: '/projects', fullPath: '/projects?x=1', signedIn: false, config: global }
  it('sends a signed-out visitor to sign-in and remembers where they were going', () => {
    assert.equal(redirectFor(base), '/auth/login?redirect=%2Fprojects%3Fx%3D1')
  })
  it('does not remember the home page', () => {
    assert.equal(redirectFor({ ...base, path: '/', fullPath: '/' }), '/auth/login')
    assert.equal(redirectFor({ ...base, path: '/start', fullPath: '/start', config: { ...global, homePath: '/start' } }), '/auth/login')
  })
  it('lets a signed-in user through', () => {
    assert.equal(redirectFor({ ...base, signedIn: true }), null)
  })
  it('opt-in pages are protected even with global auth off', () => {
    assert.equal(redirectFor({ ...base, path: '/profile', fullPath: '/profile', meta: true, config: off }), '/auth/login?redirect=%2Fprofile')
    assert.equal(redirectFor({ ...base, config: off }), null)
  })
  it('sends a signed-in user off a guest page to ?redirect, else home', () => {
    const guest = { ...base, path: '/auth/login', fullPath: '/auth/login', signedIn: true }
    assert.equal(redirectFor({ ...guest, redirect: '/tasks' }), '/tasks')
    assert.equal(redirectFor(guest), '/')
    assert.equal(redirectFor({ ...guest, config: { ...global, homePath: '/projects' } }), '/projects')
  })
  it('does not loop: a redirect to an auth page falls back to home', () => {
    assert.equal(redirectFor({ path: '/auth/login', fullPath: '/auth/login', signedIn: true, redirect: '/auth/login', config: global }), '/')
  })
  it('lets a signed-in user open the reset page', () => {
    assert.equal(redirectFor({ ...base, path: '/auth/reset-password', fullPath: '/auth/reset-password?token=t', signedIn: true }), null)
  })
  it('closes /auth/register when sign-up is off', () => {
    const register = { ...base, path: '/auth/register', fullPath: '/auth/register' }
    assert.equal(redirectFor({ ...register, config: { ...global, signUp: false } }), '/auth/login')
    assert.equal(redirectFor(register), null)
  })
})

describe('safeRedirect', () => {
  it('keeps same-origin paths', () => {
    assert.equal(safeRedirect('/projects?x=1#a'), '/projects?x=1#a')
  })
  it('falls back for anything that could leave the site or loop', () => {
    for (const bad of ['https://evil.example', '//evil.example', '/\\evil.example', '/\t/evil.example', 'projects', '', undefined, 42, ['/a'], '/auth/login', '/auth/register?x=1', '/auth/reset-password?token=t']) {
      assert.equal(safeRedirect(bad), '/', String(bad))
    }
  })
  it('uses the given fallback', () => {
    assert.equal(safeRedirect('//x', '/home'), '/home')
  })
  it('does not mistake a lookalike for an auth page', () => {
    assert.equal(safeRedirect('/authors'), '/authors')
  })
})

describe('carryRedirect', () => {
  it('passes a valid redirect on and drops an invalid one', () => {
    assert.deepEqual(carryRedirect('/tasks'), { redirect: '/tasks' })
    assert.equal(carryRedirect('//evil'), undefined)
    assert.equal(carryRedirect(undefined), undefined)
  })
})

describe('custom routes', () => {
  const custom = { ...global, routes: { login: '/signin', register: '/join', forgotPassword: '/forgot', resetPassword: '/new-password', profile: '/account' as const } }
  it('uses the configured sign-in path for the redirect and treats it as a guest page', () => {
    assert.equal(redirectFor({ path: '/projects', fullPath: '/projects', signedIn: false, config: custom }), '/signin?redirect=%2Fprojects')
    assert.equal(accessFor('/signin', undefined, custom), 'guest')
    assert.equal(accessFor('/join', undefined, custom), 'guest')
    assert.equal(accessFor('/forgot', undefined, custom), 'guest')
    assert.equal(accessFor('/new-password', undefined, custom), 'public')
  })
  it('the default auth paths are ordinary pages then', () => {
    assert.equal(accessFor('/auth/login', undefined, custom), 'required')
  })
  it('refuses a redirect to a configured auth page, not to the old default', () => {
    assert.equal(safeRedirect('/signin', '/', custom.routes), '/')
    assert.equal(safeRedirect('/auth/login', '/', custom.routes), '/auth/login')
  })
  it('closes the configured register page when sign-up is off', () => {
    assert.equal(redirectFor({ path: '/join', fullPath: '/join', signedIn: false, config: { ...custom, signUp: false } }), '/signin')
  })
  it('carries a redirect with the configured routes', () => {
    assert.equal(carryRedirect('/signin', custom.routes), undefined)
    assert.deepEqual(carryRedirect('/tasks', custom.routes), { redirect: '/tasks' })
  })
})
