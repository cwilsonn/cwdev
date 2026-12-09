<script setup lang="ts">
import type { NuxtError } from '#app'

/**
 * Error page for the whole app (403 from a page's `permission`, 404, 500). Deliberately outside the dashboard
 * layout so it also works when the dashboard itself is what failed. Flat like the rest: one border, no radius.
 */
const props = defineProps<{ error: NuxtError }>()

const code = computed(() => props.error.statusCode ?? 500)
const title = computed(() => ({ 401: 'Sign in required', 403: 'Not allowed', 404: 'Page not found' } as Record<number, string>)[code.value] ?? 'Something went wrong')
useHead({ title })
const goHome = () => clearError({ redirect: '/' })
</script>

<template>
  <UApp>
    <div class="flex min-h-screen items-center justify-center bg-muted p-4" data-testid="error-page">
      <div class="w-full max-w-sm space-y-4 border border-default bg-default p-6">
        <p class="text-sm font-medium text-muted" data-testid="error-code">
          {{ code }}
        </p>
        <h1 class="text-lg font-semibold text-highlighted">
          {{ title }}
        </h1>
        <p v-if="error.statusMessage || error.message" class="text-sm text-muted">
          {{ error.statusMessage || error.message }}
        </p>
        <UButton label="Go to the start page" icon="i-lucide-house" color="neutral" variant="outline" @click="goHome" />
      </div>
    </div>
  </UApp>
</template>
