import type { ManagedUser } from '../../shared/types/admin'

/** Confirmed, toasted account actions shared by the users list, the pane and the user's page. Each resolves true when it happened. */
export function useAdminUserActions() {
  const users = useAdminUsers()
  const confirm = useConfirm()
  const toast = useToast()

  async function askDelete(user: ManagedUser): Promise<boolean> {
    if (!await confirm({ expected: user.email, noun: 'user', description: 'The account, its sessions and sign-in methods are deleted. This cannot be undone.', confirmLabel: 'Delete', color: 'error' })) return false
    try {
      await users.remove(user.id)
      toast.add({ title: 'User deleted', color: 'success' })
      return true
    }
    catch (e) {
      toast.add({ title: 'Could not delete the user', description: fetchErrorMessage(e, ''), color: 'error' })
      return false
    }
  }

  async function toggleBan(user: ManagedUser): Promise<boolean> {
    if (!user.banned && !await confirm({ title: `Ban ${user.name}?`, description: 'They are signed out everywhere and cannot sign in until unbanned.', confirmLabel: 'Ban', color: 'error' })) return false
    try {
      await users.setBanned(user.id, !user.banned)
      toast.add({ title: user.banned ? 'User unbanned' : 'User banned', color: 'success' })
      return true
    }
    catch (e) {
      toast.add({ title: user.banned ? 'Could not unban the user' : 'Could not ban the user', description: fetchErrorMessage(e, ''), color: 'error' })
      return false
    }
  }

  return { askDelete, toggleBan }
}
