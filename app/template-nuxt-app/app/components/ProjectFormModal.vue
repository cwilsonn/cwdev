<script setup lang="ts">
import { PROJECT_STATUSES, projectSchema, type Project, type ProjectInput } from '#shared/types/domain'

const open = defineModel<boolean>('open', { required: true })
const props = defineProps<{ project?: Project | null }>()
const emit = defineEmits<{ saved: [Project] }>()

const COLORS = ['orange', 'sky', 'emerald', 'violet', 'rose', 'amber']
const blank = (): ProjectInput => ({ name: '', status: 'planned', owner: '', due: null, color: 'sky' })
const state = reactive<ProjectInput>(blank())

// Reset the form each time it opens, from the project being edited or blank.
watch(open, (isOpen) => {
  if (!isOpen) return
  const { id: _id, createdAt: _created, ...rest } = props.project ?? { ...blank(), id: '', createdAt: '' }
  Object.assign(state, rest)
})

// Native date inputs speak '' for "no date"; the model speaks null.
const dueModel = computed({ get: () => state.due ?? '', set: (v: string) => { state.due = v || null } })

const projects = useProjects()
const toast = useToast()

async function onSubmit() {
  const editing = !!props.project
  try {
    const saved = await projects.saveAsync(editing ? { ...state, due: state.due || null, id: props.project!.id } : { ...state, due: state.due || null })
    toast.add({ title: editing ? 'Project saved' : 'Project created', color: 'success' })
    open.value = false
    emit('saved', saved as Project)
  } catch {
    toast.add({ title: 'Could not save the project', color: 'error' })
  }
}
</script>

<template>
  <AppModalForm
    v-model:open="open"
    :title="project ? `Edit ${project.name}` : 'New project'"
    :schema="projectSchema"
    :state="state"
    :loading="projects.isSaving.value"
    :submit-label="project ? 'Save' : 'Create'"
    @submit="onSubmit"
  >
    <UFormField label="Name" name="name" required>
      <UInput v-model="state.name" class="w-full" autofocus data-1p-ignore autocomplete="off" />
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
  </AppModalForm>
</template>
