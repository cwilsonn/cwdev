# cw-workspace

Root of the `@cw` authoring workspace: see `README.md`. Plan, decisions and the task backlog live in mdpm project `cw-nuxt-template` (`mdpm doc show plan-cw-package-split`, `mdpm task list --project cw-nuxt-template`; tasks `P0.1` ... `P5.1`).

## Conventions

- Layout: `app/*` and `lib/*` are independent git repos (`cw-<name>`, npm name `@cw/<name>`). Never commit a child repo's files into this repo.
- Naming: `pkg-ts-*` framework-free/browser TS; `pkg-nuxt-layer-*` headless Nuxt capability layers; `pkg-nuxt-app-ui` the UI layer; `pkg-vue-ui` custom UI (out of scope for now).
- Dependency versions come from the catalogs in `pnpm-workspace.yaml` (`"catalog:nuxt"`, `"catalog:data"`, ...). Add a version there when a second package needs it. Vue, Nuxt and `@nuxt/ui` are **peerDependencies** of every package (a `link:` consumer supplies one instance).
- Packages depend on each other with `workspace:*`.
- pnpm 11 (`packageManager` pinned; corepack downloads it).
- Never commit or push unless asked. Creating GitHub repos is the user's call.

## Work logging (mdpm)

Log work in mdpm project `cw-nuxt-template` (no `.mdpm` file here, pass `--project cw-nuxt-template`): set the task `in-progress`, append notes for decisions and verification, then `done`/`in-review`. Archive, never delete.
