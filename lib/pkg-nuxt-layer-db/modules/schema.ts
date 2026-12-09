import { addTemplate, defineNuxtModule } from '@nuxt/kit'
import { join } from 'node:path'
import { collectSchemaFiles, schemaModuleSource } from '../src/collect.ts'

/**
 * Gathers the Drizzle tables every layer (and the app) keeps in `server/db/schema/*.ts`:
 *  - `#cw/db-schema` (Nitro alias) re-exports all of them, so server code does `import { user } from '#cw/db-schema'`;
 *  - `.nuxt/cw-db/schema-files.json` lists the same files for drizzle-kit (see `cwDrizzleConfig`).
 * No package imports another package's tables: cross references between layers are plain columns.
 */
export default defineNuxtModule({
  meta: { name: 'cw-db-schema' },
  setup(_options, nuxt) {
    const roots = nuxt.options._layers.map(l => l.cwd)
    const files = collectSchemaFiles(roots)

    const schema = addTemplate({ filename: 'cw-db/schema.ts', write: true, getContents: () => schemaModuleSource(files) })
    addTemplate({ filename: 'cw-db/schema-files.json', write: true, getContents: () => JSON.stringify(files, null, 2) })

    nuxt.hook('nitro:config', (nitro) => {
      nitro.alias = { ...nitro.alias, '#cw/db-schema': join(nuxt.options.buildDir, 'cw-db/schema') }
      nitro.typescript = { ...nitro.typescript, tsConfig: { ...nitro.typescript?.tsConfig, compilerOptions: { ...nitro.typescript?.tsConfig?.compilerOptions, paths: { ...nitro.typescript?.tsConfig?.compilerOptions?.paths, '#cw/db-schema': [schema.dst] } } } }
    })

    // Nuxt's auto-import declarations pull the server utils that import the alias into the *app* TypeScript project
    // too, which knows nothing of Nitro's alias: without a path there it reports "Cannot find module '#cw/db-schema'".
    nuxt.hook('prepare:types', ({ tsConfig }) => {
      tsConfig.compilerOptions ||= {}
      tsConfig.compilerOptions.paths = { ...tsConfig.compilerOptions.paths, '#cw/db-schema': [schema.dst] }
    })
  },
})
