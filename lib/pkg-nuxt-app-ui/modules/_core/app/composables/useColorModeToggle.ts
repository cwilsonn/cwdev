/** Flip between light and dark. Resolves the current mode on click, never during render (SSR cannot know it). */
export function useColorModeToggle() {
  const colorMode = useColorMode()
  function toggle() {
    colorMode.preference = colorMode.value === 'dark' ? 'light' : 'dark'
  }
  return { toggle }
}
