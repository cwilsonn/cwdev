/** The part of a session other layers care about: who it is and which role they hold. */
export interface SessionIdentity {
  id: string
  role?: string | null
}

/** Did the signed-in user (or their role) change between two reads of the session? */
export function sessionChanged(before: SessionIdentity | null | undefined, after: SessionIdentity | null | undefined): boolean {
  if (!before || !after) return !!before !== !!after
  return before.id !== after.id || (before.role ?? null) !== (after.role ?? null)
}
