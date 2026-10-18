#!/usr/bin/env node
import { resolve } from 'node:path'
import { checkTree } from '../src/check.mjs'

// Usage: cw-standards-check [dir ...]   (default: the current directory)
const roots = process.argv.slice(2)
let failed = 0
for (const root of roots.length ? roots : ['.']) {
  const violations = checkTree(resolve(root))
  for (const v of violations) console.log(`${v.file}: [${v.rule}] ${v.message}`)
  failed += violations.length
}
console.log(failed ? `\n${failed} violation(s)` : 'cw standards: no violations')
process.exit(failed ? 1 : 0)
