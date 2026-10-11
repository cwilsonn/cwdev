import { describe, expect, it, vi } from 'vitest'
import { FetchHttpClient, HttpError, RestApiService, isHttpError } from '../src/index.ts'
import { fakeFetch, json } from './helpers.ts'

describe('FetchHttpClient', () => {
  it('joins base url and path, appends a query string or record', async () => {
    const { fetch, calls } = fakeFetch(json({ ok: 1 }))
    const c = new FetchHttpClient({ baseUrl: 'https://x.test/api/', fetch })
    await c.get('/users', { query: 'page=2&orderBy[a]=asc' })
    await c.get('users?x=1', { query: { y: 2, skip: undefined, none: null } })
    await c.get('https://other.test/abs')
    expect(calls.map(r => r.url)).toEqual([
      'https://x.test/api/users?page=2&orderBy[a]=asc',
      'https://x.test/api/users?x=1&y=2',
      'https://other.test/abs',
    ])
  })

  it('sends default headers, bearer token, api version; per-request headers win', async () => {
    const { fetch, calls } = fakeFetch(json({}))
    const c = new FetchHttpClient({ fetch, headers: async () => ({ 'X-Org': 'o1' }), getToken: () => 'tok', apiVersion: '3' })
    await c.get('/a', { headers: { 'X-Org': 'o2' } })
    const h = calls[0]!.headers
    expect(h.get('authorization')).toBe('Bearer tok')
    expect(h.get('x-api-version')).toBe('3')
    expect(h.get('x-org')).toBe('o2')
    expect(h.get('accept')).toContain('application/json')
  })

  it('omits Authorization when there is no token', async () => {
    const { fetch, calls } = fakeFetch(json({}))
    await new FetchHttpClient({ fetch, getToken: () => null }).get('/a')
    expect(calls[0]!.headers.has('authorization')).toBe(false)
  })

  it('serialises objects as JSON, passes FormData and strings through', async () => {
    const { fetch, calls } = fakeFetch(json({}))
    const c = new FetchHttpClient({ fetch })
    await c.post('/a', { n: 1 })
    const form = new FormData(); form.set('f', 'v')
    await c.postForm('/b', form)
    await c.put('/c', 'raw')
    expect(calls[0]!.body).toBe('{"n":1}')
    expect(calls[0]!.headers.get('content-type')).toBe('application/json')
    expect(calls[1]!.body).toBe(form)
    expect(calls[1]!.headers.has('content-type')).toBe(false)
    expect(calls[2]!.body).toBe('raw')
    expect(calls.map(r => r.method)).toEqual(['POST', 'POST', 'PUT'])
  })

  it('does not send a body with GET/DELETE', async () => {
    const { fetch, calls } = fakeFetch(json({}))
    const c = new FetchHttpClient({ fetch })
    await c.get('/a'); await c.delete('/a')
    expect(calls.map(r => [r.method, r.body])).toEqual([['GET', null], ['DELETE', null]])
  })

  it('parses json, text, empty and 204 responses', async () => {
    const { fetch } = fakeFetch(
      json({ a: 1 }),
      new Response('plain', { headers: { 'content-type': 'text/plain' } }),
      new Response(null, { status: 204 }),
      new Response('', { status: 200, headers: { 'content-type': 'application/json' } }),
      new Response('{"b":2}', { headers: { 'content-type': 'text/plain' } }),
    )
    const c = new FetchHttpClient({ fetch })
    expect((await c.get('/1')).data).toEqual({ a: 1 })
    expect((await c.get('/2')).data).toBe('plain')
    expect((await c.delete('/3')).status).toBe(204)
    expect((await c.get('/4')).data).toBeUndefined()
    expect((await c.get('/5', { responseType: 'json' })).data).toEqual({ b: 2 })
  })

  it('throws HttpError with status, parsed body and a useful message', async () => {
    const onResponseError = vi.fn()
    const { fetch } = fakeFetch(json({ message: 'Email taken' }, 409), new Response('boom', { status: 500, statusText: 'Server Error' }))
    const c = new FetchHttpClient({ fetch, onResponseError })
    const e1 = await c.post('/u', {}).catch(e => e)
    expect(isHttpError(e1)).toBe(true)
    expect(e1).toMatchObject({ status: 409, body: { message: 'Email taken' }, message: 'Email taken', isNetworkError: false })
    const e2 = await c.get('/x').catch(e => e) as HttpError
    expect(e2).toMatchObject({ status: 500, body: 'boom', message: 'boom' })
    expect(onResponseError).toHaveBeenCalledTimes(2)
  })

  it('turns network failures into HttpError status 0, but lets aborts through untouched', async () => {
    const net = fakeFetch(new TypeError('Failed to fetch'))
    const e = await new FetchHttpClient({ fetch: net.fetch }).get('/x').catch(e => e) as HttpError
    expect(e).toBeInstanceOf(HttpError)
    expect(e).toMatchObject({ status: 0, isNetworkError: true, message: 'Failed to fetch' })
    const abort = fakeFetch(new DOMException('aborted', 'AbortError'))
    const e2 = await new FetchHttpClient({ fetch: abort.fetch }).get('/x').catch(e => e)
    expect(e2).not.toBeInstanceOf(HttpError)
    expect(e2.name).toBe('AbortError')
  })
})

describe('RestApiService', () => {
  it('resolves to the response body for every verb', async () => {
    const { fetch, calls } = fakeFetch(json({ v: 1 }))
    const api = RestApiService(new FetchHttpClient({ baseUrl: '/api', fetch }))
    expect(api.baseUrl).toBe('/api')
    expect(await api.get('/a')).toEqual({ v: 1 })
    expect(await api.patch('/a', { x: 1 })).toEqual({ v: 1 })
    await api.delete('/a')
    expect(calls.map(r => `${r.method} ${r.url}`)).toEqual(['GET /api/a', 'PATCH /api/a', 'DELETE /api/a'])
  })
})
