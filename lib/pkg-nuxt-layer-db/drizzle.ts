import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

export interface CwDrizzleOptions {
  /** Where generated SQL migrations live. Default `./db/migrations`. */
  out?: string
  /** Connection string for push/migrate/studio. Default `process.env.DATABASE_URL`. */
  url?: string
  /** Project root that holds `.nuxt`. Default `process.cwd()`. */
  root?: string
}

/**
 * Config for drizzle-kit that sees the same tables as the app: `drizzle.config.ts` becomes
 *
 *   import { cwDrizzleConfig } from '@cwdev/pkg-nuxt-layer-db/drizzle'
 *   export default cwDrizzleConfig()
 *
 * The list of schema files is written by the Nuxt module on `nuxt prepare` (the `postinstall` script).
 */
export function cwDrizzleConfig(options: CwDrizzleOptions = {}) {
  const root = options.root ?? process.cwd()
  const listFile = join(root, '.nuxt/cw-db/schema-files.json')
  if (!existsSync(listFile)) throw new Error(`${listFile} not found: run \`nuxt prepare\` first`)
  const schema = JSON.parse(readFileSync(listFile, 'utf8')) as string[]
  return {
    dialect: 'postgresql' as const,
    schema,
    out: options.out ?? './db/migrations',
    dbCredentials: { url: options.url ?? process.env.DATABASE_URL ?? '' },
  }
}
