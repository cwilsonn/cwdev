/**
 * Lighthouse CI preset for a generated static site. Defaults are the @cwdev budgets: 95+ in all four categories,
 * LCP < 1.5 s, CLS < 0.05, median of 3 runs, Lighthouse's default (mobile, simulated throttling). Reports are
 * written to `.lighthouseci/` for a CI artifact, never to public temporary storage.
 *
 *   // lighthouserc.cjs
 *   module.exports = require('@cwdev/pkg-ci/lighthouse').defineLighthouseConfig()
 */
export const DEFAULT_BUDGETS = { minScore: 0.95, lcp: 1500, cls: 0.05 }
// Nitro's SPA fallback shells (`nuxt generate`): no content of their own.
export const DEFAULT_BLOCKLIST = ['/200.html', '/404.html']
const CATEGORIES = ['performance', 'accessibility', 'best-practices', 'seo']

export function defineLighthouseConfig({ distDir = '.output/public', urls, blocklist = DEFAULT_BLOCKLIST, runs = 3, budgets = {}, assertions = {}, outputDir = '.lighthouseci' } = {}) {
  const b = { ...DEFAULT_BUDGETS, ...budgets }
  const median = { aggregationMethod: 'median-run' }
  return {
    ci: {
      collect: urls ? { url: urls, numberOfRuns: runs } : { staticDistDir: distDir, autodiscoverUrlBlocklist: blocklist, numberOfRuns: runs },
      assert: {
        assertions: {
          ...Object.fromEntries(CATEGORIES.map(c => [`categories:${c}`, ['error', { minScore: b.minScore, ...median }]])),
          'largest-contentful-paint': ['error', { maxNumericValue: b.lcp, ...median }],
          'cumulative-layout-shift': ['error', { maxNumericValue: b.cls, ...median }],
          ...assertions
        }
      },
      upload: { target: 'filesystem', outputDir }
    }
  }
}
