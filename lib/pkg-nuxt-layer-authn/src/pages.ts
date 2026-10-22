import { join } from 'node:path'
import type { AuthConfig } from './config'

export interface AuthPageRoute {
  name: string
  path: string
  file: string
}

/**
 * The built-in pages to register as routes (a Nuxt module does it with `pages:extend`): each enabled page at its
 * configured path. They live in `app/views/`, outside `app/pages/`, so they only exist at the paths in the config.
 */
export function authPageRoutes(config: Pick<AuthConfig, 'routes' | 'pages'>, viewsDir: string): AuthPageRoute[] {
  const { routes, pages } = config
  const out: AuthPageRoute[] = []
  if (pages.login) out.push({ name: 'auth-login', path: routes.login, file: join(viewsDir, 'login.vue') })
  if (pages.register) out.push({ name: 'auth-register', path: routes.register, file: join(viewsDir, 'register.vue') })
  if (pages.forgotPassword) out.push({ name: 'auth-forgot-password', path: routes.forgotPassword, file: join(viewsDir, 'forgot-password.vue') })
  if (pages.resetPassword) out.push({ name: 'auth-reset-password', path: routes.resetPassword, file: join(viewsDir, 'reset-password.vue') })
  if (pages.profile && routes.profile) out.push({ name: 'auth-profile', path: routes.profile, file: join(viewsDir, 'profile.vue') })
  return out
}
