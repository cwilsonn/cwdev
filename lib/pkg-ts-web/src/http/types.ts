export interface IHttpResponse<TData = void> {
  data: TData
  status: number
  statusText: string
}

export type HttpResponseType = 'json' | 'text' | 'blob' | 'arrayBuffer'

/** Per-request options understood by `FetchHttpClient`. Other clients may extend this. */
export interface HttpRequestConfig {
  headers?: Record<string, string>
  signal?: AbortSignal
  /** Appended to the URL: a ready query string (no `?`) or a flat record of scalar values. */
  query?: string | Record<string, string | number | boolean | null | undefined>
  /** How to read a successful response. Default: JSON when the response says so, otherwise text. */
  responseType?: HttpResponseType
}

/* eslint-disable @typescript-eslint/no-explicit-any */
export interface IHttpClient<TReqConfig = any> {
  baseUrl: string | undefined
  get<TData>(url: string, config?: TReqConfig): Promise<IHttpResponse<TData>>
  post<TData = void, TBody = unknown>(url: string, data: TBody, config?: TReqConfig): Promise<IHttpResponse<TData>>
  put<TData = void, TBody = unknown>(url: string, data: TBody, config?: TReqConfig): Promise<IHttpResponse<TData>>
  patch<TData = void, TBody = unknown>(url: string, data: TBody, config?: TReqConfig): Promise<IHttpResponse<TData>>
  delete<TData = void>(url: string, config?: TReqConfig): Promise<IHttpResponse<TData>>
  postForm<TData = void>(url: string, data: FormData, config?: TReqConfig): Promise<IHttpResponse<TData>>
  putForm<TData = void>(url: string, data: FormData, config?: TReqConfig): Promise<IHttpResponse<TData>>
  patchForm<TData = void>(url: string, data: FormData, config?: TReqConfig): Promise<IHttpResponse<TData>>
}

/** Same verbs as `IHttpClient` but resolving to the response body. This is what composables use. */
export interface IRestApiService<TReqConfig = any, TClient extends IHttpClient<TReqConfig> = IHttpClient<TReqConfig>> {
  baseUrl: string | undefined
  client: TClient
  get<TData>(url: string, config?: TReqConfig): Promise<TData>
  post<TData = void, TBody = unknown>(url: string, data: TBody, config?: TReqConfig): Promise<TData>
  put<TData = void, TBody = unknown>(url: string, data: TBody, config?: TReqConfig): Promise<TData>
  patch<TData = void, TBody = unknown>(url: string, data: TBody, config?: TReqConfig): Promise<TData>
  delete<TData = void>(url: string, config?: TReqConfig): Promise<TData>
  postForm<TData = void>(url: string, data: FormData, config?: TReqConfig): Promise<TData>
  putForm<TData = void>(url: string, data: FormData, config?: TReqConfig): Promise<TData>
  patchForm<TData = void>(url: string, data: FormData, config?: TReqConfig): Promise<TData>
}
