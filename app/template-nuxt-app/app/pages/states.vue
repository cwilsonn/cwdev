<script setup lang="ts">
definePageMeta({ title: 'Page states', icon: 'i-lucide-panels-top-left' })

const state = useRoute().query.state
const tabs = [
  { label: 'Summary', to: '/' },
  { label: 'States', to: '/states', badge: 3 },
  { label: 'Flush', to: '/flush' },
]
</script>

<template>
  <AppPageBase
    :tabs="tabs"
    :breadcrumb="[{ label: 'Overview', to: '/' }, { label: 'States' }]"
    :loading="state === 'loading'"
    loading-message="Fetching things…"
    :error="state === 'error' ? 'Simulated failure' : null"
    :empty="state === 'empty'"
    :empty-state="{ title: 'No items', description: 'Nothing to show for this filter.' }"
  >
    <div class="flex flex-wrap gap-2 p-2">
      <UButton label="Normal" to="/states" variant="outline" color="neutral" />
      <UButton label="Loading" to="/states?state=loading" variant="outline" color="neutral" />
      <UButton label="Error" to="/states?state=error" variant="outline" color="neutral" />
      <UButton label="Empty" to="/states?state=empty" variant="outline" color="neutral" />
    </div>
  </AppPageBase>
</template>
