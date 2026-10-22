<script setup lang="ts">
import type { FormSubmitEvent } from '@nuxt/ui'
import { safeRedirect } from '../../../src/access'

definePageMeta({ layout: 'auth' })

const route = useRoute()
const toast = useToast()
const loading = ref(false)
const state = reactive({ email: '', password: '' })

async function onSubmit(event: FormSubmitEvent<LoginSchema>) {
  loading.value = true
  const { error } = await useAuthClient().signIn.email({ email: event.data.email, password: event.data.password })
  if (error) {
    loading.value = false
    toast.add({ title: error.message || 'Could not sign in', color: 'error' })
    return
  }
  // A full load, so permissions and cached queries start from the new user.
  await navigateTo(safeRedirect(route.query.redirect), { external: true })
}
</script>

<template>
  <div class="space-y-4" data-testid="page-login">
    <div>
      <h2 class="text-lg font-semibold text-highlighted">
        Sign in
      </h2>
      <p class="text-sm text-muted">
        Welcome back.
      </p>
    </div>

    <UForm :schema="loginSchema" :state="state" class="space-y-4" @submit="onSubmit">
      <UFormField label="Email" name="email" required>
        <UInput v-model="state.email" type="email" autocomplete="email" class="w-full" />
      </UFormField>
      <UFormField label="Password" name="password" required>
        <UInput v-model="state.password" type="password" autocomplete="current-password" class="w-full" />
      </UFormField>
      <UButton type="submit" label="Sign in" block :loading="loading" />
    </UForm>

    <!-- Secondary actions: one block-level line each, under the submit button. -->
    <div class="space-y-2 text-center text-sm text-muted">
      <p>
        <ULink to="/auth/forgot-password">
          Forgot password?
        </ULink>
      </p>
      <p>
        No account?
        <ULink :to="{ path: '/auth/register', query: route.query.redirect ? { redirect: route.query.redirect } : undefined }">
          Register
        </ULink>
      </p>
    </div>
  </div>
</template>
