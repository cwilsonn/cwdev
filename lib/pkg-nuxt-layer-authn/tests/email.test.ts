import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { consoleStubAllowed, selectEmailProvider } from '../src/email.ts'

describe('selectEmailProvider', () => {
  it('prefers Resend, then SMTP, then the console', () => {
    assert.equal(selectEmailProvider({ RESEND_API_KEY: 'k', SMTP_HOST: 'h' }), 'resend')
    assert.equal(selectEmailProvider({ SMTP_HOST: 'h' }), 'smtp')
    assert.equal(selectEmailProvider({}), 'console')
  })
  it('treats an empty value as unset', () => {
    assert.equal(selectEmailProvider({ RESEND_API_KEY: '', SMTP_HOST: '' }), 'console')
  })
})

describe('consoleStubAllowed', () => {
  it('is off in production only', () => {
    assert.equal(consoleStubAllowed({ NODE_ENV: 'production' }), false)
    assert.equal(consoleStubAllowed({ NODE_ENV: 'development' }), true)
    assert.equal(consoleStubAllowed({}), true)
  })
})
