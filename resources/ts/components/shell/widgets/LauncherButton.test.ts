import { describe, it, expect, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { setActivePinia, createPinia } from 'pinia'
import LauncherButton from './LauncherButton.vue'
import { useLauncherStore } from '../../../stores/launcher'
import type { AdminLauncherApp } from '../../../types/bootstrap'

const app = (key: string, over: Partial<AdminLauncherApp> = {}): AdminLauncherApp => ({
  key, label: key, icon: null, href: `/${key}`, target: 'same', group: null,
  mode: 'default', order: 0, badge: null, source: 'registry', ...over,
})

describe('LauncherButton', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  const button = (wrapper: ReturnType<typeof mount>) => wrapper.find('[data-testid="launcher-button"]')

  it('is not drawn while the person has no shortcut, so the bar looks as it always did', async () => {
    const wrapper = mount(LauncherButton)
    expect(button(wrapper).exists()).toBe(false)

    // ...and shows up the moment one arrives (a sign-in with no reload).
    useLauncherStore().apply({ pinned: [app('docs')], available: [] })
    await nextTick()
    expect(button(wrapper).exists()).toBe(true)
  })

  it('is drawn for someone whose shortcuts are all still to be added', () => {
    useLauncherStore().apply({ pinned: [], available: [app('wiki', { mode: 'optional' })] })
    expect(button(mount(LauncherButton)).exists()).toBe(true)
  })

  it('opens and closes the panel, and says which it is doing', async () => {
    const store = useLauncherStore()
    store.apply({ pinned: [app('docs')], available: [] })
    const wrapper = mount(LauncherButton)
    const btn = button(wrapper)

    expect(btn.attributes('aria-expanded')).toBe('false')
    expect(btn.attributes('aria-haspopup')).toBe('dialog')
    expect(btn.attributes('aria-label')).toBe('Приложения')

    await btn.trigger('click')
    expect(store.isOpen).toBe(true)
    expect(btn.attributes('aria-expanded')).toBe('true')

    await btn.trigger('click')
    expect(store.isOpen).toBe(false)
  })

  describe('the badge', () => {
    const badge = (wrapper: ReturnType<typeof mount>) => wrapper.find('.admin-topbar__bell-badge')

    it('shows the sum of what waits in the pinned shortcuts', async () => {
      const store = useLauncherStore()
      store.apply({ pinned: [app('chat', { badge: '/b' }), app('tasks', { badge: '/t' })], available: [] })
      const wrapper = mount(LauncherButton)
      expect(badge(wrapper).exists()).toBe(false)

      store.setBadges({ chat: 3, tasks: 4 })
      await nextTick()
      expect(badge(wrapper).text()).toBe('7')
      expect(badge(wrapper).attributes('title')).toContain('7')
    })

    it('caps a long count the way the bell does', async () => {
      const store = useLauncherStore()
      store.apply({ pinned: [app('chat', { badge: '/b' })], available: [] })
      const wrapper = mount(LauncherButton)

      store.setBadges({ chat: 250 })
      await nextTick()
      expect(badge(wrapper).text()).toBe('99+')
    })

    it('disappears when nothing waits any more', async () => {
      const store = useLauncherStore()
      store.apply({ pinned: [app('chat', { badge: '/b' })], available: [] })
      store.setBadges({ chat: 2 })
      const wrapper = mount(LauncherButton)
      expect(badge(wrapper).exists()).toBe(true)

      store.setBadges({})
      await nextTick()
      expect(badge(wrapper).exists()).toBe(false)
    })
  })
})
