# @cwdev/pkg-standards

The conventions of the `@cwdev` packages as files an AI assistant (and a person) can load, plus a small checker for the mechanical ones.

- `CLAUDE.md` imports `standards/*.md`: **naming**, **ui**, **architecture**, **workflow**, **known-deviations**.
- `cw-standards-check [dir …]` (zero dependencies, Node ≥ 20): component, composable, plugin and schema names; no `UCard`; no `rounded` tables; kebab-case test ids. Exit code 1 on a violation. `node --test` covers the rules.

## Use it
**In this workspace**: the root `CLAUDE.md` imports `@lib/pkg-standards/CLAUDE.md`.

**In another project** (unverified; not yet tried from outside the workspace): add the package (`link:` to this repo, or the registry once there is one) and import it from the project's `CLAUDE.md`:

```md
@node_modules/@cwdev/pkg-standards/CLAUDE.md
```

Run the checker from the project root: `pnpm exec cw-standards-check .` or add `"check:standards": "cw-standards-check app server"` to `package.json`.

## Keep it true
A standard belongs here only if the code follows it. When the code does not, fix the code or list it in `known-deviations.md`; do not state it as a rule. When a rule can be checked mechanically, add it to `src/check.mjs` with a test.
