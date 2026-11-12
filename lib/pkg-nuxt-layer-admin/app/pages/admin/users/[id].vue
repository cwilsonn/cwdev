<script setup lang="ts">
definePageMeta({ permissions: 'users:view', key: route => `admin-user-${route.params.id}` })

const route = useRoute()
const id = ref(String(route.params.id))
const users = useAdminUsers()
const user = users.getOne(id)
useHead(() => ({ title: user.data.value?.name }))
const { askDelete, toggleBan } = useAdminUserActions()
const { can } = usePermissions()
const me = useSessionUser()
const self = computed(() => me.value?.id === id.value)
</script>

<template>
  <AppPageBase
    flush
    :breadcrumb="[{ label: 'Users', to: '/admin/users', icon: 'i-lucide-users' }, { label: user.data.value?.name ?? '…' }]"
    back-to="/admin/users"
    :loading="user.isPending.value"
    :error="user.isSuccess.value && !user.data.value ? 'User not found' : (user.error.value ? fetchErrorMessage(user.error.value, 'Could not load the user') : null)"
  >
    <AppPageContent v-if="user.data.value" width="md">
      <AppSection title="Account" :description="`Joined ${user.data.value.createdAt.slice(0, 10)}`" flush>
        <AppPropertyList>
          <AppProperty label="Name">{{ user.data.value.name }}</AppProperty>
          <AppProperty label="Email">{{ user.data.value.email }}</AppProperty>
          <AppProperty label="Email verified">{{ user.data.value.emailVerified ? 'Yes' : 'No' }}</AppProperty>
          <AppProperty label="Status">{{ user.data.value.banned ? `Banned${user.data.value.banReason ? ` (${user.data.value.banReason})` : ''}` : 'Active' }}</AppProperty>
        </AppPropertyList>
      </AppSection>
      <AppSection title="Role" flush>
        <AdminFormUserEdit inline :user="user.data.value" />
      </AppSection>
      <AppSection v-if="!self && (can('users:edit') || can('users:delete'))" title="Danger zone" tone="danger" description="Banning signs them out everywhere. Deleting removes the account for good.">
        <div class="flex flex-wrap gap-2">
          <UButton v-if="can('users:edit')" :label="user.data.value.banned ? 'Unban user' : 'Ban user'" :icon="user.data.value.banned ? 'i-lucide-circle-check' : 'i-lucide-ban'" color="error" variant="soft" @click="toggleBan(user.data.value!)" />
          <UButton v-if="can('users:delete')" label="Delete user" icon="i-lucide-trash-2" color="error" variant="soft" @click="async () => { if (await askDelete(user.data.value!)) await navigateTo('/admin/users') }" />
        </div>
      </AppSection>
    </AppPageContent>
  </AppPageBase>
</template>
