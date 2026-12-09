// Types for src/a11y.mjs. Playwright and axe are the consumer's: passed in, never imported here.
export declare const A11Y_TAGS: string[]
export declare const FAILING_IMPACTS: string[]

export interface A11yAllowance {
  /** axe rule id, e.g. `color-contrast` */
  rule: string
  /** Only nodes whose HTML contains this; omit to allow the rule everywhere (avoid) */
  html?: string
  /** The open decision (an mdpm task) that keeps this here */
  why: string
}

export interface A11yRuleReport {
  rule: string
  impact: string | null
  help: string
  allowed: boolean
  targets: string[]
  html: string[]
}

export declare function findPrerenderedRoutes(publicDir: string): string[]

export declare function summarizeAxe(
  results: { violations: Array<{ id: string, impact?: string | null, help: string, nodes: Array<{ html: string, target: unknown[] }> }> },
  options?: { allowed?: A11yAllowance[], failOn?: string[] }
): { report: A11yRuleReport[], failing: A11yRuleReport[] }

export interface A11ySuiteOptions {
  /** `test` from the consumer's @playwright/test */
  test: any
  /** `expect` from the consumer's @playwright/test */
  expect: any
  /** default export of the consumer's @axe-core/playwright */
  AxeBuilder: any
  /** The generated site (e.g. `.output/public`), absolute; routes are found from its index.html files */
  publicDir?: string
  /** Scan these instead of discovering them */
  routes?: string[]
  allowed?: A11yAllowance[]
  /** Impacts that fail the run (default serious, critical) */
  failOn?: string[]
  tags?: string[]
  /** Selector that must be visible before scanning (default `main h1`); `null` to skip */
  ready?: string | null
  /** A real page passes more rules than this (default 20) */
  minPasses?: number
}
export declare function defineA11ySuite(options: A11ySuiteOptions): void

export interface A11yConfigOptions {
  /** `devices` from the consumer's @playwright/test */
  devices: Record<string, any>
  /** Repo root: where the serve command runs */
  root: string
  publicDir?: string
  port?: number
  outputDir?: string
  colorSchemes?: Array<'light' | 'dark'>
  /** Default `cw-ci serve <publicDir> <port>` */
  serveCommand?: string
}
/** A Playwright config object: pass to `defineConfig` from the consumer's @playwright/test. */
export declare function defineA11yConfig(options: A11yConfigOptions): Record<string, any>
