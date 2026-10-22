/**
 * Email delivery choice, framework-free. The server picks the first provider whose environment is set:
 * Resend, then SMTP, then a console stub. The stub prints the whole message, reset link and token included,
 * so it exists for development only; in production it refuses rather than leak links into logs.
 */
export type EmailProvider = 'resend' | 'smtp' | 'console'

export interface EmailEnv {
  RESEND_API_KEY?: string
  SMTP_HOST?: string
  NODE_ENV?: string
  [other: string]: string | undefined   // `process.env` has more keys; without this it is a weak-type mismatch
}

export function selectEmailProvider(env: EmailEnv): EmailProvider {
  if (env.RESEND_API_KEY) return 'resend'
  if (env.SMTP_HOST) return 'smtp'
  return 'console'
}

/** The console stub is allowed everywhere but production. */
export function consoleStubAllowed(env: EmailEnv): boolean {
  return env.NODE_ENV !== 'production'
}
