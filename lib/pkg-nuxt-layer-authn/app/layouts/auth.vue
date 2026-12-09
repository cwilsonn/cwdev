<template>
  <div class="flex min-h-screen items-center justify-center bg-muted p-4">
    <div class="w-full max-w-sm">
      <!-- The sidebar's own brand (icon and name from `brand`), so the sign-in page can't drift from the app. -->
      <div class="mb-6 flex justify-center" data-testid="auth-brand">
        <AppSidebarHeader :is-collapsed="false" />
      </div>
      <div class="border border-default bg-default p-6">
        <slot />
      </div>
    </div>
  </div>
</template>
