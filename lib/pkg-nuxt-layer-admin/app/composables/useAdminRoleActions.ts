import type { AdminRole } from '../../shared/types/admin'

/** Confirmed, toasted role deletion shared by the roles list, the pane and the role's page. Resolves true when it happened. */
export function useAdminRoleActions() {
  const roles = useAdminRoles()
  const confirm = useConfirm()
  const toast = useToast()

  async function askDelete(role: AdminRole): Promise<boolean> {
    if (!await confirm({ expected: role.name, noun: 'role', description: 'Only a role nobody holds can be deleted. This cannot be undone.', confirmLabel: 'Delete', color: 'error' })) return false
    try {
      await roles.remove(role.id)
      toast.add({ title: 'Role deleted', color: 'success' })
      return true
    }
    catch (e) {
      toast.add({ title: 'Could not delete the role', description: fetchErrorMessage(e, ''), color: 'error' })
      return false
    }
  }

  return { askDelete }
}
