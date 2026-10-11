import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import Dexie, { type Table } from 'dexie'
import { createApp, effectScope } from 'vue'

export interface Note { id: string, title: string, tag: string | null, done?: boolean }

let n = 0
export function makeDb() {
  const db = new Dexie(`test-${Date.now()}-${n++}`) as Dexie & { notes: Table<Note, string> }
  db.version(1).stores({ notes: 'id, tag' })
  return db
}

export function withApp<T>(setup: () => T) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } })
  const app = createApp({ render: () => null })
  app.use(VueQueryPlugin, { queryClient })
  const scope = effectScope()
  const result = app.runWithContext(() => scope.run(setup)!)
  return { result, queryClient, stop: () => scope.stop() }
}
