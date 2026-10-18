import type { ButtonProps } from '@nuxt/ui'
import AppDialogConfirmOverlay from '../components/AppDialogConfirmOverlay.vue'

export interface ConfirmOptions {
  title?: string
  description?: string
  confirmLabel?: string
  cancelLabel?: string
  color?: ButtonProps['color']
  /** Type-to-confirm: the user must type exactly this text before the confirm button enables. */
  expected?: string
  /** "table", "project"... names the thing in the default title when `expected` is set. */
  noun?: string
}

/**
 * Promise-style confirmation (Nuxt UI overlays), for call sites that do not want a dialog in their template:
 *
 *   const confirm = useConfirm()
 *   if (await confirm({ title: 'Discard changes?' })) { ... }
 *   if (await confirm({ expected: project.name, noun: 'project', description: 'Its tasks are deleted too.' })) { ... }
 *
 * Needs `<UApp>` (the overlay provider). For dialogs that carry state of their own (a loading flag, a form body),
 * mount `AppDialogConfirm` with `v-model:open` instead.
 */
export function useConfirm() {
  const overlay = useOverlay()
  return async function confirm(options: ConfirmOptions = {}): Promise<boolean> {
    const modal = overlay.create(AppDialogConfirmOverlay, { props: options })
    return (await modal.open().result) === true
  }
}
