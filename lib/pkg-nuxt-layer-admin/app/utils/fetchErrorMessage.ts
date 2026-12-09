/** The reason an API call failed, as the server stated it (`createError({ statusMessage })`), else `fallback`. */
export function fetchErrorMessage(error: unknown, fallback: string): string {
  const e = error as { data?: { message?: string, statusMessage?: string }, statusMessage?: string } | null
  return e?.data?.message || e?.data?.statusMessage || e?.statusMessage || fallback
}
