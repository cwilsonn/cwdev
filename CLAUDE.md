# cwdev

Root of the `cwdev` monorepo: see `README.md`. Plan, decisions and the task backlog live in mdpm project `cw-nuxt-template` (`mdpm doc show plan-cw-package-split`, `mdpm task list --project cw-nuxt-template`; tasks `P0.1` ... `P5.1`).

## Conventions

- Layout: one git repo (GitHub `cwilsonn/cwdev`, public). `lib/pkg-*` are the packages, published to npm as `@cwdev/pkg-<name>` (MIT, public); `app/*` are private apps, never published.
- Naming: `pkg-ts-*` framework-free/browser TS (`pkg-ts-core` pure, `pkg-ts-web` Vue-aware HTTP + entity composables, `pkg-ts-local` Dexie adapter); `pkg-nuxt-layer-*` headless Nuxt capability layers; `pkg-nuxt-app-ui` the UI layer; `pkg-standards` the conventions below as importable CLAUDE.md files plus a zero-dependency checker; `pkg-ci` the commit gate, git hooks and reusable GitHub workflows; `pkg-vue-ui` custom UI (out of scope for now).
- Package kinds: TS lib (framework-free), TS web lib (Vue-aware, no Nuxt), Vue components, Nuxt layer. Use the lightest kind that fits; logic lives in the lowest kind that can hold it and a Nuxt layer stays a thin wrapper. Packages that bundle several concerns use the mdpm/Satsuma `modules/` sub-layer convention; small single-concern packages stay flat. Details: mdpm doc `plan-cw-package-split`.
- Dependency versions come from the catalogs in `pnpm-workspace.yaml` (`"catalog:nuxt"`, `"catalog:data"`, ...). Add a version there when a second package needs it. Vue (and Nuxt / `@nuxt/ui` for layers) are **peerDependencies**, never regular dependencies, so a `link:` consumer supplies one instance. Peer ranges must stay wide enough for the oldest consumer (mdpm is on Nuxt 4.4 / `@nuxt/ui` 4.6).
- Packages depend on each other with `workspace:*`.
- Every package declares an explicit `files` field (e.g. `["app", "modules", "server", "utils", "nuxt.config.ts"]`) and its release check runs `pnpm pack --dry-run`. The workspace `.gitignore` is read by `pnpm pack` relative to each package, so never put `/app/` or `/lib/` in it (that silently removed `app/` from layer tarballs in spike S1); ignore build output in each package's own `.gitignore`.
- pnpm 11 (`packageManager` pinned; corepack downloads it).
- Commits use Conventional Commits (`type(scope): subject`, title at most 100 characters, detail in the body). `pnpm hooks:install` (once per clone) points the repo at the shared hooks of `lib/pkg-ci`: `commit-msg` checks the title, `pre-commit` runs the standards checker, `pre-push` runs the root's `typecheck` and `test` scripts. `main` is protected (ruleset "Protect main"): no direct pushes, no force pushes, changes land only through a pull request whose CI `check` passes. Workflow: a branch per unit of work (`<type>/<topic>`, e.g. `fix/table-hydration`), commit there, push the branch and open a PR with `gh pr create` (title is the Conventional Commit title the squash merge will use). **Merge only when the user asks for that PR**, squash, after CI is green; never bypass the ruleset or change it without asking. Publishing to npm is the user's call (each publish confirmed).

## Standards

Naming, UI, architecture and workflow standards live in `lib/pkg-standards` and are imported here, so they apply to everything in this repo. Follow them; the mechanical ones are checked with `node lib/pkg-standards/bin/check.mjs app lib` (run it before finishing a unit of work; it must report no violations). Where code does not follow a standard yet, it is listed in `known-deviations.md`, not excused.

@lib/pkg-standards/CLAUDE.md

## Work logging (mdpm)

Log work in mdpm project `cw-nuxt-template` (no `.mdpm` file here, pass `--project cw-nuxt-template`): set the task `in-progress`, append notes for decisions and verification, then `done`/`in-review`. Archive, never delete.
