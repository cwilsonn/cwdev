import { liveQuery, type Table } from 'dexie'
import { useQueryClient, type QueryClient } from '@tanstack/vue-query'
import { getCurrentScope, onScopeDispose } from 'vue'

/**
 * Invalidate every vue-query query under `[key]` whenever `table` changes, including changes made
 * by other code, other components or other tabs (Dexie's liveQuery observes IndexedDB itself).
 * Mutations made through `useEntity` already invalidate; this covers everything else.
 * Returns the unsubscribe function.
 */
export function syncQueriesWithTable(queryClient: QueryClient, table: Table<any, any>, key: string): () => void {
  let first = true
  const subscription = liveQuery(() => table.count()).subscribe({
    next: () => {
      // The first emission is the current state, not a change.
      if (first) { first = false; return }
      void queryClient.invalidateQueries({ queryKey: [key] })
    },
    error: () => { /* the table is gone or the db was closed: nothing left to observe */ },
  })
  return () => subscription.unsubscribe()
}

/** `syncQueriesWithTable` bound to the current query client and effect scope (unsubscribes on dispose). */
export function useLiveSync(table: Table<any, any>, key: string): () => void {
  const stop = syncQueriesWithTable(useQueryClient(), table, key)
  if (getCurrentScope()) onScopeDispose(stop)
  return stop
}
