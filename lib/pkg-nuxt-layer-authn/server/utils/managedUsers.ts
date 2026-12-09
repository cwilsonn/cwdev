import { randomBytes } from 'node:crypto'
import { and, count, eq, sql } from 'drizzle-orm'
import { hashPassword } from 'better-auth/crypto'
import { FilterError, listOptionsFromQuery, type ListResponse } from '@cwdev/pkg-ts-core'
import { listRows, queryCoercer, type FieldMap } from '@cwdev/pkg-ts-drizzle'
import { user } from '#cw/db-schema'
import { resolveAuthConfig } from '../../src/config'
import { SUPERADMIN_ROLE } from '../../src/roles'
import { checkBan, checkCreate, checkDelete, checkRoleChange, checkUnban, type ManagedUser, type UserActor, type UserRefusal, type UserTarget } from '../../src/userRules'

/**
 * Accounts as data: the user-management half of the admin UI. Only this layer reads or writes the `user` table;
 * other layers (the admin layer) call these functions. They do not check the caller's permission (`users:edit`,
 * ...): the route does. They do enforce the account rules in `src/userRules.ts`, which depend on who the actor is.
 * A refusal is thrown as an HTTP error with the rule's status.
 */

type UserRow = typeof user.$inferSelect

const toManagedUser = (r: UserRow): ManagedUser => ({
  id: r.id, name: r.name, email: r.email, emailVerified: r.emailVerified, image: r.image,
  role: r.role || 'user', banned: !!r.banned, banReason: r.banReason, createdAt: r.createdAt.toISOString(),
})

const refuse = (refusal: UserRefusal) => createError({ statusCode: refusal.status, statusMessage: refusal.message })

const FIELDS: FieldMap = { id: user.id, name: user.name, email: user.email, role: user.role, banned: user.banned, emailVerified: user.emailVerified, createdAt: user.createdAt }
const coerceFilter = queryCoercer(FIELDS)

/**
 * One page of accounts from a list-contract query string (`?keyword=ann&orderBy[createdAt]=desc&filter[role][]=admin`).
 * Filterable/sortable: name, email, role, banned, emailVerified, createdAt; `keyword` searches name and email.
 * An unknown field or operator is a 400.
 */
export async function listManagedUsers(query: string, maxPerPage = 100): Promise<ListResponse<ManagedUser>> {
  const options = listOptionsFromQuery(query, { coerceFilter })
  if ((options.perPage ?? 0) > maxPerPage) options.perPage = maxPerPage
  try {
    const page = await listRows(db, user, options, { fields: FIELDS, search: [user.name, user.email], tiebreak: user.id })
    return { ...page, items: page.items.map(toManagedUser) }
  }
  catch (e) {
    if (e instanceof FilterError) throw createError({ statusCode: 400, statusMessage: e.message })
    throw e
  }
}

export async function findManagedUser(id: string): Promise<ManagedUser | null> {
  const [row] = await db.select().from(user).where(eq(user.id, id)).limit(1)
  return row ? toManagedUser(row) : null
}

/** How many accounts hold this role (a role still held cannot be deleted). Unassigned counts as the default role. */
export async function countUsersWithRole(role: string): Promise<number> {
  const [row] = await db.select({ n: count() }).from(user).where(eq(user.role, role))
  return Number(row?.n ?? 0)
}

/**
 * Run `act` in a transaction that first locks every active admin row, so the "is someone else still an admin?"
 * answer cannot change before the write commits: two admins demoting each other at once, the second waits, re-reads
 * and is refused.
 */
async function underAdminLock<T>(id: string, act: (tx: Parameters<Parameters<typeof db.transaction>[0]>[0], target: UserTarget | undefined, activeAdminIds: string[]) => Promise<T>): Promise<T> {
  return db.transaction(async (tx) => {
    const admins = await tx.select({ id: user.id }).from(user).where(and(eq(user.role, SUPERADMIN_ROLE), sql`${user.banned} is not true`)).for('update')
    const [target] = await tx.select({ id: user.id, role: user.role, banned: user.banned }).from(user).where(eq(user.id, id)).limit(1)
    return act(tx, target, admins.map(a => a.id))
  })
}

/** Give an account another role. `roleExists` is asked first (the role table belongs to the authz layer). */
export async function setManagedUserRole(actor: UserActor, id: string, role: string, roleExists: (name: string) => Promise<boolean>): Promise<ManagedUser> {
  if (!await roleExists(role)) throw refuse({ status: 404, message: `No role named "${role}"` })
  await underAdminLock(id, async (tx, target, admins) => {
    const refusal = checkRoleChange(actor, target, role, admins)
    if (refusal) throw refuse(refusal)
    await tx.update(user).set({ role }).where(eq(user.id, id))
  })
  return (await findManagedUser(id))!
}

/** Ban an account and end its sessions; better-auth refuses it a new one until unbanned. */
export async function banManagedUser(actor: UserActor, id: string, reason?: string | null): Promise<ManagedUser> {
  await underAdminLock(id, async (tx, target, admins) => {
    const refusal = checkBan(actor, target, admins)
    if (refusal) throw refuse(refusal)
    await tx.update(user).set({ banned: true, banReason: reason?.trim() || null, banExpires: null }).where(eq(user.id, id))
  })
  await (await auth.$context).internalAdapter.deleteUserSessions(id)
  return (await findManagedUser(id))!
}

export async function unbanManagedUser(actor: UserActor, id: string): Promise<ManagedUser> {
  const target = await findManagedUser(id)
  const refusal = checkUnban(actor, target)
  if (refusal) throw refuse(refusal)
  await db.update(user).set({ banned: false, banReason: null, banExpires: null }).where(eq(user.id, id))
  return (await findManagedUser(id))!
}

/** Delete an account; its sessions and sign-in accounts go with it (foreign keys cascade). */
export async function deleteManagedUser(actor: UserActor, id: string): Promise<void> {
  await underAdminLock(id, async (tx, target, admins) => {
    const refusal = checkDelete(actor, target, admins)
    if (refusal) throw refuse(refusal)
    await tx.delete(user).where(eq(user.id, id))
  })
}

export interface CreatedAccount {
  userId: string
  /** `requested`: a reset link went out so the owner sets their own password; `no-base-url` when `BETTER_AUTH_URL` is not set and none could be built outside a request. */
  resetLink: 'requested' | 'no-base-url'
}

/**
 * Make an account nobody knows the password of (email marked verified, since an operator vouches for it) and email
 * its owner a reset link: whoever controls the mailbox ends up with the account. Hashes with `hashPassword`, not
 * `ctx.password.hash`, which the breach check wraps and which throws outside a request.
 */
export async function createAccount(input: { email: string, name?: string, role: string }): Promise<CreatedAccount> {
  const email = input.email.trim().toLowerCase()
  const ctx = await auth.$context
  const created = await ctx.internalAdapter.createUser({ name: input.name?.trim() || email.split('@')[0]!, email, emailVerified: true, role: input.role } as never, { method: 'admin' })
  await ctx.internalAdapter.linkAccount({ userId: created.id, providerId: 'credential', accountId: created.id, password: await hashPassword(randomBytes(32).toString('base64url')) })
  if (!ctx.baseURL) return { userId: created.id, resetLink: 'no-base-url' }
  await auth.api.requestPasswordReset({ body: { email, redirectTo: resolveAuthConfig(useRuntimeConfig().public.auth).routes.resetPassword } })
  return { userId: created.id, resetLink: 'requested' }
}

/** Create an account from the admin UI: the email must be free and the role must exist; `admin` needs an admin. */
export async function createManagedUser(actor: UserActor, input: { email: string, name?: string, role: string }, roleExists: (name: string) => Promise<boolean>): Promise<ManagedUser & { resetLink: CreatedAccount['resetLink'] }> {
  const refusal = checkCreate(actor, input.role)
  if (refusal) throw refuse(refusal)
  if (!await roleExists(input.role)) throw refuse({ status: 404, message: `No role named "${input.role}"` })
  const email = input.email.trim().toLowerCase()
  const [taken] = await db.select({ id: user.id }).from(user).where(eq(user.email, email)).limit(1)
  if (taken) throw refuse({ status: 409, message: 'An account with that email already exists' })
  const { userId, resetLink } = await createAccount({ ...input, email })
  return { ...(await findManagedUser(userId))!, resetLink }
}
