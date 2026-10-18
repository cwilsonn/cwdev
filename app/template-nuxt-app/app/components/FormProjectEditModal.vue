<script setup lang="ts">
import type { Project } from '#shared/types/domain'

/** `FormProjectEdit` in a modal, for places without a list pane (the project's own settings page). */
const open = defineModel<boolean>('open', { required: true })
defineProps<{ project: Project | null }>()
const emit = defineEmits<{ saved: [Project], deleted: [string] }>()
</script>

<template>
  <UModal v-model:open="open" title="Edit project" description="Name, status, owner and due date">
    <template #body>
      <FormProjectEdit :project="project" @saved="(p: Project) => { open = false; emit('saved', p) }" @deleted="(id: string) => { open = false; emit('deleted', id) }" />
    </template>
  </UModal>
</template>
