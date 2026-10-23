/**
 * What a nav item, page action or tab needs to be shown: an `entity:action` string (`projects:edit`) or a list
 * of them (all required). Nothing = visible to everyone. `usePermissions().can()` hands it to the authorization
 * layer's `$permissions` check, which allows everything when none is registered and denies anything that is not
 * a well-formed string.
 */
export type AuthorizationRequirement = string | string[]
