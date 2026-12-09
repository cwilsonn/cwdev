export interface SlugifyOptions {
  /** Maximum slug length. Default 60. */
  maxLength?: number
  /** Returned when nothing usable is left. Default `untitled`. */
  fallback?: string
}

/** Lowercase, strip diacritics, collapse non-alphanumerics to `-`, trim dashes, cap length. */
export function slugify(input: string, { maxLength = 60, fallback = 'untitled' }: SlugifyOptions = {}): string {
  return input
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, maxLength)
    .replace(/-+$/g, '') || fallback
}

/**
 * `base`, or `base-2`, `base-3`, ... until it is not taken.
 * `taken` is a collection of used slugs or a predicate that says whether a slug is used.
 */
export function uniqueSlug(base: string, taken: Iterable<string> | ((slug: string) => boolean)): string {
  const isTaken = typeof taken === 'function' ? taken : ((used) => (s: string) => used.has(s))(new Set(taken))
  if (!isTaken(base)) return base
  let n = 2
  while (isTaken(`${base}-${n}`)) n++
  return `${base}-${n}`
}
