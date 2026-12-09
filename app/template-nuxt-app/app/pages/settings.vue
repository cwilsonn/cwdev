<script setup lang="ts">
import { useQueryClient } from '@tanstack/vue-query'
import { requestPersistentStorage } from '@cwdev/pkg-ts-local'

definePageMeta({ title: 'Settings', icon: 'i-lucide-settings' })

const { $resetDemoData } = useNuxtApp()
const mode = useRuntimeConfig().public.dataMode as string
const projects = useProjects()
const tasks = useTasks()
const projectCount = projects.getList({ perPage: 1 })
const taskCount = tasks.getList({ perPage: 1 })
const queryClient = useQueryClient()
const confirm = useConfirm()
const toast = useToast()
const colorMode = useColorMode()

// ---- browser storage ---------------------------------------------------------------------------
const persisted = ref<boolean | null>(null)
const usage = ref<{ used: number, quota: number } | null>(null)
async function refreshStorage() {
  persisted.value = (await navigator.storage?.persisted?.()) ?? null
  const e = await navigator.storage?.estimate?.()
  usage.value = e ? { used: e.usage ?? 0, quota: e.quota ?? 0 } : null
}
onMounted(refreshStorage)
async function persist() {
  const granted = await requestPersistentStorage()
  await refreshStorage()
  toast.add({ title: granted ? 'Storage is persistent' : 'The browser kept storage best-effort', description: granted ? undefined : 'Browsers decide this from engagement (installing the app helps).', color: granted ? 'success' : 'neutral' })
}
const mb = (n: number) => `${(n / 1024 / 1024).toFixed(1)} MB`

async function reset() {
  if (!(await confirm({ title: 'Reset demo data?', description: 'All projects and tasks are replaced with the sample data.', confirmLabel: 'Reset' }))) return
  await $resetDemoData()
  await queryClient.invalidateQueries()
  toast.add({ title: 'Demo data reset', color: 'success' })
}
</script>

<template>
  <AppPageBase flush>
    <AppPageContent width="md">
      <AppSection title="Data" flush>
        <AppPropertyList>
          <AppProperty label="Mode">
            <span data-testid="data-mode"><UBadge :label="mode" variant="subtle" /> <span class="text-muted">{{ mode === 'local' ? 'stored in this browser (IndexedDB), no server' : 'served by the API' }}</span></span>
          </AppProperty>
          <AppProperty label="Projects"><span data-testid="count-projects">{{ projectCount.data.value?.totalCount ?? '…' }}</span></AppProperty>
          <AppProperty label="Tasks"><span data-testid="count-tasks">{{ taskCount.data.value?.totalCount ?? '…' }}</span></AppProperty>
        </AppPropertyList>
        <template #footer>
          <UButton label="Reset demo data…" icon="i-lucide-rotate-ccw" color="error" variant="soft" data-testid="reset-data" @click="reset" />
        </template>
      </AppSection>

      <AppSection v-if="mode === 'local'" title="Browser storage" description="Best-effort storage can be cleared by the browser under disk pressure. Persistent storage is kept until you clear site data." flush>
        <AppPropertyList class="border-t border-default">
          <AppProperty label="Persistence">
            <span data-testid="persisted"><UBadge :label="persisted === null ? 'unknown' : persisted ? 'persistent' : 'best-effort'" :color="persisted ? 'success' : 'neutral'" variant="subtle" /></span>
          </AppProperty>
          <AppProperty label="Used"><span data-testid="usage">{{ usage ? `${mb(usage.used)} of ${mb(usage.quota)}` : 'n/a' }}</span></AppProperty>
        </AppPropertyList>
        <template #footer>
          <UButton label="Ask the browser to keep it" icon="i-lucide-hard-drive" color="neutral" variant="outline" :disabled="persisted === true" data-testid="persist" @click="persist" />
        </template>
      </AppSection>

      <AppSection title="Appearance">
        <UFormField label="Color mode">
          <USelect v-model="colorMode.preference" :items="['system', 'light', 'dark']" class="w-40" />
        </UFormField>
      </AppSection>
    </AppPageContent>
  </AppPageBase>
</template>
