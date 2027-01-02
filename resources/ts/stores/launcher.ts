/**
 * useLauncherStore: the app launcher, the grid of shortcuts in the top bar's
 * side panel. The server is the source of truth (`/launcher/*`,
 * the admin_launcher_states table): what it hands over has passed the
 * person's permissions, and their own layout (the pinned shortcuts in order,
 * the default ones they removed) is kept there too.
 *
 * The list arrives with the bootstrap, so the button does not blink in after
 * the page loads; a sign-in with no reload fetches it. The counters over the
 * shortcuts are not the server's to count: each shortcut names an address of
 * its own (LauncherDrawer polls them) and the store only holds the answers.
 */

import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { getAdminClient, hasAdminClient } from './registry'
import type { AdminBootstrap, AdminLauncher, AdminLauncherApp } from '../types/bootstrap'

export const useLauncherStore = defineStore('admin-launcher', () => {
  const pinned = ref<AdminLauncherApp[]>([])
  const available = ref<AdminLauncherApp[]>([])
  const badges = ref<Record<string, number>>({})
  const isOpen = ref(false)
  const editing = ref(false)
  const loaded = ref(false)
  const error = ref<Error | null>(null)
  // Saves may overlap (a few quick moves): only the latest answer is applied,
  // or an older one would put the list back the way it was.
  let saveSeq = 0

  /** Whether there is a shortcut at all: without one the button is not drawn. */
  const hasApps = computed(() => pinned.value.length > 0 || available.value.length > 0)
  /** Whether there is anything to change: a shortcut to move or remove, or one to add. */
  const customizable = computed(
    () => available.value.length > 0 || pinned.value.some((app) => app.mode !== 'required'),
  )
  /** What waits in the pinned shortcuts, summed, for the badge on the button. */
  const badgeTotal = computed(() =>
    pinned.value.reduce((sum, app) => sum + (badges.value[app.key] ?? 0), 0),
  )
  /** The shortcuts that have a counter, as the panel asks for them. */
  const badgeApps = computed(() => pinned.value.filter((app) => app.badge !== null && app.badge !== ''))

  function apply(state: Partial<AdminLauncher> | null | undefined): void {
    if (!state) return
    if (Array.isArray(state.pinned)) pinned.value = state.pinned
    if (Array.isArray(state.available)) available.value = state.available
    loaded.value = true
  }

  function hydrate(bootstrap: AdminBootstrap): void {
    apply(bootstrap.launcher)
    // The bootstrap of a person without shortcuts carries none: known, not loaded.
    loaded.value = bootstrap.user !== null
  }

  async function load(force = false): Promise<void> {
    if ((loaded.value && !force) || !hasAdminClient()) return
    try {
      apply(await getAdminClient().get<AdminLauncher>('/launcher/state'))
      error.value = null
    } catch (err) {
      error.value = err instanceof Error ? err : new Error(String(err))
    }
  }

  /**
   * Saves the pinned shortcuts in the order given. The list on screen follows
   * at once; if the server refuses, it goes back and the error is thrown.
   */
  async function setPinned(keys: string[]): Promise<void> {
    const before = { pinned: pinned.value, available: available.value }
    const all = [...before.pinned, ...before.available]
    const byKey = new Map(all.map((app) => [app.key, app]))
    const required = before.pinned.filter((app) => app.mode === 'required')
    const chosen = keys.filter((key, i) => byKey.has(key) && byKey.get(key)!.mode !== 'required' && keys.indexOf(key) === i)
    const nextPinned = [...required, ...chosen.map((key) => byKey.get(key)!)]
    pinned.value = nextPinned
    available.value = all.filter((app) => !nextPinned.includes(app))

    const seq = ++saveSeq
    try {
      const saved = await getAdminClient().post<AdminLauncher>('/launcher/layout', { pinned: chosen })
      if (seq === saveSeq) apply(saved)
    } catch (err) {
      if (seq === saveSeq) {
        pinned.value = before.pinned
        available.value = before.available
      }
      throw err
    }
  }

  /** Back to the defaults. */
  async function resetLayout(): Promise<void> {
    const seq = ++saveSeq
    const saved = await getAdminClient().post<AdminLauncher>('/launcher/reset')
    if (seq === saveSeq) apply(saved)
  }

  function setBadges(next: Record<string, number>): void {
    badges.value = next
  }

  function open(): void {
    isOpen.value = true
  }
  function close(): void {
    isOpen.value = false
    editing.value = false
  }
  function toggle(): void {
    if (isOpen.value) close()
    else open()
  }

  /** A sign-out: the next person in this tab must not see the last one's shortcuts. */
  function reset(): void {
    pinned.value = []
    available.value = []
    badges.value = {}
    isOpen.value = false
    editing.value = false
    loaded.value = false
    error.value = null
    saveSeq++
  }

  return {
    pinned,
    available,
    badges,
    isOpen,
    editing,
    loaded,
    error,
    hasApps,
    customizable,
    badgeTotal,
    badgeApps,
    apply,
    hydrate,
    load,
    setPinned,
    resetLayout,
    setBadges,
    open,
    close,
    toggle,
    reset,
  }
})
