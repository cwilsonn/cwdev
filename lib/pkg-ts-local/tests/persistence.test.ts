import { describe, expect, it, vi } from 'vitest'
import { requestPersistentStorage } from '../src/index.ts'

describe('requestPersistentStorage', () => {
  it('is false when unsupported', async () => {
    expect(await requestPersistentStorage({} as StorageManager)).toBe(false)
    expect(await requestPersistentStorage(undefined as unknown as StorageManager)).toBe(false)
  })
  it('does not ask again when already persisted', async () => {
    const persist = vi.fn(async () => true)
    expect(await requestPersistentStorage({ persisted: async () => true, persist })).toBe(true)
    expect(persist).not.toHaveBeenCalled()
  })
  it('asks when not persisted and reports the answer; errors become false', async () => {
    expect(await requestPersistentStorage({ persisted: async () => false, persist: async () => true })).toBe(true)
    expect(await requestPersistentStorage({ persisted: async () => false, persist: async () => false })).toBe(false)
    expect(await requestPersistentStorage({ persisted: async () => { throw new Error('x') }, persist: async () => true })).toBe(false)
  })
})
