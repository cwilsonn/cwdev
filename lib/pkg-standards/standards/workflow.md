# Workflow

- **Commits**: Conventional Commits (`type(scope): subject`, title at most 100 characters, detail in the body), one per unit of work, in each repo the work touched. Enforced by the `lib/pkg-ci` hooks (`pnpm hooks:install`) and CI; a type error does not leave the machine (`pre-push` runs `typecheck`, `test`, `build`). **Never push**; creating GitHub repos is the owner's call. Every new package gets a local `git init`.
- **Task log**: work is logged in mdpm project `cw-nuxt-template` (`--project cw-nuxt-template`): set the task `in-progress`, append notes for decisions and verification, then `in-review`/`done`. Archive, never delete. A task whose real verification is blocked stays `in-review`.
- **Verified vs not**: say what was checked and how; say what was not. A 200 from an SSR-off route proves nothing about components; check in a browser. Hand-run browser checks are not tests; say so.
- **Tests**: libs use `node --test` with `tsx`; keep pure logic out of framework code so it can be. A rule worth stating is worth a test.
- **Docs**: a behaviour change updates the package README in the same commit; a design decision lands in the task note and, if it changes the plan, in the plan doc's Revisions section.
- **Code style**: match the surrounding code's naming and comment density. Comments say *why* (a constraint, a trap), not what. No dead code: remove what has no consumer rather than leaving it "for later".
- **Review before done**: run a review on your own diff, including naming, before declaring a unit done. Fix what it finds, or record why not.
- **Renames of public names are breaking**: `!` in the commit, a README update, and a grep of every repo for the old name (the template app, other packages, docs).
