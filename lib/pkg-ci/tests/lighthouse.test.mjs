import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { defineLighthouseConfig } from '../src/lighthouse.mjs'

describe('defineLighthouseConfig', () => {
  it('defaults: static dir without the SPA shells, 3 runs, @cwdev budgets, filesystem upload', () => {
    const { ci } = defineLighthouseConfig()
    assert.deepEqual(ci.collect, { staticDistDir: '.output/public', autodiscoverUrlBlocklist: ['/200.html', '/404.html'], numberOfRuns: 3 })
    assert.equal(ci.assert.assertions['categories:seo'][1].minScore, 0.95)
    assert.equal(ci.assert.assertions['largest-contentful-paint'][1].maxNumericValue, 1500)
    assert.equal(ci.assert.assertions['cumulative-layout-shift'][1].maxNumericValue, 0.05)
    assert.deepEqual(ci.upload, { target: 'filesystem', outputDir: '.lighthouseci' })
  })
  it('budgets and assertions override per key', () => {
    const { ci } = defineLighthouseConfig({ budgets: { lcp: 2500 }, assertions: { 'categories:seo': 'off' } })
    assert.equal(ci.assert.assertions['largest-contentful-paint'][1].maxNumericValue, 2500)
    assert.equal(ci.assert.assertions['categories:performance'][1].minScore, 0.95)
    assert.equal(ci.assert.assertions['categories:seo'], 'off')
  })
  it('urls collect from a running server instead', () => {
    assert.deepEqual(defineLighthouseConfig({ urls: ['http://localhost:3000/'] }).ci.collect, { url: ['http://localhost:3000/'], numberOfRuns: 3 })
  })
})
