import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import MockAdapter from 'axios-mock-adapter'
import { createAdminClient } from '../api/client'
import { setAdminClient, clearAdminClient } from './registry'
import { useLauncherStore } from './launcher'
import type { AdminBootstrap, AdminLauncher, AdminLauncherApp, AdminUser } from '../types/bootstrap'

const app = (key: string, over: Partial<AdminLauncherApp> = {}): AdminLauncherApp => ({
  key,
  label: key.toUpperCase(),
  icon: null,
  href: `/${key}`,
  target: 'same',
  group: null,
  mode: 'default',
  order: 0,
  badge: null,
  source: 'registry',
  ...over,
})

const keys = (apps: AdminLauncherApp[]): string[] => apps.map((a) => a.key)

// What the server would answer for a chosen list: the required ones first, the rest under "available".
const catalog = [app('home', { mode: 'required' }), app('docs'), app('repo'), app('wiki', { mode: 'optional' })]
function serverState(chosen: string[]): AdminLauncher {
  const pinned = [
    ...catalog.filter((a) => a.mode === 'required'),
    ...chosen.map((key) => catalog.find((a) => a.key === key)).filter((a): a is AdminLauncherApp => a !== undefined),
  ]
  return { pinned, available: catalog.filter((a) => !pinned.includes(a)) }
}

const user: AdminUser = {
  id: 1, name: 'Alice Wonder', email: 'a@a', avatar: null, locale: null, theme: null, twoFactorEnabled: false,
}
const bootstrap = (over: Partial<AdminBootstrap> = {}): AdminBootstrap => ({
  csrf: '', baseUrl: '', apiUrl: '', locale: 'ru',
  availableLocales: ['ru'], theme: 'light', availableThemes: ['light'],
  brand: {}, user, permissions: [], manifestVersion: null,
  plugins: [], unread_notifications_count: 0,
  config: { manifest: { etag: true }, bootstrap: { strategy: 'inline' } },
  ...over,
})

describe('launcher store', () => {
  let mock: MockAdapter

  beforeEach(() => {
    setActivePinia(createPinia())
    const client = createAdminClient({ baseURL: 'http://api.test' })
    setAdminClient(client)
    mock = new MockAdapter(client.raw)
  })

  afterEach(() => {
    mock.reset()
    clearAdminClient()
  })

  /** Holds the layout requests until the test lets each one answer. */
  function heldLayout() {
    const held: Array<{ sent: string[]; answer: (status?: number, body?: unknown) => void }> = []
    mock.onPost('/launcher/layout').reply(
      (config) =>
        new Promise<[number, unknown]>((resolve) => {
          const sent = (JSON.parse(config.data as string) as { pinned: string[] }).pinned
          held.push({
            sent,
            answer: (status = 200, body = { success: true, payload: serverState(sent) }) => resolve([status, body]),
          })
        }),
    )
    return held
  }

  describe('the list', () => {
    it('starts with no shortcut, so there is nothing to draw', () => {
      const store = useLauncherStore()
      expect(store.hasApps).toBe(false)
      expect(store.customizable).toBe(false)
      expect(store.badgeTotal).toBe(0)
    })

    it('takes the list from the bootstrap and does not ask the server for it', async () => {
      const store = useLauncherStore()
      store.hydrate(bootstrap({ launcher: serverState(['docs']) }))

      expect(keys(store.pinned)).toEqual(['home', 'docs'])
      expect(keys(store.available)).toEqual(['repo', 'wiki'])
      expect(store.hasApps).toBe(true)

      await store.load()
      expect(mock.history.get).toHaveLength(0)
    })

    it('counts a signed-in person without shortcuts as known, not as not yet loaded', async () => {
      const store = useLauncherStore()
      store.hydrate(bootstrap())
      expect(store.hasApps).toBe(false)
      expect(store.loaded).toBe(true)

      await store.load()
      expect(mock.history.get).toHaveLength(0)
    })

    it('fetches the list after a sign-in that did not reload the page', async () => {
      mock.onGet('/launcher/state').reply(200, { success: true, payload: serverState(['docs']) })
      const store = useLauncherStore()
      store.hydrate(bootstrap({ user: null }))
      expect(store.loaded).toBe(false)

      await store.load(true)
      expect(keys(store.pinned)).toEqual(['home', 'docs'])
      expect(store.loaded).toBe(true)
      expect(mock.history.get).toHaveLength(1)
    })

    it('asks once unless it is forced', async () => {
      mock.onGet('/launcher/state').reply(200, { success: true, payload: serverState([]) })
      const store = useLauncherStore()

      await store.load()
      await store.load()
      expect(mock.history.get).toHaveLength(1)

      await store.load(true)
      expect(mock.history.get).toHaveLength(2)
    })

    it('keeps the error and stays quiet when the list cannot be fetched', async () => {
      mock.onGet('/launcher/state').reply(500, { success: false, payload: { message: 'down' } })
      const store = useLauncherStore()

      await expect(store.load()).resolves.toBeUndefined()
      expect(store.error).toBeInstanceOf(Error)
      expect(store.loaded).toBe(false)
      expect(store.hasApps).toBe(false)
    })

    it('does nothing without a client instead of throwing', async () => {
      clearAdminClient()
      const store = useLauncherStore()
      await expect(store.load()).resolves.toBeUndefined()
      expect(store.loaded).toBe(false)
    })

    it('can be customized only when there is something to change', () => {
      const store = useLauncherStore()

      store.apply({ pinned: [app('home', { mode: 'required' })], available: [] })
      expect(store.customizable).toBe(false)

      store.apply({ pinned: [app('home', { mode: 'required' }), app('docs')], available: [] })
      expect(store.customizable).toBe(true)

      store.apply({ pinned: [app('home', { mode: 'required' })], available: [app('wiki', { mode: 'optional' })] })
      expect(store.customizable).toBe(true)
    })
  })

  describe('the counters', () => {
    it('sums only what waits in the pinned shortcuts', () => {
      const store = useLauncherStore()
      store.apply({ pinned: [app('chat', { badge: '/b/chat' }), app('tasks', { badge: '/b/tasks' })], available: [app('wiki', { mode: 'optional' })] })
      store.setBadges({ chat: 3, tasks: 4, wiki: 50 })

      expect(store.badgeTotal).toBe(7)
    })

    it('polls only the pinned shortcuts that name a counter', () => {
      const store = useLauncherStore()
      store.apply({ pinned: [app('chat', { badge: '/b/chat' }), app('docs'), app('empty', { badge: '' })], available: [] })

      expect(keys(store.badgeApps)).toEqual(['chat'])
    })
  })

  describe('saving the layout', () => {
    it('shows the new order at once and lets the server have the last word', async () => {
      const store = useLauncherStore()
      store.apply(serverState(['docs', 'repo']))
      const held = heldLayout()

      const saving = store.setPinned(['repo', 'docs'])
      expect(keys(store.pinned)).toEqual(['home', 'repo', 'docs'])

      await vi.waitFor(() => expect(held).toHaveLength(1))
      expect(held[0]!.sent).toEqual(['repo', 'docs'])
      held[0]!.answer(200, { success: true, payload: serverState(['repo']) })
      await saving

      expect(keys(store.pinned)).toEqual(['home', 'repo'])
      expect(keys(store.available)).toEqual(['docs', 'wiki'])
    })

    it('moves a removed shortcut under "available" and a chosen one up', async () => {
      const store = useLauncherStore()
      store.apply(serverState(['docs']))
      mock.onPost('/launcher/layout').reply(200, { success: true, payload: serverState(['docs', 'wiki']) })

      await store.setPinned(['docs', 'wiki'])

      expect(keys(store.pinned)).toEqual(['home', 'docs', 'wiki'])
      expect(keys(store.available)).toEqual(['repo'])
    })

    it('never sends or drops a required shortcut, an unknown key or a repeat', async () => {
      const store = useLauncherStore()
      store.apply(serverState(['docs', 'repo']))
      let sent: unknown = null
      mock.onPost('/launcher/layout').reply((config) => {
        sent = JSON.parse(config.data as string)
        return [200, { success: true, payload: serverState(['repo']) }]
      })

      const saving = store.setPinned(['home', 'ghost', 'repo', 'repo'])
      // Before the answer: the required one stays first, the rest as asked.
      expect(keys(store.pinned)).toEqual(['home', 'repo'])
      await saving

      expect(sent).toEqual({ pinned: ['repo'] })
    })

    it('puts the list back and throws when the server refuses', async () => {
      const store = useLauncherStore()
      store.apply(serverState(['docs', 'repo']))
      mock.onPost('/launcher/layout').reply(422, { success: false, payload: { message: 'nope' } })

      await expect(store.setPinned(['repo'])).rejects.toBeTruthy()

      expect(keys(store.pinned)).toEqual(['home', 'docs', 'repo'])
      expect(keys(store.available)).toEqual(['wiki'])
    })

    it('lets the latest of overlapping saves win, whichever answers last', async () => {
      const store = useLauncherStore()
      store.apply(serverState(['docs']))
      const held = heldLayout()

      const first = store.setPinned(['docs', 'repo'])
      const second = store.setPinned(['repo'])
      await vi.waitFor(() => expect(held).toHaveLength(2))

      held[1]!.answer()
      await second
      held[0]!.answer()
      await first

      expect(keys(store.pinned)).toEqual(['home', 'repo'])
    })

    it('does not put an older failure over a newer save', async () => {
      const store = useLauncherStore()
      store.apply(serverState(['docs']))
      const held = heldLayout()

      const first = store.setPinned(['docs', 'repo'])
      const second = store.setPinned(['repo'])
      await vi.waitFor(() => expect(held).toHaveLength(2))

      held[1]!.answer()
      await second
      held[0]!.answer(500, { success: false, payload: { message: 'late' } })
      await expect(first).rejects.toBeTruthy()

      expect(keys(store.pinned)).toEqual(['home', 'repo'])
    })

    it('goes back to the defaults the server names', async () => {
      const store = useLauncherStore()
      store.apply(serverState([]))
      mock.onPost('/launcher/reset').reply(200, { success: true, payload: serverState(['docs', 'repo']) })

      await store.resetLayout()

      expect(keys(store.pinned)).toEqual(['home', 'docs', 'repo'])
      expect(mock.history.post[0]!.url).toBe('/launcher/reset')
    })
  })

  describe('the panel', () => {
    it('opens, closes and toggles', () => {
      const store = useLauncherStore()
      store.open()
      expect(store.isOpen).toBe(true)
      store.toggle()
      expect(store.isOpen).toBe(false)
      store.toggle()
      expect(store.isOpen).toBe(true)
      store.close()
      expect(store.isOpen).toBe(false)
    })

    it('leaves the customize mode when it closes, so it opens as a plain grid next time', () => {
      const store = useLauncherStore()
      store.open()
      store.editing = true
      store.close()
      expect(store.editing).toBe(false)
    })
  })

  describe('a sign-out', () => {
    it('leaves nothing of the person who left', () => {
      const store = useLauncherStore()
      store.apply(serverState(['docs']))
      store.setBadges({ docs: 2 })
      store.open()
      store.editing = true

      store.reset()

      expect(store.pinned).toEqual([])
      expect(store.available).toEqual([])
      expect(store.badges).toEqual({})
      expect(store.isOpen).toBe(false)
      expect(store.editing).toBe(false)
      expect(store.loaded).toBe(false)
    })

    it('does not let a save that answers after it bring the list back', async () => {
      const store = useLauncherStore()
      store.apply(serverState(['docs']))
      const held = heldLayout()

      const saving = store.setPinned(['docs', 'repo'])
      await vi.waitFor(() => expect(held).toHaveLength(1))
      store.reset()
      held[0]!.answer()
      await saving

      expect(store.pinned).toEqual([])
      expect(store.hasApps).toBe(false)
    })
  })
})
