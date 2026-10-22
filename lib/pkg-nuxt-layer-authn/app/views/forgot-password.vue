<script setup lang="ts">
import type { FormSubmitEvent } from '@nuxt/ui'
import { carryRedirect } from '../../src/access'

definePageMeta({ layout: 'auth' })

const route = useRoute()
const toast = useToast()
const schemas = useAuthSchemas()
const { routes } = useAuthConfig()
const loading = ref(false)
const sent = ref(false)
const state = reactive({ email: '' })

async function onSubmit(event: FormSubmitEvent<{ email: string }>) {
  loading.value = true
  // `requestPasswordReset`, not the legacy forget-password route (404 in better-auth 1.6+).
  const { error } = await useAuthClient().requestPasswordReset({ email: event.data.email, redirectTo: routes.resetPassword })
  loading.value = false
  if (error) {
    toast.add({ title: error.message || 'Could not send the reset email', color: 'error' })
    return
  }
  // The same confirmation whether or not the address has an account.
  sent.value = true
}
</script>

<template>
  <div class="space-y-4" data-testid="page-forgot-password">
    <div>
      <h2 class="text-lg font-semibold text-highlighted">
        Reset password
      </h2>
      <p class="text-sm text-muted">
        We'll email you a link to set a new password.
      </p>
    </div>

    <UAlert
      v-if="sent"
      icon="i-lucide-mail-check"
      color="success"
      variant="subtle"
      title="Check your email"
      description="If an account exists for that address, a reset link is on its way."
    />
    <UForm v-else :schema="schemas.forgotPassword" :state="state" class="space-y-4" @submit="onSubmit">
      <UFormField label="Email" name="email" required>
        <UInput v-model="state.email" type="email" autocomplete="email" class="w-full" />
      </UFormField>
      <UButton type="submit" label="Send reset link" block :loading="loading" />
    </UForm>

    <div class="space-y-2 text-center text-sm text-muted">
      <p>
        <ULink :to="{ path: routes.login, query: carryRedirect(route.query.redirect, routes) }">
          Back to sign in
        </ULink>
      </p>
    </div>
  </div>
</template>
