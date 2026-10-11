<script setup lang="ts">
const open = defineModel<boolean>('open', { default: false })

const props = withDefaults(defineProps<{
  /** Exact text the user must type to enable the confirm button. */
  expected: string
  /** e.g. "table", "project" — used in the title and prompt. */
  noun?: string
  message?: string
  confirmLabel?: string
  loading?: boolean
}>(), {
  noun: 'resource',
  message: '',
  confirmLabel: 'Delete',
  loading: false,
})

const emit = defineEmits<{ confirm: [] }>()

const typed = ref('')
const matches = computed(() => typed.value === props.expected)

watch(open, (v) => { if (v) typed.value = '' })

function submit() {
  if (matches.value) emit('confirm')
}
</script>

<template>
  <UModal v-model:open="open" :ui="{ content: 'max-w-md' }">
    <template #header>
      <div>
        <h3 class="text-base font-semibold">
          Delete {{ noun }} “{{ expected }}”?
        </h3>
        <p v-if="message" class="mt-1 text-sm text-muted">
          {{ message }}
        </p>
      </div>
    </template>

    <template #body>
      <form class="flex flex-col gap-2" @submit.prevent="submit">
        <label class="text-sm text-muted" for="confirm-name">
          Type <code class="font-mono font-semibold text-highlighted">{{ expected }}</code> to confirm. This cannot be undone.
        </label>
        <UInput
          id="confirm-name"
          v-model="typed"
          autofocus
          autocomplete="off"
          :placeholder="expected"
        />
      </form>
    </template>

    <template #footer>
      <div class="flex justify-end gap-2 w-full">
        <UButton label="Cancel" color="neutral" variant="outline" @click="open = false" />
        <UButton
          :label="confirmLabel"
          color="error"
          :disabled="!matches"
          :loading="loading"
          @click="submit"
        />
      </div>
    </template>
  </UModal>
</template>
