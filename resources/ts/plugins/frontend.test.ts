import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import type { AdminBootstrap } from '../types/bootstrap'
import { adminEvents, clearAdminEvents, setCurrentAdminPage } from './events'
import {
  ADMIN_FRONTEND_API,
  installFrontendPlugins,
  type AdminFrontendPlugin,
  type AdminPluginContext,
} from './frontend'

const bootstrap = {
  panel: 'admin',
  extensions: { demo: { mood: 'calm' } },
} as unknown as AdminBootstrap

function plugin(name: string, install: AdminFrontendPlugin['install'] = () => undefined): AdminFrontendPlugin {
  return { name, api: ADMIN_FRONTEND_API, install }
}

function queue(...plugins: AdminFrontendPlugin[]): void {
  ;(window.__ADMIN_PLUGINS__ ??= []).push(...plugins)
}

let stop: (() => void) | null = null

beforeEach(() => {
  setActivePinia(createPinia())
  window.__ADMIN_PLUGINS__ = undefined
  vi.spyOn(console, 'warn').mockImplementation(() => undefined)
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
})

afterEach(() => {
  stop?.()
  stop = null
  clearAdminEvents()
  setCurrentAdminPage(null)
  document.body.innerHTML = ''
  vi.restoreAllMocks()
})

const start = (): void => {
  stop = installFrontendPlugins({ bootstrap, base: '/admin' })
}

describe('installFrontendPlugins: the queue', () => {
  it('installs a plugin that was queued before the panel started', () => {
    const install = vi.fn()
    queue(plugin('early', install))

    start()

    expect(install).toHaveBeenCalledTimes(1)
  })

  it('installs a plugin that arrives after the panel started', () => {
    start()
    const install = vi.fn()

    queue(plugin('late', install))

    expect(install).toHaveBeenCalledTimes(1)
  })

  it('installs a plugin once, however many times it is queued', () => {
    const install = vi.fn()
    start()

    queue(plugin('twice', install), plugin('twice', install))

    expect(install).toHaveBeenCalledTimes(1)
    expect(console.warn).toHaveBeenCalledWith(expect.stringContaining('"twice" is already installed'))
  })

  it('refuses a plugin written for another API major', () => {
    const install = vi.fn()
    start()

    queue({ name: 'old', api: ADMIN_FRONTEND_API + 1, install })

    expect(install).not.toHaveBeenCalled()
    expect(console.warn).toHaveBeenCalledWith(expect.stringContaining('frontend API'))
  })

  it('ignores a malformed entry', () => {
    start()

    queue({ name: '', api: ADMIN_FRONTEND_API } as unknown as AdminFrontendPlugin)

    expect(console.warn).toHaveBeenCalledWith(expect.stringContaining('needs a name'))
  })

  it('survives a plugin that throws while installing', () => {
    const other = vi.fn()
    start()

    queue(
      plugin('broken', () => {
        throw new Error('boom')
      }),
      plugin('fine', other),
    )

    expect(other).toHaveBeenCalledTimes(1)
    expect(console.error).toHaveBeenCalledWith(expect.stringContaining('"broken" failed to install'), expect.any(Error))
  })
})

describe('installFrontendPlugins: the context', () => {
  it('hands over the API major, the plugin config, the base and the panel', () => {
    let ctx: AdminPluginContext | null = null
    queue(
      plugin('demo', (c) => {
        ctx = c
      }),
    )

    start()

    expect(ctx).not.toBeNull()
    const seen = ctx as unknown as AdminPluginContext
    expect(seen.api).toBe(ADMIN_FRONTEND_API)
    expect(seen.config).toEqual({ mood: 'calm' })
    expect(seen.base).toBe('/admin')
    expect(seen.panel).toBe('admin')
    expect(seen.user).toBeNull()
    expect(seen.session).toEqual({ authenticated: false, impersonating: false, rolePreview: false })
    expect(seen.page).toBeNull()
  })

  it('gives a null config to a plugin the server did not configure', () => {
    let ctx: AdminPluginContext | null = null
    queue(
      plugin('unknown', (c) => {
        ctx = c
      }),
    )

    start()

    expect((ctx as unknown as AdminPluginContext).config).toBeNull()
  })

  it('translates with a fallback for a key nobody defined', () => {
    let ctx: AdminPluginContext | null = null
    queue(
      plugin('demo', (c) => {
        ctx = c
      }),
    )
    start()

    expect((ctx as unknown as AdminPluginContext).t('mascot.nothing.here', 'Fallback')).toBe('Fallback')
  })
})

describe('installFrontendPlugins: teardown', () => {
  it('runs every teardown, drops the queue and the listeners', () => {
    const teardown = vi.fn()
    const onFocus = vi.fn()
    queue(plugin('demo', () => teardown))
    start()
    adminEvents.on('field:focus', onFocus)

    stop?.()
    stop = null

    expect(teardown).toHaveBeenCalledTimes(1)
    expect(window.__ADMIN_PLUGINS__).toBeUndefined()

    const input = document.createElement('input')
    document.body.append(input)
    input.focus()
    expect(onFocus).not.toHaveBeenCalled()
  })
})

describe('installFrontendPlugins: field events', () => {
  function field(type: string | null, wrapper?: Record<string, string>): HTMLInputElement {
    const input = document.createElement('input')
    if (type !== null) input.type = type
    if (wrapper === undefined) {
      document.body.append(input)
    } else {
      const div = document.createElement('div')
      for (const [k, v] of Object.entries(wrapper)) div.setAttribute(k, v)
      div.append(input)
      document.body.append(div)
    }
    return input
  }

  it('reports a password field as sensitive', () => {
    queue(plugin('demo'))
    start()
    const onFocus = vi.fn()
    adminEvents.on('field:focus', onFocus)

    field('password').focus()

    expect(onFocus).toHaveBeenCalledWith({ sensitive: true, kind: 'password' })
  })

  it('reports a field inside data-sensitive as sensitive', () => {
    queue(plugin('demo'))
    start()
    const onFocus = vi.fn()
    adminEvents.on('field:focus', onFocus)

    field('text', { 'data-sensitive': 'true' }).focus()

    expect(onFocus).toHaveBeenCalledWith({ sensitive: true, kind: 'text' })
  })

  it('reports an ordinary text field as not sensitive', () => {
    queue(plugin('demo'))
    start()
    const onFocus = vi.fn()
    adminEvents.on('field:focus', onFocus)

    field('text').focus()

    expect(onFocus).toHaveBeenCalledWith({ sensitive: false, kind: 'text' })
  })

  it('sends field:blur when the focus leaves', () => {
    queue(plugin('demo'))
    start()
    const onBlur = vi.fn()
    adminEvents.on('field:blur', onBlur)

    const input = field('text')
    input.focus()
    input.blur()

    expect(onBlur).toHaveBeenCalledTimes(1)
  })

  it('never reads what is typed into the control', () => {
    queue(plugin('demo'))
    start()
    adminEvents.on('field:focus', () => undefined)
    const input = field('password')
    const read = vi.fn(() => 'secret')
    Object.defineProperty(input, 'value', { get: read, configurable: true })

    input.focus()
    input.blur()

    expect(read).not.toHaveBeenCalled()
  })

  it('ignores the focus of an element that is not a field', () => {
    queue(plugin('demo'))
    start()
    const onFocus = vi.fn()
    adminEvents.on('field:focus', onFocus)

    const button = document.createElement('button')
    document.body.append(button)
    button.focus()

    expect(onFocus).not.toHaveBeenCalled()
  })

  it('does not listen to the document while no plugin is installed', () => {
    start()
    const onFocus = vi.fn()
    adminEvents.on('field:focus', onFocus)

    field('password').focus()

    expect(onFocus).not.toHaveBeenCalled()
  })
})
