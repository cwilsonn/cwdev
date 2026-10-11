<script setup lang="ts">
import { applyListOptions, type ListOptions } from '@cw/pkg-ts-core'
import type { TableColumn } from '@nuxt/ui'

definePageMeta({ title: 'Table', icon: 'i-lucide-table' })

interface Person { id: string, name: string, role: string, age: number }
const roles = ['admin', 'editor', 'viewer']
const all: Person[] = Array.from({ length: 137 }, (_, i) => ({ id: String(i + 1), name: `Person ${String(i + 1).padStart(3, '0')}`, role: roles[i % 3]!, age: 20 + ((i * 7) % 50) }))

const options = ref<ListOptions<Person, any>>({ page: 1, perPage: 10, orderBy: { id: 'asc' } })
const result = computed(() => applyListOptions(all, options.value, { searchFields: ['name', 'role'] }))
const loading = ref(false)
const failing = ref(false)
const selected = ref<Record<string, boolean>>({})
const expanded = ref<Record<string, boolean>>({})

const columns: TableColumn<Person>[] = [
  { id: 'select' },
  { accessorKey: 'id', header: 'Id', enableSorting: true },
  { accessorKey: 'name', header: 'Name', enableSorting: true },
  { accessorKey: 'role', header: 'Role', enableSorting: true },
  { accessorKey: 'age', header: 'Age', enableSorting: true },
  { id: 'expand' },
]
</script>

<template>
  <AppPageBase>
    <div class="space-y-3 overflow-auto p-2">
      <div class="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <AppStatCard label="Total rows" :value="result.totalCount" icon="i-lucide-users" />
        <AppStatCard label="Selected" :value="Object.keys(selected).length" icon="i-lucide-check-square" />
      </div>

      <div class="flex flex-wrap items-center gap-2 text-sm">
        <AppSortSelect v-model:list-options="options" :sortable="[{ key: 'name', label: 'Name' }, { key: 'age', label: 'Age' }]" />
        <UButton id="t-loading" :label="loading ? 'loading: on' : 'loading: off'" size="xs" color="neutral" variant="outline" @click="loading = !loading" />
        <UButton id="t-error" :label="failing ? 'error: on' : 'error: off'" size="xs" color="neutral" variant="outline" @click="failing = !failing" />
        <UButton id="t-filter" label="role = admin" size="xs" color="neutral" variant="outline" @click="options = { ...options, page: 1, filter: { role: 'admin' } }" />
        <UButton id="t-where" label="age >= 60 OR name ends 7" size="xs" color="neutral" variant="outline" @click="options = { ...options, page: 1, filter: undefined, where: { OR: [{ field: 'age', operator: '>=', value: 60 }, { field: 'name', operator: 'ENDS_WITH', value: '7' }] } }" />
        <UButton id="t-clear" label="clear filters" size="xs" color="neutral" variant="outline" @click="options = { ...options, page: 1, filter: undefined, where: undefined, keyword: null }" />
      </div>

      <AppTable
        v-model:list-options="options"
        v-model:selected="selected"
        v-model:expanded="expanded"
        :data="result.items"
        :columns="columns"
        :total="result.totalCount"
        :loading="loading"
        :error="failing ? 'Simulated failure' : undefined"
        row-id="id"
        searchable
        search-placeholder="Search name or role…"
        bordered
        rounded
      >
        <template #expanded="{ row }">
          <div class="p-3 text-sm text-muted">Details for {{ row.original.name }}</div>
        </template>
      </AppTable>
    </div>
  </AppPageBase>
</template>
