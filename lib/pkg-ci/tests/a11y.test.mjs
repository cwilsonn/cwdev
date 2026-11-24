import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, it } from 'node:test'
import { defineA11yConfig, findPrerenderedRoutes, summarizeAxe } from '../src/a11y.mjs'

describe('findPrerenderedRoutes', () => {
  it('maps every index.html to a route and ignores other html (SPA shells)', () => {
    const dir = mkdtempSync(join(tmpdir(), 'cw-a11y-'))
    for (const p of ['', 'about', 'work/case-a']) {
      mkdirSync(join(dir, p), { recursive: true })
      writeFileSync(join(dir, p, 'index.html'), '')
    }
    writeFileSync(join(dir, '200.html'), '')
    writeFileSync(join(dir, '404.html'), '')
    assert.deepEqual(findPrerenderedRoutes(dir), ['/', '/about', '/work/case-a'])
  })
})

const violation = (id, impact, ...html) => ({ id, impact, help: id, nodes: html.map(h => ({ html: h, target: [h] })) })

describe('summarizeAxe', () => {
  it('fails only serious and critical violations by default', () => {
    const { report, failing } = summarizeAxe({ violations: [violation('a', 'minor', '<a>'), violation('b', 'moderate', '<b>'), violation('c', 'serious', '<c>'), violation('d', 'critical', '<d>')] })
    assert.equal(report.length, 4)
    assert.deepEqual(failing.map(f => f.rule), ['c', 'd'])
  })
  it('an allowance covers a rule only where its html matches every node', () => {
    const allowed = [{ rule: 'color-contrast', html: 'data-x', why: 'task' }]
    assert.deepEqual(summarizeAxe({ violations: [violation('color-contrast', 'serious', '<p data-x>')] }, { allowed }).failing, [])
    assert.equal(summarizeAxe({ violations: [violation('color-contrast', 'serious', '<p data-x>', '<p>')] }, { allowed }).failing.length, 1)
    assert.equal(summarizeAxe({ violations: [violation('label', 'serious', '<p data-x>')] }, { allowed }).failing.length, 1)
  })
  it('failOn widens the gate', () => {
    assert.equal(summarizeAxe({ violations: [violation('a', 'moderate', '<a>')] }, { failOn: ['moderate', 'serious', 'critical'] }).failing.length, 1)
  })
})

describe('defineA11yConfig', () => {
  const devices = { 'Desktop Chrome': { viewport: 'desktop' }, 'Pixel 7': { viewport: 'phone' } }
  it('desktop + mobile, light only, reduced motion, served by cw-ci serve', () => {
    const config = defineA11yConfig({ devices, root: '/repo' })
    assert.deepEqual(config.projects.map(p => p.name), ['desktop', 'mobile'])
    assert.equal(config.use.reducedMotion, 'reduce')
    assert.equal(config.webServer.command, 'cw-ci serve .output/public 4173')
    assert.equal(config.use.baseURL, 'http://127.0.0.1:4173')
  })
  it('one project per form factor and color scheme with dark mode', () => {
    const config = defineA11yConfig({ devices, root: '/repo', colorSchemes: ['light', 'dark'] })
    assert.deepEqual(config.projects.map(p => p.name), ['desktop-light', 'desktop-dark', 'mobile-light', 'mobile-dark'])
    assert.equal(config.projects[1].use.colorScheme, 'dark')
  })
})
