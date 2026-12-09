<script setup lang="ts">
import type { TableColumn } from '@nuxt/ui'
import type { ListOptions } from '@cwdev/pkg-ts-core'
import type { ManagedUser } from '../../../../shared/types/admin'

definePageMeta({ title: 'Users', icon: 'i-lucide-users', permissions: 'users:view' })

const users = useAdminUsers()
const { askDelete } = useAdminUserActions()

const options = useRouteListOptions<ManagedUser>({ page: 1, perPage: 20, orderBy: { createdAt: 'desc' } })
const list = users.getList(options)

// Role filter: the simple `filter` map, so it lives in the URL with the rest of the list state.
const { data: roleNames } = users.assignableRoles()
const roleFilter = computed<string[]>({
  get: () => {
    const r = (options.value.filter as { role?: unknown } | undefined)?.role
    return Array.isArray(r) ? r.map(String) : r ? [String(r)] : []
  },
  set: (v) => { options.value = { ...options.value, page: 1, filter: v.length ? { role: v } : undefined } as ListOptions<ManagedUser, any> },
})

// ---- the open account (URL: ?user=<id>, or ?new=1) ----------------------------------------------------------
const detail = useDetailSelection<ManagedUser>({ param: 'user', load: id => users.getOne(id) })
const rowActions = (u: ManagedUser) => [
  { label: 'Open', icon: 'i-lucide-arrow-up-right', to: `/admin/users/${u.id}` },
  { label: 'Delete', icon: 'i-lucide-trash-2', color: 'error' as const, permission: 'users:delete', onSelect: async () => { if (await askDelete(u) && detail.selectedId.value === u.id) detail.close() } },
]

const columns: TableColumn<ManagedUser>[] = [
  { accessorKey: 'name', header: 'Name', enableSorting: true },
  { accessorKey: 'email', header: 'Email', enableSorting: true },
  { accessorKey: 'role', header: 'Role', enableSorting: true },
  { id: 'state', header: 'Status' },
  { accessorKey: 'createdAt', header: 'Joined', enableSorting: true },
  { id: 'actions', header: '' },
]
</script>

<template>
  <AppPageBase
    flush
    :actions="[{ label: 'New user', icon: 'i-lucide-user-plus', permission: 'users:create', onSelect: detail.startNew }]"
    :detail-open="detail.open.value"
    :detail-title="detail.creating.value ? 'New user' : 'User'"
    :detail-to="detail.selectedId.value ? `/admin/users/${detail.selectedId.value}` : undefined"
    @close-detail="detail.close"
  >
    <div class="min-w-0 flex-1 overflow-auto p-4 sm:p-6">
      <AppTable
        v-model:list-options="options"
        :data="list.data.value?.items ?? []"
        :columns="columns"
        :total="list.data.value?.totalCount ?? 0"
        :loading="list.status.value === 'pending'"
        :error="list.error.value ? fetchErrorMessage(list.error.value, 'Could not load the users') : undefined"
        row-id="id"
        :selected-row-id="detail.selectedId.value"
        searchable
        search-placeholder="Search name or email…"
        bordered
        @select="(_e: Event, row: { original: ManagedUser }) => detail.select(row.original)"
      >
        <template #toolbar>
          <USelectMenu v-model="roleFilter" :items="roleNames" multiple placeholder="Role" class="w-40" data-testid="user-role-filter" />
        </template>
        <template #name-cell="{ row }">
          <div class="flex items-center gap-2">
            <UAvatar :src="row.original.image || undefined" :alt="row.original.name" size="xs" />
            <NuxtLink :to="`/admin/users/${row.original.id}`" class="font-medium hover:underline">{{ row.original.name }}</NuxtLink>
          </div>
        </template>
        <template #state-cell="{ row }">
          <UBadge v-if="row.original.banned" label="Banned" color="error" variant="subtle" size="sm" />
          <UBadge v-else-if="!row.original.emailVerified" label="Unverified" color="warning" variant="subtle" size="sm" />
          <span v-else class="text-muted">Active</span>
        </template>
        <template #createdAt-cell="{ row }">{{ row.original.createdAt.slice(0, 10) }}</template>
        <template #actions-cell="{ row }"><AppActions :actions="rowActions(row.original)" compact size="xs" /></template>
      </AppTable>
    </div>

    <template #detail>
      <template v-if="detail.shown.value">
        <AdminFormUserCreate v-if="!detail.shown.value.record" :key="detail.shownKey.value!" @saved="detail.select" />
        <AdminFormUserEdit v-else :key="detail.shownKey.value!" :user="detail.shown.value.record" @saved="detail.close" @deleted="detail.close" />
      </template>
    </template>
  </AppPageBase>
</template>
