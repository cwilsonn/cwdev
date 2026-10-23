# cw-workspace

Root of the `@cw` authoring workspace: see `README.md`. Plan, decisions and the task backlog live in mdpm project `cw-nuxt-template` (`mdpm doc show plan-cw-package-split`, `mdpm task list --project cw-nuxt-template`; tasks `P0.1` ... `P5.1`).

## Conventions

- Layout: `app/*` and `lib/*` are independent git repos (`cw-<name>`, npm name `@cw/<name>`). Never commit a child repo's files into this repo.
- Naming: `pkg-ts-*` framework-free/browser TS (`pkg-ts-core` pure, `pkg-ts-web` Vue-aware HTTP + entity composables, `pkg-ts-local` Dexie adapter); `pkg-nuxt-layer-*` headless Nuxt capability layers; `pkg-nuxt-app-ui` the UI layer; `pkg-standards` the conventions below as importable CLAUDE.md files plus a zero-dependency checker; `pkg-ci` the commit gate, git hooks and reusable GitHub workflows; `pkg-vue-ui` custom UI (out of scope for now).
- Package kinds: TS lib (framework-free), TS web lib (Vue-aware, no Nuxt), Vue components, Nuxt layer. Use the lightest kind that fits; logic lives in the lowest kind that can hold it and a Nuxt layer stays a thin wrapper. Packages that bundle several concerns use the mdpm/Satsuma `modules/` sub-layer convention; small single-concern packages stay flat. Details: mdpm doc `plan-cw-package-split`.
- Dependency versions come from the catalogs in `pnpm-workspace.yaml` (`"catalog:nuxt"`, `"catalog:data"`, ...). Add a version there when a second package needs it. Vue (and Nuxt / `@nuxt/ui` for layers) are **peerDependencies**, never regular dependencies, so a `link:` consumer supplies one instance. Peer ranges must stay wide enough for the oldest consumer (mdpm is on Nuxt 4.4 / `@nuxt/ui` 4.6).
- Packages depend on each other with `workspace:*`.
- Every package declares an explicit `files` field (e.g. `["app", "modules", "server", "utils", "nuxt.config.ts"]`) and its release check runs `pnpm pack --dry-run`. The workspace `.gitignore` is read by `pnpm pack` relative to each package, so never put `/app/` or `/lib/` in it (that silently removed `app/` from layer tarballs in spike S1); list child repos by name.
- pnpm 11 (`packageManager` pinned; corepack downloads it).
- Every new package gets a local `git init` at creation. Commits use Conventional Commits (`type(scope): subject`, title at most 100 characters, detail in the body). `pnpm hooks:install` (once per machine) points every repo at the shared hooks of `lib/pkg-ci`: `commit-msg` checks the title, `pre-commit` runs the standards checker, `pre-push` runs the repo's `typecheck`, `test` and `build` scripts. `repos.json` maps each path to its GitHub repo for CI. Commit when a unit of work is done; never push, and creating GitHub repos is the user's call.

## Standards

Naming, UI, architecture and workflow standards live in `lib/pkg-standards` and are imported here, so they apply to every repo under this workspace. Follow them; the mechanical ones are checked with `node lib/pkg-standards/bin/check.mjs app lib` (run it before finishing a unit of work; it must report no violations). Where code does not follow a standard yet, it is listed in `known-deviations.md`, not excused.

@lib/pkg-standards/CLAUDE.md

## Work logging (mdpm)

Log work in mdpm project `cw-nuxt-template` (no `.mdpm` file here, pass `--project cw-nuxt-template`): set the task `in-progress`, append notes for decisions and verification, then `done`/`in-review`. Archive, never delete.
