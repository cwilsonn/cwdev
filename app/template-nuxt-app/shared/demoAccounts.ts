/**
 * Demo accounts, one per role, so the access rules can be tried by hand. They are created by the dev/demo
 * seed (`server/utils/seedDemoAccounts.ts`) and offered on the sign-in page (`DemoAccounts.vue`), both only when
 * `runtimeConfig.public.demo` is on (the default outside production). Never put real credentials here.
 */
export const DEMO_PASSWORD = 'demo-only-passphrase-for-local-use'

export const DEMO_ACCOUNTS = [
  { name: 'Ada Admin', email: 'admin@example.com', role: 'admin', can: 'Everything (superadmin)' },
  { name: 'Uma User', email: 'user@example.com', role: 'user', can: 'View, create and edit; cannot delete' },
  { name: 'Vic Viewer', email: 'viewer@example.com', role: 'viewer', can: 'View only' },
] as const
