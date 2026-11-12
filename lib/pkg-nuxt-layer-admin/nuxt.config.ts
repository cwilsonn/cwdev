// Pages under /admin and their API under /api/admin. Needs the authn and authz layers (and the db layer they use)
// earlier in the app's `extends`; this layer only composes their public server utils and never touches their tables.
export default defineNuxtConfig({})
