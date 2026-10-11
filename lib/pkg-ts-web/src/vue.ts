import { inject, type App, type InjectionKey, type MaybeRefOrGetter, toValue } from 'vue'
import type { IRestApiService } from './http/index.ts'

export function injectRequired<T>(key: InjectionKey<T> | string): T {
  const value = inject<T | undefined>(key, undefined)
  if (value === undefined) throw new Error(`Injection for key ${String(key)} was not found`)
  return value
}

export const API_KEY: InjectionKey<IRestApiService> = Symbol('cw:api')

/**
 * Vue plugin registering the REST service for `useApi()` and the query composables.
 * `app.use(createApi(RestApiService(new FetchHttpClient({ baseUrl: '/api' }))))`
 */
export function createApi(service: IRestApiService) {
  return {
    service,
    install(app: App) {
      app.provide(API_KEY, service)
    },
  }
}

/** The service registered with `createApi`. Throws if none was registered. */
export function useApi(): IRestApiService {
  return injectRequired(API_KEY)
}

/** Resolve a path given as value, ref or getter, without leading/trailing slashes. */
export function resolvePath(path: MaybeRefOrGetter<string>): string {
  return toValue(path).replace(/^\/+/, '').replace(/\/+$/, '')
}
