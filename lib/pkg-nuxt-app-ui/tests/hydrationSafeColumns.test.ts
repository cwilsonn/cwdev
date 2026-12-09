import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { hydrationSafeColumns } from '../modules/data/app/utils/hydrationSafeColumns.ts'

type Row = { name: string, note: string | null }
const cellOf = (value: unknown) => ({ cell: { renderValue: () => value } })
const render = (fn: unknown, ctx: unknown) => (fn as (c: unknown) => unknown)(ctx)

describe('hydrationSafeColumns', () => {
  it('replaces an empty header with one that renders nothing, not undefined (TanStack would show the key)', () => {
    const [col] = hydrationSafeColumns<Row>([{ id: 'actions', header: '' }])
    assert.equal(typeof col!.header, 'function')
    assert.equal(render(col!.header, {}), null)
  })

  it('keeps every other header as given', () => {
    const fn = () => 'Name'
    const cols = hydrationSafeColumns<Row>([{ accessorKey: 'name', header: 'Name' }, { accessorKey: 'note', header: fn }, { id: 'x' }])
    assert.equal(cols[0]!.header, 'Name')
    assert.equal(cols[1]!.header, fn)
    assert.equal(cols[2]!.header, undefined)
  })

  it('gives a column without a cell TanStack\'s default rendering, except that an empty value renders nothing', () => {
    const [col] = hydrationSafeColumns<Row>([{ accessorKey: 'note', header: 'Note' }])
    assert.equal(render(col!.cell, cellOf('')), null)
    assert.equal(render(col!.cell, cellOf(null)), null)
    assert.equal(render(col!.cell, cellOf(undefined)), null)
    assert.equal(render(col!.cell, cellOf('text')), 'text')
    assert.equal(render(col!.cell, cellOf(0)), '0')
    assert.equal(render(col!.cell, cellOf(false)), 'false')
    assert.equal(render(col!.cell, cellOf([])), null)
  })

  it('leaves a column\'s own cell alone', () => {
    const cell = () => 'custom'
    const [col] = hydrationSafeColumns<Row>([{ accessorKey: 'name', cell }])
    assert.equal(col!.cell, cell)
  })

  it('applies to grouped columns, and gives the group itself no cell', () => {
    const [group] = hydrationSafeColumns<Row>([{ id: 'group', header: '', columns: [{ accessorKey: 'name', header: '' }] }])
    assert.equal(group!.cell, undefined)
    const [child] = group!.columns!
    assert.equal(render(child!.header, {}), null)
    assert.equal(render(child!.cell, cellOf('')), null)
  })

  it('does not change the columns it was given', () => {
    const input = [{ id: 'actions', header: '' }]
    hydrationSafeColumns<Row>(input)
    assert.deepEqual(input, [{ id: 'actions', header: '' }])
  })
})
