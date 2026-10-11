<script setup lang="ts">
definePageMeta({ title: 'Dialogs', icon: 'i-lucide-message-square-warning' })

const confirmOpen = ref(false)
const typeOpen = ref(false)
const log = ref<string[]>([])
const note = (m: string) => log.value.unshift(m)

const confirm = useConfirm()
const typeToConfirm = useTypeToConfirm()

async function promiseConfirm() {
  note(`confirm() -> ${await confirm({ title: 'Discard changes?', description: 'Unsaved edits are lost.', confirmLabel: 'Discard', cancelLabel: 'Keep editing' })}`)
}
async function promiseType() {
  note(`typeToConfirm() -> ${await typeToConfirm({ expected: 'orders', noun: 'table' })}`)
}
</script>

<template>
  <AppPageBase>
    <div class="space-y-4 p-2">
      <div class="flex flex-wrap gap-2">
        <UButton id="open-confirm" label="Declarative confirm" color="neutral" variant="outline" @click="confirmOpen = true" />
        <UButton id="open-type" label="Declarative type-to-confirm" color="neutral" variant="outline" @click="typeOpen = true" />
        <UButton id="promise-confirm" label="useConfirm()" color="neutral" variant="outline" @click="promiseConfirm" />
        <UButton id="promise-type" label="useTypeToConfirm()" color="neutral" variant="outline" @click="promiseType" />
      </div>
      <ul id="log" class="text-sm text-muted">
        <li v-for="(l, i) in log" :key="i">{{ l }}</li>
      </ul>
    </div>

    <AppConfirmDialog v-model:open="confirmOpen" title="Delete row?" message="This cannot be undone." confirm-label="Delete" @confirm="note('declarative confirm -> true'); confirmOpen = false" @cancel="note('declarative confirm -> false')" />
    <AppTypeToConfirmDialog v-model:open="typeOpen" expected="orders" noun="table" @confirm="note('declarative type-to-confirm -> true'); typeOpen = false" />
  </AppPageBase>
</template>
