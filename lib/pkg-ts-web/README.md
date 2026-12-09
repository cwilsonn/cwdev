# @cwdev/pkg-ts-web

Vue-aware web TypeScript, no Nuxt dependency (a Nuxt layer only wraps `createApi` in a plugin).
Peers: `vue`, `@tanstack/vue-query` v5. Depends on `@cwdev/pkg-ts-core` for the list contract and wire format.

- `http`: `IHttpClient` / `IRestApiService` / `RestApiService` (shapes carried over from echosys), `FetchHttpClient` (native fetch: base URL, default headers, bearer token provider, API-version header, JSON/FormData bodies, `HttpError` with the parsed body, `onResponseError` hook, network failures as status 0, aborts untouched).
- `createApi(service)` / `useApi()`: Vue plugin + injection of the REST service.
- `query`: the **entity contract** `EntityClient<T>` (`list/get/create/update/remove`, list semantics = `applyListOptions`), `createHttpEntityClient(api, path)` (REST conventions, list query via `listOptionsToQuery`; operator, relation and `where` rule-group filters travel on the same wire format), `useEntity(client, key)` (vue-query composables over *any* client: `getOne/getList/getAll`, `createAsync/updateAsync/saveAsync/deleteAsync`, pending/error flags; mutations invalidate the entity's queries), `useRestResource(path)` and `useListQuery(path)` as sugar over the HTTP adapter.

```ts
app.use(VueQueryPlugin)
app.use(createApi(RestApiService(new FetchHttpClient({ baseUrl: '/api', getToken: () => session.token }))))

const users = useRestResource<User>('users')          // or useEntity(dexieClient, 'users')
const { data, options } = users.getList({ perPage: 20 })
options.value = { ...options.value, page: 2 }          // refetches, previous page stays visible
await users.createAsync({ name: 'Ada' })               // list refreshes
```

**Server rendering**: `useEntity(client, key, { ssr })`. Default `false`: queries do not run on the server, so the server renders the loading state the browser starts with (no hydration mismatch, no wasted server fetches). `true`: each query registers `onServerPrefetch`, so the HTML carries the data; dehydrate the QueryClient on the server and hydrate it in the browser (a Nuxt plugin does this).

Swapping storage means swapping the `EntityClient` (Dexie adapter: `pkg-nuxt-layer-local`), not the pages.

Origin: echosys `ts-web/http` and `vue-ui/http` (`useListQuery`, `useRestResource`), reworked onto fetch and the shared entity contract. Not carried over: axios client, `organizationId` auto-injection (do it with `headers`/`onRequest`-style wrappers in the app).

```sh
pnpm test        # vitest + happy-dom (vue-query treats a window-less env as SSR and never fetches)
pnpm typecheck
pnpm build       # tsc -> dist; `pnpm dev` watches. Needs @cwdev/pkg-ts-core built.
```
