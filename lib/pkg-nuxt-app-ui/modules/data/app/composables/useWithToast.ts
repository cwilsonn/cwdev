import type { Toast } from '@nuxt/ui'

type AsyncFn = (...args: any[]) => Promise<any>
type ToastConfig = string | Omit<Partial<Toast>, 'id'> | false

const toParams = (config: Exclude<ToastConfig, false>, color: Toast['color'], duration: number): Partial<Toast> =>
  typeof config === 'string' ? { title: config, color, duration } : { color, duration, ...config }

/**
 * Wrap an async function with success/error toasts. Strings are shorthand for a title; pass `false`
 * as `error` to handle failures at the call site. Resolves to the result, or `undefined` on failure.
 *
 *   const save = useWithToast(users.updateAsync, 'User saved', 'Could not save the user')
 */
export function useWithToast<T extends AsyncFn>(
  fn: T,
  success: ToastConfig,
  error: ToastConfig = 'An error occurred',
): (...args: Parameters<T>) => Promise<Awaited<ReturnType<T>> | undefined> {
  const toast = useToast()
  return async (...args) => {
    try {
      const result = await fn(...args)
      if (success !== false) toast.add(toParams(success, 'success', 3000))
      return result
    } catch {
      if (error !== false) toast.add(toParams(error, 'error', 5000))
      return undefined
    }
  }
}
