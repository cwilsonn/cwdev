import type { NavigationMenuItem } from '@nuxt/ui'
import type { NavigationItem } from '../types/navigation'

/** `app.config` `navigation.items` filtered by the permission gate; `permission` is stripped before rendering. */
export function useNavigation(items?: MaybeRefOrGetter<NavigationItem[] | undefined>) {
  const appConfig = useAppConfig()
  const { can } = usePermissions()

  function strip(item: NavigationItem): NavigationMenuItem {
    const { permission: _permission, children, ...rest } = item
    return { ...rest, ...(children ? { children: children.filter(i => can(i.permission)).map(strip) } : {}) }
  }

  const links = computed<NavigationMenuItem[]>(() =>
    (toValue(items) ?? appConfig.navigation.items).filter(i => can(i.permission)).map(strip),
  )
  return { links }
}
