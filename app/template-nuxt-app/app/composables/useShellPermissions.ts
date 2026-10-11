// Demo permission rule: the string 'secret' is denied, so guarded items below are hidden.
export function useShellPermissions() {
  return { allows: (permission?: unknown) => permission !== 'secret' }
}
