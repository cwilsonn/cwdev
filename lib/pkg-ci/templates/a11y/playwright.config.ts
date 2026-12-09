// Copy to test/a11y/playwright.config.ts. Run with `playwright test -c test/a11y/playwright.config.ts`
// after `nuxt generate`.
import { resolve } from 'node:path'
import { defineA11yConfig } from '@cwdev/pkg-ci/a11y'
import { defineConfig, devices } from '@playwright/test'

const root = resolve(import.meta.dirname, '../..')

export default defineConfig({
  testDir: '.',
  ...defineA11yConfig({ devices, root, outputDir: resolve(root, 'node_modules/.cache/a11y/results') })
})
