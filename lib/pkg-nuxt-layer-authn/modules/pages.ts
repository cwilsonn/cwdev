import { defineNuxtModule } from '@nuxt/kit'
import { fileURLToPath } from 'node:url'
import { resolveAuthConfig } from '../src/config.ts'
import { authPageRoutes } from '../src/pages.ts'

/**
 * Registers the built-in auth pages (`app/views/`) at the paths in `runtimeConfig.public.auth.routes`, minus the ones
 * switched off in `.pages`. Pages are registered at build time, so those two options are build-time options.
 */
export default defineNuxtModule({
  meta: { name: 'cw-authn-pages' },
  setup(_options, nuxt) {
    const config = resolveAuthConfig(nuxt.options.runtimeConfig.public.auth as never)
    const viewsDir = fileURLToPath(new URL('../app/views', import.meta.url))
    // No layer brings an `app/pages` directory any more, so make sure the pages feature is on.
    if (nuxt.options.pages === undefined) nuxt.options.pages = true
    nuxt.hook('pages:extend', (pages) => {
      pages.push(...authPageRoutes(config, viewsDir))
    })
  },
})
