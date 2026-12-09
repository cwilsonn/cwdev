<script setup lang="ts">
definePageMeta({ title: 'Access', icon: 'i-lucide-shield-check' })

/**
 * Try the access rules by hand. For each entity and action it shows what the browser's resolver says
 * (`$permissions`, which hides nav items and actions) and, in the server profile, what the server answers
 * to a probe that never changes data: a create or edit with an empty body is 403 when denied and 422 when allowed;
 * a delete of an id that does not exist is 403 / 404; a list is 403 / 200. A mismatch is flagged.
 */
const { dataMode } = useRuntimeConfig().public
const server = dataMode === 'server'
const $permissions = useNuxtApp().$permissions as { can: (requirement?: unknown) => boolean } | undefined

const ENTITIES = ['projects', 'tasks'] as const
const ACTIONS = ['view', 'create', 'edit', 'delete'] as const
type Action = (typeof ACTIONS)[number]

const PROBES: Record<Action, { method: string, path: (entity: string) => string, body?: object }> = {
  view: { method: 'GET', path: d => `/api/${d}?perPage=1` },
  create: { method: 'POST', path: d => `/api/${d}`, body: {} },
  edit: { method: 'PATCH', path: d => `/api/${d}/access-probe`, body: {} },
  delete: { method: 'DELETE', path: d => `/api/${d}/access-probe` },
}

const ui = (entity: string, action: Action) => !!$permissions?.can(`${entity}:${action}`)

type Server = 'allowed' | 'denied' | 'signed-out' | 'pending'
const results = ref<Record<string, Server>>({})
const me = ref<{ role: string | null, isSuperadmin: boolean } | null>(null)

async function probe() {
  results.value = {}
  me.value = await $fetch<{ role: string, isSuperadmin: boolean }>('/api/me/permissions').catch(() => null)
  for (const entity of ENTITIES) {
    for (const action of ACTIONS) {
      const p = PROBES[action]
      const res = await $fetch.raw(p.path(entity), { method: p.method as 'GET', body: p.body, ignoreResponseError: true })
      results.value[`${entity}:${action}`] = res.status === 401 ? 'signed-out' : res.status === 403 ? 'denied' : 'allowed'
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

const cell = (entity: string, action: Action) => {
  const shown = ui(entity, action)
  const answered = results.value[`${entity}:${action}`]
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
                Entity
              </th>
              <th v-for="op in ACTIONS" :key="op" class="px-4 py-2 font-medium">
                {{ op }}
              </th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="entity in ENTITIES" :key="entity" class="border-b border-default last:border-b-0">
              <th class="px-4 py-2 text-left font-medium">
                {{ entity }}
              </th>
              <td v-for="action in ACTIONS" :key="action" class="px-4 py-2" :data-testid="`access-${entity}-${action}`">
                <div class="flex flex-wrap items-center gap-1">
                  <UBadge :label="`UI ${cell(entity, action).shown ? 'yes' : 'no'}`" :color="cell(entity, action).shown ? 'success' : 'neutral'" variant="subtle" />
                  <UBadge v-if="server && cell(entity, action).answered" :label="`API ${cell(entity, action).answered}`" :color="cell(entity, action).answered === 'allowed' ? 'success' : 'neutral'" variant="subtle" />
                  <UBadge v-if="cell(entity, action).mismatch" label="mismatch" color="error" variant="solid" />
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </AppSection>
    </AppPageContent>
  </AppPageBase>
</template>
