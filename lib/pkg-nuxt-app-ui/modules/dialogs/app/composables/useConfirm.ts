import type { ButtonProps } from '@nuxt/ui'
import AppConfirmOverlay from '../components/AppConfirmOverlay.vue'
import AppTypeToConfirmOverlay from '../components/AppTypeToConfirmOverlay.vue'

export interface ConfirmOptions {
  title?: string
  description?: string
  confirmLabel?: string
  cancelLabel?: string
  color?: ButtonProps['color']
}

export interface TypeToConfirmOptions {
  /** Exact text the user must type. */
  expected: string
  /** "table", "project"... used in the title. */
  noun?: string
  message?: string
  confirmLabel?: string
}

/**
 * Promise-style confirmation (Nuxt UI overlays), for call sites that do not want a dialog in their template:
 *
 *   const confirm = useConfirm()
 *   if (await confirm({ title: 'Discard changes?' })) { ... }
 *
 * Needs `<UApp>` (the overlay provider). For dialogs that carry state of their own, mount
 * `AppConfirmDialog` with `v-model:open` instead.
 */
export function useConfirm() {
  const overlay = useOverlay()
  return async function confirm(options: ConfirmOptions = {}): Promise<boolean> {
    const modal = overlay.create(AppConfirmOverlay, { props: options })
    return (await modal.open().result) === true
  }
}

/** Promise-style "type the name to confirm" for destructive actions: `await useTypeToConfirm()({ expected: name, noun: 'table' })`. */
export function useTypeToConfirm() {
  const overlay = useOverlay()
  return async function typeToConfirm(options: TypeToConfirmOptions): Promise<boolean> {
    const modal = overlay.create(AppTypeToConfirmOverlay, { props: options })
    return (await modal.open().result) === true
  }
}
