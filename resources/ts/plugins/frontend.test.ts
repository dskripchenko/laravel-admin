import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import type { AdminBootstrap } from '../types/bootstrap'
import { adminEvents, clearAdminEvents, emitAdminEvent, setCurrentAdminPage } from './events'
import {
  ADMIN_FRONTEND_API,
  installFrontendPlugins,
  type AdminFrontendPlugin,
  type AdminPluginContext,
} from './frontend'
import { onSearchRequest } from './shellRequests'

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

  it('opens the palette for the shell through ctx.search.open(), with no text to carry', () => {
    let ctx: AdminPluginContext | null = null
    queue(
      plugin('demo', (c) => {
        ctx = c
      }),
    )
    start()
    const requested = vi.fn()
    const stopListening = onSearchRequest(requested)

    ;(ctx as unknown as AdminPluginContext).search.open()

    expect(requested).toHaveBeenCalledTimes(1)
    expect(requested).toHaveBeenCalledWith()
    stopListening()
  })

  it('does nothing in ctx.search.open() where no shell listens', () => {
    let ctx: AdminPluginContext | null = null
    queue(
      plugin('demo', (c) => {
        ctx = c
      }),
    )
    start()

    expect(() => (ctx as unknown as AdminPluginContext).search.open()).not.toThrow()
  })

  it('hands over a search object that a plugin cannot change', () => {
    let ctx: AdminPluginContext | null = null
    queue(
      plugin('demo', (c) => {
        ctx = c
      }),
    )
    start()

    expect(Object.isFrozen((ctx as unknown as AdminPluginContext).search)).toBe(true)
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

describe('installFrontendPlugins: the config after a sign-in', () => {
  const signIn = (): void =>
    emitAdminEvent('auth:change', { authenticated: true, impersonating: false, rolePreview: false })
  const signOut = (): void =>
    emitAdminEvent('auth:change', { authenticated: false, impersonating: false, rolePreview: false })

  const fresh = (extensions?: Record<string, unknown>): AdminBootstrap =>
    ({ panel: 'admin', extensions }) as unknown as AdminBootstrap

  function deferred<T>(): { promise: Promise<T>; resolve(value: T): void; reject(error: unknown): void } {
    let resolve!: (value: T) => void
    let reject!: (error: unknown) => void
    const promise = new Promise<T>((res, rej) => {
      resolve = res
      reject = rej
    })
    return { promise, resolve, reject }
  }

  const startWith = (get: ReturnType<typeof vi.fn>): void => {
    stop = installFrontendPlugins({ bootstrap, base: '/admin', client: { get } as never })
  }

  const capture = (name = 'demo'): { ctx: () => AdminPluginContext } => {
    let ctx: AdminPluginContext | null = null
    queue(
      plugin(name, (c) => {
        ctx = c
      }),
    )
    return { ctx: () => ctx as unknown as AdminPluginContext }
  }

  it('reads the bootstrap again, as a background request, and the same context sees the new config', async () => {
    const get = vi.fn().mockResolvedValue(fresh({ demo: { mood: 'excited' } }))
    const seen = capture()
    startWith(get)
    const changed = vi.fn()
    adminEvents.on('config:change', changed)
    expect(seen.ctx().config).toEqual({ mood: 'calm' })

    signIn()

    await vi.waitFor(() => expect(changed).toHaveBeenCalledTimes(1))
    expect(get).toHaveBeenCalledWith('/system/bootstrap', { background: true })
    expect(seen.ctx().config).toEqual({ mood: 'excited' })
  })

  it('gives a null config once the new bootstrap has none for the plugin', async () => {
    const get = vi.fn().mockResolvedValue(fresh(undefined))
    const seen = capture()
    startWith(get)
    const changed = vi.fn()
    adminEvents.on('config:change', changed)

    signIn()

    await vi.waitFor(() => expect(changed).toHaveBeenCalledTimes(1))
    expect(seen.ctx().config).toBeNull()
  })

  it('does not read anything on a sign-out', async () => {
    const get = vi.fn().mockResolvedValue(fresh({ demo: { mood: 'excited' } }))
    const seen = capture()
    startWith(get)
    const changed = vi.fn()
    adminEvents.on('config:change', changed)

    signOut()
    await Promise.resolve()

    expect(get).not.toHaveBeenCalled()
    expect(changed).not.toHaveBeenCalled()
    expect(seen.ctx().config).toEqual({ mood: 'calm' })
  })

  it('keeps the config as the page was opened when no client is given', () => {
    const seen = capture()
    start()

    signIn()

    expect(seen.ctx().config).toEqual({ mood: 'calm' })
    expect(adminEvents.size).toBe(0)
  })

  it('keeps the earlier config, warns and sends nothing when the request fails', async () => {
    const get = vi.fn().mockRejectedValue(new Error('offline'))
    const seen = capture()
    startWith(get)
    const changed = vi.fn()
    adminEvents.on('config:change', changed)

    signIn()

    await vi.waitFor(() => expect(console.warn).toHaveBeenCalledWith(expect.stringContaining('could not be read again')))
    expect(changed).not.toHaveBeenCalled()
    expect(seen.ctx().config).toEqual({ mood: 'calm' })
  })

  it('does not ask while no plugin is installed, and asks once when the first one arrives', async () => {
    const get = vi.fn().mockResolvedValue(fresh({ late: { mood: 'fresh' } }))
    startWith(get)

    signIn()
    await Promise.resolve()
    expect(get).not.toHaveBeenCalled()

    const seen = capture('late')
    await vi.waitFor(() => expect(get).toHaveBeenCalledTimes(1))
    await vi.waitFor(() => expect(seen.ctx().config).toEqual({ mood: 'fresh' }))

    capture('another')
    await Promise.resolve()
    expect(get).toHaveBeenCalledTimes(1)
  })

  it('does not ask when a plugin installs and nobody signed in', async () => {
    const get = vi.fn().mockResolvedValue(fresh({}))
    startWith(get)

    capture()
    await Promise.resolve()

    expect(get).not.toHaveBeenCalled()
  })

  it('takes the answer of the latest request when an older one arrives after it', async () => {
    const first = deferred<AdminBootstrap>()
    const second = deferred<AdminBootstrap>()
    const get = vi.fn().mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise)
    const seen = capture()
    startWith(get)
    const changed = vi.fn()
    adminEvents.on('config:change', changed)

    signIn()
    signIn()
    second.resolve(fresh({ demo: { mood: 'second' } }))
    await vi.waitFor(() => expect(changed).toHaveBeenCalledTimes(1))
    first.resolve(fresh({ demo: { mood: 'first' } }))
    await Promise.resolve()
    await Promise.resolve()

    expect(changed).toHaveBeenCalledTimes(1)
    expect(seen.ctx().config).toEqual({ mood: 'second' })
  })

  it('drops an answer that arrives after a sign-out', async () => {
    const pending = deferred<AdminBootstrap>()
    const get = vi.fn().mockReturnValue(pending.promise)
    const seen = capture()
    startWith(get)
    const changed = vi.fn()
    adminEvents.on('config:change', changed)

    signIn()
    signOut()
    pending.resolve(fresh({ demo: { mood: 'leaked' } }))
    await Promise.resolve()
    await Promise.resolve()

    expect(changed).not.toHaveBeenCalled()
    expect(seen.ctx().config).toEqual({ mood: 'calm' })
  })

  it('drops an answer that arrives after the teardown and stops listening', async () => {
    const pending = deferred<AdminBootstrap>()
    const get = vi.fn().mockReturnValue(pending.promise)
    capture()
    startWith(get)
    const changed = vi.fn()
    adminEvents.on('config:change', changed)

    expect(adminEvents.size).toBe(2)

    signIn()
    stop?.()
    stop = null
    pending.resolve(fresh({ demo: { mood: 'late' } }))
    await Promise.resolve()
    await Promise.resolve()

    expect(changed).not.toHaveBeenCalled()
    expect(adminEvents.size).toBe(1)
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
