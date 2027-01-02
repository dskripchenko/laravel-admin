import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { mount, RouterLinkStub } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'
import { createRouter, createMemoryHistory } from 'vue-router'
import { defineComponent, h } from 'vue'
import MockAdapter from 'axios-mock-adapter'
import AdminTopBar from './AdminTopBar.vue'
import { setAdminClient, clearAdminClient } from '../../stores/registry'
import { createAdminClient } from '../../api/client'
import { useAuthStore } from '../../stores/auth'
import { useThemeStore } from '../../stores/theme'
import { useLocaleStore } from '../../stores/locale'
import { useNotificationsStore } from '../../stores/notifications'
import { useLauncherStore } from '../../stores/launcher'
import type { AdminBootstrap, AdminUser } from '../../types/bootstrap'

const Stub = defineComponent({ name: 'Stub', render: () => h('div') })

const mkUser = (): AdminUser => ({
  id: 1, name: 'Alice Wonder', email: 'a@a',
  avatar: null, locale: null, theme: null, twoFactorEnabled: false,
})
const mkBootstrap = (overrides: Partial<AdminBootstrap> = {}): AdminBootstrap => ({
  csrf: '', baseUrl: '', apiUrl: '', locale: 'ru',
  availableLocales: ['ru', 'en'], theme: 'light', availableThemes: ['light', 'dark'],
  brand: {}, user: null, permissions: [], manifestVersion: null,
  plugins: [], unread_notifications_count: 0,
  config: { manifest: { etag: true }, bootstrap: { strategy: 'inline' } },
  ...overrides,
})

const mkRouter = () =>
  createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', name: 'admin.home', component: Stub },
      { path: '/notifications', name: 'admin.notifications', component: Stub },
      { path: '/profile', name: 'admin.profile', component: Stub },
      { path: '/login', name: 'admin.login', component: Stub },
    ],
  })

describe('AdminTopBar', () => {
  let mock: MockAdapter

  beforeEach(() => {
    setActivePinia(createPinia())
    const client = createAdminClient({ baseURL: 'http://api.test' })
    setAdminClient(client)
    mock = new MockAdapter(client.raw)

    useAuthStore().hydrate(mkBootstrap({ user: mkUser() }))
    useThemeStore().hydrate(mkBootstrap())
    useLocaleStore().hydrate(mkBootstrap())
  })

  afterEach(() => {
    mock.reset()
    clearAdminClient()
  })

  async function mountBar(props: Record<string, unknown> = {}) {
    const router = mkRouter()
    await router.push('/')
    await router.isReady()
    return mount(AdminTopBar, {
      props,
      global: {
        plugins: [router],
        stubs: {
          RouterLink: RouterLinkStub,
          // LocaleSwitcher and UserMenu use UidMenu inside — a popover and a
          // teleport — which hangs jsdom. At the TopBar level we test our own
          // composition alone, keeping NotificationBell, which is a plain
          // router-link plus a badge with no UidMenu.
          LocaleSwitcher: { template: '<div class="stub-locale-switcher"><span data-icon="globe" /></div>' },
          UserMenu: { template: '<div class="stub-user-menu"></div>' },
        },
      },
    })
  }

  it('renders 4 widgets in actions area', async () => {
    const wrapper = await mountBar()
    // The topbar holds ThemeToggle, LocaleSwitcher, NotificationBell and
    // UserMenu, so we look for their particular icon attributes.
    expect(wrapper.find('[data-icon="bell"]').exists()).toBe(true)
    expect(wrapper.find('[data-icon="moon"]').exists()).toBe(true)
    expect(wrapper.find('[data-icon="globe"]').exists()).toBe(true)
  })

  it('puts the app launcher right before the bell once the person has a shortcut', async () => {
    useLauncherStore().apply({
      pinned: [{ key: 'docs', label: 'Docs', icon: null, href: '/docs', target: 'same', group: null, mode: 'default', order: 0, badge: null, source: 'registry' }],
      available: [],
    })
    const wrapper = await mountBar()

    const order = wrapper.findAll('[data-icon]').map((el) => el.attributes('data-icon'))
    expect(order).toContain('layout-grid')
    expect(order.indexOf('layout-grid') + 1).toBe(order.indexOf('bell'))
  })

  it('draws no launcher button for a person without shortcuts', async () => {
    const wrapper = await mountBar()

    expect(wrapper.find('[data-testid="launcher-button"]').exists()).toBe(false)
    expect(wrapper.find('[data-icon="layout-grid"]').exists()).toBe(false)
    // The rest of the bar is as it was.
    expect(wrapper.find('[data-icon="bell"]').exists()).toBe(true)
  })

  it('renders breadcrumbs with current marker on last', async () => {
    const wrapper = await mountBar({
      breadcrumbs: [
        { label: 'Контент', to: '/' },
        { label: 'Articles', to: '/r/articles' },
        { label: 'Введение в Laravel 12' },
      ],
    })
    expect(wrapper.find('.admin-topbar__breadcrumbs').text()).toContain('Введение в Laravel 12')
    // The crumbs with a target are router links to it.
    const links = wrapper.findAllComponents(RouterLinkStub)
      .filter((l) => l.classes('uid-breadcrumb__link'))
    expect(links.map((l) => l.props('to'))).toEqual(['/', '/r/articles'])
    // The last one is the current page and is not a link.
    const current = wrapper.find('.admin-topbar__breadcrumbs [aria-current="page"]')
    expect(current.text()).toBe('Введение в Laravel 12')
    expect(wrapper.findAll('.admin-topbar__breadcrumbs [aria-current="page"]')).toHaveLength(1)
  })

  it('collapses the trail against the whole bar and lets the first crumb fold too', async () => {
    const wrapper = await mountBar({
      breadcrumbs: [{ label: 'Shop', to: '/' }, { label: 'Products', to: '/r/products' }, { label: 'Editing' }],
    })
    const trail = wrapper.findComponent({ name: 'UidBreadcrumb' })
    expect(trail.props('collapse')).toBe(true)
    expect(trail.props('collapseFirst')).toBe(true)
    // The trail's wrapper is sized by its content; the bar's width tells when the room grows.
    expect(trail.props('container')).toBe('.admin-topbar')
  })

  it('leaves a crumb whose route is not registered yet a plain caption', async () => {
    const wrapper = await mountBar({
      breadcrumbs: [{ label: 'Orders', to: { name: 'admin.resource.orders.index' } }, { label: 'Editing' }],
    })
    expect(wrapper.find('.admin-topbar__breadcrumbs .uid-breadcrumb__text').text()).toBe('Orders')
    expect(wrapper.findAll('.admin-topbar__breadcrumbs .uid-breadcrumb__link')).toHaveLength(0)
  })

  it('renders a crumb without a target as plain text, not as the current page', async () => {
    const wrapper = await mountBar({
      breadcrumbs: [{ label: 'Контент' }, { label: 'Articles' }],
    })
    const text = wrapper.find('.admin-topbar__breadcrumbs .uid-breadcrumb__text')
    expect(text.text()).toBe('Контент')
    expect(wrapper.find('.admin-topbar__breadcrumbs [aria-current="page"]').text()).toBe('Articles')
  })

  it('renders ⌘K command-palette pill in default search slot', async () => {
    const wrapper = await mountBar()
    expect(wrapper.find('.admin-topbar__search').text()).toContain('⌘K')
  })

  it('emits toggle-sidebar on collapse-toggle click', async () => {
    const wrapper = await mountBar({ showCollapseToggle: true })
    const btn = wrapper.find('[data-icon="panel-left"]')
    expect(btn.exists()).toBe(true)
    await btn.element.parentElement!.dispatchEvent(new Event('click', { bubbles: true }))
    // wait micro
    await new Promise((r) => setTimeout(r, 0))
    // A direct DOM click may not reach the Vue handler, so we go through the wrapper.
    const collapseBtn = wrapper.findAll('.admin-topbar__icon-btn')[0]
    await collapseBtn.trigger('click')
    expect(wrapper.emitted('toggle-sidebar')).toBeTruthy()
  })

  it('hides collapse-toggle when showCollapseToggle=false', async () => {
    const wrapper = await mountBar({ showCollapseToggle: false })
    expect(wrapper.find('[data-icon="panel-left"]').exists()).toBe(false)
  })

  it('shows unread badge in NotificationBell', async () => {
    useNotificationsStore().unreadCount = 7
    const wrapper = await mountBar()
    expect(wrapper.find('.admin-topbar__bell-badge').text()).toBe('7')
  })

  it('hides bell badge when no unread', async () => {
    useNotificationsStore().unreadCount = 0
    const wrapper = await mountBar()
    expect(wrapper.find('.admin-topbar__bell-badge').exists()).toBe(false)
  })

  it('caps bell badge at 99+', async () => {
    useNotificationsStore().unreadCount = 250
    const wrapper = await mountBar()
    expect(wrapper.find('.admin-topbar__bell-badge').text()).toBe('99+')
  })
})
