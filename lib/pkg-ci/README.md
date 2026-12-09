# @cwdev/pkg-ci

Shared checks for the `@cwdev` packages and other repos: the commit-message gate, git hooks, and reusable GitHub workflows. Plain node, no dependencies.

## Commit titles
`type(scope)!: description`, `type` one of `feat fix docs style refactor perf test build ci chore revert`, **at most 100 characters** (mdpm's rules). Detail goes in the body, which is not measured. Git's own `Merge …`, `Revert "…"`, `fixup!` and `squash!` titles pass.

```sh
node lib/pkg-ci/bin/cw-ci.mjs check-commits origin/main..HEAD   # a range (HEAD: the whole history)
node lib/pkg-ci/bin/cw-ci.mjs check-commits --message "feat: x" # one title
```

## Hooks (local, installed once)
```sh
pnpm hooks:install      # at the monorepo root: sets core.hooksPath
pnpm hooks:status       # where it is set
```
It is a per-repo git setting (`.git/config`, never committed), pointing at `hooks/`; nothing is installed into the repos and there is no `prepare` script. `CW_CI_SKIP=1 git commit …` (or `--no-verify`) skips a hook once; CI checks the same things.

| Hook | Runs | Why there |
|---|---|---|
| `commit-msg` | the title check above | instant |
| `pre-commit` | the standards checker on `app lib` | ~0.04 s |
| `pre-push` | the root's `typecheck` and `test` scripts (every package, `pnpm -r`) | about a minute: keeps type errors from leaving the machine |

Which scripts apply is each package's business: its `package.json` declares them and nothing is guessed from the kind of package. (The Nuxt layers typecheck only their framework-free `src/`; their `app/` and `server/` code is checked by the template app's `typecheck`, the only place it can be, which runs once: CI's affected-package filter always includes the template, since it depends on every layer.)

A fresh clone has no hooks until `pnpm hooks:install`; CI is the backstop.

## Generated sites: accessibility and Lighthouse
For repos that ship a static site (`nuxt generate` → `.output/public`). No dependencies here: the repo brings
`@playwright/test`, `@axe-core/playwright` and `@lhci/cli` as its own devDependencies and passes Playwright and axe
in, so a linked @cwdev/pkg-ci never loads a second copy of Playwright.

| Import | What |
|---|---|
| `@cwdev/pkg-ci/a11y` | `defineA11ySuite`: one axe test per prerendered route (found from the `index.html` files), WCAG 2.0–2.2 A/AA + best practice; **serious/critical fail**, minor/moderate and needs-review are logged; known violations go in `allowed` (rule + HTML substring + the open task). Guards: the page must show `main h1` and pass 20+ rules, so an empty shell can't pass. `defineA11yConfig`: desktop + mobile (and dark, if the site has it), reduced motion so play-once animation is scanned in its final state, served by `cw-ci serve`. |
| `@cwdev/pkg-ci/lighthouse` | `defineLighthouseConfig`: 95+ in all four categories, LCP < 1.5 s, CLS < 0.05, median of 3 mobile runs, the Nitro `200.html`/`404.html` shells skipped, reports to `.lighthouseci/` (never public storage). Override with `budgets` / `assertions`. |
| `@cwdev/pkg-ci/static-server`, `cw-ci serve [dir] [port]` | Zero-dependency static server (`/x` → `x/index.html` or `x.html`, else `404.html` with a 404). |
| `.github/workflows/site.yml` (reusable) | Standalone (no workspace assembly): install, generate, axe, Lighthouse, upload `site-reports`. Caller: `templates/callers/site.yml`. |

Starter files: `templates/a11y/` (Playwright config + spec) and `templates/lighthouserc.cjs`. First consumer:
codywilson.dev (personal-web), which ran the same gate before it moved here.

## GitHub
The workflows live at the monorepo root (`.github/`), where GitHub looks for them; this package holds the scripts they run and the caller templates.
- `.github/workflows/ci.yml`: the monorepo's own checks. Commit titles (PR title and range, pushed range), the standards checker, then `typecheck`, `test` and `build` for the changed packages and their dependents (`pnpm -r --filter "...[<base>]"`); a first push checks everything.
- `.github/workflows/commits.yml` (reusable, for other repos): the title check; it checks out only `lib/pkg-ci` of this repo (`ci-repo`, `ci-ref`). Caller: `templates/callers/commits.yml`.
- `.github/workflows/site.yml` (reusable): see above. Caller: `templates/callers/site.yml`.
- `.github/dependabot.yml` (and `templates/dependabot.yml` for other repos) keeps the SHA-pinned actions current; the actions are pinned to the SHAs mdpm uses.
- `main` is protected by a ruleset: pull request required, the `check` job of `ci.yml` must pass, no force pushes or deletion; the admin bypass applies only to merging a PR. Squash merges take the PR title, which CI checks.
- The repo is public, so callers need no token. Releases (npm, per package) are tracked separately.
