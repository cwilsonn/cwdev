<script setup lang="ts">
import type { FormSubmitEvent } from '@nuxt/ui'

definePageMeta({ layout: 'dashboard', title: 'Profile', auth: true })

const authClient = useAuthClient()
const { user, refresh } = useAuth()
const toast = useToast()
const schemas = useAuthSchemas()
const { passwordPolicy } = useAuthConfig()
const passwordHelp = `At least ${passwordPolicy.minLength} characters. A long phrase beats symbols; a password manager is welcome.`

// ── Profile: Save and Reset stay disabled until the name differs from the saved one ──────────────────────────
const profile = reactive({ name: '' })
const resetProfile = () => { profile.name = user.value?.name ?? '' }
watch(() => user.value?.name, resetProfile, { immediate: true })
const profileDirty = computed(() => profile.name !== (user.value?.name ?? ''))
const savingProfile = ref(false)

async function saveProfile(event: FormSubmitEvent<{ name: string }>) {
  savingProfile.value = true
  const { error } = await authClient.updateUser({ name: event.data.name })
  savingProfile.value = false
  if (error) {
    toast.add({ title: 'Could not save the profile', color: 'error' })
    return
  }
  await refresh()
  toast.add({ title: 'Profile saved', color: 'success' })
}

// ── Password ───────────────────────────────────────────────────────────────────────────────────────────────
const blankPassword = () => ({ currentPassword: '', newPassword: '', confirmPassword: '' })
const password = reactive(blankPassword())
const passwordDirty = computed(() => Object.values(password).some(Boolean))
const savingPassword = ref(false)

async function savePassword(event: FormSubmitEvent<{ currentPassword: string, newPassword: string, confirmPassword: string }>) {
  savingPassword.value = true
  const { error } = await authClient.changePassword({
    currentPassword: event.data.currentPassword,
    newPassword: event.data.newPassword,
  })
  savingPassword.value = false
  if (error) {
    toast.add({ title: error.message || 'Could not change the password', color: 'error' })
    return
  }
  Object.assign(password, blankPassword())
  toast.add({ title: 'Password changed', color: 'success' })
}
</script>

<template>
  <AppPageBase title="Profile" icon="i-lucide-user" flush>
    <AppPageContent width="md">
      <AppSection title="Profile" :description="user ? `${user.email}, role ${user.role || 'user'}` : undefined" data-testid="profile-section">
        <UForm :schema="schemas.profile" :state="profile" class="space-y-4" @submit="saveProfile">
          <UFormField label="Name" name="name" required>
            <UInput v-model="profile.name" autocomplete="name" class="w-full" />
          </UFormField>
          <div class="-mx-4 -mb-4 flex justify-end gap-2 border-t border-default px-4 py-3">
            <UButton label="Reset" color="neutral" variant="ghost" :disabled="!profileDirty" @click="resetProfile" />
            <UButton type="submit" label="Save" :disabled="!profileDirty" :loading="savingProfile" />
          </div>
        </UForm>
      </AppSection>

      <AppSection title="Password" data-testid="password-section">
        <UForm :schema="schemas.changePassword" :state="password" class="space-y-4" @submit="savePassword">
          <UFormField label="Current password" name="currentPassword" required>
            <AuthPasswordInput v-model="password.currentPassword" autocomplete="current-password" />
          </UFormField>
          <UFormField label="New password" name="newPassword" required :help="passwordHelp">
            <AuthPasswordInput v-model="password.newPassword" autocomplete="new-password" />
          </UFormField>
          <UFormField label="Confirm new password" name="confirmPassword" required>
            <AuthPasswordInput v-model="password.confirmPassword" autocomplete="new-password" />
          </UFormField>
          <div class="-mx-4 -mb-4 flex justify-end gap-2 border-t border-default px-4 py-3">
            <UButton label="Reset" color="neutral" variant="ghost" :disabled="!passwordDirty" @click="Object.assign(password, blankPassword())" />
            <UButton type="submit" label="Change password" :disabled="!passwordDirty" :loading="savingPassword" />
          </div>
        </UForm>
      </AppSection>
    </AppPageContent>
  </AppPageBase>
</template>
