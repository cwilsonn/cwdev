import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { createApp, effectScope, type App } from 'vue'

/** Run a composable inside a real Vue app (so `inject`/vue-query work) without mounting any DOM. */
export function withApp<T>(setup: () => T, plugins: Array<(app: App) => void> = []): { result: T, app: App, queryClient: QueryClient, stop: () => void } {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { retry: false } } })
  const app = createApp({ render: () => null })
  app.use(VueQueryPlugin, { queryClient })
  plugins.forEach(p => p(app))
  const scope = effectScope()
  const result = app.runWithContext(() => scope.run(setup)!)
  return { result, app, queryClient, stop: () => scope.stop() }
}

export interface RecordedRequest { url: string, method: string, headers: Headers, body: string | FormData | null }

/** A fetch stand-in that records requests and answers from a queue of responses (last one repeats). */
export function fakeFetch(...responses: Array<Response | Error>) {
  const calls: RecordedRequest[] = []
  let i = 0
  const fn = (async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(url), method: init?.method ?? 'GET', headers: new Headers(init?.headers), body: (init?.body as string | FormData | null | undefined) ?? null })
    const next = responses[Math.min(i++, responses.length - 1)]!
    if (next instanceof Error) throw next
    return next.clone()
  }) as typeof fetch
  return { fetch: fn, calls }
}

export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
