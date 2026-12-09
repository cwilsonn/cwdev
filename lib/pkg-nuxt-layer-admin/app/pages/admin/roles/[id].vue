<script setup lang="ts">
import { PROTECTED_ROLES } from '@cwdev/pkg-nuxt-layer-authz/roleRules'

definePageMeta({ permissions: 'roles:view', key: route => `admin-role-${route.params.id}` })

const route = useRoute()
const id = ref(String(route.params.id))
const roles = useAdminRoles()
const role = roles.getOne(id)
const { data: catalog } = roles.catalog()
useHead(() => ({ title: role.data.value?.name }))
const { askDelete } = useAdminRoleActions()
const { isSuperadmin } = useUserPermissions()
</script>

<template>
  <AppPageBase
    flush
    :breadcrumb="[{ label: 'Roles', to: '/admin/roles', icon: 'i-lucide-shield-check' }, { label: role.data.value?.name ?? '…' }]"
    back-to="/admin/roles"
    :loading="role.isPending.value"
    :error="role.isSuccess.value && !role.data.value ? 'Role not found' : (role.error.value ? fetchErrorMessage(role.error.value, 'Could not load the role') : null)"
  >
    <AppPageContent v-if="role.data.value && catalog" width="lg">
      <AppSection title="Permissions" :description="`${role.data.value.holders} ${role.data.value.holders === 1 ? 'user holds' : 'users hold'} this role. Its name cannot change: users hold it by name.`" flush>
        <AdminFormRoleEdit inline :role="role.data.value" :catalog="catalog" />
      </AppSection>
      <AppSection v-if="isSuperadmin && !PROTECTED_ROLES.includes(role.data.value.name)" title="Danger zone" tone="danger" description="Only a role nobody holds can be deleted.">
        <UButton label="Delete role" icon="i-lucide-trash-2" color="error" variant="soft" :disabled="role.data.value.holders > 0" @click="async () => { if (await askDelete(role.data.value!)) await navigateTo('/admin/roles') }" />
      </AppSection>
    </AppPageContent>
  </AppPageBase>
</template>
