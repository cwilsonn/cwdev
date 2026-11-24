// Types for src/lighthouse.mjs.
export interface LighthouseBudgets {
  /** Minimum score in all four categories, 0–1 (default 0.95) */
  minScore?: number
  /** Largest Contentful Paint ceiling in ms (default 1500) */
  lcp?: number
  /** Cumulative Layout Shift ceiling (default 0.05) */
  cls?: number
}
export declare const DEFAULT_BUDGETS: Required<LighthouseBudgets>
export declare const DEFAULT_BLOCKLIST: string[]
export declare function defineLighthouseConfig(options?: {
  distDir?: string
  /** Collect these URLs from a running server instead of serving distDir */
  urls?: string[]
  blocklist?: string[]
  runs?: number
  budgets?: LighthouseBudgets
  /** Extra or overriding LHCI assertions */
  assertions?: Record<string, unknown>
  outputDir?: string
}): { ci: Record<string, any> }
