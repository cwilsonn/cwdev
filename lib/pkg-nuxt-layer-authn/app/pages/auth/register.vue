<script setup lang="ts">
import type { FormSubmitEvent } from '@nuxt/ui'
import { safeRedirect } from '../../../src/access'

definePageMeta({ layout: 'auth' })

const route = useRoute()
const toast = useToast()
const loading = ref(false)
const state = reactive({ name: '', email: '', password: '' })

async function onSubmit(event: FormSubmitEvent<RegisterSchema>) {
  loading.value = true
  // better-auth signs the new user in, so the next page load is already authenticated.
  const { error } = await useAuthClient().signUp.email({ name: event.data.name, email: event.data.email, password: event.data.password })
  if (error) {
    loading.value = false
    toast.add({ title: error.message || 'Could not create the account', color: 'error' })
    return
  }
  await navigateTo(safeRedirect(route.query.redirect), { external: true })
}
</script>

<template>
  <div class="space-y-4" data-testid="page-register">
    <div>
      <h2 class="text-lg font-semibold text-highlighted">
        Create an account
      </h2>
    </div>

    <UForm :schema="registerSchema" :state="state" class="space-y-4" @submit="onSubmit">
      <UFormField label="Name" name="name" required>
        <UInput v-model="state.name" autocomplete="name" class="w-full" />
      </UFormField>
      <UFormField label="Email" name="email" required>
        <UInput v-model="state.email" type="email" autocomplete="email" class="w-full" />
      </UFormField>
      <UFormField label="Password" name="password" required>
        <UInput v-model="state.password" type="password" autocomplete="new-password" class="w-full" />
      </UFormField>
      <UButton type="submit" label="Create account" block :loading="loading" />
    </UForm>

    <div class="space-y-2 text-center text-sm text-muted">
      <p>
        Already have an account?
        <ULink :to="{ path: '/auth/login', query: route.query.redirect ? { redirect: route.query.redirect } : undefined }">
          Sign in
        </ULink>
      </p>
    </div>
  </div>
</template>
