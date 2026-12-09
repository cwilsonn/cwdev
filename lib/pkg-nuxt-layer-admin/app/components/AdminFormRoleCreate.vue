<script setup lang="ts">
import { z } from 'zod'
import { ROLE_NAME } from '@cwdev/pkg-nuxt-layer-authz/roleRules'
import type { AdminRole } from '../../shared/types/admin'

/** Create a role (name and description); its permissions are edited once it exists. Admin only (the server checks). */
const emit = defineEmits<{ saved: [AdminRole] }>()

const schema = z.object({
  name: z.string().trim().regex(ROLE_NAME, 'Lowercase letters, digits and hyphens, starting with a letter'),
  description: z.string().trim().max(500).optional(),
})
const state = reactive({ name: '', description: '' })
const roles = useAdminRoles()
const toast = useToast()
const saving = ref(false)

async function onSubmit() {
  saving.value = true
  try {
    const created = await roles.create({ name: state.name.trim(), description: state.description || undefined })
    toast.add({ title: 'Role created', color: 'success' })
    emit('saved', created)
  }
  catch (e) {
    toast.add({ title: 'Could not create the role', description: fetchErrorMessage(e, ''), color: 'error' })
  }
  finally {
    saving.value = false
  }
}
</script>

<template>
  <UForm :schema="schema" :state="state" class="flex h-full flex-col gap-4 overflow-auto p-4" data-testid="admin-form-role-create" @submit="onSubmit">
    <UFormField label="Name" name="name" required help="Users hold a role by its name, so it cannot be renamed later.">
      <UInput v-model="state.name" class="w-full" placeholder="content-editor" data-1p-ignore autocomplete="off" />
    </UFormField>
    <UFormField label="Description" name="description" hint="optional">
      <UInput v-model="state.description" class="w-full" data-1p-ignore autocomplete="off" />
    </UFormField>
    <div class="mt-auto flex justify-end">
      <UButton type="submit" label="Create" :loading="saving" />
    </div>
  </UForm>
</template>
