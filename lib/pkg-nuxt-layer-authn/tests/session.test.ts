import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { sessionChanged } from '../src/session.ts'

describe('sessionChanged', () => {
  it('is false when nothing changed', () => {
    assert.equal(sessionChanged(null, null), false)
    assert.equal(sessionChanged(undefined, null), false)
    assert.equal(sessionChanged({ id: 'a', role: 'user' }, { id: 'a', role: 'user' }), false)
    assert.equal(sessionChanged({ id: 'a' }, { id: 'a', role: null }), false)
  })
  it('sees a sign-in and a sign-out', () => {
    assert.equal(sessionChanged(null, { id: 'a' }), true)
    assert.equal(sessionChanged({ id: 'a' }, null), true)
  })
  it('sees another user, and a role change for the same user', () => {
    assert.equal(sessionChanged({ id: 'a', role: 'user' }, { id: 'b', role: 'user' }), true)
    assert.equal(sessionChanged({ id: 'a', role: 'user' }, { id: 'a', role: 'admin' }), true)
  })
})
