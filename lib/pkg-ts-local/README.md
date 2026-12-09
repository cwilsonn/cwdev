# @cwdev/pkg-ts-local

Local-first data for `@cwdev` apps. Vue-aware TypeScript, no Nuxt dependency. Peers: `dexie` 4, `vue`, `@tanstack/vue-query` 5.

- `createDexieEntityClient(table, options)`: the `EntityClient` contract (`@cwdev/pkg-ts-web`) over a Dexie table keyed by a string `id`. `list` reads the table and applies `applyListOptions` from `@cwdev/pkg-ts-core`, so filters (simple, operator, nested-relation and `where` rule groups), keyword search, multi-key sort (nulls last), paging and projection behave exactly like every other adapter. O(rows) per list (fine for browser-sized tables; add indexed `where()` fast paths if a table outgrows it). `update` merges into the stored row in one transaction and rejects with `EntityNotFoundError` when it is missing. Options: `searchFields`, `newId`, `beforeWrite` (timestamps, defaults). Rows are unwrapped from Vue reactive proxies (`toPlain`) before they are written, because IndexedDB's structured clone throws a DataCloneError on a Proxy and form state spreads carry nested ones.
- `syncQueriesWithTable(queryClient, table, key)` / `useLiveSync(table, key)`: Dexie `liveQuery` as an invalidation signal. Any write to the table, from any code or (per Dexie) any tab, invalidates the `[key]` vue-query queries, so `useEntity` lists/details refresh without the mutation having gone through the composable. The first emission (the current state) is skipped; a write landing between subscribing and that first emission is not seen, so call `useLiveSync` before the first fetch (setup time).
- `requestPersistentStorage()`: asks the browser not to evict the origin's storage.

```ts
const db = new Dexie('app') as Dexie & { notes: Table<Note, string> }
db.version(1).stores({ notes: 'id, tag' })

const notes = useEntity(createDexieEntityClient<Note>(db.notes), 'notes')   // same API as useRestResource
useLiveSync(db.notes, 'notes')
const { data, options } = notes.getList({ perPage: 20 })
```

Why liveQuery as an invalidation signal (spike S3): vue-query is pull-based and liveQuery push-based; instead of two data paths the push only says "something changed" and vue-query refetches through the same `EntityClient.list`. Pages stay identical between the local and server profiles.

```sh
pnpm test        # vitest + happy-dom + fake-indexeddb
pnpm typecheck
pnpm build
```
Needs `@cwdev/pkg-ts-core` and `@cwdev/pkg-ts-web` built (`pnpm -r build` from the workspace root).
