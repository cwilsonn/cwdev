<script setup lang="ts">
import type { TableColumn } from '@nuxt/ui'
import { PROTECTED_ROLES } from '@cwdev/pkg-nuxt-layer-authz/roleRules'
import { SUPERADMIN_ROLE } from '@cwdev/pkg-nuxt-layer-authz/rbac'
import type { AdminRole } from '../../../../shared/types/admin'

definePageMeta({ title: 'Roles', icon: 'i-lucide-shield-check', permissions: 'roles:view' })

const roles = useAdminRoles()
const { data: list, status, error } = roles.getAll()
const { data: catalog } = roles.catalog()
const { askDelete } = useAdminRoleActions()
const { isSuperadmin } = useUserPermissions()

// ---- the open role (URL: ?role=<id>, or ?new=1) -------------------------------------------------------------
const detail = useDetailSelection<AdminRole>({ param: 'role', load: id => roles.getOne(id) })
const rowActions = (r: AdminRole) => [
  { label: 'Open', icon: 'i-lucide-arrow-up-right', to: `/admin/roles/${r.id}` },
  ...(isSuperadmin.value && !PROTECTED_ROLES.includes(r.name)
    ? [{ label: 'Delete', icon: 'i-lucide-trash-2', color: 'error' as const, onSelect: async () => { if (await askDelete(r) && detail.selectedId.value === r.id) detail.close() } }]
    : []),
]

// Few rows: a plain table, sorted in the browser.
const columns: TableColumn<AdminRole>[] = [
  { accessorKey: 'name', header: 'Role' },
  { accessorKey: 'description', header: 'Description' },
  { id: 'permissions', header: 'Permissions' },
  { accessorKey: 'holders', header: 'Users' },
  { id: 'actions', header: '' },
]
</script>

<template>
  <AppPageBase
    flush
    :actions="isSuperadmin ? [{ label: 'New role', icon: 'i-lucide-plus', onSelect: detail.startNew }] : []"
    :detail-open="detail.open.value"
    :detail-title="detail.creating.value ? 'New role' : 'Role'"
    :detail-to="detail.selectedId.value ? `/admin/roles/${detail.selectedId.value}` : undefined"
    @close-detail="detail.close"
  >
    <div class="min-w-0 flex-1 overflow-auto p-4 sm:p-6">
      <AppTable
        :data="list ?? []"
        :columns="columns"
        :loading="status === 'pending'"
        :error="error ? fetchErrorMessage(error, 'Could not load the roles') : undefined"
        row-id="id"
        :selected-row-id="detail.selectedId.value"
        bordered
        @select="(_e: Event, row: { original: AdminRole }) => detail.select(row.original)"
      >
        <template #name-cell="{ row }">
          <NuxtLink :to="`/admin/roles/${row.original.id}`" class="font-medium hover:underline">{{ row.original.name }}</NuxtLink>
        </template>
        <template #description-cell="{ row }"><span class="text-muted">{{ row.original.description ?? '—' }}</span></template>
        <template #permissions-cell="{ row }">{{ row.original.name === SUPERADMIN_ROLE ? 'All' : row.original.permissions.length }}</template>
        <template #actions-cell="{ row }"><AppActions :actions="rowActions(row.original)" compact size="xs" /></template>
      </AppTable>
    </div>

    <template #detail>
      <template v-if="detail.shown.value">
        <AdminFormRoleCreate v-if="!detail.shown.value.record" :key="detail.shownKey.value!" @saved="detail.select" />
        <AdminFormRoleEdit v-else-if="catalog" :key="detail.shownKey.value!" :role="detail.shown.value.record" :catalog="catalog" @saved="detail.close" @deleted="detail.close" />
      </template>
    </template>
  </AppPageBase>
</template>
