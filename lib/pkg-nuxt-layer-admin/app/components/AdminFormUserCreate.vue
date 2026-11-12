<script setup lang="ts">
import { z } from 'zod'
import type { ManagedUser } from '../../shared/types/admin'

/**
 * Create an account. Nobody sets a password here: the account's owner gets an emailed reset link and chooses one,
 * so whoever controls the mailbox ends up with the account. `admin` is offered only to an admin.
 */
const emit = defineEmits<{ saved: [ManagedUser] }>()

const schema = z.object({ email: z.email('Enter an email address'), name: z.string().trim().max(120).optional(), role: z.string().min(1, 'Pick a role') })
const state = reactive({ email: '', name: '', role: 'user' })
const users = useAdminUsers()
const { data: roles } = users.assignableRoles()
const toast = useToast()
const saving = ref(false)

async function onSubmit() {
  saving.value = true
  try {
    const created = await users.create({ email: state.email, name: state.name || undefined, role: state.role })
    toast.add({
      title: 'User created',
      description: created.resetLink === 'requested' ? `A link to set a password went to ${created.email}.` : 'No link was sent (BETTER_AUTH_URL is not set): they can use "Forgot password".',
      color: 'success',
    })
    emit('saved', created)
  }
  catch (e) {
    toast.add({ title: 'Could not create the user', description: fetchErrorMessage(e, ''), color: 'error' })
  }
  finally {
    saving.value = false
  }
}
</script>

<template>
  <UForm :schema="schema" :state="state" class="flex h-full flex-col gap-4 overflow-auto p-4" data-testid="admin-form-user-create" @submit="onSubmit">
    <UFormField label="Email" name="email" required>
      <UInput v-model="state.email" type="email" class="w-full" data-1p-ignore autocomplete="off" />
    </UFormField>
    <UFormField label="Name" name="name" hint="optional">
      <UInput v-model="state.name" class="w-full" data-1p-ignore autocomplete="off" />
    </UFormField>
    <UFormField label="Role" name="role" required>
      <USelect v-model="state.role" :items="roles" class="w-full" />
    </UFormField>
    <p class="text-sm text-muted">
      They receive an email with a link to set their own password.
    </p>
    <div class="mt-auto flex justify-end">
      <UButton type="submit" label="Create" :loading="saving" />
    </div>
  </UForm>
</template>
