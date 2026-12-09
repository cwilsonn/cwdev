---
"@cwdev/pkg-nuxt-app-ui": patch
"@cwdev/pkg-nuxt-layer-admin": patch
"@cwdev/pkg-nuxt-layer-authn": patch
"@cwdev/pkg-nuxt-layer-authz": patch
---

Peer metadata: internal peers take `>=0.1.0 <1` instead of `*`; in app-ui, `@cwdev/pkg-ts-core` and `@tanstack/vue-query` are optional peers, since only the `data` sub-layer uses them.
