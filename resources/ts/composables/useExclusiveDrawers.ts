/**
 * The side panels do not stand on each other: opening one closes the other,
 * whoever opens it (a button, a plugin calling the store).
 */
import { watch } from 'vue'
import { useLauncherStore } from '../stores/launcher'
import { useNotificationsStore } from '../stores/notifications'

export function useExclusiveDrawers(): void {
  const notifications = useNotificationsStore()
  const launcher = useLauncherStore()

  watch(
    () => notifications.isOpen,
    (open) => {
      if (open) launcher.close()
    },
  )
  watch(
    () => launcher.isOpen,
    (open) => {
      if (open) notifications.closeDrawer()
    },
  )
}
