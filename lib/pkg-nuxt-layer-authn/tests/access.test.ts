import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { accessFor, redirectFor, safeRedirect } from '../src/access.ts'

const base = { fullPath: '/projects?x=1', path: '/projects', signedIn: false, defaultAccess: 'required' as const }

describe('accessFor', () => {
  it('prefers the page meta', () => {
    assert.equal(accessFor('/about', 'public', 'required'), 'public')
    assert.equal(accessFor('/auth/login', 'public', 'required'), 'public')
  })
  it('treats /auth/** as guest-only unless the page says otherwise', () => {
    assert.equal(accessFor('/auth/login', undefined, 'required'), 'guest')
    assert.equal(accessFor('/authors', undefined, 'required'), 'required')
  })
  it('ignores a meta value it does not know', () => {
    assert.equal(accessFor('/x', 'admin', 'public'), 'public')
  })
})

describe('redirectFor', () => {
  it('sends a signed-out visitor to sign-in and remembers where they were going', () => {
    assert.equal(redirectFor(base), '/auth/login?redirect=%2Fprojects%3Fx%3D1')
  })
  it('does not remember the home page', () => {
    assert.equal(redirectFor({ ...base, path: '/', fullPath: '/' }), '/auth/login')
  })
  it('lets a signed-in user through and sends them away from guest pages', () => {
    assert.equal(redirectFor({ ...base, signedIn: true }), null)
    assert.equal(redirectFor({ ...base, signedIn: true, path: '/auth/login', fullPath: '/auth/login' }), '/')
  })
  it('lets a signed-out visitor open guest and public pages', () => {
    assert.equal(redirectFor({ ...base, path: '/auth/login', fullPath: '/auth/login' }), null)
    assert.equal(redirectFor({ ...base, access: 'public' }), null)
    assert.equal(redirectFor({ ...base, defaultAccess: 'public' }), null)
  })
})

describe('safeRedirect', () => {
  it('keeps same-origin paths', () => {
    assert.equal(safeRedirect('/projects?x=1#a'), '/projects?x=1#a')
  })
  it('falls back to home for anything that could leave the site', () => {
    for (const bad of ['https://evil.example', '//evil.example', '/\\evil.example', '/\t/evil.example', 'projects', '', undefined, 42, ['/a']]) {
      assert.equal(safeRedirect(bad), '/', String(bad))
    }
  })
})
