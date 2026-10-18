<script setup lang="ts" generic="S extends object">
import type { FormProps, FormSubmitEvent } from '@nuxt/ui'

/**
 * Modal wrapping a UForm for create/edit. Fields go in the default slot; `@submit` receives the
 * validated payload. `schema` is any Standard Schema (zod, valibot...). Control visibility with `v-model:open`.
 */
const open = defineModel<boolean>('open', { required: true })

defineProps<{
  title?: string
  description?: string
  schema?: FormProps<S>['schema']
  state: S
  submitLabel?: string
  cancelLabel?: string
  loading?: boolean
}>()

const emit = defineEmits<{ submit: [FormSubmitEvent<S>] }>()
</script>

<template>
  <UModal v-model:open="open" :title="title" :description="description">
    <template #body>
      <UForm :schema="schema" :state="state" class="space-y-4" @submit="(e: FormSubmitEvent<S>) => emit('submit', e)">
        <slot />

        <div class="flex justify-end gap-2 pt-2">
          <UButton :label="cancelLabel ?? 'Cancel'" color="neutral" variant="ghost" @click="open = false" />
          <UButton type="submit" :label="submitLabel ?? 'Save'" :loading="loading" />
        </div>
      </UForm>
    </template>
  </UModal>
</template>
