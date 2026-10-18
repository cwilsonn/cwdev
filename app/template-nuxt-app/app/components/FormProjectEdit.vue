<script setup lang="ts">
import { PROJECT_STATUSES, projectSchema, type Project, type ProjectInput } from '#shared/types/domain'

/** Edit one project (or a new one when `project` is null): the body of the detail pane and of the settings modal. */
const props = defineProps<{ project: Project | null }>()
const emit = defineEmits<{ saved: [Project], deleted: [string] }>()

const COLORS = ['orange', 'sky', 'emerald', 'violet', 'rose', 'amber']
const blank = (): ProjectInput => ({ name: '', status: 'planned', owner: '', due: null, color: 'sky' })
const state = reactive<ProjectInput>(blank())
watch(() => props.project?.id ?? '', () => {
  const { id: _id, createdAt: _created, ...rest } = props.project ?? { ...blank(), id: '', createdAt: '' }
  Object.assign(state, rest)
}, { immediate: true })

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
  <UForm :schema="projectSchema" :state="state" class="flex h-full flex-col gap-4 overflow-auto p-4" data-testid="form-project-edit" @submit="onSubmit">
    <UFormField label="Name" name="name" required>
      <UInput v-model="state.name" class="w-full" data-1p-ignore autocomplete="off" />
    </UFormField>
    <div class="grid grid-cols-2 gap-3">
      <UFormField label="Status" name="status">
        <USelect v-model="state.status" :items="[...PROJECT_STATUSES]" class="w-full" />
      </UFormField>
      <UFormField label="Colour" name="color">
        <USelect v-model="state.color" :items="COLORS" class="w-full" />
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

    <div class="mt-auto flex justify-between gap-2">
      <UButton v-if="project" label="Delete" icon="i-lucide-trash-2" color="error" variant="ghost" @click="onDelete" />
      <span v-else />
      <UButton type="submit" :label="project ? 'Save' : 'Create'" :loading="projects.isSaving.value" />
    </div>
  </UForm>
</template>
