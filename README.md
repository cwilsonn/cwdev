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

## Releasing (changesets)

Each package has its own version; the template app is never published.

1. **With a change** that consumers should see, add a changeset in the same PR: `pnpm changeset` (pick the
   packages and the bump; write the line that goes in their CHANGELOG). Docs-only or internal changes need none.
2. **To release**, open a release PR: on a branch, `pnpm version-packages` (applies the pending changesets: bumps
   versions and dependents, writes each package's `CHANGELOG.md`, deletes the changesets), commit as
   `chore: release`, merge when CI is green.
3. **Publish**: `.github/workflows/release.yml` publishes from `main` whatever is not on npm yet, once no changesets
   are pending and the repo variable `NPM_PUBLISH_FROM_CI` is `true` (npm trusted publishing per package). Until
   then, by hand from an up-to-date `main` after `npm login`: `pnpm release` (builds the TS libs, packs each package
   with pnpm so `workspace:*` becomes the real version, publishes in dependency order), then `git push --tags`.
