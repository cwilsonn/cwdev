# @cwdev/pkg-nuxt-layer-db

Nuxt layer that gives Nitro a Drizzle/Postgres database and lets every layer contribute its own tables.

```ts
// nuxt.config.ts
export default defineNuxtConfig({ extends: ['@cwdev/pkg-nuxt-layer-db'] })

// drizzle.config.ts
import { cwDrizzleConfig } from '@cwdev/pkg-nuxt-layer-db/drizzle'
export default cwDrizzleConfig()
```

- **Tables live with the layer that owns them**: `<layer>/server/db/schema/*.ts` (the app counts as a layer). A local Nuxt module (`modules/schema.ts`) collects them: `#cw/db-schema` (Nitro alias) re-exports all of them and `.nuxt/cw-db/schema-files.json` feeds drizzle-kit via `cwDrizzleConfig()`. Rules: no package imports another package's tables (cross-layer references are plain columns, no foreign keys), and a table name exported twice is a build error.
- **`db`, `dbConnection`, `schema`** are auto-imported in server code (`server/utils/db.ts`). `DATABASE_URL`: `postgres://...` uses node-postgres; `pglite:./.data/pglite` (or unset) uses PGlite on disk, a Postgres in WASM, so a fresh clone runs with nothing installed; `pglite:memory` for tests. One connection per process, also across dev reloads. Both drivers (`pg`, `@electric-sql/pglite`) are peer dependencies the app installs (Nitro's build target has no top-level await, so they are imported statically).
- **`dbReady`** (server util): a promise that resolves when the migrate plugin's step is over (migrations applied, skipped, or failed). Startup code that touches tables chains on it: `dbReady.then(seed)`. Never `await` it at the top level of a Nitro plugin; plugins run one after another and waiting for a later one would hang.
- **Migrations**: `drizzle-kit generate` writes `db/migrations`; a Nitro plugin applies them at startup (`CW_DB_MIGRATE=on|off`, default on for PGlite and in development, off for Postgres in production, where `drizzle-kit migrate` is a deploy step).
- **`defineEntity({...})`** (server util) builds the five REST handlers for a table on the shared list contract: `list` parses the query string (`?page=2&filter[status][]=active&orderBy[name]=asc`) with typed coercion from the column types, compiles it with `@cwdev/pkg-ts-drizzle` (unknown field/operator -> 400, values bound), `get/create/update/remove` validate bodies with any zod-like parser (422) and answer 404/201/204. `authorize(event, op)` and `scope(event)` guard all five; `scope` is ANDed onto every query and is where tenant/owner rules belong, never in client filters.

```ts
// server/api/projects/index.get.ts
export default projects.list    // const projects = defineEntity({ table, id, fields, search, toApi, toInsert, toUpdate, create, update, authorize })
```

Tested: the schema collector (`tests/collect.test.ts`); the translator behind it in `@cwdev/pkg-ts-drizzle` (PGlite conformance suite); the layer itself end to end through the template app (see mdpm task P3.4).
