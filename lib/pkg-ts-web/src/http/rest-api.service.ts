import type { IHttpClient, IRestApiService } from './types.ts'

/** Wrap a client so each verb resolves to the response body instead of `{ data, status }`. */
export function RestApiService<TReqConfig, TClient extends IHttpClient<TReqConfig>>(client: TClient): IRestApiService<TReqConfig, TClient> {
  return {
    baseUrl: client.baseUrl,
    client,
    get: async (url, config) => (await client.get(url, config)).data as never,
    post: async (url, data, config) => (await client.post(url, data, config)).data as never,
    put: async (url, data, config) => (await client.put(url, data, config)).data as never,
    patch: async (url, data, config) => (await client.patch(url, data, config)).data as never,
    delete: async (url, config) => (await client.delete(url, config)).data as never,
    postForm: async (url, data, config) => (await client.postForm(url, data, config)).data as never,
    putForm: async (url, data, config) => (await client.putForm(url, data, config)).data as never,
    patchForm: async (url, data, config) => (await client.patchForm(url, data, config)).data as never,
  }
}
