<script setup lang="ts">
import type { FormSubmitEvent } from '@nuxt/ui'
import { carryRedirect } from '../../src/access'

definePageMeta({ layout: 'auth' })

const route = useRoute()
const toast = useToast()
const { signUp } = useAuth()
const schemas = useAuthSchemas()
const { routes, passwordPolicy } = useAuthConfig()
const passwordHelp = `At least ${passwordPolicy.minLength} characters. A long phrase beats symbols; a password manager is welcome.`

const loading = ref(false)
const state = reactive({ name: '', email: '', password: '' })

async function onSubmit(event: FormSubmitEvent<{ name: string, email: string, password: string }>) {
  loading.value = true
  const { error } = await signUp(event.data.name, event.data.email, event.data.password, route.query.redirect)
  loading.value = false
  if (error) toast.add({ title: error, color: 'error' })
}
</script>

<template>
  <div class="space-y-4" data-testid="page-register">
    <div>
      <h2 class="text-lg font-semibold text-highlighted">
        Create an account
      </h2>
    </div>

    <UForm :schema="schemas.register" :state="state" class="space-y-4" @submit="onSubmit">
      <UFormField label="Name" name="name" required>
        <UInput v-model="state.name" autocomplete="name" class="w-full" />
      </UFormField>
      <UFormField label="Email" name="email" required>
        <UInput v-model="state.email" type="email" autocomplete="email" class="w-full" />
      </UFormField>
      <UFormField label="Password" name="password" required :help="passwordHelp">
        <AuthPasswordInput v-model="state.password" autocomplete="new-password" />
      </UFormField>
      <UButton type="submit" label="Create account" block :loading="loading" />
    </UForm>

    <div class="space-y-2 text-center text-sm text-muted">
      <p>
        Already have an account?
        <ULink :to="{ path: routes.login, query: carryRedirect(route.query.redirect, routes) }">
          Sign in
        </ULink>
      </p>
    </div>
  </div>
</template>
