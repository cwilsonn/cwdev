# cw-workspace

Authoring workspace for the `@cw/*` packages and the template app. Not published.

```
app/template-nuxt-app/   repo cw-template-nuxt-app   (@cwdev/template-nuxt-app, orchestrates the packages)
lib/pkg-*/               one repo per package: cw-pkg-ts-core, cw-pkg-nuxt-app-ui, ...
pkg-vue-ui/              custom (non-@nuxt/ui) Vue UI; outside the workspace for now
pnpm-workspace.yaml      packages globs + named catalogs (nuxt, data, tooling, testing)
```

Every directory under `app/` and `lib/` is its own git repo; this repo ignores them and tracks only the workspace files.
`pnpm install` here links packages with `workspace:*`. Consumers outside the workspace (mdpm, satsuma) use `link:` for now.

Plan and task log: mdpm project `cw-nuxt-template`, doc `plan-cw-package-split`.
