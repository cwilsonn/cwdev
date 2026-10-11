<script setup lang="ts">
definePageMeta({ title: 'Page states', icon: 'i-lucide-panels-top-left' })

const state = useRoute().query.state
const tabs = [
  { label: 'Summary', to: '/kitchen' },
  { label: 'States', to: '/kitchen/states', badge: 3 },
  { label: 'Flush', to: '/kitchen/flush' },
]
</script>

<template>
  <AppPageBase
    :tabs="tabs"
    :breadcrumb="[{ label: 'Overview', to: '/kitchen' }, { label: 'States' }]"
    :loading="state === 'loading'"
    loading-message="Fetching things…"
    :error="state === 'error' ? 'Simulated failure' : null"
    :empty="state === 'empty'"
    :empty-state="{ title: 'No items', description: 'Nothing to show for this filter.' }"
  >
    <div class="flex flex-wrap gap-2 p-2">
      <UButton label="Normal" to="/kitchen/states" variant="outline" color="neutral" />
      <UButton label="Loading" to="/kitchen/states?state=loading" variant="outline" color="neutral" />
      <UButton label="Error" to="/kitchen/states?state=error" variant="outline" color="neutral" />
      <UButton label="Empty" to="/kitchen/states?state=empty" variant="outline" color="neutral" />
    </div>
  </AppPageBase>
</template>
