<script setup lang="ts">
import type { FormSubmitEvent } from '@nuxt/ui'

// Open to everyone: a signed-in user may follow an emailed reset link too.
definePageMeta({ layout: 'auth', auth: false })

const route = useRoute()
const toast = useToast()
const schemas = useAuthSchemas()
const { routes, passwordPolicy } = useAuthConfig()
const passwordHelp = `At least ${passwordPolicy.minLength} characters. A long phrase beats symbols; a password manager is welcome.`
const loading = ref(false)
const state = reactive({ newPassword: '', confirmPassword: '' })

// better-auth redirects here from the emailed link with ?token=… (or ?error=… when the link is bad or expired).
const token = computed(() => (route.query.token as string | undefined) || '')
const linkError = computed(() => !token.value || !!route.query.error)

async function onSubmit(event: FormSubmitEvent<{ newPassword: string, confirmPassword: string }>) {
  loading.value = true
  const { error } = await useAuthClient().resetPassword({ newPassword: event.data.newPassword, token: token.value })
  loading.value = false
  if (error) {
    toast.add({ title: error.message || 'Could not reset the password', color: 'error' })
    return
  }
  toast.add({ title: 'Password reset, sign in with the new one', color: 'success' })
  await navigateTo(routes.login)
}
</script>

<template>
  <div class="space-y-4" data-testid="page-reset-password">
    <h2 class="text-lg font-semibold text-highlighted">
      Set a new password
    </h2>

    <UAlert
      v-if="linkError"
      icon="i-lucide-triangle-alert"
      color="error"
      variant="subtle"
      title="Invalid or expired link"
      description="Request a new password reset link and try again."
    />
    <UForm v-else :schema="schemas.resetPassword" :state="state" class="space-y-4" @submit="onSubmit">
      <UFormField label="New password" name="newPassword" required :help="passwordHelp">
        <AuthPasswordInput v-model="state.newPassword" autocomplete="new-password" />
      </UFormField>
      <UFormField label="Confirm new password" name="confirmPassword" required>
        <AuthPasswordInput v-model="state.confirmPassword" autocomplete="new-password" />
      </UFormField>
      <UButton type="submit" label="Reset password" block :loading="loading" />
    </UForm>

    <div class="space-y-2 text-center text-sm text-muted">
      <p>
        <ULink :to="routes.login">
          Back to sign in
        </ULink>
      </p>
    </div>
  </div>
</template>
