# @cw/ci

Shared checks for the `@cw` repos: the commit-message gate, git hooks, and reusable GitHub workflows. Plain node, no dependencies.

## Commit titles
`type(scope)!: description`, `type` one of `feat fix docs style refactor perf test build ci chore revert`, **at most 100 characters** (mdpm's rules). Detail goes in the body, which is not measured. Git's own `Merge …`, `Revert "…"`, `fixup!` and `squash!` titles pass.

```sh
node lib/pkg-ci/bin/cw-ci.mjs check-commits origin/main..HEAD   # a range (HEAD: the whole history)
node lib/pkg-ci/bin/cw-ci.mjs check-commits --message "feat: x" # one title
```

## Hooks (local, installed once)
```sh
pnpm hooks:install      # at the workspace root: sets core.hooksPath in the root and every app/* and lib/* repo
pnpm hooks:status       # which repos have it
```
It is a per-repo git setting (`.git/config`, never committed), pointing at `hooks/`; nothing is installed into the repos and there is no `prepare` script. `CW_CI_SKIP=1 git commit …` (or `--no-verify`) skips a hook once; CI checks the same things.

| Hook | Runs | Why there |
|---|---|---|
| `commit-msg` | the title check above | instant |
| `pre-commit` | the standards checker on the repo (`app lib` at the workspace root) | ~0.04 s |
| `pre-push` | the repo's own `typecheck`, `test` and `build` scripts, those it declares, in that order | seconds to a minute: keeps type errors from leaving the machine |

Which scripts apply is each repo's business: its `package.json` declares them and nothing is guessed from the kind of package. (`typecheck` in the Nuxt layers includes the template app's, which is the only place their `app/` and `server/` code can be checked.)

A clone of a single repo has no hooks; CI is the backstop.

## Generated sites: accessibility and Lighthouse
For repos that ship a static site (`nuxt generate` → `.output/public`). No dependencies here: the repo brings
`@playwright/test`, `@axe-core/playwright` and `@lhci/cli` as its own devDependencies and passes Playwright and axe
in, so a linked @cw/ci never loads a second copy of Playwright.

| Import | What |
|---|---|
| `@cw/ci/a11y` | `defineA11ySuite`: one axe test per prerendered route (found from the `index.html` files), WCAG 2.0–2.2 A/AA + best practice; **serious/critical fail**, minor/moderate and needs-review are logged; known violations go in `allowed` (rule + HTML substring + the open task). Guards: the page must show `main h1` and pass 20+ rules, so an empty shell can't pass. `defineA11yConfig`: desktop + mobile (and dark, if the site has it), reduced motion so play-once animation is scanned in its final state, served by `cw-ci serve`. |
| `@cw/ci/lighthouse` | `defineLighthouseConfig`: 95+ in all four categories, LCP < 1.5 s, CLS < 0.05, median of 3 mobile runs, the Nitro `200.html`/`404.html` shells skipped, reports to `.lighthouseci/` (never public storage). Override with `budgets` / `assertions`. |
| `@cw/ci/static-server`, `cw-ci serve [dir] [port]` | Zero-dependency static server (`/x` → `x/index.html` or `x.html`, else `404.html` with a 404). |
| `.github/workflows/site.yml` (reusable) | Standalone (no workspace assembly): install, generate, axe, Lighthouse, upload `site-reports`. Caller: `templates/callers/site.yml`. |

Starter files: `templates/a11y/` (Playwright config + spec) and `templates/lighthouserc.cjs`. First consumer:
codywilson.dev (personal-web), which ran the same gate before it moved here.

## GitHub (not yet exercised: the repos are not on GitHub)
- `.github/workflows/check.yml` (reusable): assembles the workspace on the runner, installs once, then runs the standards checker and the repo's `typecheck`, `test`, `build`. Every repo is its own git repo and `workspace:*` siblings only resolve side by side, so `scripts/checkout-workspace.mjs` clones the `cw-workspace` repo and every repo listed in its `repos.json` (path → repo name; **adjust the names when the repos are created**), moving the checkout under test into its place. Tested against local repos (`tests/checkout-workspace.test.mjs`); the workflows themselves are only syntax-checked.
- `.github/workflows/commits.yml` (reusable): the title check on the PR title, the PR's commits and pushed commits.
- `.github/workflows/ci.yml`: this repo's own tests.
- `templates/callers/*.yml`: the thin workflow each repo copies (set `repo-dir`, replace `OWNER`); `templates/dependabot.yml` keeps the SHA-pinned actions current.
- Needs a `CW_REPOS_TOKEN` secret (a fine-grained token that can read the repos) while they are private. The actions are pinned to the SHAs mdpm uses.
- Release automation (release-please, as mdpm) comes per package later.
