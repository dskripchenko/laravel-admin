import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  adminEvents,
  clearAdminEvents,
  currentAdminPage,
  emitAdminEvent,
  pageKindOf,
  setCurrentAdminPage,
  type AdminEventMap,
  type AdminEventName,
} from './events'

/**
 * The guard against free text. A payload field typed as a plain `string` could
 * carry what a person typed, so the catalogue allows none, except the locale
 * code and the key of a status indicator (the identifier its package gave it).
 * Adding such a field to AdminEventMap turns this constant into an error.
 */
type FreeStringKeys<T> = { [K in keyof T]-?: string extends T[K] ? K : never }[keyof T]
type EventsWithFreeText = {
  [E in AdminEventName]: [FreeStringKeys<AdminEventMap[E]>] extends [never] ? never : E
}[AdminEventName]
const noFreeTextInPayloads: [Exclude<EventsWithFreeText, 'locale:change' | 'status:change'>] extends [never] ? true : false = true

afterEach(() => {
  clearAdminEvents()
  setCurrentAdminPage(null)
  vi.restoreAllMocks()
})

describe('adminEvents', () => {
  it('has no event whose payload could carry typed text', () => {
    expect(noFreeTextInPayloads).toBe(true)
  })

  it('delivers a payload to the subscriber of that event only', () => {
    const toast = vi.fn()
    const confirm = vi.fn()
    adminEvents.on('toast', toast)
    adminEvents.on('confirm:close', confirm)

    emitAdminEvent('toast', { level: 'error' })

    expect(toast).toHaveBeenCalledWith({ level: 'error' })
    expect(confirm).not.toHaveBeenCalled()
  })

  it('stops delivering after the returned function is called', () => {
    const handler = vi.fn()
    const off = adminEvents.on('search:open', handler)

    emitAdminEvent('search:open')
    off()
    emitAdminEvent('search:open')

    expect(handler).toHaveBeenCalledTimes(1)
    expect(adminEvents.size).toBe(0)
  })

  it('keeps delivering to the others when a handler throws', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const after = vi.fn()
    adminEvents.on('theme:change', () => {
      throw new Error('boom')
    })
    adminEvents.on('theme:change', after)

    expect(() => emitAdminEvent('theme:change', { theme: 'dark' })).not.toThrow()

    expect(after).toHaveBeenCalledWith({ theme: 'dark' })
    expect(error).toHaveBeenCalledTimes(1)
  })

  it('lets a handler unsubscribe itself while the event is delivered', () => {
    const second = vi.fn()
    const off = adminEvents.on('search:close', () => off())
    adminEvents.on('search:close', second)

    emitAdminEvent('search:close')

    expect(second).toHaveBeenCalledTimes(1)
  })

  it('tells onAny the name and the payload', () => {
    const seen: Array<[string, unknown]> = []
    adminEvents.onAny((name, payload) => seen.push([name, payload]))

    emitAdminEvent('page:enter', { kind: 'resource' })
    emitAdminEvent('reveal:open')

    expect(seen).toEqual([
      ['page:enter', { kind: 'resource' }],
      ['reveal:open', {}],
    ])
  })

  it('counts the subscriptions and drops them all on clear', () => {
    adminEvents.on('toast', () => undefined)
    adminEvents.onAny(() => undefined)
    expect(adminEvents.size).toBe(2)

    clearAdminEvents()

    expect(adminEvents.size).toBe(0)
  })
})

describe('the current page', () => {
  it('is null until a navigation ends and then follows the setter', () => {
    expect(currentAdminPage()).toBeNull()
    setCurrentAdminPage('dashboard')
    expect(currentAdminPage()).toBe('dashboard')
  })
})

describe('pageKindOf', () => {
  it.each([
    ['admin.login', 'login'],
    ['admin.forgotPassword', 'login'],
    ['admin.resetPassword', 'login'],
    ['admin.forbidden', 'forbidden'],
    ['admin.notFound', 'notFound'],
    ['admin.profile', 'profile'],
    ['admin.home', 'dashboard'],
    ['admin.dashboard.sales', 'dashboard'],
    ['admin.resource.users.index', 'resource'],
    ['admin.resource.users.edit', 'resource'],
    ['admin.screen.reports', 'screen'],
    ['admin.settings.mail', 'settings'],
    ['admin.notifications', 'other'],
  ])('maps %s onto %s', (name, kind) => {
    expect(pageKindOf(name)).toBe(kind)
  })

  it('gives other for a missing or odd name', () => {
    expect(pageKindOf(undefined)).toBe('other')
    expect(pageKindOf(42)).toBe('other')
  })
})
