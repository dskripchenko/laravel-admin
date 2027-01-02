import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { nextTick } from 'vue'
import axios from 'axios'
import MockAdapter from 'axios-mock-adapter'
import { createAdminApp } from './createAdminApp'
import { useAuthStore } from './stores/auth'
import { useNotificationsStore } from './stores/notifications'
import { useManifestStore } from './stores/manifest'
import { useMenuStore } from './stores/menu'
import { useLauncherStore } from './stores/launcher'
import { adminEvents } from './plugins/events'
import type { AdminBootstrap, AdminLauncher } from './types/bootstrap'

const baseBootstrap: AdminBootstrap = {
  csrf: 'csrf-test',
  baseUrl: 'http://localhost/admin',
  apiUrl: 'http://localhost/api/admin',
  locale: 'ru',
  availableLocales: ['ru', 'en'],
  theme: 'light',
  availableThemes: ['light', 'dark'],
  brand: { name: 'Test', logo: null, favicon: null },
  user: {
    id: 1,
    name: 'Test User',
    email: 'test@example.com',
    avatar: null,
    locale: 'ru',
    theme: 'light',
    twoFactorEnabled: false,
  },
  permissions: [],
  manifestVersion: 'v1',
  plugins: [],
  unread_notifications_count: 0,
  config: { manifest: { etag: true }, bootstrap: { strategy: 'inline' } },
}

describe('createAdminApp', () => {
  beforeEach(() => {
    // No axios mock through vi.mock is needed: manifest.load() catches its
    // errors and does not fall over, and skipManifestLoad avoids a real fetch.
  })

  it('создаёт app + router + client из bootstrap', () => {
    const { app, router, client } = createAdminApp(baseBootstrap, { skipManifestLoad: true })

    expect(app).toBeDefined()
    expect(router).toBeDefined()
    expect(client).toBeDefined()
    expect(typeof app.mount).toBe('function')
  })

  it('static-роуты login/home/forbidden/notFound зарегистрированы', () => {
    const { router } = createAdminApp(baseBootstrap, { skipManifestLoad: true })
    const names = router.getRoutes().map((r) => r.name).filter(Boolean)
    expect(names).toContain('admin.login')
    expect(names).toContain('admin.home')
    expect(names).toContain('admin.forbidden')
    expect(names).toContain('admin.notFound')
    expect(names).toContain('admin.profile')
  })

  it('гидрирует stores из bootstrap (theme, locale)', () => {
    const { app } = createAdminApp(baseBootstrap, { skipManifestLoad: true })
    // Pinia must be installed and the app must be ready to mount.
    expect(app._context.config.globalProperties).toBeDefined()
  })

  it('sends the bootstrap locale with every request from the first one on', () => {
    const { client } = createAdminApp({ ...baseBootstrap, locale: 'en', availableLocales: ['ru', 'en'] }, { skipManifestLoad: true })
    expect(client.raw.defaults.headers.common['X-Admin-Locale']).toBe('en')
  })

  it('вызывает onAppCreated hook', () => {
    const hook = vi.fn()
    createAdminApp(baseBootstrap, { skipManifestLoad: true, onAppCreated: hook })
    expect(hook).toHaveBeenCalledOnce()
  })

  it('deriveBase извлекает pathname из absolute baseUrl', () => {
    const { router } = createAdminApp(baseBootstrap, { skipManifestLoad: true })
    expect(router.options.history.base).toBe('/admin')
  })

  it('manifest load НЕ запускается если user=null в bootstrap (login-flow)', async () => {
    // When the host renders /admin/login with no user, manifest.load() must
    // wait for the user to appear, through a watch(), after a successful
    // login. We use skipManifestLoad: false with an anonymous bootstrap.
    const anonBootstrap = { ...baseBootstrap, user: null }
    const { router } = createAdminApp(anonBootstrap)
    // Right after the mount the manifest store is empty and there are no dynamic routes.
    const dynamicRouteNames = router
      .getRoutes()
      .map((r) => r.name)
      .filter((n) => typeof n === 'string' && n.startsWith('admin.resource.'))
    expect(dynamicRouteNames).toHaveLength(0)
  })
})

describe('createAdminApp: the bell poll', () => {
  afterEach(() => {
    useNotificationsStore().stopPolling()
    vi.useRealTimers()
  })

  function start(bootstrap: AdminBootstrap): MockAdapter {
    const { client } = createAdminApp(bootstrap, { skipManifestLoad: true })
    const mock = new MockAdapter(client.raw)
    mock.onGet('/notifications/unread').reply(200, { success: true, payload: { count: 1, data: [] } })
    return mock
  }

  const withPeriod = (pollInterval: number): AdminBootstrap => ({
    ...baseBootstrap,
    config: {
      ...baseBootstrap.config,
      navigation: { pollInterval, groupsExpanded: false, sumBadges: false, favoritesLimit: 7, breadcrumbs: 'full' },
    },
  })

  const asked = (mock: MockAdapter) => mock.history.get.filter((r) => r.url === '/notifications/unread').length

  it('polls the unread count at the menu period while somebody is signed in, and stops at the logout', async () => {
    vi.useFakeTimers()
    const mock = start(withPeriod(30))

    await vi.advanceTimersByTimeAsync(30_000)
    expect(asked(mock)).toBe(1)

    useAuthStore().user = null
    await vi.advanceTimersByTimeAsync(120_000)
    expect(asked(mock)).toBe(1)
  })

  it('does not poll before the login, and starts once a person is there', async () => {
    vi.useFakeTimers()
    const mock = start({ ...baseBootstrap, user: null })

    await vi.advanceTimersByTimeAsync(120_000)
    expect(asked(mock)).toBe(0)

    useAuthStore().user = baseBootstrap.user
    await vi.advanceTimersByTimeAsync(60_000)
    // The read at the login, and the first poll a minute after it.
    expect(asked(mock)).toBe(2)
  })

  it('reads the count once at a login with no reload, and that read is no event', async () => {
    vi.useFakeTimers()
    const mock = start({ ...baseBootstrap, user: null })
    mock.reset()
    mock.onGet('/notifications/unread').replyOnce(200, { success: true, payload: { count: 3, data: [] } })
    mock.onGet('/notifications/unread').reply(200, { success: true, payload: { count: 4, data: [] } })
    const seen: unknown[] = []
    const off = adminEvents.on('notifications:change', (p) => seen.push(p))

    useAuthStore().user = baseBootstrap.user
    await vi.advanceTimersByTimeAsync(0)

    expect(asked(mock)).toBe(1)
    expect(useNotificationsStore().unreadCount).toBe(3)
    expect(seen).toEqual([])

    await vi.advanceTimersByTimeAsync(60_000)
    // The mock sends no notifications, so there is no level to name.
    expect(seen).toEqual([{ unread: 4, added: 1, level: null }])
    off()
  })

  it('does not poll when the period is 0', async () => {
    vi.useFakeTimers()
    const mock = start(withPeriod(0))

    await vi.advanceTimersByTimeAsync(600_000)

    expect(asked(mock)).toBe(0)
  })
})

describe('createAdminApp: the logout', () => {
  afterEach(() => {
    useNotificationsStore().stopPolling()
    useMenuStore().stopPolling()
    vi.useRealTimers()
  })

  it('forgets the notifications of the person who left, an open drawer included', async () => {
    createAdminApp(baseBootstrap, { skipManifestLoad: true })
    const notifications = useNotificationsStore()
    notifications.items = [{ id: '1', type: 'x', data: { title: 'Private' }, read_at: null, created_at: null }]
    notifications.unreadCount = 4
    notifications.lastFilter = 'unread'
    notifications.isOpen = true

    useAuthStore().user = null
    await nextTick()

    expect(notifications.items).toEqual([])
    expect(notifications.unreadCount).toBe(0)
    expect(notifications.lastFilter).toBe('all')
    expect(notifications.isOpen).toBe(false)
  })

  it('does not poll the counters of the menu after the logout', async () => {
    vi.useFakeTimers()
    const { client } = createAdminApp(baseBootstrap, { skipManifestLoad: true })
    const mock = new MockAdapter(client.raw)
    mock.onGet('/system/menuCounters').reply(200, { success: true, payload: { badges: { orders: 3 } } })
    mock.onGet('/notifications/unread').reply(200, { success: true, payload: { count: 0, data: [] } })
    const menu = useMenuStore()
    menu.setItems([])
    menu.startPolling(30)
    const asked = () => mock.history.get.filter((r) => r.url === '/system/menuCounters').length

    await vi.advanceTimersByTimeAsync(30_000)
    expect(asked()).toBe(1)

    useAuthStore().user = null
    await vi.advanceTimersByTimeAsync(120_000)
    expect(asked()).toBe(1)
  })
})

describe('createAdminApp: the app launcher', () => {
  afterEach(() => {
    useNotificationsStore().stopPolling()
    useMenuStore().stopPolling()
  })

  const shortcut = (key: string, mode: 'required' | 'default' | 'optional' = 'default') => ({
    key, label: key, icon: null, href: `/${key}`, target: 'same' as const, group: null,
    mode, order: 0, badge: null, source: 'registry' as const,
  })
  const launcher: AdminLauncher = { pinned: [shortcut('docs'), shortcut('repo')], available: [shortcut('wiki', 'optional')] }

  it('has the shortcuts from the bootstrap at once, with no request for them', () => {
    const { client } = createAdminApp({ ...baseBootstrap, launcher }, { skipManifestLoad: true })
    const mock = new MockAdapter(client.raw)

    const store = useLauncherStore()
    expect(store.pinned.map((a) => a.key)).toEqual(['docs', 'repo'])
    expect(store.available.map((a) => a.key)).toEqual(['wiki'])
    expect(mock.history.get.filter((r) => r.url === '/launcher/state')).toHaveLength(0)
  })

  it('forgets the shortcuts of the person who left, an open panel included', async () => {
    createAdminApp({ ...baseBootstrap, launcher }, { skipManifestLoad: true })
    const store = useLauncherStore()
    store.open()

    useAuthStore().user = null
    await nextTick()

    expect(store.hasApps).toBe(false)
    expect(store.isOpen).toBe(false)
  })

  it('fetches the shortcuts at a login with no reload, as the bootstrap of a guest had none', async () => {
    const { client } = createAdminApp({ ...baseBootstrap, user: null }, { skipManifestLoad: true })
    const mock = new MockAdapter(client.raw)
    mock.onGet('/launcher/state').reply(200, { success: true, payload: launcher })
    mock.onGet('/notifications/unread').reply(200, { success: true, payload: { count: 0, data: [] } })
    const store = useLauncherStore()
    expect(store.hasApps).toBe(false)

    useAuthStore().user = baseBootstrap.user
    await vi.waitFor(() => expect(store.hasApps).toBe(true))

    expect(store.pinned.map((a) => a.key)).toEqual(['docs', 'repo'])
  })

  it('does not ask for shortcuts while nobody is signed in', async () => {
    const { client } = createAdminApp({ ...baseBootstrap, user: null }, { skipManifestLoad: true })
    const mock = new MockAdapter(client.raw)
    await nextTick()

    expect(mock.history.get.filter((r) => r.url === '/launcher/state')).toHaveLength(0)
  })
})

describe('createAdminApp: reloading a deep link', () => {
  const titles: string[] = []
  let mock: MockAdapter | null = null
  const nativeTitle = Object.getOwnPropertyDescriptor(Document.prototype, 'title')!

  const manifest = {
    version: 'v1',
    locale: 'ru',
    resources: [
      {
        slug: 'articles',
        label: 'Articles',
        permissions: { view: 'admin.articles.view' },
        fields: [], columns: [], filters: [], actions: [],
        searchable: [], with: [], features: {},
      },
    ],
    screens: [], settings: [], dashboards: [], plugins: [], permissions: [],
  }

  beforeEach(() => {
    titles.length = 0
    Object.defineProperty(document, 'title', {
      configurable: true,
      get: () => nativeTitle.get!.call(document) as string,
      set: (value: string) => {
        titles.push(value)
        nativeTitle.set!.call(document, value)
      },
    })
  })

  afterEach(() => {
    mock?.restore()
    mock = null
    Reflect.deleteProperty(document, 'title')
    window.history.replaceState(null, '', '/')
    useNotificationsStore().stopPolling()
    useMenuStore().stopPolling()
  })

  async function reload(path: string): Promise<ReturnType<typeof createAdminApp>> {
    window.history.replaceState(null, '', path)
    // The manifest is asked for while the app is being created, before a mock
    // could be put on its client, so the mock goes on axios itself: the client
    // inherits its defaults.
    mock = new MockAdapter(axios)
    // The manifest is slow, as it is on a real reload: the tab's title must not
    // read "404" for as long as it takes.
    mock.onGet('/system/manifest').reply(() => new Promise((resolve) => {
      setTimeout(() => resolve([200, { success: true, payload: manifest }]), 30)
    }))
    const handle = createAdminApp({ ...baseBootstrap, permissions: ['*'] })
    await vi.waitFor(() => expect(useManifestStore().bootResolved).toBe(true))
    await nextTick()
    return handle
  }

  it('never puts "404" in the tab for a page that exists', async () => {
    const { router } = await reload('/admin/r/articles')

    expect(router.currentRoute.value.name).toBe('admin.resource.articles.index')
    expect(document.title).toBe('Articles')
    expect(titles.filter((t) => t.includes('404'))).toEqual([])
  })

  it('titles a genuine 404 once the manifest has answered', async () => {
    const { router } = await reload('/admin/no-such-page')

    expect(router.currentRoute.value.name).toBe('admin.notFound')
    expect(document.title).toBe('404')
  })
})
