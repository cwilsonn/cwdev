<script setup lang="ts">
/** A password field with a show/hide toggle (NIST SP 800-63B: let people see what they type). Paste and password managers work as usual. */
defineProps<{ autocomplete: 'current-password' | 'new-password' }>()
const model = defineModel<string>({ required: true })
const visible = ref(false)
</script>

<template>
  <UInput v-model="model" :type="visible ? 'text' : 'password'" :autocomplete="autocomplete" class="w-full">
    <template #trailing>
      <UButton
        color="neutral"
        variant="ghost"
        size="sm"
        :icon="visible ? 'i-lucide-eye-off' : 'i-lucide-eye'"
        :aria-label="visible ? 'Hide password' : 'Show password'"
        :aria-pressed="visible"
        @click="visible = !visible"
      />
    </template>
  </UInput>
</template>
