import type { NavigationMenuItem } from '@nuxt/ui'
import type { NavigationItem } from '../types/navigation'

/**
 * `app.config` `navigation.items` (or the given items) filtered by the permission gate; `permission` is stripped
 * before rendering. Each item gets its label as `aria-label` unless it has one: a collapsed sidebar renders icon-only
 * links whose label is only a tooltip.
 */
export function useNavigation(items?: MaybeRefOrGetter<NavigationItem[] | undefined>) {
  const appConfig = useAppConfig()
  const { can } = usePermissions()

  function strip(item: NavigationItem): NavigationMenuItem {
    const { permission: _permission, children, ...rest } = item
    return { 'aria-label': typeof rest.label === 'string' ? rest.label : undefined, ...rest, ...(children ? { children: children.filter(i => can(i.permission)).map(strip) } : {}) }
  }

  const links = computed<NavigationMenuItem[]>(() =>
    (toValue(items) ?? appConfig.navigation.items).filter(i => can(i.permission)).map(strip),
  )
  return { links }
}
