import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import MockAdapter from 'axios-mock-adapter'
import { useNotificationsStore } from './notifications'
import { setAdminClient, clearAdminClient } from './registry'
import { createAdminClient } from '../api/client'
import { adminEvents, clearAdminEvents, type AdminEventMap } from '../plugins/events'

const sampleData = (overrides: Partial<{ id: string; read_at: string | null }> = {}) => ({
  id: overrides.id ?? 'uuid-1',
  type: 'App\\Notifications\\TestNotif',
  data: { title: 'Hi', body: 'Hello' },
  read_at: overrides.read_at ?? null,
  created_at: '2026-01-01T00:00:00+00:00',
})

describe('notifications store', () => {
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

  it('starts empty', () => {
    const n = useNotificationsStore()
    expect(n.items).toEqual([])
    expect(n.unreadCount).toBe(0)
    expect(n.hasUnread).toBe(false)
  })

  it('hydrate sets unreadCount', () => {
    const n = useNotificationsStore()
    n.hydrate({
      csrf: '', baseUrl: '', apiUrl: '', locale: 'ru',
      availableLocales: [], theme: 'light', availableThemes: [],
      brand: {}, user: null, permissions: [], manifestVersion: null,
      plugins: [], unread_notifications_count: 5,
      config: { manifest: { etag: true }, bootstrap: { strategy: 'inline' } },
    })
    expect(n.unreadCount).toBe(5)
    expect(n.hasUnread).toBe(true)
  })

  it('load fetches list with filter and meta', async () => {
    const n = useNotificationsStore()
    mock.onGet(/\/notifications\/list/).reply(200, {
      success: true,
      payload: {
        data: [sampleData(), sampleData({ id: 'uuid-2' })],
        meta: { page: 1, per_page: 20, total: 2, last_page: 1, unread_count: 2 },
      },
    })

    await n.load('all', 1)
    expect(n.items).toHaveLength(2)
    expect(n.unreadCount).toBe(2)
    expect(n.lastFilter).toBe('all')
    expect(n.meta?.total).toBe(2)
  })

  it('loadUnread updates count + items only when filter=unread', async () => {
    const n = useNotificationsStore()
    n.lastFilter = 'all'

    mock.onGet('/notifications/unread').reply(200, {
      success: true,
      payload: { count: 3, data: [sampleData()] },
    })

    await n.loadUnread()
    expect(n.unreadCount).toBe(3)
    expect(n.items).toEqual([])  // filter не unread, items не подменяются
  })

  it('markAsRead optimistically updates state', async () => {
    const n = useNotificationsStore()
    n.items.push(sampleData())
    n.unreadCount = 1
    mock.onPost('/notifications/markAsRead').reply(200, {
      success: true,
      payload: { id: 'uuid-1', unread_count: 0 },
    })

    await n.markAsRead('uuid-1')
    expect(n.items[0].read_at).not.toBeNull()
    expect(n.unreadCount).toBe(0)
  })

  it('markAllAsRead resets count and fills read_at for unread', async () => {
    const n = useNotificationsStore()
    n.items.push(sampleData(), sampleData({ id: 'uuid-2', read_at: '2026-01-01' }))
    n.unreadCount = 1
    mock.onPost('/notifications/markAllAsRead').reply(200, {
      success: true,
      payload: { updated: 1, unread_count: 0 },
    })

    await n.markAllAsRead()
    expect(n.unreadCount).toBe(0)
    expect(n.items[0].read_at).not.toBeNull()
    expect(n.items[1].read_at).toBe('2026-01-01') // already read, not touched
  })

  it('destroy removes item and decrements count if unread', async () => {
    const n = useNotificationsStore()
    n.items.push(sampleData())
    n.unreadCount = 1
    mock.onPost('/notifications/destroy').reply(200, {
      success: true,
      payload: { id: 'uuid-1', unread_count: 0 },
    })

    await n.destroy('uuid-1')
    expect(n.items).toHaveLength(0)
    expect(n.unreadCount).toBe(0)
  })

  it('destroy does not decrement when item already read', async () => {
    const n = useNotificationsStore()
    n.items.push(sampleData({ read_at: '2026-01-01' }))
    n.unreadCount = 5
    mock.onPost('/notifications/destroy').reply(200, {
      success: true,
      payload: { id: 'uuid-1', unread_count: 5 },
    })

    await n.destroy('uuid-1')
    expect(n.unreadCount).toBe(5)
  })
})

type Change = AdminEventMap['notifications:change']

describe('notifications:change', () => {
  let mock: MockAdapter
  let seen: Change[]

  const levelled = (id: string, level?: string) => ({
    ...sampleData({ id }),
    data: { title: 'Secret title', body: 'Secret body', url: '/secret', ...(level === undefined ? {} : { level }) },
  })

  function arrived(n: ReturnType<typeof useNotificationsStore>, count: number): void {
    n.hydrate({
      csrf: '', baseUrl: '', apiUrl: '', locale: 'ru',
      availableLocales: [], theme: 'light', availableThemes: [],
      brand: {}, user: null, permissions: [], manifestVersion: null,
      plugins: [], unread_notifications_count: count,
      config: { manifest: { etag: true }, bootstrap: { strategy: 'inline' } },
    })
  }

  function unread(count: number, data: unknown[] = []): void {
    mock.onGet('/notifications/unread').reply(200, { success: true, payload: { count, data } })
  }

  beforeEach(() => {
    setActivePinia(createPinia())
    const client = createAdminClient({ baseURL: 'http://api.test' })
    setAdminClient(client)
    mock = new MockAdapter(client.raw)
    seen = []
    adminEvents.on('notifications:change', (p) => seen.push(p))
  })

  afterEach(() => {
    mock.reset()
    clearAdminClient()
    clearAdminEvents()
  })

  it('is silent for the count the page arrives with', () => {
    arrived(useNotificationsStore(), 5)

    expect(seen).toEqual([])
  })

  it('takes the first count as the starting point when nothing hydrated the store', async () => {
    const n = useNotificationsStore()
    unread(4, [levelled('a', 'error')])

    await n.loadUnread()

    expect(n.unreadCount).toBe(4)
    expect(seen).toEqual([])
  })

  it('reports the growth and the most severe level among the added ones only', async () => {
    const n = useNotificationsStore()
    arrived(n, 2)
    // Newest first. Three are new; the fourth is an old error that must not count.
    unread(5, [levelled('1', 'success'), levelled('2', 'info'), levelled('3'), levelled('4', 'error')])

    await n.loadUnread()

    expect(seen).toEqual([{ unread: 5, added: 3, level: 'success' }])
  })

  it('ranks error over warning over success over info', async () => {
    const n = useNotificationsStore()
    arrived(n, 0)
    unread(3, [levelled('1', 'info'), levelled('2', 'warning'), levelled('3', 'success')])
    await n.loadUnread()
    unread(5, [levelled('4', 'danger'), levelled('5', 'warning'), levelled('1', 'info')])
    await n.loadUnread()

    expect(seen.map((p) => p.level)).toEqual(['warning', 'error'])
  })

  it('counts a notification without a level as info', async () => {
    const n = useNotificationsStore()
    arrived(n, 0)
    unread(1, [levelled('1')])

    await n.loadUnread()

    expect(seen).toEqual([{ unread: 1, added: 1, level: 'info' }])
  })

  it('reports a fall with nothing added', async () => {
    const n = useNotificationsStore()
    arrived(n, 3)
    n.items.push(sampleData())
    mock.onPost('/notifications/markAsRead').reply(200, { success: true, payload: { id: 'uuid-1', unread_count: 2 } })

    await n.markAsRead('uuid-1')

    expect(seen).toEqual([{ unread: 2, added: 0, level: null }])
  })

  it('reports reading all and deleting an unread one', async () => {
    const n = useNotificationsStore()
    arrived(n, 2)
    n.items.push(sampleData())
    mock.onPost('/notifications/destroy').reply(200, { success: true, payload: { id: 'uuid-1', unread_count: 1 } })
    mock.onPost('/notifications/markAllAsRead').reply(200, { success: true, payload: { updated: 1, unread_count: 0 } })

    await n.destroy('uuid-1')
    await n.markAllAsRead()

    expect(seen).toEqual([
      { unread: 1, added: 0, level: null },
      { unread: 0, added: 0, level: null },
    ])
  })

  it('is silent when a re-read finds the same count', async () => {
    const n = useNotificationsStore()
    arrived(n, 2)
    unread(2, [levelled('1', 'error')])

    await n.loadUnread()

    expect(seen).toEqual([])
  })

  it('takes the level from the first page of the list, not from another filter or page', async () => {
    const n = useNotificationsStore()
    arrived(n, 0)
    const list = (count: number, page: number, data: unknown[]) =>
      mock.onGet(/\/notifications\/list/).reply(200, {
        success: true,
        payload: { data, meta: { page, per_page: 20, total: 9, last_page: 3, unread_count: count } },
      })

    list(1, 1, [levelled('1', 'error')])
    await n.load('all', 1)
    list(2, 2, [levelled('2', 'error')])
    await n.load('all', 2)
    list(3, 1, [levelled('3', 'error')])
    await n.load('read', 1)

    expect(seen).toEqual([
      { unread: 1, added: 1, level: 'error' },
      { unread: 2, added: 1, level: null },
      { unread: 3, added: 1, level: null },
    ])
  })

  it('never passes what the notification says', async () => {
    const n = useNotificationsStore()
    arrived(n, 0)
    unread(1, [levelled('1', 'success')])

    await n.loadUnread()

    const payload = JSON.stringify(seen)
    expect(payload).not.toContain('Secret')
    expect(payload).not.toContain('/secret')
    expect(Object.keys(seen[0]).sort()).toEqual(['added', 'level', 'unread'])
  })
})

describe('notifications polling', () => {
  let mock: MockAdapter
  let state: DocumentVisibilityState

  const unread = () => mock.history.get.filter((r) => r.url === '/notifications/unread').length

  beforeEach(() => {
    vi.useFakeTimers()
    setActivePinia(createPinia())
    const client = createAdminClient({ baseURL: 'http://api.test' })
    setAdminClient(client)
    mock = new MockAdapter(client.raw)
    mock.onGet('/notifications/unread').reply(200, { success: true, payload: { count: 1, data: [] } })
    state = 'visible'
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state })
  })

  afterEach(() => {
    useNotificationsStore().stopPolling()
    mock.reset()
    clearAdminClient()
    clearAdminEvents()
    vi.useRealTimers()
    Reflect.deleteProperty(document, 'visibilityState')
  })

  it('asks every period as a background request, and stops when told to', async () => {
    const flags: boolean[] = []
    adminEvents.on('request:start', (p) => flags.push(p.background))
    const n = useNotificationsStore()

    n.startPolling(60)
    await vi.advanceTimersByTimeAsync(59_999)
    expect(unread()).toBe(0)
    await vi.advanceTimersByTimeAsync(1)
    expect(unread()).toBe(1)
    await vi.advanceTimersByTimeAsync(60_000)
    expect(unread()).toBe(2)
    expect(flags).toEqual([true, true])

    n.stopPolling()
    await vi.advanceTimersByTimeAsync(300_000)
    expect(unread()).toBe(2)
  })

  it('polls nothing when the period is 0', async () => {
    const n = useNotificationsStore()

    n.startPolling(0)
    state = 'hidden'
    document.dispatchEvent(new Event('visibilitychange'))
    state = 'visible'
    document.dispatchEvent(new Event('visibilitychange'))
    await vi.advanceTimersByTimeAsync(600_000)

    expect(unread()).toBe(0)
  })

  it('skips the tick on a hidden tab and asks once the tab is visible again', async () => {
    const n = useNotificationsStore()
    n.startPolling(60)

    state = 'hidden'
    document.dispatchEvent(new Event('visibilitychange'))
    await vi.advanceTimersByTimeAsync(180_000)
    expect(unread()).toBe(0)

    state = 'visible'
    document.dispatchEvent(new Event('visibilitychange'))
    await vi.advanceTimersByTimeAsync(0)
    expect(unread()).toBe(1)
  })

  it('does not stack a request on a slow one', async () => {
    mock.reset()
    mock.onGet('/notifications/unread').reply(
      () => new Promise((resolve) => setTimeout(() => resolve([200, { success: true, payload: { count: 1, data: [] } }]), 150_000)),
    )
    const n = useNotificationsStore()

    n.startPolling(60)
    await vi.advanceTimersByTimeAsync(200_000)
    expect(unread()).toBe(1)

    await vi.advanceTimersByTimeAsync(50_000)
    expect(unread()).toBe(2)
  })

  it('survives a failed poll and keeps the count it had', async () => {
    mock.reset()
    mock.onGet('/notifications/unread').replyOnce(500).onGet('/notifications/unread').reply(200, { success: true, payload: { count: 4, data: [] } })
    const n = useNotificationsStore()
    n.unreadCount = 2

    n.startPolling(60)
    await vi.advanceTimersByTimeAsync(60_000)
    expect(n.unreadCount).toBe(2)

    await vi.advanceTimersByTimeAsync(60_000)
    expect(n.unreadCount).toBe(4)
  })

  it('resync takes the count as a new starting point with no event, and a later growth is one', async () => {
    const seen: Array<AdminEventMap['notifications:change']> = []
    adminEvents.on('notifications:change', (p) => seen.push(p))
    const n = useNotificationsStore()
    // The page arrived as a guest: hydrated with 0.
    n.unreadCount = 0
    mock.reset()
    mock.onGet('/notifications/unread').replyOnce(200, { success: true, payload: { count: 3, data: [] } })
    mock.onGet('/notifications/unread').reply(200, { success: true, payload: { count: 4, data: [{ ...sampleData({ id: 'new' }), data: { level: 'error' } }] } })
    n.hydrate({
      csrf: '', baseUrl: '', apiUrl: '', locale: 'ru',
      availableLocales: [], theme: 'light', availableThemes: [],
      brand: {}, user: null, permissions: [], manifestVersion: null,
      plugins: [], unread_notifications_count: 0,
      config: { manifest: { etag: true }, bootstrap: { strategy: 'inline' } },
    })

    await n.resync()
    expect(n.unreadCount).toBe(3)
    expect(seen).toEqual([])

    await n.loadUnread()
    expect(seen).toEqual([{ unread: 4, added: 1, level: 'error' }])
  })

  it('restarting replaces the old timer instead of doubling it', async () => {
    const n = useNotificationsStore()

    n.startPolling(60)
    n.startPolling(60)
    await vi.advanceTimersByTimeAsync(60_000)

    expect(unread()).toBe(1)
  })
})

describe('notifications reset', () => {
  let mock: MockAdapter

  const listOf = (count: number) => ({
    success: true,
    payload: {
      data: [sampleData({ id: `n${count}` })],
      meta: { page: 1, per_page: 20, total: count, last_page: 1, unread_count: count },
    },
  })
  const unreadOf = (count: number) => ({ success: true, payload: { count, data: [] } })
  const unreadAsked = () => mock.history.get.filter((r) => r.url === '/notifications/unread').length

  /** An answer the test sends when it decides to. */
  function later<T>(): { promise: Promise<T>; send: (value: T) => void } {
    let send!: (value: T) => void
    const promise = new Promise<T>((resolve) => { send = resolve })
    return { promise, send }
  }

  beforeEach(() => {
    setActivePinia(createPinia())
    const client = createAdminClient({ baseURL: 'http://api.test' })
    setAdminClient(client)
    mock = new MockAdapter(client.raw)
  })

  afterEach(() => {
    useNotificationsStore().stopPolling()
    mock.reset()
    clearAdminClient()
    clearAdminEvents()
    vi.useRealTimers()
  })

  it('forgets the list, the count, the filter and an open drawer', async () => {
    mock.onGet(/\/notifications\/list/).reply(200, listOf(2))
    const n = useNotificationsStore()
    await n.load('unread', 1)
    n.openDrawer()
    expect(n.items).toHaveLength(1)

    n.reset()

    expect(n.items).toEqual([])
    expect(n.unreadCount).toBe(0)
    expect(n.meta).toBeNull()
    expect(n.lastFilter).toBe('all')
    expect(n.isOpen).toBe(false)
    expect(n.loading).toBe(false)
  })

  it('is no event, and the first count of the next person is a starting point again', async () => {
    const seen: Array<AdminEventMap['notifications:change']> = []
    adminEvents.on('notifications:change', (p) => seen.push(p))
    const n = useNotificationsStore()
    mock.onGet('/notifications/unread').replyOnce(200, unreadOf(1))
    mock.onGet('/notifications/unread').replyOnce(200, unreadOf(3))
    mock.onGet('/notifications/unread').reply(200, unreadOf(7))
    await n.loadUnread()
    await n.loadUnread()
    expect(seen).toEqual([{ unread: 3, added: 2, level: null }])

    n.reset()
    await n.loadUnread()

    expect(n.unreadCount).toBe(7)
    expect(seen).toHaveLength(1)
  })

  it('does not bring back a list asked for before it', async () => {
    const slow = later<[number, unknown]>()
    mock.onGet(/\/notifications\/list/).reply(() => slow.promise)
    const n = useNotificationsStore()
    const pending = n.load('unread', 1)

    n.reset()
    slow.send([200, listOf(3)])
    await pending

    expect(n.items).toEqual([])
    expect(n.unreadCount).toBe(0)
    expect(n.meta).toBeNull()
    expect(n.lastFilter).toBe('all')
  })

  it('lets an old answer end without stopping the loading of a newer request', async () => {
    const first = later<[number, unknown]>()
    const second = later<[number, unknown]>()
    mock.onGet(/\/notifications\/list/).replyOnce(() => first.promise)
    mock.onGet(/\/notifications\/list/).replyOnce(() => second.promise)
    const n = useNotificationsStore()
    const old = n.load('all', 1)
    n.reset()
    const next = n.load('all', 1)

    first.send([200, listOf(3)])
    await old
    expect(n.loading).toBe(true)
    expect(n.items).toEqual([])

    second.send([200, listOf(5)])
    await next
    expect(n.loading).toBe(false)
    expect(n.unreadCount).toBe(5)
  })

  it('does not bring back a count asked for before it', async () => {
    const slow = later<[number, unknown]>()
    mock.onGet('/notifications/unread').reply(() => slow.promise)
    const n = useNotificationsStore()
    const pending = n.loadUnread()

    n.reset()
    slow.send([200, unreadOf(9)])
    await pending

    expect(n.unreadCount).toBe(0)
  })

  it('does not let a slow poll of the person who left block the first read of the next one', async () => {
    const slow = later<[number, unknown]>()
    mock.onGet('/notifications/unread').replyOnce(() => slow.promise)
    mock.onGet('/notifications/unread').reply(200, unreadOf(4))
    const n = useNotificationsStore()
    const old = n.resync()

    n.reset()
    await n.resync()
    expect(unreadAsked()).toBe(2)
    expect(n.unreadCount).toBe(4)

    slow.send([200, unreadOf(9)])
    await old
    expect(n.unreadCount).toBe(4)
  })

  it('stops the poll', async () => {
    vi.useFakeTimers()
    mock.onGet('/notifications/unread').reply(200, unreadOf(1))
    const n = useNotificationsStore()
    n.startPolling(30)

    n.reset()
    await vi.advanceTimersByTimeAsync(120_000)

    expect(unreadAsked()).toBe(0)
  })
})
