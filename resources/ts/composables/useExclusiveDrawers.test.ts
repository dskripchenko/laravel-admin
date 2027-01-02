import { describe, it, expect, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { defineComponent, h, nextTick } from 'vue'
import { setActivePinia, createPinia } from 'pinia'
import { useExclusiveDrawers } from './useExclusiveDrawers'
import { useLauncherStore } from '../stores/launcher'
import { useNotificationsStore } from '../stores/notifications'

const Host = defineComponent({
  setup() {
    useExclusiveDrawers()
    return () => h('div')
  },
})

describe('useExclusiveDrawers', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('closes the launcher when the notifications open', async () => {
    mount(Host)
    const launcher = useLauncherStore()
    const notifications = useNotificationsStore()

    launcher.open()
    await nextTick()
    notifications.openDrawer()
    await nextTick()

    expect(notifications.isOpen).toBe(true)
    expect(launcher.isOpen).toBe(false)
  })

  it('closes the notifications when the launcher opens', async () => {
    mount(Host)
    const launcher = useLauncherStore()
    const notifications = useNotificationsStore()

    notifications.openDrawer()
    await nextTick()
    launcher.open()
    await nextTick()

    expect(launcher.isOpen).toBe(true)
    expect(notifications.isOpen).toBe(false)
  })

  it('leaves the other panel alone when one of them closes', async () => {
    mount(Host)
    const launcher = useLauncherStore()
    const notifications = useNotificationsStore()

    launcher.open()
    await nextTick()
    notifications.closeDrawer()
    await nextTick()

    expect(launcher.isOpen).toBe(true)
  })

  it('also ends the customize mode of the launcher it closes', async () => {
    mount(Host)
    const launcher = useLauncherStore()
    const notifications = useNotificationsStore()

    launcher.open()
    launcher.editing = true
    await nextTick()
    notifications.openDrawer()
    await nextTick()

    expect(launcher.editing).toBe(false)
  })
})
