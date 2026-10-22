import { resolveAuthConfig, type AuthConfig } from '../../src/config'
import { makeAuthSchemas } from '../../src/schemas'

/** The layer's options (`runtimeConfig.public.auth`) over their defaults. */
export function useAuthConfig(): AuthConfig {
  return resolveAuthConfig(useRuntimeConfig().public.auth as Partial<AuthConfig>)
}

/** The auth forms' zod schemas, with the configured password length. */
export function useAuthSchemas() {
  return makeAuthSchemas(useAuthConfig().passwordMinLength)
}
