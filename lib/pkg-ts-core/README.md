# @cw/pkg-ts-core

Framework-free TypeScript shared by the `@cw` packages and apps. No Vue, no Nuxt, no DOM.

- `list`: `ListOptions` / `ListResponse` / `OrderBy`, `withListDefaults`, `pageOffset`, `pageCount`, `emptyListResponse`, and `applyListOptions`, the in-memory reference implementation of the contract (filter, keyword, sort with nulls last, paging, projection). Adapters (SQL, Dexie, HTTP mocks) must return what it returns; use it as the test oracle.
- `slug`: `slugify` (diacritics stripped, capped, no trailing dash), `uniqueSlug` (collection or predicate).

Origin: `ListOptions` from the cw-nuxt-template `shared/list.ts` (+ clamping, `MAX_PER_PAGE`), `slugify`/`uniqueSlug` unified from Satsuma `lib/core/slug.ts` and mdpm `server/utils/content.ts`.

```sh
pnpm test        # node:test via tsx
pnpm typecheck
pnpm build       # tsc -> dist (exports point at dist; run `pnpm dev` to watch while linked)
```

Semantics worth knowing: `filter` scalar = equality, array = one of, `null` = is null; `keyword` matches case-insensitively over string fields (or `searchFields`); `orderBy` key order is priority and null/undefined always sort last; `totalCount` is counted before paging; `perPage` is clamped to 1..500.
