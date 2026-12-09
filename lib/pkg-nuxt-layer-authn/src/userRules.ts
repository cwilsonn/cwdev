import { DEFAULT_ROLE, SUPERADMIN_ROLE } from './roles'

/**
 * What a user manager may do to an account, framework- and database-free so it can be tested. The server utils in
 * `server/utils/users.ts` load the facts (inside a transaction that locks the admins, so two admins demoting each
 * other at once cannot both succeed), ask these, and write.
 *
 * Rules:
 * - Anything that grants or takes away `admin` (setting it, changing an admin's role, banning or deleting an admin)
 *   needs the actor to be the superadmin: a `users:edit` permission must not be able to make its holder an admin.
 * - Nobody acts on their own account here (no self-demotion, self-ban or self-deletion): the profile page is for that.
 * - The last active admin cannot be demoted, banned or deleted: someone must be left who can manage roles.
 */

/** What a user manager sees about an account. Never the password or sessions. */
export interface ManagedUser {
  id: string
  name: string
  email: string
  emailVerified: boolean
  image: string | null
  role: string
  banned: boolean
  banReason: string | null
  createdAt: string
}

export interface UserActor {
  id: string
  role?: string | null
}

export interface UserTarget {
  id: string
  role: string | null
  banned: boolean | null
}

export interface UserRefusal {
  status: 400 | 403 | 404 | 409
  message: string
}

const roleOf = (role: string | null | undefined) => role || DEFAULT_ROLE
const isAdmin = (role: string | null | undefined) => role === SUPERADMIN_ROLE

function common(actor: UserActor, target: UserTarget | null | undefined, verb: string): UserRefusal | null {
  if (!target) return { status: 404, message: 'User not found' }
  if (target.id === actor.id) return { status: 400, message: `You cannot ${verb} your own account here` }
  if (isAdmin(target.role) && !isAdmin(actor.role)) return { status: 403, message: `Only an admin may ${verb} an admin` }
  return null
}

/** `activeAdminIds`: admins that are not banned, read under the lock. */
function lastAdmin(target: UserTarget, activeAdminIds: readonly string[], verb: string): UserRefusal | null {
  if (isAdmin(target.role) && !target.banned && activeAdminIds.filter(id => id !== target.id).length === 0) {
    return { status: 409, message: `You cannot ${verb} the last admin` }
  }
  return null
}

export function checkRoleChange(actor: UserActor, target: UserTarget | null | undefined, nextRole: string, activeAdminIds: readonly string[]): UserRefusal | null {
  const refusal = common(actor, target, 'change the role of')
  if (refusal) return refusal
  if (isAdmin(nextRole) && !isAdmin(actor.role)) return { status: 403, message: 'Only an admin may make someone an admin' }
  if (roleOf(target!.role) === nextRole || isAdmin(nextRole)) return null
  return lastAdmin(target!, activeAdminIds, 'demote')
}

export function checkBan(actor: UserActor, target: UserTarget | null | undefined, activeAdminIds: readonly string[]): UserRefusal | null {
  return common(actor, target, 'ban') ?? lastAdmin(target!, activeAdminIds, 'ban')
}

export function checkUnban(actor: UserActor, target: UserTarget | null | undefined): UserRefusal | null {
  return common(actor, target, 'unban')
}

export function checkDelete(actor: UserActor, target: UserTarget | null | undefined, activeAdminIds: readonly string[]): UserRefusal | null {
  return common(actor, target, 'delete') ?? lastAdmin(target!, activeAdminIds, 'delete')
}

/** Creating an account with the `admin` role is granting admin. */
export function checkCreate(actor: UserActor, role: string): UserRefusal | null {
  if (isAdmin(role) && !isAdmin(actor.role)) return { status: 403, message: 'Only an admin may make someone an admin' }
  return null
}
