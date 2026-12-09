# cwdev

Monorepo of the `@cwdev/pkg-*` npm packages and the template app that composes them. MIT.

```
app/template-nuxt-app/   the template app (@cwdev/template-nuxt-app, private: never published)
lib/pkg-*/               the packages, published to npm as @cwdev/pkg-<name>
pkg-vue-ui/              custom (non-@nuxt/ui) Vue UI; outside the workspace for now
pnpm-workspace.yaml      packages globs + named catalogs (nuxt, data, tooling, testing, vue)
```

`pnpm install` links the packages to each other with `workspace:*`; `pnpm build:libs` builds the TS libs, whose `dist/` the
others import (root `typecheck` runs it first); `pnpm hooks:install` (once per clone) turns on the commit gate (`lib/pkg-ci`). Consumers outside the repo (mdpm, Satsuma) use `link:` until the packages are on npm.
CI: `.github/workflows/ci.yml`.

Plan and task log: mdpm project `cw-nuxt-template`, doc `plan-cw-package-split`.
