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

## GitHub (not yet exercised: the repos are not on GitHub)
- `.github/workflows/check.yml` (reusable): assembles the workspace on the runner, installs once, then runs the standards checker and the repo's `typecheck`, `test`, `build`. Every repo is its own git repo and `workspace:*` siblings only resolve side by side, so `scripts/checkout-workspace.mjs` clones the `cw-workspace` repo and every repo listed in its `repos.json` (path → repo name; **adjust the names when the repos are created**), moving the checkout under test into its place. Tested against local repos (`tests/checkout-workspace.test.mjs`); the workflows themselves are only syntax-checked.
- `.github/workflows/commits.yml` (reusable): the title check on the PR title, the PR's commits and pushed commits.
- `.github/workflows/ci.yml`: this repo's own tests.
- `templates/callers/*.yml`: the thin workflow each repo copies (set `repo-dir`, replace `OWNER`); `templates/dependabot.yml` keeps the SHA-pinned actions current.
- Needs a `CW_REPOS_TOKEN` secret (a fine-grained token that can read the repos) while they are private. The actions are pinned to the SHAs mdpm uses.
- Release automation (release-please, as mdpm) comes per package later.
