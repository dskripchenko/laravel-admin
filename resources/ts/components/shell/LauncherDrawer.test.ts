import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h, nextTick } from 'vue'
import { setActivePinia, createPinia } from 'pinia'
import { createRouter, createMemoryHistory } from 'vue-router'
import { useToast } from '@dskripchenko/ui'
import LauncherDrawer from './LauncherDrawer.vue'
import { useLauncherStore } from '../../stores/launcher'
import type { AdminLauncherApp } from '../../types/bootstrap'

/**
 * The panel of the app launcher, with the UI kit's UidAppLauncher inside. The
 * markup is teleported into the body, so the document is what we look at.
 */
const app = (key: string, over: Partial<AdminLauncherApp> = {}): AdminLauncherApp => ({
  key, label: key, icon: null, href: `/${key}`, target: 'same', group: null,
  mode: 'default', order: 0, badge: null, source: 'registry', ...over,
})

const Page = defineComponent({ render: () => h('div') })

// The panel lives under /admin here, like a host that mounts it on a prefix.
const apps = [
  app('home', { label: 'Admin', href: '/admin', mode: 'required' }),
  app('reports', { label: 'Reports', href: '/admin/reports' }),
  app('docs', { label: 'Docs', href: 'https://docs.example.test/', target: 'blank' }),
  app('repo', { label: 'Repo', href: 'https://git.example.test/team' }),
  app('tools', { label: 'Tools', href: '/adminreports' }),
  app('missing', { label: 'Missing', href: '/admin/no-such-page' }),
]

const wrappers: VueWrapper[] = []
const fetchStub = vi.fn()

async function mountDrawer(pinned: AdminLauncherApp[] = apps, available: AdminLauncherApp[] = []) {
  const router = createRouter({
    history: createMemoryHistory('/admin'),
    routes: [
      { path: '/', name: 'admin.home', component: Page },
      { path: '/reports', name: 'admin.reports', component: Page },
      { path: '/:pathMatch(.*)*', name: 'admin.notFound', component: Page },
    ],
  })
  await router.push('/')
  await router.isReady()

  const store = useLauncherStore()
  store.apply({ pinned, available })
  const wrapper = mount(LauncherDrawer, { attachTo: document.body, global: { plugins: [router] } })
  wrappers.push(wrapper)
  return { wrapper, router, store }
}

async function openedDrawer(pinned: AdminLauncherApp[] = apps, available: AdminLauncherApp[] = []) {
  const made = await mountDrawer(pinned, available)
  made.store.open()
  await nextTick()
  return made
}

const tile = (key: string) => document.querySelector<HTMLElement>(`.uid-app-launcher__tile[data-key="${key}"]`)!

/**
 * A click the way a browser gets it, told whether the panel took it over.
 * jsdom cannot navigate, so a click nobody prevented is stopped here, after
 * the panel has had its say.
 */
function click(el: Element, init: MouseEventInit = {}): { prevented: boolean } {
  const result = { prevented: false }
  const sink = (event: Event) => {
    result.prevented = event.defaultPrevented
    event.preventDefault()
  }
  document.addEventListener('click', sink, { once: true })
  el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, button: 0, ...init }))
  document.removeEventListener('click', sink)
  return result
}

const toasts = () => useToast().toasts.value.map((t) => t.message)

beforeEach(() => {
  setActivePinia(createPinia())
  useToast().clear()
  fetchStub.mockReset().mockResolvedValue({ ok: true, json: async () => ({ success: true, payload: { count: 0 } }) })
  vi.stubGlobal('fetch', fetchStub)
})

afterEach(() => {
  while (wrappers.length) wrappers.pop()!.unmount()
  document.body.innerHTML = ''
  vi.unstubAllGlobals()
})

describe('LauncherDrawer', () => {
  describe('the panel', () => {
    it('draws nothing while it is closed', async () => {
      await mountDrawer()
      expect(document.querySelector('.admin-launcher-drawer')).toBeNull()
    })

    it('is a dialog titled "Приложения" with the pinned shortcuts as a grid, in order', async () => {
      await openedDrawer()

      const dialog = document.querySelector('.admin-launcher-drawer')!
      expect(dialog.getAttribute('role')).toBe('dialog')
      const titleId = dialog.getAttribute('aria-labelledby')!
      expect(document.getElementById(titleId)?.textContent).toBe('Приложения')

      const keys = [...document.querySelectorAll('.uid-app-launcher__tile')].map((a) => a.getAttribute('data-key'))
      expect(keys).toEqual(['home', 'reports', 'docs', 'repo', 'tools', 'missing'])
    })

    it('closes from its button, the backdrop and Escape', async () => {
      const { store } = await openedDrawer()

      document.querySelector<HTMLElement>('.admin-drawer__close')!.click()
      expect(store.isOpen).toBe(false)

      store.open()
      await nextTick()
      document.querySelector<HTMLElement>('.admin-drawer__backdrop')!.click()
      expect(store.isOpen).toBe(false)

      store.open()
      await nextTick()
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
      expect(store.isOpen).toBe(false)
    })

    it('offers to customize only when there is something to change', async () => {
      await openedDrawer([app('home', { mode: 'required' })], [])
      expect(document.querySelector('[data-test="app-launcher-toggle"]')).toBeNull()
      wrappers.pop()!.unmount()
      document.body.innerHTML = ''

      setActivePinia(createPinia())
      await openedDrawer()
      expect(document.querySelector('[data-test="app-launcher-toggle"]')).not.toBeNull()
    })
  })

  describe('following a shortcut', () => {
    it('takes an address inside the panel through the router, without reloading, and closes', async () => {
      const { store, router } = await openedDrawer()

      const { prevented } = click(tile('reports'))
      await flushPromises()

      expect(prevented).toBe(true)
      expect(router.currentRoute.value.path).toBe('/reports')
      expect(store.isOpen).toBe(false)
    })

    it('knows the panel root by its own address', async () => {
      const { store, router } = await openedDrawer()
      await router.push('/reports')

      const { prevented } = click(tile('home'))
      await flushPromises()

      expect(prevented).toBe(true)
      expect(router.currentRoute.value.path).toBe('/')
      expect(store.isOpen).toBe(false)
    })

    it('leaves an address of another site to the browser and still closes the panel', async () => {
      const { store, router } = await openedDrawer()

      const { prevented } = click(tile('repo'))
      await flushPromises()

      expect(prevented).toBe(false)
      expect(router.currentRoute.value.path).toBe('/')
      expect(store.isOpen).toBe(false)
    })

    it('leaves to the browser a path that only starts like the panel prefix', async () => {
      // /adminreports is not under /admin: without the prefix check its tail, "reports", would be a page.
      const { store, router } = await openedDrawer()

      const { prevented } = click(tile('tools'))
      await flushPromises()

      expect(prevented).toBe(false)
      expect(router.currentRoute.value.path).toBe('/')
      expect(store.isOpen).toBe(false)
    })

    it('leaves to the browser a path under the prefix that the panel has no page for', async () => {
      const { router } = await openedDrawer()

      const { prevented } = click(tile('missing'))
      await flushPromises()

      expect(prevented).toBe(false)
      expect(router.currentRoute.value.path).toBe('/')
    })

    it('keeps the panel for the next link when one opens in a new tab', async () => {
      const { store, router } = await openedDrawer()

      const { prevented } = click(tile('docs'))
      await flushPromises()

      expect(prevented).toBe(false)
      expect(store.isOpen).toBe(true)
      expect(router.currentRoute.value.path).toBe('/')
    })

    it.each([
      ['ctrl', { ctrlKey: true }],
      ['meta', { metaKey: true }],
      ['shift', { shiftKey: true }],
      ['alt', { altKey: true }],
      ['the middle button', { button: 1 }],
    ])('leaves a click with %s to the browser and keeps the panel', async (_name, init) => {
      const { store, router } = await openedDrawer()

      const { prevented } = click(tile('reports'), init)
      await flushPromises()

      expect(prevented).toBe(false)
      expect(store.isOpen).toBe(true)
      expect(router.currentRoute.value.path).toBe('/')
    })
  })

  describe('customizing', () => {
    async function editing() {
      const made = await openedDrawer()
      made.store.editing = true
      await nextTick()
      return made
    }
    const removeOf = (key: string) =>
      document.querySelector<HTMLElement>(`.uid-app-launcher__row[data-key="${key}"] [data-test="app-launcher-remove"]`)!

    it('hands the new set to the store as the person changes it', async () => {
      const { store } = await editing()
      const save = vi.fn(async () => undefined)
      store.setPinned = save

      removeOf('reports').click()

      expect(save).toHaveBeenCalledWith(['home', 'docs', 'repo', 'tools', 'missing'])
    })

    it('adds an available shortcut at the end', async () => {
      const { store } = await openedDrawer(apps.slice(0, 2), [app('wiki', { label: 'Wiki', mode: 'optional' })])
      store.editing = true
      await nextTick()
      const save = vi.fn(async () => undefined)
      store.setPinned = save

      document.querySelector<HTMLElement>('[data-test="app-launcher-add"]')!.click()

      expect(save).toHaveBeenCalledWith(['home', 'reports', 'wiki'])
    })

    it('says so when the server refuses a change', async () => {
      const { store } = await editing()
      store.setPinned = vi.fn(async () => {
        throw new Error('refused')
      })

      removeOf('reports').click()
      await flushPromises()

      expect(toasts()).toContain('Не удалось сохранить набор приложений.')
    })

    it('goes back to the defaults on request', async () => {
      const { store } = await editing()
      const reset = vi.fn(async () => undefined)
      store.resetLayout = reset

      document.querySelector<HTMLElement>('[data-test="app-launcher-reset"]')!.click()
      await flushPromises()

      expect(reset).toHaveBeenCalledTimes(1)
      expect(toasts()).toEqual([])
    })

    it('says so when the defaults cannot be restored', async () => {
      const { store } = await editing()
      store.resetLayout = vi.fn(async () => {
        throw new Error('refused')
      })

      document.querySelector<HTMLElement>('[data-test="app-launcher-reset"]')!.click()
      await flushPromises()

      expect(toasts()).toContain('Не удалось вернуть набор приложений по умолчанию.')
    })
  })

  describe('the counters', () => {
    const counted = [
      app('chat', { label: 'Chat', href: '/chat', badge: '/chat/api/unread' }),
      app('mail', { label: 'Mail', href: 'https://mail.example.test/', badge: 'https://mail.example.test/api/unread' }),
      app('docs', { label: 'Docs', href: 'https://docs.example.test/' }),
    ]

    it('asks the shortcuts that name a counter, closed or not, and keeps the answers in the store', async () => {
      fetchStub.mockImplementation(async (url: string) => ({
        ok: true,
        json: async () => ({ success: true, payload: { count: url.includes('chat') ? 3 : 1 } }),
      }))

      const { store } = await mountDrawer(counted)
      await flushPromises()

      // A path on this host is asked as a full address; the one without a counter is not asked at all.
      expect(fetchStub.mock.calls.map((c) => c[0])).toEqual([
        `${window.location.origin}/chat/api/unread`,
        'https://mail.example.test/api/unread',
      ])
      expect(store.isOpen).toBe(false)
      expect(store.badges).toEqual({ chat: 3, mail: 1 })
      expect(store.badgeTotal).toBe(4)
    })

    it('shows them on the tiles when the panel is opened', async () => {
      fetchStub.mockResolvedValue({ ok: true, json: async () => ({ success: true, payload: { count: 3 } }) })
      const { store } = await mountDrawer(counted.slice(0, 1))
      await flushPromises()

      store.open()
      await nextTick()

      expect(tile('chat').getAttribute('aria-label')).toBe('Chat, 3')
    })

    it('asks nothing when no shortcut has a counter', async () => {
      await mountDrawer(apps)
      await flushPromises()

      expect(fetchStub).not.toHaveBeenCalled()
    })

    it('forgets the count of an app that stops answering', async () => {
      const { store } = await mountDrawer(counted.slice(0, 1))
      await flushPromises()
      store.setBadges({ chat: 5 })

      store.apply({ pinned: [app('chat', { label: 'Chat', href: '/chat' })], available: [] })
      await flushPromises()

      expect(store.badges).toEqual({})
    })
  })
})
