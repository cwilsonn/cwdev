import { useMediaQuery } from '@vueuse/core'

/**
 * Sidebar state shared by the sidebar and its shortcut.
 * `collapsed` lives in a cookie, so the server renders the same state the browser will have
 * (localStorage would mismatch on hydration). Below lg the sidebar is a drawer (`open`);
 * from lg up it collapses to icons.
 */
export function useSidebarState() {
  const { navigation } = useAppConfig()
  const collapsed = useCookie<boolean>(navigation.sidebar.collapsedCookie, {
    default: () => false,
    maxAge: 60 * 60 * 24 * 365,
    sameSite: 'lax',
  })
  const open = ref(false)
  const isDesktop = useMediaQuery('(min-width: 1024px)')

  function toggle() {
    if (isDesktop.value) collapsed.value = !collapsed.value
    else open.value = !open.value
  }
  return { collapsed, open, isDesktop, toggle }
}
