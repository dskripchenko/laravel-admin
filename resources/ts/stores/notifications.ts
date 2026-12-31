/**
 * The notifications store: the list, the unread count, and the read and delete
 * actions.
 *
 * The bell badge is kept fresh by startPolling(), which the app starts once a
 * person is signed in. Every change of the unread count goes through
 * setUnread(), which tells the frontend plugins (`notifications:change`).
 */

import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { getAdminClient } from './registry'
import { emitAdminEvent, type NotificationLevel } from '../plugins/events'
import type { AdminBootstrap } from '../types/bootstrap'

export interface NotificationItem {
  id: string
  type: string
  data: Record<string, unknown>
  read_at: string | null
  created_at: string | null
}

export type NotificationFilter = 'all' | 'unread' | 'read'

const LEVEL_RANK: Record<NotificationLevel, number> = { info: 0, success: 1, warning: 2, error: 3 }

/** The level AdminNotification stores; `danger` is what the drawer also accepts for `error`. */
function levelOf(item: NotificationItem): NotificationLevel {
  switch (item.data?.level) {
    case 'success': return 'success'
    case 'warning': return 'warning'
    case 'error':
    case 'danger': return 'error'
    default: return 'info'
  }
}

function mostSevere(items: NotificationItem[]): NotificationLevel | null {
  let found: NotificationLevel | null = null
  for (const item of items) {
    const level = levelOf(item)
    if (found === null || LEVEL_RANK[level] > LEVEL_RANK[found]) found = level
  }
  return found
}

export const useNotificationsStore = defineStore('admin-notifications', () => {
  const items = ref<NotificationItem[]>([])
  const unreadCount = ref(0)
  const loading = ref(false)
  const lastFilter = ref<NotificationFilter>('all')
  const meta = ref<{ page: number; per_page: number; total: number; last_page: number } | null>(null)
  /**
   * Whether the sliding drawer is open. The bell in the topbar toggles this
   * flag, and NotificationsDrawer — mounted at AdminApp's root — follows it.
   */
  const isOpen = ref<boolean>(false)

  const hasUnread = computed(() => unreadCount.value > 0)

  /** False until the first count is known: that one is the starting point, not news. */
  let counted = false

  /**
   * Bumped by reset(). An answer asked for before it belongs to the person who
   * has left, and it is dropped instead of filling the list of the next one.
   */
  let session = 0

  /**
   * The one way the count changes. `newest` are the latest notifications the
   * server sent, newest first; the first `added` of them are the new ones.
   */
  function setUnread(next: number, newest: NotificationItem[] | null = null): void {
    const previous = unreadCount.value
    unreadCount.value = next
    if (!counted) {
      counted = true
      return
    }
    if (next === previous) return
    const added = Math.max(0, next - previous)
    emitAdminEvent('notifications:change', {
      unread: next,
      added,
      level: added > 0 && newest !== null ? mostSevere(newest.slice(0, added)) : null,
    })
  }

  function openDrawer(): void {
    isOpen.value = true
  }
  function closeDrawer(): void {
    isOpen.value = false
  }
  function toggleDrawer(): void {
    isOpen.value = !isOpen.value
  }

  function hydrate(bootstrap: AdminBootstrap): void {
    unreadCount.value = bootstrap.unread_notifications_count
    counted = true
  }

  async function load(filter: NotificationFilter = 'all', page = 1): Promise<void> {
    const asked = session
    loading.value = true
    try {
      const client = getAdminClient()
      const result = await client.get<{
        data: NotificationItem[]
        meta: { page: number; per_page: number; total: number; last_page: number; unread_count: number }
      }>(`/notifications/list?type=${filter}&page=${page}`)
      if (asked !== session) return
      items.value = result.data
      // Only the first page of "all" or "unread" is the newest notifications.
      const newest = page === 1 && filter !== 'read' ? result.data : null
      setUnread(result.meta.unread_count, newest)
      meta.value = {
        page: result.meta.page,
        per_page: result.meta.per_page,
        total: result.meta.total,
        last_page: result.meta.last_page,
      }
      lastFilter.value = filter
    } finally {
      if (asked === session) loading.value = false
    }
  }

  /**
   * The light polling endpoint — the count and the latest twenty alone, for
   * the bell's badge.
   */
  async function loadUnread(): Promise<void> {
    const asked = session
    const client = getAdminClient()
    const result = await client.get<{ count: number; data: NotificationItem[] }>(
      '/notifications/unread',
      { background: true },
    )
    if (asked !== session) return
    setUnread(result.count, result.data)
    // The items are not replaced while another filter is open.
    if (lastFilter.value === 'unread') {
      items.value = result.data
    }
  }

  async function markAsRead(id: string): Promise<void> {
    const client = getAdminClient()
    await client.post('/notifications/markAsRead', { id })
    // An optimistic update of the local state.
    const item = items.value.find((n) => n.id === id)
    if (item && item.read_at === null) {
      item.read_at = new Date().toISOString()
      setUnread(Math.max(0, unreadCount.value - 1))
    }
  }

  async function markAllAsRead(): Promise<void> {
    const client = getAdminClient()
    await client.post('/notifications/markAllAsRead')
    const now = new Date().toISOString()
    for (const item of items.value) {
      if (item.read_at === null) item.read_at = now
    }
    setUnread(0)
  }

  async function destroy(id: string): Promise<void> {
    const client = getAdminClient()
    await client.post('/notifications/destroy', { id })
    const index = items.value.findIndex((n) => n.id === id)
    if (index !== -1) {
      const wasUnread = items.value[index].read_at === null
      items.value.splice(index, 1)
      if (wasUnread) {
        setUnread(Math.max(0, unreadCount.value - 1))
      }
    }
  }

  let pollTimer: ReturnType<typeof setInterval> | null = null
  let onVisible: (() => void) | null = null
  let polling = false

  async function poll(): Promise<void> {
    // A slow answer must not stack the next request on top of it.
    if (polling) return
    const asked = session
    polling = true
    try {
      await loadUnread()
    } catch {
      // A missed poll is not worth a message: the next one comes soon.
    } finally {
      if (asked === session) polling = false
    }
  }

  /**
   * Reads the count again as a new starting point, with no event. A login is an
   * XHR with no reload, so the count the page arrived with is the guest's, and
   * the first real one must not look like a burst of new notifications.
   */
  async function resync(): Promise<void> {
    counted = false
    await poll()
  }

  /**
   * Re-reads the unread count every `seconds` while the tab is visible, and once
   * when it becomes visible again. 0 (or less) polls nothing. Idempotent;
   * stopPolling() undoes it. The first read waits for one period: the page
   * arrived with a count.
   */
  function startPolling(seconds: number): void {
    stopPolling()
    if (!(seconds > 0)) return
    pollTimer = setInterval(() => {
      if (typeof document === 'undefined' || document.visibilityState !== 'hidden') void poll()
    }, seconds * 1000)
    if (typeof document !== 'undefined') {
      onVisible = () => {
        if (document.visibilityState === 'visible') void poll()
      }
      document.addEventListener('visibilitychange', onVisible)
    }
  }

  function stopPolling(): void {
    if (pollTimer !== null) clearInterval(pollTimer)
    pollTimer = null
    if (onVisible !== null && typeof document !== 'undefined') document.removeEventListener('visibilitychange', onVisible)
    onVisible = null
  }

  /**
   * Forgets the person who left: the list, the count, the filter, an open
   * drawer and the poll. The panel calls it at the sign-out, so the next person
   * in the same tab starts from nothing instead of seeing the last list until
   * the first answer comes. Silent, like hydrate(): plugins learn about the
   * sign-out from `auth:change`, and the first count of the next person is a
   * starting point again.
   */
  function reset(): void {
    session += 1
    stopPolling()
    polling = false
    items.value = []
    unreadCount.value = 0
    meta.value = null
    lastFilter.value = 'all'
    isOpen.value = false
    loading.value = false
    counted = false
  }

  return {
    items,
    unreadCount,
    loading,
    meta,
    lastFilter,
    isOpen,
    hasUnread,
    hydrate,
    reset,
    load,
    loadUnread,
    markAsRead,
    markAllAsRead,
    destroy,
    startPolling,
    stopPolling,
    resync,
    openDrawer,
    closeDrawer,
    toggleDrawer,
  }
})
