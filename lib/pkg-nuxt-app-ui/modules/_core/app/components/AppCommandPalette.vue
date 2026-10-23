<script setup lang="ts">
import type { NavigationMenuItem } from '@nuxt/ui'

withDefaults(defineProps<{ placeholder?: string }>(), { placeholder: 'Search…' })

const open = ref(false)
const searchTerm = defineModel<string>('searchTerm', { default: '' })

const { groups: registered } = useCommandPalette()
const { links } = useNavigation()

function flatten(items: NavigationMenuItem[]): { label: string, icon?: string, to: string }[] {
  return items.flatMap(i => [
    ...(i.to && i.label ? [{ label: String(i.label), icon: i.icon, to: String(i.to) }] : []),
    ...flatten(i.children ?? []),
  ])
}

const groups = computed(() => {
  const navigate = flatten(links.value)
  return [
    ...(navigate.length ? [{ id: 'navigate', label: 'Navigate', items: navigate }] : []),
    ...registered.value,
  ]
})
</script>

<template>
  <UDashboardSearch
    v-model:open="open"
    v-model:search-term="searchTerm"
    :groups="groups"
    :placeholder="placeholder"
    :color-mode="false"
  />
</template>
