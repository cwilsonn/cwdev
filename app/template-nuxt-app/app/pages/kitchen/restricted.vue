<script setup lang="ts">
// Needs the `users:view` permission, which only the superadmin has here. Where there is no authorization layer
// (the local profile) the meta is not enforced and the page is simply open.
definePageMeta({ title: 'Restricted', icon: 'i-lucide-lock', auth: true, permission: { domain: 'users', operation: 'view' } })
</script>

<template>
  <AppPageBase flush>
    <AppPageContent width="md">
      <AppSection title="Restricted page" description="Page-level permission: definePageMeta({ permission }).">
        <p class="text-sm" data-testid="restricted-content">
          You can see this because your role has <code>users:view</code> (the superadmin bypasses every check). Other roles
          get a 403 page here, and the nav entry is hidden from them. The API behind a page is still checked on every request.
        </p>
      </AppSection>
    </AppPageContent>
  </AppPageBase>
</template>
