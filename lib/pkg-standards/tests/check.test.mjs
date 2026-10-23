import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { describe, it } from 'node:test'
import { checkComponentName, checkComposable, checkPluginName, checkSchemaText, checkTree, checkVueText } from '../src/check.mjs'

const rules = list => list.map(v => v.rule)

describe('component names', () => {
  it('accepts kind-first names, library names and the form pattern', () => {
    for (const f of ['FormTaskEdit.vue', 'FormProjectEditModal.vue', 'TableTask.vue', 'BadgeStatus.vue', 'AppTable.vue', 'AppFormInline.vue', 'AppDialogConfirmOverlay.vue', 'AppCardStat.vue', 'AppDetailPane.vue', 'PaletteData.client.vue']) {
      assert.deepEqual(checkComponentName(`app/components/${f}`), [], f)
    }
  })
  it('rejects a trailing kind or role word', () => {
    assert.deepEqual(rules(checkComponentName('components/TaskEditor.vue')), ['component-kind-first'])
    assert.deepEqual(rules(checkComponentName('components/StatusBadge.vue')), ['component-kind-first'])
    assert.deepEqual(rules(checkComponentName('components/TaskFilterBuilder.vue')), ['component-kind-first'])
    assert.deepEqual(rules(checkComponentName('components/AppInlineForm.vue')), ['component-kind-first'])
  })
  it('requires Form<Domain><Action> for domain forms', () => {
    assert.deepEqual(rules(checkComponentName('components/FormTask.vue')), ['form-domain-action'])
  })
  it('rejects non-PascalCase files', () => {
    assert.deepEqual(rules(checkComponentName('components/task-list.vue')), ['component-pascal-case'])
  })
})

describe('composables and plugins', () => {
  it('requires a use* file exporting the same name', () => {
    assert.deepEqual(checkComposable('composables/useTasks.ts', 'export const useTasks = () => 1'), [])
    assert.deepEqual(checkComposable('composables/useTasks.ts', 'export function useTasks() {}'), [])
    assert.deepEqual(rules(checkComposable('composables/useEntities.ts', 'export const useProjects = () => 1')), ['composable-export'])
    assert.deepEqual(rules(checkComposable('composables/tasks.ts', '')), ['composable-name'])
  })
  it('requires kebab-case plugins with an optional order prefix', () => {
    for (const f of ['00.vue-query.ts', 'permissions.ts', 'command-palette.client.ts']) assert.deepEqual(checkPluginName(`app/plugins/${f}`), [], f)
    assert.deepEqual(rules(checkPluginName('app/plugins/userPermissions.ts')), ['plugin-name'])
  })
})

describe('text rules', () => {
  it('flags UCard, rounded AppTable and non-kebab test ids', () => {
    const text = '<UCard>x</UCard>\n<AppTable\n  row-id="id"\n  rounded\n/>\n<div data-testid="taskEditor" data-testid="ok-id" />'
    assert.deepEqual(rules(checkVueText('a.vue', text)).sort(), ['no-rounded-table', 'no-ucard', 'testid-kebab'])
  })
  it('does not check a dynamic :data-testid binding', () => {
    assert.deepEqual(checkVueText('a.vue', '<div :data-testid="`demo-${role}`" data-testid="ok-id" />'), [])
  })
  it('flags CSS hacks around a component instead of its ui prop', () => {
    for (const hack of ['<style scoped>\n.a :deep(input) { padding: 0 }\n</style>', '<style>\n.a { color: red !important }\n</style>', '<style>.a::v-deep(b) {}</style>']) {
      assert.deepEqual(rules(checkVueText('a.vue', hack)), ['ui-prop-overrides'], hack)
    }
    assert.deepEqual(checkVueText('a.vue', '<UInput :ui="{ trailing: \'pe-px\' }" class="w-full" />'), [])
    assert.deepEqual(checkVueText('a.vue', '<div class="flex-col! items-center!" />'), [])
  })
  it('does not flag AppSection or an unrounded table', () => {
    assert.deepEqual(checkVueText('a.vue', '<AppSection title="x"><AppTable row-id="id" bordered /></AppSection>'), [])
  })
  it('flags snake_case columns only', () => {
    assert.deepEqual(rules(checkSchemaText('server/db/schema/x.ts', "uuid('role_id'), text('name'), timestamp('createdAt')")), ['schema-camel-case'])
  })
})

describe('checkTree', () => {
  it('walks a tree, scopes rules to their folders and skips node_modules', () => {
    const root = mkdtempSync(join(tmpdir(), 'cw-standards-'))
    const put = (rel, text = '') => { const f = join(root, rel); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, text) }
    put('app/components/TaskEditor.vue', '<template><UCard /></template>')
    put('app/components/FormTaskEdit.vue', '<template><form /></template>')
    put('app/pages/index.vue', '<template><UCard /></template>')
    put('app/composables/useThing.ts', 'export const useOther = 1')
    put('server/db/schema/x.ts', "text('first_name')")
    put('node_modules/pkg/components/BadName.vue', '<UCard />')
    const found = checkTree(root)
    assert.deepEqual(found.map(v => `${v.rule}@${v.file}`).sort(), [
      'component-kind-first@app/components/TaskEditor.vue',
      'composable-export@app/composables/useThing.ts',
      'no-ucard@app/components/TaskEditor.vue',
      'no-ucard@app/pages/index.vue',
      'schema-camel-case@server/db/schema/x.ts',
    ].sort())
  })
})
