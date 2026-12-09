# @cwdev/pkg-ts-core

Framework-free TypeScript shared by the `@cwdev` packages and apps. No Vue, no Nuxt, no DOM.

- `list`: `ListOptions` / `ListResponse` / `OrderBy`, `withListDefaults`, `pageOffset`, `pageCount`, `emptyListResponse`, and `applyListOptions`, the in-memory reference implementation of the contract (filter, keyword, sort with nulls last, paging, projection). Adapters (SQL, Dexie, HTTP mocks) must return what it returns; use it as the test oracle.
- `filter`: the filter vocabulary and its single canonical AST. Three spellings, AND-ed together: the **simple map** (`filter: { role: 'admin', status: ['a','b'], deletedAt: null }`), **operator maps and nested relations** (`filter: { age: { GT: 30, LT: 50 }, org: { slug: 'acme' } }`), and **rule groups with OR** (`where: { OR: [{ field: 'name', operator: 'LIKE', value: 'ad%' }, { AND: [...] }] }`). Operators: `EQ NE GT GTE LT LTE IN NOT_IN LIKE CONTAINS STARTS_WITH ENDS_WITH IS IS_NOT` (rules also accept `=`, `!=`, `<>`, `>`, `>=`, `<`, `<=`, `IS NOT`, `not in`...). `toFilterNode()` compiles any of them into one `FilterNode` AST; `matchFilterNode()` evaluates it (this is what `applyListOptions` and the Dexie adapter use) and a SQL translator consumes the same AST. Semantics: string operators are case-insensitive, `LIKE` has `%`/`_` wildcards and is anchored, comparisons ignore nulls and compare `Date` with ISO strings, negative operators (`NE`, `NOT_IN`, `IS_NOT`) hold when no value matches (so a to-many relation means "none of", a missing relation counts as "not"), dotted/nested paths fan out over arrays ("any"). Unknown operators throw `FilterError` instead of being ignored, so a bad rule can never widen a result.
- `query`: `listOptionsToQuery` / `listOptionsFromQuery`, the shared wire format (qs bracket notation, same as Express/Nest: `?page=2&orderBy[name]=asc&filter[role]=admin&filter[age][GT]=30&filter[org][slug]=acme&filter[tags][]=a&filter[deletedAt]`; rule groups use indexed arrays `where[OR][0][field]=...`). `filter[x]` with no `=` is null. After a round trip page/perPage are numbers and filter values are strings (or null / string[]): coerce per field on the server or pass `coerceFilter`. Malformed input is dropped, not thrown; array/object sizes are capped; prototype keys are ignored. Runtime dependency: `qs`.
- `slug`: `slugify` (diacritics stripped, capped, no trailing dash), `uniqueSlug` (collection or predicate).

Origin: `ListOptions` from the cw-nuxt-template `shared/list.ts` (+ clamping, `MAX_PER_PAGE`), `slugify`/`uniqueSlug` unified from Satsuma `lib/core/slug.ts` and mdpm `server/utils/content.ts`.

```sh
pnpm test        # node:test via tsx
pnpm typecheck
pnpm build       # tsc -> dist (exports point at dist; run `pnpm dev` to watch while linked)
```

Semantics worth knowing: `filter` scalar = equality, array = one of, `null` = is null (richer forms above); never use client-supplied filters for authorization, add owner/tenant constraints in server code; `keyword` matches case-insensitively over string fields (or `searchFields`); `orderBy` key order is priority and null/undefined always sort last; `totalCount` is counted before paging; `perPage` is clamped to 1..500.
