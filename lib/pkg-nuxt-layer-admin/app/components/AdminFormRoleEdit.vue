<script setup lang="ts">
import { z } from 'zod'
import { PROTECTED_ROLES } from '@cwdev/pkg-nuxt-layer-authz/roleRules'
import { SUPERADMIN_ROLE, permissionKey } from '@cwdev/pkg-nuxt-layer-authz/rbac'
import type { AdminRole, PermissionCatalogView } from '../../shared/types/admin'

/**
 * A role's description and permissions: one row per entity, a checkbox per action (the standard four, then the
 * entity's declared custom ones). A permission the role holds that the catalog does not declare is listed too,
 * marked: saving keeps it unless it is unticked, and nothing new outside the catalog can be added (the server
 * refuses it). Editing is for the admin alone; everyone else with `roles:view` sees it read-only. The `admin` role
 * has every permission and no list. `inline` is for the role's own page (Save/Reset disabled until something
 * changed, no Delete: the page has a danger zone).
 */
const props = defineProps<{ role: AdminRole, catalog: PermissionCatalogView, inline?: boolean }>()
const emit = defineEmits<{ saved: [AdminRole], deleted: [string] }>()

const roles = useAdminRoles()
const { isSuperadmin } = useUserPermissions()
const toast = useToast()

const isAdminRole = computed(() => props.role.name === SUPERADMIN_ROLE)
const editable = computed(() => isSuperadmin.value && !isAdminRole.value)

const held = () => props.role.permissions.map(p => permissionKey(p.entity, p.action)).sort()
const schema = z.object({ description: z.string().trim().max(500), permissions: z.array(z.string()) })
const state = reactive({ description: props.role.description ?? '', permissions: held() })
const reset = () => Object.assign(state, { description: props.role.description ?? '', permissions: held() })
watch(() => props.role, reset)
const dirty = computed(() => state.description !== (props.role.description ?? '') || [...state.permissions].sort().join() !== held().join())

/** The catalog's rows plus whatever the role holds beyond it, flagged. */
const rows = computed(() => {
  const list = props.catalog.entities.map(e => ({ entity: e.entity, actions: e.actions.map(a => ({ action: a, declared: true })) }))
  for (const p of props.role.permissions) {
    let row = list.find(r => r.entity === p.entity)
    if (!row) list.push(row = { entity: p.entity, actions: [] })
    if (!row.actions.some(a => a.action === p.action)) row.actions.push({ action: p.action, declared: !props.catalog.declared })
  }
  return list
})

const has = (key: string) => state.permissions.includes(key)
function toggle(key: string, on: boolean) {
  state.permissions = on ? [...state.permissions, key] : state.permissions.filter(k => k !== key)
}

const saving = ref(false)
async function onSubmit() {
  saving.value = true
  try {
    const saved = await roles.update(props.role.id, { description: state.description || null, permissions: isAdminRole.value ? undefined : state.permissions })
    toast.add({ title: 'Role saved', color: 'success' })
    emit('saved', saved)
  }
  catch (e) {
    toast.add({ title: 'Could not save the role', description: fetchErrorMessage(e, ''), color: 'error' })
  }
  finally {
    saving.value = false
  }
}

const { askDelete } = useAdminRoleActions()
async function onDelete() {
  if (await askDelete(props.role)) emit('deleted', props.role.id)
}
</script>

<template>
  <UForm :schema="schema" :state="state" class="flex flex-col gap-4 p-4" :class="inline ? '' : 'h-full overflow-auto'" data-testid="admin-form-role-edit" @submit="onSubmit">
    <p v-if="!isSuperadmin" class="text-sm text-muted">Only an admin can change roles.</p>
    <UFormField label="Description" name="description">
      <UInput v-model="state.description" class="w-full" :disabled="!isSuperadmin" data-1p-ignore autocomplete="off" />
    </UFormField>

    <p v-if="isAdminRole" class="text-sm text-muted">The admin role has every permission; there is nothing to tick.</p>
    <div v-else class="flex flex-col border border-default" data-testid="role-permissions">
      <div v-for="row in rows" :key="row.entity" class="flex flex-col gap-2 border-b border-default px-3 py-2 last:border-b-0 sm:flex-row sm:items-start">
        <span class="w-28 shrink-0 text-sm font-medium">{{ row.entity }}</span>
        <div class="flex flex-wrap gap-x-4 gap-y-1">
          <UCheckbox
            v-for="a in row.actions"
            :key="a.action"
            :model-value="has(`${row.entity}:${a.action}`)"
            :label="a.action"
            :disabled="!editable"
            :color="a.declared ? 'primary' : 'warning'"
            :title="a.declared ? undefined : 'Not declared in authz.actions: it can be kept or removed, not granted anew'"
            @update:model-value="(on: boolean | 'indeterminate') => toggle(`${row.entity}:${a.action}`, on === true)"
          />
        </div>
      </div>
      <p v-if="!catalog.declared" class="px-3 py-2 text-sm text-muted">
        The app declares no custom actions (<code>authz.actions</code>), so only the standard ones are listed.
      </p>
    </div>

    <div v-if="inline && isSuperadmin" class="-mx-4 -mb-4 flex justify-end gap-2 border-t border-default px-4 py-3">
      <UButton label="Reset" color="neutral" variant="ghost" :disabled="!dirty" @click="reset" />
      <UButton type="submit" label="Save" :disabled="!dirty" :loading="saving" />
    </div>
    <div v-else-if="!inline && isSuperadmin" class="mt-auto flex justify-between gap-2">
      <UButton v-if="!PROTECTED_ROLES.includes(role.name)" label="Delete" icon="i-lucide-trash-2" color="error" variant="ghost" @click="onDelete" />
      <span v-else />
      <UButton type="submit" label="Save" :disabled="!dirty" :loading="saving" />
    </div>
  </UForm>
</template>
