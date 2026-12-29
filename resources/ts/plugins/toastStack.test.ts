import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { nextTick } from 'vue'
import { UidToastProvider, useToast } from '@dskripchenko/ui'
import { adminToast } from '../stores/toast'
import { adminEvents, clearAdminEvents } from './events'

/**
 * A frontend plugin that floats over the panel, the mascot for one, has to
 * keep clear of the toasts. It finds their stack by the kit's class, so a kit
 * update that renames it would break such plugins without a failing test on
 * the panel's side. This test holds the class, and the order a plugin relies
 * on: the `toast` event fires, and the stack is in the document one tick later.
 */
describe('the toast stack a frontend plugin looks for', () => {
  let wrapper: VueWrapper | null = null

  beforeEach(() => {
    useToast().clear()
    clearAdminEvents()
  })

  afterEach(() => {
    wrapper?.unmount()
    wrapper = null
    useToast().clear()
    clearAdminEvents()
  })

  it('is an element with the class uid-toast-list that holds the toast', async () => {
    wrapper = mount(UidToastProvider, { attachTo: document.body })

    adminToast.success('Saved')
    await nextTick()

    const stack = document.querySelector('.uid-toast-list')
    expect(stack).not.toBeNull()
    expect(stack?.querySelector('[data-testid="toast-success"]')).not.toBeNull()
  })

  it('stays one element while several toasts pile up', async () => {
    wrapper = mount(UidToastProvider, { attachTo: document.body })

    adminToast.success('One')
    adminToast.info('Two')
    await nextTick()

    expect(document.querySelectorAll('.uid-toast-list')).toHaveLength(1)
    expect(document.querySelector('.uid-toast-list')?.children.length).toBeGreaterThanOrEqual(2)
  })

  it('is in the document by the next tick after the toast event', async () => {
    wrapper = mount(UidToastProvider, { attachTo: document.body })
    const levels: string[] = []
    adminEvents.on('toast', ({ level }) => levels.push(level))

    adminToast.error('Broken')
    await nextTick()

    expect(levels).toEqual(['error'])
    expect(document.querySelector('.uid-toast-list [data-testid="toast-error"]')).not.toBeNull()
  })
})
