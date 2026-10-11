import type { NavigationMenuItem } from '@nuxt/ui'
import type { ShellNavItem } from '../types/shell'

/** `app.config` `shell.nav` filtered by the permission gate; `permission` is stripped before rendering. */
export function useShellNav(items?: MaybeRefOrGetter<ShellNavItem[] | undefined>) {
  const appConfig = useAppConfig()
  const { allows } = useShellPermissions()

  function strip(item: ShellNavItem): NavigationMenuItem {
    const { permission: _permission, children, ...rest } = item
    return { ...rest, ...(children ? { children: children.filter(i => allows(i.permission)).map(strip) } : {}) }
  }

  const links = computed<NavigationMenuItem[]>(() =>
    (toValue(items) ?? appConfig.shell.nav).filter(i => allows(i.permission)).map(strip),
  )
  return { links }
}
