import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { enableAutoUnmount, mount } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'
import { createRouter, createMemoryHistory } from 'vue-router'
import { defineComponent, h } from 'vue'
import AdminShell from './AdminShell.vue'
import GlobalSearch from './GlobalSearch.vue'
import { requestSearchOpen } from '../../plugins/shellRequests'
import shellSource from './AdminShell.vue?raw'

// A shell that stays mounted keeps listening to `requestSearchOpen()`, and the real palette
// of a stale shell then reads the API client, which these tests never register.
enableAutoUnmount(afterEach)

const Stub = defineComponent({ name: 'Stub', render: () => h('div') })

const mkRouter = () =>
  createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', name: 'admin.home', component: Stub },
      { path: '/profile', name: 'admin.profile', component: Stub },
    ],
  })

async function mountShell(props: Record<string, unknown> = {}) {
  const router = mkRouter()
  router.push('/')
  await router.isReady()
  return mount(AdminShell, {
    props,
    global: { plugins: [router] },
  })
}

/**
 * Stands in for matchMedia: jsdom does not implement it, and it is what the
 * shell uses to decide whether it faces a sidebar or a sliding drawer.
 */
function stubMatchMedia(matches: boolean) {
  const listeners: ((e: MediaQueryListEvent) => void)[] = []
  const mql = {
    matches,
    media: '',
    addEventListener: (_: string, cb: (e: MediaQueryListEvent) => void) => listeners.push(cb),
    removeEventListener: () => undefined,
  }
  Object.defineProperty(window, 'matchMedia', { writable: true, configurable: true, value: () => mql })

  return {
    /** Crossing the threshold: the screen rotating, or another device. */
    change: (next: boolean) => {
      mql.matches = next
      listeners.forEach((cb) => cb({ matches: next } as MediaQueryListEvent))
    },
  }
}

describe('AdminShell — branding (BL-12)', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('renders the configured copyright in the footer', async () => {
    const w = await mountShell({ brand: { name: 'Печать', copyright: '© 2026 Printable' } })
    expect(w.find('.admin-main-footer__copyright').text()).toBe('© 2026 Printable')
  })

  it('passes the brand name into the sidebar brand-row', async () => {
    const w = await mountShell({ brand: { name: 'Печать' } })
    expect(w.text()).toContain('Печать')
  })

  it('no copyright element when brand has none', async () => {
    const w = await mountShell({ brand: { name: 'X' } })
    expect(w.find('.admin-main-footer__copyright').exists()).toBe(false)
  })
})

describe('AdminShell — узкий экран (шторка)', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('на узком экране шторка стартует закрытой', async () => {
    stubMatchMedia(true)
    const w = await mountShell()

    // Otherwise the panel opens on a phone with the menu over the whole screen
    // and the collapse button underneath that very drawer — nothing left to
    // close it with.
    expect(w.emitted('update:collapsed')?.at(-1)).toEqual([true])
  })

  it('на широком экране сайдбар остаётся раскрытым', async () => {
    stubMatchMedia(false)
    const w = await mountShell()

    expect(w.emitted('update:collapsed')).toBeUndefined()
  })

  it('переход по меню закрывает шторку, а на десктопе ничего не трогает', async () => {
    stubMatchMedia(true)
    const w = await mountShell()
    const router = w.vm.$router

    await router.push('/profile')
    await w.vm.$nextTick()

    // A drawer on top of the page just opened would have to be closed by hand
    // on every navigation.
    expect(w.emitted('update:collapsed')?.at(-1)).toEqual([true])

    const wide = stubMatchMedia(false)
    const desktop = await mountShell()
    await desktop.vm.$router.push('/profile')
    await desktop.vm.$nextTick()
    expect(desktop.emitted('update:collapsed')).toBeUndefined()
    wide.change(true)
    await desktop.vm.$nextTick()

    // Crossing the threshold is an event too: the screen narrowed, the sidebar must go.
    expect(desktop.emitted('update:collapsed')?.at(-1)).toEqual([true])
  })
})

describe('AdminShell — the banner of another view', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('names the impersonated user', async () => {
    const w = await mountShell({ impersonation: { asName: 'Боб' } })
    expect(w.find('.admin-impersonation-banner').text()).toContain('Боб')
    expect(w.find('.admin-impersonation-banner__exit').text()).toBe('Выйти из режима')
  })

  it('names the role the panel is viewed as and offers the way back', async () => {
    const w = await mountShell({ impersonation: { asName: 'Андеррайтер', kind: 'role' } })
    expect(w.find('.admin-impersonation-banner').text()).toContain('Вы смотрите панель как «Андеррайтер»')
    expect(w.find('.admin-impersonation-banner__exit').text()).toBe('Вернуться')
    await w.find('.admin-impersonation-banner__exit').trigger('click')
    expect(w.emitted('exit-impersonation')).toHaveLength(1)
  })

  it('makes room for the banner where the marker is — on <html>', async () => {
    await mountShell({ impersonation: { asName: 'Андеррайтер', kind: 'role' } })
    expect(document.documentElement.getAttribute('data-admin-impersonating')).toBe('true')
    // The offset and the heights read the marker from :root; on the shell root it never is.
    expect(shellSource).toContain(":root[data-admin-impersonating='true'] .admin-shell-root")
    expect(shellSource).not.toContain(".admin-shell-root[data-admin-impersonating")
  })
})

describe('AdminShell — the search opened by a plugin', () => {
  beforeEach(() => setActivePinia(createPinia()))

  // The real palette reads the menu tabs through the API client on opening; only the flag matters here.
  async function mountWithStubbedSearch() {
    const router = mkRouter()
    router.push('/')
    await router.isReady()
    return mount(AdminShell, { global: { plugins: [router], stubs: { GlobalSearch: true } } })
  }

  it('opens the palette when a plugin asks, and not before', async () => {
    const w = await mountWithStubbedSearch()
    expect(w.findComponent(GlobalSearch).props('modelValue')).toBe(false)

    requestSearchOpen()
    await w.vm.$nextTick()

    expect(w.findComponent(GlobalSearch).props('modelValue')).toBe(true)
  })

  it('stops listening to plugins once it is gone', async () => {
    const w = await mountWithStubbedSearch()
    w.unmount()

    expect(() => requestSearchOpen()).not.toThrow()
  })
})
