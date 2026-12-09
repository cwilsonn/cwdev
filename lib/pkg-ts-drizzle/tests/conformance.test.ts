import { after, before, describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { PGlite } from '@electric-sql/pglite'
import { sql } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/pglite'
import { boolean, integer, pgTable, text, timestamp } from 'drizzle-orm/pg-core'
import { applyListOptions, type ListOptions } from '@cwdev/pkg-ts-core'
import { listRows, queryCoercer, type FieldMap } from '../src/index.ts'
import { listOptionsFromQuery } from '@cwdev/pkg-ts-core'

/**
 * The SQL translator must return exactly what the in-memory reference (applyListOptions) returns.
 * Same rows in PGlite and in an array, many option sets, compare page contents and totals.
 */
const items = pgTable('items', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  role: text('role'),
  age: integer('age'),
  created: timestamp('created'),
  assigneeName: text('assignee_name'),
  assigneeTeam: text('assignee_team'),
  notes: text('notes').notNull(),
  active: boolean('active'),
})
const tags = pgTable('tags', { itemId: text('item_id').notNull(), name: text('name').notNull() })

interface Row {
  id: string, name: string, role: string | null, age: number | null, created: Date | null
  assignee: { name: string | null, team: string | null } | null
  notes: string, active: boolean | null, tags: { name: string }[]
}

const WORDS = ['alpha', 'Bravo', 'charlie', 'Delta', 'echo', 'Foxtrot', 'golf', 'Hotel', 'india', 'Juliet', 'kilo', 'Lima']
const ROLES = ['admin', 'user', 'Editor', null]
const TEAMS = ['platform', 'infra', 'design', null]
const PEOPLE = ['Ada', 'grace', 'Linus', null]
const NOTES = ['', 'Needs a decision', 'ship it', '100% done', 'under_score', 'back\\slash', 'Decision pending']

const rows: Row[] = Array.from({ length: 60 }, (_, i) => {
  const team = TEAMS[(i * 3) % 4]!
  return {
    id: `r${String(i).padStart(2, '0')}`,
    name: `${WORDS[i % 12]!} ${Math.floor(i / 12) + 1}`,
    role: ROLES[(i * 5) % 4]!,
    age: i % 7 === 0 ? null : 18 + ((i * 11) % 50),
    created: i % 9 === 0 ? null : new Date(Date.UTC(2024, i % 12, 1 + (i % 28))),
    assignee: i % 8 === 0 ? null : { name: PEOPLE[(i * 7) % 4]!, team },
    notes: NOTES[i % NOTES.length]!,
    active: i % 5 === 0 ? null : i % 2 === 0,
    tags: Array.from({ length: i % 4 }, (_, k) => ({ name: ['x', 'y', 'z'][(i + k) % 3]! })),
  }
})

const fields: FieldMap = {
  id: items.id, name: items.name, role: items.role, age: items.age, created: items.created,
  'assignee.name': items.assigneeName, 'assignee.team': items.assigneeTeam, notes: items.notes, active: items.active,
  'tags.name': { column: tags.name, wrap: c => sql`exists (select 1 from ${tags} where ${tags.itemId} = ${items.id} and ${c})` },
}
const config = { fields, search: [items.name, items.notes], tiebreak: items.id }

let client: PGlite
let db: ReturnType<typeof drizzle>

before(async () => {
  client = new PGlite()
  db = drizzle(client)
  await client.exec(`
    create table items (id text primary key, name text not null, role text, age integer, created timestamp, assignee_name text, assignee_team text, notes text not null, active boolean);
    create table tags (item_id text not null, name text not null);`)
  await db.insert(items).values(rows.map(r => ({
    id: r.id, name: r.name, role: r.role, age: r.age, created: r.created, assigneeName: r.assignee?.name ?? null,
    assigneeTeam: r.assignee?.team ?? null, notes: r.notes, active: r.active,
  })))
  const tagRows = rows.flatMap(r => r.tags.map(t => ({ itemId: r.id, name: t.name })))
  if (tagRows.length) await db.insert(tags).values(tagRows)
})
after(async () => { await client.close() })

async function same(label: string, options: ListOptions<any, any>) {
  const withTie = { ...options, orderBy: { ...(options.orderBy ?? {}), ...(options.orderBy && 'id' in options.orderBy ? {} : { id: 'asc' as const }) } } as ListOptions<Row, any>
  const expected = applyListOptions(rows, withTie, { searchFields: ['name', 'notes'] })
  const actual = await listRows(db, items, options, config)
  assert.deepEqual(actual.items.map(r => r.id), expected.items.map(r => r.id), `${label}: page`)
  assert.equal(actual.totalCount, expected.totalCount, `${label}: total`)
  return actual.totalCount
}

const all = { perPage: 100 } as const

describe('equality family', () => {
  test('EQ / NE / IN / NOT_IN with nulls', async () => {
    await same('role eq', { ...all, filter: { role: 'admin' } })
    await same('role eq null', { ...all, filter: { role: null } })
    await same('role in with null', { ...all, filter: { role: ['admin', null] } })
    await same('role in empty', { ...all, filter: { role: [] } })
    await same('role NE', { ...all, filter: { role: { NE: 'admin' } } })
    await same('role NE null', { ...all, filter: { role: { NE: null } } })
    await same('role NOT_IN', { ...all, filter: { role: { NOT_IN: ['admin', 'user'] } } })
    await same('role NOT_IN with null', { ...all, filter: { role: { NOT_IN: ['admin', null] } } })
    await same('role NOT_IN empty', { ...all, filter: { role: { NOT_IN: [] } } })
    await same('EQ is case sensitive', { ...all, filter: { role: 'editor' } })
  })
  test('IS / IS_NOT', async () => {
    await same('age IS null', { ...all, filter: { age: { IS: null } } })
    await same('age IS_NOT null', { ...all, filter: { age: { IS_NOT: null } } })
    await same('active IS true', { ...all, filter: { active: { IS: true } } })
    await same('active IS_NOT true', { ...all, filter: { active: { IS_NOT: true } } })
    await same('active eq false', { ...all, filter: { active: false } })
  })
})

describe('comparisons', () => {
  test('numbers ignore nulls', async () => {
    for (const op of ['GT', 'GTE', 'LT', 'LTE'] as const) await same(`age ${op}`, { ...all, filter: { age: { [op]: 40 } } })
    await same('age range', { ...all, filter: { age: { GTE: 30, LT: 50 } } })
    await same('age gt null', { ...all, filter: { age: { GT: null } } })
  })
  test('dates compare with ISO strings and Date objects', async () => {
    await same('created GT string', { ...all, filter: { created: { GT: '2024-06-01' } } })
    await same('created LTE date', { ...all, filter: { created: { LTE: new Date('2024-03-15') } } })
    await same('created eq', { ...all, filter: { created: new Date(Date.UTC(2024, 2, 5)) } })
  })
  test('text comparison is case-insensitive', async () => {
    await same('name GT', { ...all, filter: { name: { GT: 'delta 2' } } })
    await same('name LTE', { ...all, filter: { name: { LTE: 'Echo 1' } } })
  })
})

describe('text operators', () => {
  test('CONTAINS / STARTS_WITH / ENDS_WITH are case-insensitive and escape wildcards', async () => {
    await same('contains', { ...all, filter: { notes: { CONTAINS: 'DECISION' } } })
    await same('starts', { ...all, filter: { name: { STARTS_WITH: 'al' } } })
    await same('ends', { ...all, filter: { name: { ENDS_WITH: ' 2' } } })
    await same('percent literal', { ...all, filter: { notes: { CONTAINS: '100%' } } })
    await same('underscore literal', { ...all, filter: { notes: { CONTAINS: 'under_score' } } })
    await same('underscore is not a wildcard', { ...all, filter: { notes: { CONTAINS: 'under.score' } } })
    await same('backslash literal', { ...all, filter: { notes: { CONTAINS: 'back\\slash' } } })
  })
  test('LIKE: % and _ are wildcards, anchored, regex characters literal', async () => {
    await same('like a%', { ...all, filter: { name: { LIKE: 'a%' } } })
    await same('like exact', { ...all, filter: { name: { LIKE: 'alpha 1' } } })
    await same('like _', { ...all, filter: { name: { LIKE: 'echo _' } } })
    await same('like middle', { ...all, filter: { notes: { LIKE: '%decision%' } } })
    await same('like backslash', { ...all, filter: { notes: { LIKE: 'back\\slash' } } })
    await same('like regex chars', { ...all, filter: { notes: { LIKE: '(x)' } } })
  })
})

describe('relations and groups', () => {
  test('nested paths over flattened columns', async () => {
    await same('team eq', { ...all, filter: { assignee: { team: 'design' } } })
    await same('team NE counts missing assignee', { ...all, filter: { assignee: { team: { NE: 'design' } } } })
    await same('assignee name null', { ...all, filter: { assignee: { name: { IS: null } } } })
    await same('team and name', { ...all, filter: { assignee: { team: 'infra', name: 'Ada' } } })
  })
  test('to-many relation through EXISTS wrap', async () => {
    await same('any tag x', { ...all, filter: { tags: { name: 'x' } } })
    await same('no tag x (NE)', { ...all, filter: { tags: { name: { NE: 'x' } } } })
    await same('tags NOT_IN', { ...all, filter: { tags: { name: { NOT_IN: ['x', 'y'] } } } })
    await same('tag starts with', { ...all, filter: { tags: { name: { STARTS_WITH: 'z' } } } })
  })
  test('where groups: AND, OR, nested, aliases', async () => {
    await same('or', { ...all, where: { OR: [{ field: 'age', operator: '>', value: 60 }, { field: 'role', operator: '=', value: 'admin' }] } })
    await same('and+or', { ...all, where: { AND: [{ field: 'role', operator: 'IS NOT', value: null }], OR: [{ field: 'age', operator: '<=', value: 25 }, { field: 'assignee.team', operator: 'EQ', value: 'design' }] } })
    await same('nested', { ...all, where: { OR: [{ field: 'name', operator: 'starts with', value: 'ju' }, { AND: [{ field: 'assignee.team', operator: 'EQ', value: 'infra' }, { field: 'active', operator: 'IS', value: true }] }] } })
    await same('filter + where + keyword', { ...all, filter: { role: ['admin', 'user'] }, where: { OR: [{ field: 'age', operator: '>=', value: 40 }] }, keyword: 'a' })
  })
})

describe('keyword, sort, paging', () => {
  test('keyword is a case-insensitive substring over the search columns', async () => {
    await same('keyword', { ...all, keyword: 'DECISION' })
    await same('keyword percent', { ...all, keyword: '100%' })
    await same('keyword blank', { ...all, keyword: '   ' })
  })
  test('sort: text is case-insensitive, nulls last in both directions, multi-key', async () => {
    await same('name asc', { ...all, orderBy: { name: 'asc' } })
    await same('name desc', { ...all, orderBy: { name: 'desc' } })
    await same('age asc', { ...all, orderBy: { age: 'asc' } })
    await same('age desc', { ...all, orderBy: { age: 'desc' } })
    await same('created desc', { ...all, orderBy: { created: 'desc' } })
    await same('role then age', { ...all, orderBy: { role: 'asc', age: 'desc' } })
    await same('team then name', { ...all, orderBy: { 'assignee.team': 'desc', name: 'asc' } })
  })
  test('paging: pages tile the result and totals ignore the page', async () => {
    const seen: string[] = []
    for (let page = 1; page <= 4; page++) {
      const r = await listRows(db, items, { page, perPage: 17, orderBy: { name: 'asc' } }, config)
      assert.equal(r.totalCount, 60)
      seen.push(...r.items.map(x => x.id))
    }
    assert.equal(new Set(seen).size, 60)
    await same('page 2', { page: 2, perPage: 7, orderBy: { age: 'desc' }, filter: { active: true } })
    await same('page beyond end', { page: 99, perPage: 10 })
  })
  test('base constraint is always applied', async () => {
    const r = await listRows(db, items, { ...all, filter: { role: 'admin' } }, { ...config, base: sql`${items.age} is not null` })
    const expected = applyListOptions(rows.filter(x => x.age !== null), { ...all, filter: { role: 'admin' }, orderBy: { id: 'asc' } })
    assert.deepEqual(r.items.map(x => x.id), expected.items.map(x => x.id))
  })
})

describe('safety', () => {
  test('unmapped paths and bad operators are rejected, never ignored', async () => {
    await assert.rejects(listRows(db, items, { filter: { secret: 'x' } }, config), /Unknown field "secret"/)
    await assert.rejects(listRows(db, items, { orderBy: { secret: 'asc' } as never }, config), /Unknown field "secret"/)
    await assert.rejects(listRows(db, items, { where: { AND: [{ field: 'age', operator: 'BOGUS', value: 1 }] } }, config), /Unknown filter operator/)
  })
  test('values are bound, not interpolated', async () => {
    const r = await same('quote', { ...all, filter: { name: "x'; drop table items; --" } })
    assert.equal(r, 0)
    assert.equal((await listRows(db, items, all, config)).totalCount, 60)
  })
})

describe('query strings', () => {
  test('a URL round trip with coercion returns the same rows as the typed options', async () => {
    const coerceFilter = queryCoercer(fields)
    const parsed = listOptionsFromQuery('filter[age][GTE]=30&filter[active]=true&filter[role][]=admin&filter[role][]=user&where[OR][0][field]=age&where[OR][0][operator]=LT&where[OR][0][value]=60&orderBy[age]=desc&perPage=100', { coerceFilter })
    assert.deepEqual(parsed.filter, { age: { GTE: 30 }, active: true, role: ['admin', 'user'] })
    await same('from url', parsed as ListOptions<any, any>)
    await same('typed', { ...all, filter: { age: { GTE: 30 }, active: true, role: ['admin', 'user'] }, where: { OR: [{ field: 'age', operator: 'LT', value: 60 }] }, orderBy: { age: 'desc' } })
  })
})
