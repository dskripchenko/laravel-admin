import { describe, it, expect, afterEach } from 'vitest'
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils'
import { h } from 'vue'
import AdminDrawerShell from './AdminDrawerShell.vue'

/**
 * The frame of the side panels (the notifications, the app launcher). The
 * markup is teleported into the body, so the document is what we look at.
 */
const mounted: VueWrapper[] = []

function mountShell(open = true) {
  const wrapper = mount(AdminDrawerShell, {
    attachTo: document.body,
    props: { open, labelledby: 'drawer-title', panelClass: 'my-panel', backdropClass: 'my-backdrop' },
    attrs: { class: 'my-drawer', 'data-testid': 'drawer' },
    slots: {
      default: () => [
        h('h2', { id: 'drawer-title' }, 'Title'),
        h('button', { class: 'first' }, 'One'),
        h('button', { class: 'last' }, 'Two'),
      ],
    },
  })
  mounted.push(wrapper)
  return wrapper
}

const pressed = (key: string, init: KeyboardEventInit = {}) =>
  document.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init }))

afterEach(() => {
  while (mounted.length) mounted.pop()!.unmount()
  document.body.innerHTML = ''
})

describe('AdminDrawerShell', () => {
  it('draws nothing while it is closed', () => {
    mountShell(false)
    expect(document.querySelector('.admin-drawer')).toBeNull()
  })

  it('is a modal dialog named by the element the panel points at', () => {
    const wrapper = mountShell()
    const root = document.querySelector('.admin-drawer')!

    expect(root.getAttribute('role')).toBe('dialog')
    expect(root.getAttribute('aria-modal')).toBe('true')
    expect(root.getAttribute('aria-labelledby')).toBe('drawer-title')
    expect(root.querySelector('.admin-drawer__panel #drawer-title')?.textContent).toBe('Title')
    // Teleported: nothing of it stays inside the component's own element.
    expect(wrapper.element.querySelector?.('.admin-drawer') ?? null).toBeNull()
  })

  it('puts the attributes on its root and the extra classes on the panel and the backdrop', () => {
    mountShell()
    const root = document.querySelector('.admin-drawer')!

    expect(root.classList.contains('my-drawer')).toBe(true)
    expect(root.getAttribute('data-testid')).toBe('drawer')
    expect(root.querySelector('.admin-drawer__panel')?.classList.contains('my-panel')).toBe(true)
    expect(root.querySelector('.admin-drawer__backdrop')?.classList.contains('my-backdrop')).toBe(true)
  })

  it('asks to close on Escape, but only while it is open', async () => {
    const wrapper = mountShell()
    pressed('Escape')
    expect(wrapper.emitted('close')).toHaveLength(1)

    await wrapper.setProps({ open: false })
    pressed('Escape')
    expect(wrapper.emitted('close')).toHaveLength(1)

    await wrapper.setProps({ open: true })
    pressed('Escape')
    expect(wrapper.emitted('close')).toHaveLength(2)
  })

  it('asks to close on a click on the backdrop, not on one inside the panel', () => {
    const wrapper = mountShell()

    document.querySelector<HTMLElement>('.admin-drawer__panel .first')!.click()
    expect(wrapper.emitted('close')).toBeUndefined()

    document.querySelector<HTMLElement>('.admin-drawer__backdrop')!.click()
    expect(wrapper.emitted('close')).toHaveLength(1)
  })

  it('moves the focus inside, keeps it there on Tab and gives it back on close', async () => {
    const opener = document.createElement('button')
    document.body.append(opener)
    opener.focus()

    const wrapper = mountShell(false)
    await wrapper.setProps({ open: true })
    await flushPromises()

    const first = document.querySelector<HTMLElement>('.admin-drawer__panel .first')!
    const last = document.querySelector<HTMLElement>('.admin-drawer__panel .last')!
    expect(document.activeElement).toBe(first)

    last.focus()
    pressed('Tab')
    expect(document.activeElement).toBe(first)

    first.focus()
    pressed('Tab', { shiftKey: true })
    expect(document.activeElement).toBe(last)

    await wrapper.setProps({ open: false })
    expect(document.activeElement).toBe(opener)
  })

  it('lets go of the keyboard when it is removed while open', () => {
    const wrapper = mountShell()
    wrapper.unmount()
    mounted.pop()

    pressed('Escape')
    expect(wrapper.emitted('close')).toBeUndefined()
  })
})
