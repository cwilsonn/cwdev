<script setup lang="ts">
definePageMeta({ title: 'Access', icon: 'i-lucide-shield-check' })

/**
 * Try the access rules by hand. For each domain and operation it shows what the browser's resolver says
 * (`$shellPermissions`, which hides nav items and actions) and, in the server profile, what the server answers
 * to a probe that never changes data: a create or edit with an empty body is 403 when denied and 422 when allowed;
 * a delete of an id that does not exist is 403 / 404; a list is 403 / 200. A mismatch is flagged.
 */
const { dataMode } = useRuntimeConfig().public
const server = dataMode === 'server'
const $shellPermissions = useNuxtApp().$shellPermissions as { allows: (permission?: unknown) => boolean } | undefined

const DOMAINS = ['projects', 'tasks'] as const
const OPERATIONS = ['view', 'create', 'edit', 'delete'] as const
type Operation = (typeof OPERATIONS)[number]

const PROBES: Record<Operation, { method: string, path: (domain: string) => string, body?: object }> = {
  view: { method: 'GET', path: d => `/api/${d}?perPage=1` },
  create: { method: 'POST', path: d => `/api/${d}`, body: {} },
  edit: { method: 'PATCH', path: d => `/api/${d}/access-probe`, body: {} },
  delete: { method: 'DELETE', path: d => `/api/${d}/access-probe` },
}

const ui = (domain: string, operation: Operation) => !!$shellPermissions?.allows({ domain, operation })

type Server = 'allowed' | 'denied' | 'signed-out' | 'pending'
const results = ref<Record<string, Server>>({})
const me = ref<{ role: string | null, isSuperadmin: boolean } | null>(null)

async function probe() {
  results.value = {}
  me.value = await $fetch<{ role: string, isSuperadmin: boolean }>('/api/me/permissions').catch(() => null)
  for (const domain of DOMAINS) {
    for (const operation of OPERATIONS) {
      const p = PROBES[operation]
      const res = await $fetch.raw(p.path(domain), { method: p.method as 'GET', body: p.body, ignoreResponseError: true })
      results.value[`${domain}:${operation}`] = res.status === 401 ? 'signed-out' : res.status === 403 ? 'denied' : 'allowed'
    }
  }
}
// Probe on arrival, and again whenever the signed-in user changes in place (another tab, a role change).
let stopWatching: (() => void) | undefined
onMounted(() => {
  if (!server) return
  probe()
  stopWatching = useNuxtApp().hook('auth:changed', probe)
})
onBeforeUnmount(() => stopWatching?.())

const cell = (domain: string, operation: Operation) => {
  const shown = ui(domain, operation)
  const answered = results.value[`${domain}:${operation}`]
  return { shown, answered, mismatch: server && !!answered && answered !== 'pending' && (answered === 'allowed') !== shown }
}
</script>

<template>
  <AppPageBase flush>
    <AppPageContent width="md">
      <AppSection
        title="Who am I"
        :description="server ? 'The signed-in account\'s permissions. Switch accounts (user menu, Sign out, then a demo account) to compare; this page updates itself when the user changes, also from another tab.' : 'Local profile: there is no sign-in; the demo resolver allows everything.'"
      >
        <template v-if="server" #actions>
          <UButton label="Refresh" icon="i-lucide-refresh-cw" color="neutral" variant="ghost" size="sm" data-testid="access-refresh" @click="probe" />
        </template>
        <p v-if="server" class="text-sm" data-testid="access-role">
          <template v-if="me">
            Role <strong>{{ me.role }}</strong><span v-if="me.isSuperadmin" class="text-muted"> (superadmin: every check passes)</span>
          </template>
          <span v-else class="text-muted">Not signed in.</span>
        </p>
        <p v-else class="text-sm text-muted">
          Run <code>pnpm dev:server</code> to exercise real roles.
        </p>
      </AppSection>

      <AppSection title="Permissions" description="UI: what hides or shows nav items and actions. Server: what the API answers." flush>
        <table class="w-full text-sm" data-testid="access-table">
          <thead>
            <tr class="border-b border-default text-left text-muted">
              <th class="px-4 py-2 font-medium">
                Domain
              </th>
              <th v-for="op in OPERATIONS" :key="op" class="px-4 py-2 font-medium">
                {{ op }}
              </th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="domain in DOMAINS" :key="domain" class="border-b border-default last:border-b-0">
              <th class="px-4 py-2 text-left font-medium">
                {{ domain }}
              </th>
              <td v-for="op in OPERATIONS" :key="op" class="px-4 py-2" :data-testid="`access-${domain}-${op}`">
                <div class="flex flex-wrap items-center gap-1">
                  <UBadge :label="`UI ${cell(domain, op).shown ? 'yes' : 'no'}`" :color="cell(domain, op).shown ? 'success' : 'neutral'" variant="subtle" />
                  <UBadge v-if="server && cell(domain, op).answered" :label="`API ${cell(domain, op).answered}`" :color="cell(domain, op).answered === 'allowed' ? 'success' : 'neutral'" variant="subtle" />
                  <UBadge v-if="cell(domain, op).mismatch" label="mismatch" color="error" variant="solid" />
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </AppSection>
    </AppPageContent>
  </AppPageBase>
</template>
