import type { EntityClient } from '@cwdev/pkg-ts-web'
import type { Project, ProjectInput, Task, TaskInput } from '#shared/types/domain'

export interface AppEntities {
  projects: EntityClient<Project, ProjectInput & { id?: string }>
  tasks: EntityClient<Task, TaskInput & { id?: string }>
}

declare module '#app' {
  interface NuxtApp {
    $entities: AppEntities
    /** Local mode only: wipe and re-seed the browser database. */
    $resetDemoData: () => Promise<void>
  }
}

/**
 * Where the data lives, decided once, by config (`runtimeConfig.public.dataMode`):
 *   local  Dexie/IndexedDB in the browser (default; no server, no auth)
 *   server HTTP API (@cwdev/pkg-ts-web) served by the db layer's REST routes
 * Pages only ever call useProjects()/useTasks(); they do not know which one they got.
 */
export default defineNuxtPlugin({
  name: 'entities',
  dependsOn: ['cw-vue-query'],
  async setup(nuxtApp) {
    const mode = useRuntimeConfig().public.dataMode as 'local' | 'server'

    if (mode === 'local') {
      if (import.meta.server) {
        // IndexedDB does not exist on the server: data routes are client-only in local mode (see routeRules).
        const unavailable = new Proxy({}, { get: () => () => { throw new Error('Local data is only available in the browser') } })
        return { provide: { entities: { projects: unavailable, tasks: unavailable } as unknown as AppEntities, resetDemoData: async () => {} } }
      }
      const { default: Dexie } = await import('dexie')
      const { createDexieEntityClient, syncQueriesWithTable, requestPersistentStorage } = await import('@cwdev/pkg-ts-local')
      type Db = InstanceType<typeof Dexie> & { projects: import('dexie').Table<Project, string>, tasks: import('dexie').Table<Task, string> }

      const db = new Dexie('cw-template-demo') as Db
      db.version(1).stores({ projects: 'id, status, owner, due', tasks: 'id, projectId, status, priority, due' })

      const seed = async () => {
        const { projects, tasks } = demoData()
        await db.transaction('rw', db.projects, db.tasks, async () => {
          await Promise.all([db.projects.clear(), db.tasks.clear()])
          await db.projects.bulkAdd(projects)
          await db.tasks.bulkAdd(tasks)
        })
      }
      if ((await db.projects.count()) === 0) await seed()

      const { $queryClient } = nuxtApp as unknown as { $queryClient: import('@tanstack/vue-query').QueryClient }
      syncQueriesWithTable($queryClient, db.projects, 'projects')
      syncQueriesWithTable($queryClient, db.tasks, 'tasks')
      void requestPersistentStorage()

      const stamp = <T extends { createdAt?: string }>(row: T, op: 'create' | 'update') => (op === 'create' ? { ...row, createdAt: new Date().toISOString().slice(0, 10) } : row)
      const entities: AppEntities = {
        projects: createDexieEntityClient<Project, ProjectInput & { id?: string }>(db.projects, { searchFields: ['name', 'owner'], beforeWrite: stamp }),
        tasks: createDexieEntityClient<Task, TaskInput & { id?: string }>(db.tasks, { searchFields: ['title', 'notes'], beforeWrite: stamp }),
      }
      return { provide: { entities, resetDemoData: seed } }
    }

    // server: the same pages talk to the REST routes of the db layer.
    const { createApi, createHttpEntityClient, FetchHttpClient, RestApiService } = await import('@cwdev/pkg-ts-web')
    // During SSR a relative URL has nowhere to go: call the route in-process (also forwards the request's cookies).
    const event = import.meta.server ? useRequestEvent() : undefined
    const client = new FetchHttpClient({
      baseUrl: '/api',
      fetch: event ? ((url, init) => event.fetch(url as string, init as RequestInit)) : undefined,
      credentials: 'same-origin'
    })
    const api = RestApiService(client)
    nuxtApp.vueApp.use(createApi(api))
    const entities: AppEntities = {
      projects: createHttpEntityClient<Project, ProjectInput & { id?: string }>(api, 'projects') as AppEntities['projects'],
      tasks: createHttpEntityClient<Task, TaskInput & { id?: string }>(api, 'tasks') as AppEntities['tasks']
    }
    return { provide: { entities, resetDemoData: async () => { await api.post('/dev/reset', null) } } }
  },
})
