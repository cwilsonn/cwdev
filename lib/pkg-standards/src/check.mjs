import { readdirSync, readFileSync, statSync } from 'node:fs'
import { basename, join, relative, sep } from 'node:path'

/**
 * Mechanical checks for the cw standards (see ../standards). Zero dependencies, so it runs anywhere Node does.
 * Each rule returns violations of { rule, file, message }; `checkTree` walks a directory and applies them.
 * Only rules that can be decided from a file's name or text live here; the rest is guidance in the standards.
 */

const SKIP_DIRS = new Set(['node_modules', '.git', '.nuxt', '.output', 'dist', '.data', 'coverage'])

/** First words that name what a component *is*; a name must lead with one of these, never end with it. */
export const KINDS = ['Form', 'Table', 'Dialog', 'Card', 'Badge']
/** Role words that must not be the last word of a component name (the kind goes first instead). */
const TRAILING_KIND_WORDS = new Set([...KINDS, 'Editor', 'Builder'])

const words = name => name.match(/[A-Z][a-z0-9]*/g) ?? []

/** `components/**.vue`: PascalCase, kind-first, and forms are Form<Domain><Action>[<Modifier>]. */
export function checkComponentName(file) {
  const base = basename(file).replace(/\.(client|server)?\.?vue$/, '').replace(/\.vue$/, '')
  const out = []
  if (!/^[A-Z][A-Za-z0-9]*$/.test(base)) {
    out.push({ rule: 'component-pascal-case', file, message: `${base}: component files are PascalCase` })
    return out
  }
  const isLibrary = base.startsWith('App')
  const w = words(isLibrary ? base.slice(3) : base)
  if (w.length >= 2 && TRAILING_KIND_WORDS.has(w[w.length - 1])) {
    out.push({ rule: 'component-kind-first', file, message: `${base}: ends with "${w[w.length - 1]}"; start with the kind instead (${w[w.length - 1] === 'Editor' || w[w.length - 1] === 'Builder' ? 'Form' : w[w.length - 1]}<Subject>…)` })
  }
  // Domain forms need Form + Domain + Action; the library's own generic forms (AppForm<Modifier>) are exempt.
  if (!isLibrary && w[0] === 'Form' && w.length < 3) {
    out.push({ rule: 'form-domain-action', file, message: `${base}: forms are Form<Domain><Action>[<Modifier>], e.g. FormTaskEdit` })
  }
  return out
}

/** `composables/*.ts`: `useThing.ts` exporting `function useThing`. */
export function checkComposable(file, text) {
  const base = basename(file, '.ts')
  if (!/^use[A-Z][A-Za-z0-9]*$/.test(base)) return [{ rule: 'composable-name', file, message: `${base}: composable files are useCamelCase` }]
  const exported = new RegExp(`export\\s+(async\\s+)?function\\s+${base}\\b`).test(text) || new RegExp(`export\\s+const\\s+${base}\\b`).test(text)
  return exported ? [] : [{ rule: 'composable-export', file, message: `${base}.ts must export \`${base}\`` }]
}

/** `plugins/*.ts`: kebab-case, optional two-digit order prefix and .client/.server. */
export function checkPluginName(file) {
  const base = basename(file)
  return /^(\d{2}\.)?[a-z0-9]+(-[a-z0-9]+)*(\.client|\.server)?\.ts$/.test(base)
    ? []
    : [{ rule: 'plugin-name', file, message: `${base}: plugins are kebab-case with an optional NN. order prefix` }]
}

/** `.vue` text: no UCard (rounded ring), no `rounded` on AppTable, no CSS hacks around Nuxt UI, kebab-case data-testid. */
export function checkVueText(file, text) {
  const out = []
  if (/<UCard\b/.test(text)) out.push({ rule: 'no-ucard', file, message: 'UCard is rounded and ringed; use AppSection (flat, one border)' })
  if (/<AppTable\b[^>]*?\srounded\b/.test(text)) out.push({ rule: 'no-rounded-table', file, message: 'AppTable `rounded` is not used; containers have no radius' })
  if (/:deep\(|::v-deep|>>>|!important/.test(text)) out.push({ rule: 'ui-prop-overrides', file, message: 'style Nuxt UI components through their `ui` prop (or app.config `ui`), not :deep() or !important' })
  // Static attributes only: a `:data-testid` binding is an expression, not a name to check.
  for (const m of text.matchAll(/(?<![:\w-])data-testid="([^"]+)"/g)) {
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(m[1])) out.push({ rule: 'testid-kebab', file, message: `data-testid="${m[1]}": kebab-case` })
  }
  return out
}

/** `server/db/schema/*.ts`: camelCase column names. */
export function checkSchemaText(file, text) {
  const out = []
  for (const m of text.matchAll(/\b(?:text|uuid|varchar|integer|bigint|boolean|timestamp|date|jsonb|json|real|serial|numeric)\(\s*'([^']+)'/g)) {
    if (/_/.test(m[1])) out.push({ rule: 'schema-camel-case', file, message: `column '${m[1]}': columns are camelCase (matches the auth tables)` })
  }
  return out
}

function* walk(dir) {
  for (const entry of readdirSync(dir)) {
    if (SKIP_DIRS.has(entry)) continue
    const full = join(dir, entry)
    const s = statSync(full)
    if (s.isDirectory()) yield* walk(full)
    else yield full
  }
}

const inDir = (file, name) => file.split(sep).includes(name)

/** Apply every rule to the files under `root`; paths in the result are relative to it. */
export function checkTree(root) {
  const out = []
  for (const full of walk(root)) {
    const file = relative(root, full)
    if (file.endsWith('.vue')) {
      const text = readFileSync(full, 'utf8')
      if (inDir(file, 'components')) out.push(...checkComponentName(file))
      out.push(...checkVueText(file, text))
    }
    else if (file.endsWith('.ts')) {
      if (inDir(file, 'composables')) out.push(...checkComposable(file, readFileSync(full, 'utf8')))
      else if (inDir(file, 'plugins') && inDir(file, 'app')) out.push(...checkPluginName(file))
      else if (file.includes(join('server', 'db', 'schema'))) out.push(...checkSchemaText(file, readFileSync(full, 'utf8')))
    }
  }
  return out
}
