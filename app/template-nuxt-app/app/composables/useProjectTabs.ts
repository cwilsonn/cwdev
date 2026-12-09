/** Route-linked tabs of a project page (Tasks is the project root, so it matches exactly). */
export function useProjectTabs(projectId: MaybeRefOrGetter<string>, openTasks?: MaybeRefOrGetter<number | undefined>) {
  return computed(() => {
    const base = `/projects/${toValue(projectId)}`
    return [
      { label: 'Tasks', icon: 'i-lucide-list-checks', to: base, exact: true, badge: toValue(openTasks) || undefined },
      { label: 'Settings', icon: 'i-lucide-settings-2', to: `${base}/settings` },
    ]
  })
}
