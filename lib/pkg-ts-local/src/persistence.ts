/**
 * Ask the browser not to evict this origin's storage. Browsers decide on their own (engagement,
 * installed PWA). Resolves whether storage is now persistent; `false` when unsupported or denied.
 */
export async function requestPersistentStorage(storage: Pick<StorageManager, 'persist' | 'persisted'> | undefined = globalThis.navigator?.storage): Promise<boolean> {
  if (!storage?.persist) return false
  try {
    return (await storage.persisted()) || (await storage.persist())
  } catch {
    return false
  }
}
