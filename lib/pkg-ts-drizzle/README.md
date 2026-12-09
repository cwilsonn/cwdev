# @cwdev/pkg-ts-drizzle

`ListOptions` and the shared filter tree (`FilterNode` from `@cwdev/pkg-ts-core`) compiled to Drizzle SQL for Postgres. Framework-free; peer `drizzle-orm`.

```ts
const fields: FieldMap = {
  title: tasks.title, status: tasks.status, due: tasks.due,
  'assignee.team': tasks.assigneeTeam,                       // nested API path -> flat column
  'tags.name': { column: tags.name, wrap: c => sql`exists (select 1 from ${tags} where ${tags.taskId} = ${tasks.id} and ${c})` },
}
const page = await listRows(db, tasks, options, { fields, search: [tasks.title, tasks.notes], tiebreak: tasks.id, base: eq(tasks.ownerId, me.id) })
// -> { items, totalCount, page, perPage }
```

- `compileFilter(node, fields)`, `listQuery(options, config)` (where, orderBy, limit, offset) and `listRows(db, table, options, config)` (page + total in two queries).
- **The field map is a whitelist**: a path that is not mapped throws `FilterError` (a 400 in an API), for filters and for `orderBy`. Values are bound parameters.
- **`base`** is ANDed on top and cannot be influenced by the client: put tenant/owner constraints there, never rely on client filters.
- Semantics are pinned to the in-memory reference (`applyListOptions`) by `tests/conformance.test.ts`: the same 60 rows live in PGlite and in an array and ~80 option sets must return the same pages and totals. Covered: EQ/NE/IN/NOT_IN with nulls (null-safe via `IS DISTINCT FROM`), IS/IS_NOT, comparisons ignoring nulls, Date vs ISO string, case-insensitive text compare and sort (`lower()`), CONTAINS/STARTS/ENDS with escaped wildcards, LIKE (`%`/`_` wildcards, backslash literal), nested paths, to-many relations via `wrap` (negatives = "no related row matches"), AND/OR/nested groups, keyword, multi-key sort with nulls last in both directions, paging.
- Known differences, by design: text ordering uses `lower()` bytewise order in the database, the reference uses an English collator; stick to simple alphanumeric text when you need identical ordering. Always give a `tiebreak` so pages are stable.

```sh
pnpm test        # node:test, PGlite in memory
pnpm typecheck
pnpm build
```
