/** Thrown by `FetchHttpClient` for every non-2xx response and for network failures (`status` 0). */
export class HttpError extends Error {
  readonly status: number
  readonly statusText: string
  /** Parsed response body (JSON when possible, otherwise text), if there was one. */
  readonly body: unknown
  readonly url: string

  constructor(init: { status: number; statusText: string; url: string; body?: unknown; message?: string; cause?: unknown }) {
    super(init.message ?? messageFrom(init.body) ?? `${init.status} ${init.statusText}`.trim(), { cause: init.cause })
    this.name = 'HttpError'
    this.status = init.status
    this.statusText = init.statusText
    this.url = init.url
    this.body = init.body
  }

  get isNetworkError(): boolean { return this.status === 0 }
}

export function isHttpError(err: unknown): err is HttpError {
  return err instanceof HttpError
}

/** Best-effort message from common API error bodies: `{ message }`, `{ error }`, `{ statusMessage }`, or a string. */
function messageFrom(body: unknown): string | undefined {
  if (typeof body === 'string' && body.trim()) return body.slice(0, 300)
  if (body && typeof body === 'object') {
    const b = body as Record<string, unknown>
    for (const key of ['message', 'statusMessage', 'error']) {
      const v = b[key]
      if (typeof v === 'string' && v.trim()) return v
    }
  }
  return undefined
}
