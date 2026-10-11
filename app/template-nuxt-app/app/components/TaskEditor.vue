<script setup lang="ts">
import { PEOPLE, PRIORITIES, PRIORITY_LABELS, TASK_STATUSES, taskSchema, type Task, type TaskInput } from '#shared/types/domain'

/** Edit one task (or a new one when `task` is null). Fields are read-only while `locked`. */
const props = defineProps<{ task: Task | null, projectId: string, locked?: boolean }>()
const emit = defineEmits<{ saved: [Task], deleted: [string], close: [] }>()

const blank = (): TaskInput => ({ title: '', projectId: props.projectId, status: 'todo', priority: 2, assignee: null, due: null, notes: '' })
const state = reactive<TaskInput>(blank())
watch(() => props.task?.id ?? '', () => {
  const { id: _id, createdAt: _c, ...rest } = props.task ?? { ...blank(), id: '', createdAt: '' }
  Object.assign(state, { ...rest, projectId: props.projectId })
}, { immediate: true })

const priorityItems = PRIORITIES.map(p => ({ label: PRIORITY_LABELS[p]!, value: p }))
// Reka's SelectItem rejects '' as a value (it means "cleared"), so "Unassigned" needs a real sentinel.
const NONE = '__none__'
const assigneeItems = [{ label: 'Unassigned', value: NONE }, ...PEOPLE.map(p => ({ label: `${p.name} · ${p.team}`, value: p.name }))]
const assigneeName = computed({
  get: () => state.assignee?.name ?? NONE,
  set: (name: string) => { state.assignee = PEOPLE.find(p => p.name === name) ?? null },
})

// Native date inputs speak '' for "no date"; the model speaks null.
const dueModel = computed({ get: () => state.due ?? '', set: (v: string) => { state.due = v || null } })

const tasks = useTasks()
const confirm = useConfirm()
const toast = useToast()

async function onSubmit() {
  const editing = !!props.task
  try {
    const saved = await tasks.saveAsync(editing ? { ...state, due: state.due || null, id: props.task!.id } : { ...state, due: state.due || null })
    toast.add({ title: editing ? 'Task saved' : 'Task created', color: 'success' })
    emit('saved', saved as Task)
  } catch {
    toast.add({ title: 'Could not save the task', color: 'error' })
  }
}

async function onDelete() {
  if (!props.task) return
  if (!(await confirm({ title: 'Delete task?', description: props.task.title, confirmLabel: 'Delete' }))) return
  try {
    await tasks.deleteAsync(props.task.id)
    toast.add({ title: 'Task deleted', color: 'success' })
    emit('deleted', props.task.id)
  } catch {
    toast.add({ title: 'Could not delete the task', color: 'error' })
  }
}
</script>

<template>
  <UForm :schema="taskSchema" :state="state" class="flex h-full flex-col gap-4 overflow-auto p-4" data-testid="task-editor" @submit="onSubmit">
    <div class="flex items-center justify-between gap-2">
      <h2 class="truncate text-base font-semibold">{{ task ? 'Edit task' : 'New task' }}</h2>
      <div class="flex items-center gap-1">
        <UBadge v-if="locked" label="Locked" color="neutral" variant="subtle" icon="i-lucide-lock" />
        <UButton icon="i-lucide-x" color="neutral" variant="ghost" size="xs" aria-label="Close editor" @click="emit('close')" />
      </div>
    </div>

    <UFormField label="Title" name="title" required>
      <UInput v-model="state.title" class="w-full" :disabled="locked" data-1p-ignore autocomplete="off" />
    </UFormField>
    <div class="grid grid-cols-2 gap-3">
      <UFormField label="Status" name="status">
        <USelect v-model="state.status" :items="[...TASK_STATUSES]" class="w-full" :disabled="locked" />
      </UFormField>
      <UFormField label="Priority" name="priority">
        <USelect v-model="state.priority" :items="priorityItems" class="w-full" :disabled="locked" />
      </UFormField>
    </div>
    <div class="grid grid-cols-2 gap-3">
      <UFormField label="Assignee" name="assignee">
        <USelect v-model="assigneeName" :items="assigneeItems" class="w-full" :disabled="locked" />
      </UFormField>
      <UFormField label="Due" name="due" hint="optional">
        <UInput :model-value="state.due ?? ''" type="date" class="w-full" :disabled="locked" @update:model-value="(v: string) => { state.due = v || null }" />
      </UFormField>
    </div>
    <UFormField label="Notes" name="notes">
      <UTextarea v-model="state.notes" :rows="5" class="w-full" :disabled="locked" />
    </UFormField>

    <div class="mt-auto flex justify-between gap-2">
      <UButton v-if="task" label="Delete" icon="i-lucide-trash-2" color="error" variant="ghost" :disabled="locked" @click="onDelete" />
      <span v-else />
      <UButton type="submit" :label="task ? 'Save' : 'Create'" :loading="tasks.isSaving.value" :disabled="locked" />
    </div>
  </UForm>
</template>
