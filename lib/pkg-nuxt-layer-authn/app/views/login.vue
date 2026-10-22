<script setup lang="ts">
import type { FormSubmitEvent } from '@nuxt/ui'
import { carryRedirect } from '../../src/access'

definePageMeta({ layout: 'auth' })

const route = useRoute()
const toast = useToast()
const { signIn } = useAuth()
const { signUp: signUpEnabled, routes } = useAuthConfig()
const schemas = useAuthSchemas()
// An app can register a block for this page (`$authLoginExtra`), e.g. demo accounts. It gets `signIn`.
const LoginExtra = useNuxtApp().$authLoginExtra as Component | undefined

const loading = ref(false)
const state = reactive({ email: '', password: '' })
const carried = computed(() => carryRedirect(route.query.redirect, routes))

async function onSubmit(event: FormSubmitEvent<{ email: string, password: string }>) {
  loading.value = true
  const { error } = await signIn(event.data.email, event.data.password, route.query.redirect)
  loading.value = false
  if (error) toast.add({ title: error, color: 'error' })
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

    <UForm :schema="schemas.login" :state="state" class="space-y-4" @submit="onSubmit">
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
        <ULink :to="{ path: routes.forgotPassword, query: carried }">
          Forgot password?
        </ULink>
      </p>
      <p v-if="signUpEnabled">
        No account?
        <ULink :to="{ path: routes.register, query: carried }">
          Register
        </ULink>
      </p>
    </div>

    <component :is="LoginExtra" v-if="LoginExtra" :sign-in="(email: string, password: string) => signIn(email, password, route.query.redirect)" />
  </div>
</template>
