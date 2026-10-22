<script setup lang="ts">
import { DEMO_ACCOUNTS, DEMO_PASSWORD } from '#shared/demoAccounts'

/** Demo mode only: sign in as one of the seeded accounts with one click. `signIn` is handed in by the sign-in page. */
const props = defineProps<{ signIn: (email: string, password: string) => Promise<{ error: string | null }> }>()

const toast = useToast()
const busy = ref<string | null>(null)

async function use(email: string) {
  busy.value = email
  const { error } = await props.signIn(email, DEMO_PASSWORD)
  busy.value = null
  if (error) toast.add({ title: error, color: 'error' })
}
</script>

<template>
  <div class="space-y-2 border-t border-default pt-4" data-testid="demo-accounts">
    <p class="text-xs font-medium uppercase tracking-wide text-muted">
      Demo accounts
    </p>
    <UButton
      v-for="account in DEMO_ACCOUNTS"
      :key="account.email"
      block
      color="neutral"
      variant="outline"
      :loading="busy === account.email"
      :disabled="!!busy"
      class="h-auto justify-between py-2 text-left"
      :data-testid="`demo-account-${account.role}`"
      @click="use(account.email)"
    >
      <span class="min-w-0">
        <span class="block text-sm font-medium">{{ account.name }}</span>
        <span class="block truncate text-xs font-normal text-muted">{{ account.can }}</span>
      </span>
      <UBadge :label="account.role" color="neutral" variant="subtle" />
    </UButton>
  </div>
</template>
