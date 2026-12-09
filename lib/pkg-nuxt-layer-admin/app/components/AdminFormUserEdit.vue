<script setup lang="ts">
import { z } from 'zod'
import { SUPERADMIN_ROLE } from '@cwdev/pkg-nuxt-layer-authz/rbac'
import type { ManagedUser } from '../../shared/types/admin'

/**
 * An account's role, plus Ban and Delete in the detail pane. `inline` is for the user's own page: Save and Reset stay
 * disabled until the role changed, and Ban/Delete live in the page's danger zone instead. The server decides every
 * change; the form only disables what it already knows would be refused: no `users:edit`, your own account, or an
 * admin when you are not one.
 */
const props = defineProps<{ user: ManagedUser, inline?: boolean }>()
const emit = defineEmits<{ saved: [ManagedUser], deleted: [string] }>()

const users = useAdminUsers()
const { data: assignable } = users.assignableRoles()
const { can } = usePermissions()
const { isSuperadmin } = useUserPermissions()
const me = useSessionUser()
const toast = useToast()

const role = ref(props.user.role)
watch(() => props.user, (u) => { role.value = u.role })
const dirty = computed(() => role.value !== props.user.role)
// Show the current role even when the caller may not assign it (an admin, seen by a user manager).
const roleItems = computed(() => [...new Set([props.user.role, ...(assignable.value ?? [])])])

// Refused whatever the permission: your own account, or an admin when you are not one.
const targetLocked = computed(() => {
  if (me.value?.id === props.user.id) return 'You cannot change your own account here.'
  if (props.user.role === SUPERADMIN_ROLE && !isSuperadmin.value) return 'Only an admin may change an admin.'
  return null
})
const lockedReason = computed(() => targetLocked.value ?? (can('users:edit') ? null : 'You may not edit users.'))
const schema = z.object({ role: z.string().min(1) })
const state = reactive({ role })

const saving = ref(false)
async function onSubmit() {
  saving.value = true
  try {
    const saved = await users.setRole(props.user.id, role.value)
    toast.add({ title: 'User saved', color: 'success' })
    emit('saved', saved)
  }
  catch (e) {
    toast.add({ title: 'Could not save the user', description: fetchErrorMessage(e, ''), color: 'error' })
  }
  finally {
    saving.value = false
  }
}

const { askDelete, toggleBan } = useAdminUserActions()
async function onDelete() {
  if (await askDelete(props.user)) emit('deleted', props.user.id)
}
</script>

<template>
  <UForm :schema="schema" :state="state" class="flex flex-col gap-4 p-4" :class="inline ? '' : 'h-full overflow-auto'" data-testid="admin-form-user-edit" @submit="onSubmit">
    <div v-if="!inline" class="flex items-center gap-3">
      <UAvatar :src="user.image || undefined" :alt="user.name" />
      <div class="min-w-0">
        <p class="truncate font-medium">{{ user.name }}</p>
        <p class="truncate text-sm text-muted">{{ user.email }}</p>
      </div>
    </div>
    <div v-if="!inline && (user.banned || !user.emailVerified)" class="flex gap-2">
      <UBadge v-if="user.banned" label="Banned" color="error" variant="subtle" />
      <UBadge v-if="!user.emailVerified" label="Email not verified" color="warning" variant="subtle" />
    </div>
    <p v-if="!inline && user.banReason" class="text-sm text-muted">Ban reason: {{ user.banReason }}</p>

    <UFormField label="Role" name="role" :help="lockedReason ?? undefined">
      <USelect v-model="role" :items="roleItems" class="w-full" :disabled="!!lockedReason" />
    </UFormField>

    <div v-if="inline" class="-mx-4 -mb-4 flex justify-end gap-2 border-t border-default px-4 py-3">
      <UButton label="Reset" color="neutral" variant="ghost" :disabled="!dirty" @click="role = user.role" />
      <UButton type="submit" label="Save" :disabled="!dirty || !!lockedReason" :loading="saving" />
    </div>
    <div v-else class="mt-auto flex flex-wrap justify-between gap-2">
      <div class="flex gap-2">
        <UButton v-if="can('users:delete')" label="Delete" icon="i-lucide-trash-2" color="error" variant="ghost" :disabled="!!targetLocked" @click="onDelete" />
        <UButton v-if="can('users:edit')" :label="user.banned ? 'Unban' : 'Ban'" :icon="user.banned ? 'i-lucide-circle-check' : 'i-lucide-ban'" color="neutral" variant="ghost" :disabled="!!targetLocked" @click="toggleBan(user)" />
      </div>
      <UButton type="submit" label="Save" :disabled="!dirty || !!lockedReason" :loading="saving" />
    </div>
  </UForm>
</template>
