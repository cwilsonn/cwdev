import { cwDrizzleConfig } from '@cwdev/pkg-nuxt-layer-db/drizzle'

// Needs `nuxt prepare` once (the postinstall script does it) so the list of schema files exists.
export default cwDrizzleConfig()
