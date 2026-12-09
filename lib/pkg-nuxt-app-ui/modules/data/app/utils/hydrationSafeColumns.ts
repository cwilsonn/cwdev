import type { TableColumn } from '@nuxt/ui'

type Column<T> = TableColumn<T> & { columns?: Column<T>[] }

/** Not `undefined`: TanStack's default column would then show the accessor key as the header. */
const noHeader = () => null

/** TanStack's default cell (`renderValue()?.toString?.() ?? null`), except that an empty string renders nothing. */
function defaultCell({ cell }: { cell: { renderValue: () => unknown } }): string | null {
  const text = (cell.renderValue() as { toString?: () => string } | null | undefined)?.toString?.() ?? null
  return text === '' ? null : text
}

/**
 * Columns that server-render without a hydration mismatch. UTable renders every header and cell through TanStack's
 * FlexRender, a component that returns a string as is. When that string is empty the server writes nothing, and Vue
 * hydrates the component against the closing anchor of the slot fragment around it, loses the anchor and logs
 * "Hydration completed but contains mismatches" with no details. An empty header (`header: ''`, the usual actions
 * column) and an empty cell value both hit it; here they render nothing instead (a comment, which hydrates).
 */
export function hydrationSafeColumns<T>(columns: Column<T>[]): Column<T>[] {
  return columns.map((col) => {
    const next = { ...col } as Column<T>
    if (next.header === '') next.header = noHeader
    if (next.cell === undefined && !next.columns) next.cell = defaultCell as Column<T>['cell']
    if (next.columns) next.columns = hydrationSafeColumns(next.columns)
    return next
  })
}
