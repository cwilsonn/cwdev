import { HttpError } from './errors.ts'
import type { HttpRequestConfig, IHttpClient, IHttpResponse } from './types.ts'

export interface FetchClientOptions {
  /** Prefixed to relative URLs. Absolute URLs are used as is. */
  baseUrl?: string
  /** Defaults to the global `fetch` at call time (so tests and SSR can swap it). */
  fetch?: typeof fetch
  /** Sent with every request. May be async (e.g. forwarding cookies during SSR). */
  headers?: Record<string, string> | (() => Record<string, string> | Promise<Record<string, string>>)
  /** Adds `Authorization: Bearer <token>` when it returns a token. */
  getToken?: () => string | null | undefined | Promise<string | null | undefined>
  /** Sent as `X-API-Version`. */
  apiVersion?: string
  credentials?: RequestCredentials
  /** Called for every `HttpError` before it is thrown (e.g. redirect to login on 401). */
  onResponseError?: (error: HttpError) => void | Promise<void>
}

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'

const ABSOLUTE = /^[a-z][a-z\d+.-]*:\/\//i

function isRawBody(data: unknown): data is BodyInit {
  return typeof data === 'string' || data instanceof FormData || data instanceof Blob
    || data instanceof ArrayBuffer || data instanceof URLSearchParams
    || (typeof ReadableStream !== 'undefined' && data instanceof ReadableStream)
}

function joinUrl(base: string | undefined, url: string, query: HttpRequestConfig['query']): string {
  let out = ABSOLUTE.test(url) || !base ? url : `${base.replace(/\/+$/, '')}/${url.replace(/^\/+/, '')}`
  const qs = typeof query === 'string'
    ? query.replace(/^\?/, '')
    : query
      ? new URLSearchParams(Object.entries(query).filter(([, v]) => v !== undefined && v !== null).map(([k, v]) => [k, String(v)])).toString()
      : ''
  if (qs) out += (out.includes('?') ? '&' : '?') + qs
  return out
}

async function readBody(res: Response, responseType?: HttpRequestConfig['responseType']): Promise<unknown> {
  if (res.status === 204 || res.status === 205 || res.headers.get('content-length') === '0') return undefined
  if (responseType === 'blob') return res.blob()
  if (responseType === 'arrayBuffer') return res.arrayBuffer()
  const text = await res.text()
  if (text === '') return undefined
  if (responseType === 'text') return text
  const isJson = (res.headers.get('content-type') ?? '').includes('json')
  if (isJson || responseType === 'json') {
    try { return JSON.parse(text) } catch { return text }
  }
  return text
}

/** `IHttpClient` over the Fetch API: no dependencies, runs in browsers, Node and Nuxt/Nitro. */
export class FetchHttpClient implements IHttpClient<HttpRequestConfig> {
  readonly baseUrl: string | undefined

  constructor(private readonly options: FetchClientOptions = {}) {
    this.baseUrl = options.baseUrl
  }

  private async request<TData>(method: Method, url: string, data: unknown, config: HttpRequestConfig = {}): Promise<IHttpResponse<TData>> {
    const { options } = this
    const fullUrl = joinUrl(options.baseUrl, url, config.query)

    const headers = new Headers()
    const defaults = typeof options.headers === 'function' ? await options.headers() : options.headers
    for (const [k, v] of Object.entries(defaults ?? {})) headers.set(k, v)
    if (options.apiVersion) headers.set('X-API-Version', options.apiVersion)
    const token = await options.getToken?.()
    if (token) headers.set('Authorization', `Bearer ${token}`)
    for (const [k, v] of Object.entries(config.headers ?? {})) headers.set(k, v)

    let body: BodyInit | undefined
    if (data !== undefined && data !== null && method !== 'GET') {
      if (isRawBody(data)) body = data
      else {
        body = JSON.stringify(data)
        if (!headers.has('Content-Type')) headers.set('Content-Type', 'application/json')
      }
    }
    if (!headers.has('Accept')) headers.set('Accept', 'application/json, text/plain, */*')

    const doFetch = options.fetch ?? globalThis.fetch.bind(globalThis)
    let res: Response
    try {
      res = await doFetch(fullUrl, { method, headers, body, signal: config.signal, credentials: options.credentials })
    } catch (cause) {
      if (cause instanceof DOMException && cause.name === 'AbortError') throw cause
      const error = new HttpError({ status: 0, statusText: 'Network Error', url: fullUrl, cause, message: cause instanceof Error ? cause.message : 'Network error' })
      await options.onResponseError?.(error)
      throw error
    }

    const parsed = await readBody(res, res.ok ? config.responseType : undefined)
    if (!res.ok) {
      const error = new HttpError({ status: res.status, statusText: res.statusText, url: fullUrl, body: parsed })
      await options.onResponseError?.(error)
      throw error
    }
    return { data: parsed as TData, status: res.status, statusText: res.statusText }
  }

  get<TData>(url: string, config?: HttpRequestConfig) { return this.request<TData>('GET', url, undefined, config) }
  post<TData = void, TBody = unknown>(url: string, data: TBody, config?: HttpRequestConfig) { return this.request<TData>('POST', url, data, config) }
  put<TData = void, TBody = unknown>(url: string, data: TBody, config?: HttpRequestConfig) { return this.request<TData>('PUT', url, data, config) }
  patch<TData = void, TBody = unknown>(url: string, data: TBody, config?: HttpRequestConfig) { return this.request<TData>('PATCH', url, data, config) }
  delete<TData = void>(url: string, config?: HttpRequestConfig) { return this.request<TData>('DELETE', url, undefined, config) }
  postForm<TData = void>(url: string, data: FormData, config?: HttpRequestConfig) { return this.request<TData>('POST', url, data, config) }
  putForm<TData = void>(url: string, data: FormData, config?: HttpRequestConfig) { return this.request<TData>('PUT', url, data, config) }
  patchForm<TData = void>(url: string, data: FormData, config?: HttpRequestConfig) { return this.request<TData>('PATCH', url, data, config) }
}
