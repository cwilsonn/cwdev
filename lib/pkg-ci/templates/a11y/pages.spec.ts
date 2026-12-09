// Copy to test/a11y/pages.spec.ts. One axe test per prerendered route; serious/critical violations fail.
import { resolve } from 'node:path'
import AxeBuilder from '@axe-core/playwright'
import { defineA11ySuite, type A11yAllowance } from '@cwdev/pkg-ci/a11y'
import { expect, test } from '@playwright/test'

// Known violations, tolerated until decided: each names one rule and a substring of the offending nodes' HTML, and
// an open task. Delete an entry once its decision lands.
const allowed: A11yAllowance[] = []

defineA11ySuite({ test, expect, AxeBuilder, allowed, publicDir: resolve(import.meta.dirname, '../../.output/public') })
