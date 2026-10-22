<script setup lang="ts">
import type { DropdownMenuItem } from '@nuxt/ui'

defineProps<{ collapsed?: boolean }>()

const { user, signOut } = useAuth()
const { routes } = useAuthConfig()

const items = computed<DropdownMenuItem[][]>(() => [
  [{ label: user.value?.email, type: 'label' }],
  ...(routes.profile ? [[{ label: 'Profile', icon: 'i-lucide-user', to: routes.profile }]] : []),
  [{ label: 'Sign out', icon: 'i-lucide-log-out', onSelect: () => signOut() }],
])
</script>

<template>
  <UDropdownMenu v-if="user" :items="items" :content="{ align: 'start', side: collapsed ? 'right' : 'top' }">
    <UButton
      color="neutral"
      variant="ghost"
      :square="collapsed"
      class="min-w-0"
      :class="collapsed ? '' : 'flex-1 justify-start'"
      :avatar="{ src: user.image || undefined, alt: user.name }"
      :label="collapsed ? undefined : user.name"
      :aria-label="`Account menu for ${user.name}`"
      data-testid="user-menu"
    />
  </UDropdownMenu>
</template>
