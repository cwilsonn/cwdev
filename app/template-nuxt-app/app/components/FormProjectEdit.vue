<script setup lang="ts">
import { PROJECT_COLORS, PROJECT_STATUSES, projectSchema, type Project, type ProjectInput } from '#shared/types/domain'

/**
 * Edit one project (or a new one when `project` is null). In the detail pane it fills the pane and offers Delete.
 * `inline` is for a page whose job is this form (project settings): no mode toggle, Save and Reset stay disabled
 * until something changed, and there is no Delete (the page has its own danger zone).
 */
const props = defineProps<{ project: Project | null, inline?: boolean }>()
const emit = defineEmits<{ saved: [Project], deleted: [string] }>()

const blank = (): ProjectInput => ({ name: '', status: 'planned', owner: '', due: null, color: 'sky' })
const state = reactive<ProjectInput>(blank())
const saved = (): ProjectInput => {
  const { id: _id, createdAt: _created, ...rest } = props.project ?? { ...blank(), id: '', createdAt: '' }
  return rest
}
const reset = () => Object.assign(state, saved())
watch(() => props.project?.id ?? '', reset, { immediate: true })
// Changed since the last save? Compared field by field; an empty date and no date are the same.
const dirty = computed(() => {
  const base = saved()
  return (Object.keys(base) as (keyof ProjectInput)[]).some(k => (state[k] ?? null) !== (base[k] ?? null) && !(k === 'due' && !state.due && !base.due))
})

const projects = useProjects()
const toast = useToast()

async function onSubmit() {
  const editing = !!props.project
  try {
    const saved = await projects.saveAsync(editing ? { ...state, due: state.due || null, id: props.project!.id } : { ...state, due: state.due || null })
    toast.add({ title: editing ? 'Project saved' : 'Project created', color: 'success' })
    emit('saved', saved as Project)
  } catch {
    toast.add({ title: 'Could not save the project', color: 'error' })
  }
}

const { askDelete } = useProjectActions()
async function onDelete() {
  if (props.project && await askDelete(props.project)) emit('deleted', props.project.id)
}
</script>

<template>
  <UForm :schema="projectSchema" :state="state" class="flex flex-col gap-4 p-4" :class="inline ? '' : 'h-full overflow-auto'" data-testid="form-project-edit" @submit="onSubmit">
    <UFormField label="Name" name="name" required>
      <UInput v-model="state.name" class="w-full" data-1p-ignore autocomplete="off" />
    </UFormField>
    <div class="grid grid-cols-2 gap-3">
      <UFormField label="Status" name="status">
        <USelect v-model="state.status" :items="[...PROJECT_STATUSES]" class="w-full" />
      </UFormField>
      <UFormField label="Colour" name="color">
        <USelect v-model="state.color" :items="[...PROJECT_COLORS]" class="w-full" />
      </UFormField>
    </div>
    <div class="grid grid-cols-2 gap-3">
      <UFormField label="Owner" name="owner" required>
        <UInput v-model="state.owner" class="w-full" data-1p-ignore autocomplete="off" />
      </UFormField>
      <UFormField label="Due" name="due" hint="optional">
        <UInput :model-value="state.due ?? ''" type="date" class="w-full" @update:model-value="(v: string) => { state.due = v || null }" />
      </UFormField>
    </div>

    <!-- Inline: a footer row like AppSection's, Save only when there is something to save. -->
    <div v-if="inline" class="-mx-4 -mb-4 flex justify-end gap-2 border-t border-default px-4 py-3">
      <UButton label="Reset" color="neutral" variant="ghost" :disabled="!dirty" @click="reset" />
      <UButton type="submit" label="Save" :disabled="!dirty" :loading="projects.isSaving.value" />
    </div>
    <div v-else class="mt-auto flex justify-between gap-2">
      <UButton v-if="project" label="Delete" icon="i-lucide-trash-2" color="error" variant="ghost" @click="onDelete" />
      <span v-else />
      <UButton type="submit" :label="project ? 'Save' : 'Create'" :loading="projects.isSaving.value" />
    </div>
  </UForm>
</template>
