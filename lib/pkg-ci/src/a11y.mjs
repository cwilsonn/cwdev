import { readdirSync } from 'node:fs'
import { relative, sep } from 'node:path'

/**
 * Accessibility gate: axe-core scans of every prerendered page of a generated site, run by Playwright.
 * No dependencies: the consumer passes in its own `@playwright/test` and `@axe-core/playwright` (a linked or
 * installed @cwdev/pkg-ci must never load a second copy of Playwright, which refuses to run twice).
 */
export const A11Y_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice']
export const FAILING_IMPACTS = ['serious', 'critical']

/** Routes of a generated site: one per index.html under `publicDir` (`/`, `/about`, …), sorted. */
export function findPrerenderedRoutes(publicDir) {
  return readdirSync(publicDir, { recursive: true, withFileTypes: true })
    .filter(entry => entry.isFile() && entry.name === 'index.html')
    .map(entry => `/${relative(publicDir, entry.parentPath).split(sep).join('/')}`.replace(/\/$/, '') || '/')
    .sort()
}

/**
 * axe results → a report per violated rule, and the ones that fail the gate: impact in `failOn` and not every
 * node covered by `allowed` (`{ rule, html?, why }`: one rule, optionally only nodes whose HTML contains `html`).
 */
export function summarizeAxe({ violations }, { allowed = [], failOn = FAILING_IMPACTS } = {}) {
  const report = violations.map(v => ({
    rule: v.id,
    impact: v.impact ?? null,
    help: v.help,
    allowed: v.nodes.every(n => allowed.some(a => a.rule === v.id && (!a.html || n.html.includes(a.html)))),
    targets: v.nodes.map(n => n.target.join(' ')),
    html: v.nodes.map(n => n.html.slice(0, 300))
  }))
  const failing = report.filter(r => failOn.includes(r.impact) && !r.allowed)
  return { report, failing }
}

/**
 * Registers one axe test per prerendered route. Call from a spec file:
 *
 *   import AxeBuilder from '@axe-core/playwright'
 *   import { expect, test } from '@playwright/test'
 *   defineA11ySuite({ test, expect, AxeBuilder, publicDir: resolve(import.meta.dirname, '../../.output/public') })
 *
 * Every page must pass more than `minPasses` rules (so an empty shell or an error page can't pass silently) and
 * show `ready` (a selector, default `main h1`).
 */
export function defineA11ySuite({ test, expect, AxeBuilder, publicDir, routes, allowed = [], failOn = FAILING_IMPACTS, tags = A11Y_TAGS, ready = 'main h1', minPasses = 20 }) {
  const paths = routes ?? findPrerenderedRoutes(publicDir)

  test('routes were found in the generated output', () => {
    expect(paths.length).toBeGreaterThan(0)
  })

  for (const route of paths) {
    test(`axe: ${route}`, async ({ page }) => {
      await page.goto(route)
      // Hydrated: Nuxt mounts the Vue app on #__nuxt.
      await page.waitForFunction(() => !!document.querySelector('#__nuxt')?.__vue_app__)
      if (ready) await expect(page.locator(ready).first()).toBeVisible()

      const results = await new AxeBuilder({ page }).withTags(tags).analyze()
      expect(results.passes.length).toBeGreaterThan(minPasses)
      const { report, failing } = summarizeAxe(results, { allowed, failOn })

      await test.info().attach(`axe${route.replaceAll('/', '_')}.json`, { body: JSON.stringify(report, null, 2), contentType: 'application/json' })
      for (const r of report) if (!failing.includes(r)) console.warn(`[a11y] ${r.allowed ? 'allowed' : r.impact} ${r.rule} on ${route}: ${r.targets.length} node(s)`)
      if (results.incomplete.length) console.warn(`[a11y] needs manual review on ${route}: ${results.incomplete.map(i => i.id).join(', ')}`)

      expect(failing, JSON.stringify(failing, null, 2)).toEqual([])
    })
  }
}

/**
 * Playwright config for the gate: serves `publicDir` with `cw-ci serve`, desktop + mobile projects, reduced motion
 * (play-once motion then renders in its final state, so contrast isn't measured mid-animation). Pass the
 * consumer's `devices` from @playwright/test. Add `colorSchemes: ['light', 'dark']` for a site with dark mode.
 */
export function defineA11yConfig({ devices, root, publicDir = '.output/public', port = 4173, outputDir, colorSchemes = ['light'], serveCommand }) {
  const baseURL = `http://127.0.0.1:${port}`
  const forms = [['desktop', devices['Desktop Chrome']], ['mobile', devices['Pixel 7']]]
  return {
    testMatch: '*.spec.ts',
    fullyParallel: true,
    forbidOnly: !!process.env.CI,
    retries: 0,
    reporter: process.env.CI ? [['list'], ['github']] : 'list',
    ...(outputDir ? { outputDir } : {}),
    use: { baseURL, trace: 'retain-on-failure', reducedMotion: 'reduce' },
    projects: forms.flatMap(([form, device]) => colorSchemes.map(colorScheme => ({
      name: colorSchemes.length > 1 ? `${form}-${colorScheme}` : form,
      use: { ...device, colorScheme }
    }))),
    webServer: {
      command: serveCommand ?? `cw-ci serve ${publicDir} ${port}`,
      cwd: root,
      url: baseURL,
      reuseExistingServer: !process.env.CI,
      timeout: 30_000
    }
  }
}
