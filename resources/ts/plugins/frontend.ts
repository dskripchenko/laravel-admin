/**
 * Frontend plugins: a package ships its own script next to the prebuilt panel
 * bundle and the panel installs it.
 *
 * The handshake is a queue. The plugin's script, loaded as a module after the
 * panel's bundle, does
 *
 *     ;(window.__ADMIN_PLUGINS__ ??= []).push({ name, api, install })
 *
 * The panel installs what is already in the array when it starts and replaces
 * the array with an object whose `push` installs at once, so a plugin loaded
 * before or after the panel starts is installed exactly once either way.
 *
 * A plugin gets a narrow context and no access to the panel's stores, Vue or
 * the UI kit.
 */
import type { AdminClient } from '../api/client'
import { useAuthStore } from '../stores/auth'
import { useI18nStore } from '../stores/i18n'
import { useLocaleStore } from '../stores/locale'
import { useThemeStore } from '../stores/theme'
import type { AdminBootstrap } from '../types/bootstrap'
import {
  adminEvents,
  currentAdminPage,
  emitAdminEvent,
  type AdminEvents,
  type FieldKind,
  type PageKind,
} from './events'
import { requestSearchOpen } from './shellRequests'

/** The major version of the frontend API. A plugin written for another major is not installed. */
export const ADMIN_FRONTEND_API = 1

export interface AdminPluginContext {
  /** The frontend API major this panel speaks. */
  readonly api: number
  /**
   * `bootstrap.extensions[name]` as the plugin's PHP side gave it; null when there is none.
   * A page opened on the login form carries the guest's config, so after a
   * sign-in without a reload the panel reads it again and sends `config:change`.
   */
  readonly config: unknown
  readonly events: AdminEvents
  /** Who is signed in now; null on the login page. */
  readonly user: Readonly<{ name: string; locale: string | null }> | null
  /** The session's flags, as `auth:change` reports them, for a plugin that starts after the sign-in. */
  readonly session: Readonly<{ authenticated: boolean; impersonating: boolean; rolePreview: boolean }>
  readonly theme: 'light' | 'dark'
  readonly locale: string
  /** The kind of the page shown now; null until the first navigation ends. */
  readonly page: PageKind | null
  /** The panel's mount path, '/admin' for instance. */
  readonly base: string
  readonly panel: string | null
  /** The panel's translator. A key with no translation gives `fallback` when one is passed. */
  t(key: string, fallback?: string): string
  /**
   * The ⌘K search. `open()` opens the palette as the shortcut does, and does
   * nothing where there is no palette (the login page). It takes no text: a
   * plugin cannot fill in the query.
   */
  readonly search: Readonly<{ open(): void }>
  /** A warning in the console, prefixed with the plugin's name. */
  warn(message: string): void
}

export interface AdminFrontendPlugin {
  name: string
  /** The frontend API major the plugin was written for. */
  api: number
  /** Returns a teardown function so the plugin can be switched off without a reload. */
  install(ctx: AdminPluginContext): void | (() => void)
}

interface PluginQueue {
  push(...plugins: AdminFrontendPlugin[]): number
}

declare global {
  interface Window {
    __ADMIN_PLUGINS__?: AdminFrontendPlugin[] | PluginQueue
  }
}

export interface InstallFrontendPluginsOptions {
  bootstrap: AdminBootstrap
  base: string
  /** Reads the bootstrap again after a sign-in; without it the config stays as the page was opened. */
  client?: Pick<AdminClient, 'get'>
}

function warn(message: string): void {
  if (typeof console !== 'undefined') console.warn(`[laravel-admin] ${message}`)
}

/**
 * Takes over `window.__ADMIN_PLUGINS__`, installs what is queued and returns a
 * function that tears everything down: the plugins, the queue and the field
 * listeners.
 */
export function installFrontendPlugins(options: InstallFrontendPluginsOptions): () => void {
  if (typeof window === 'undefined') return () => undefined

  const teardowns = new Map<string, () => void>()
  let stopFieldEvents: (() => void) | null = null
  let extensions: Record<string, unknown> = options.bootstrap.extensions ?? {}
  // A response older than the last request or than a sign-out is dropped.
  let refreshes = 0
  // A sign-in happened while no plugin was installed: the first one to come reads the config.
  let stale = false
  let stopped = false

  const refreshConfig = async (): Promise<void> => {
    const client = options.client
    if (client === undefined) return
    const ticket = ++refreshes
    try {
      const fresh = await client.get<AdminBootstrap>('/system/bootstrap', { background: true })
      if (stopped || ticket !== refreshes) return
      extensions = fresh.extensions ?? {}
      emitAdminEvent('config:change')
    } catch {
      if (!stopped && ticket === refreshes) {
        warn('the plugins config could not be read again after the sign-in; the earlier one stays')
      }
    }
  }

  const stopAuthEvents =
    options.client === undefined
      ? null
      : adminEvents.on('auth:change', ({ authenticated }) => {
          if (!authenticated) {
            refreshes++
            return
          }
          if (teardowns.size === 0) stale = true
          else void refreshConfig()
        })

  const contextFor = (name: string): AdminPluginContext => ({
    api: ADMIN_FRONTEND_API,
    get config() {
      return extensions[name] ?? null
    },
    events: adminEvents,
    get user() {
      const user = useAuthStore().user
      return user === null ? null : { name: user.name, locale: user.locale }
    },
    get session() {
      const user = useAuthStore().user
      return {
        authenticated: user !== null,
        impersonating: user?.impersonator != null,
        rolePreview: user?.rolePreview != null,
      }
    },
    get theme() {
      return useThemeStore().current === 'dark' ? 'dark' : 'light'
    },
    get locale() {
      return useLocaleStore().current
    },
    get page() {
      return currentAdminPage()
    },
    base: options.base,
    panel: options.bootstrap.panel ?? null,
    search: Object.freeze({ open: requestSearchOpen }),
    t(key, fallback) {
      const i18n = useI18nStore()
      return i18n.has(key) || fallback === undefined ? i18n.t(key) : fallback
    },
    warn(message) {
      warn(`plugin "${name}": ${message}`)
    },
  })

  const install = (plugin: AdminFrontendPlugin): void => {
    if (
      plugin === null ||
      typeof plugin !== 'object' ||
      typeof plugin.name !== 'string' ||
      plugin.name === '' ||
      typeof plugin.install !== 'function'
    ) {
      warn('a frontend plugin was ignored: it needs a name and an install() function')
      return
    }
    if (plugin.api !== ADMIN_FRONTEND_API) {
      warn(
        `plugin "${plugin.name}" was not installed: it targets frontend API ${String(plugin.api)}, ` +
          `this panel speaks ${ADMIN_FRONTEND_API}`,
      )
      return
    }
    if (teardowns.has(plugin.name)) {
      warn(`plugin "${plugin.name}" is already installed`)
      return
    }

    try {
      const teardown = plugin.install(contextFor(plugin.name))
      teardowns.set(plugin.name, typeof teardown === 'function' ? teardown : () => undefined)
      stopFieldEvents ??= listenToFields()
      if (stale) {
        stale = false
        void refreshConfig()
      }
    } catch (error) {
      if (typeof console !== 'undefined') {
        console.error(`[laravel-admin] plugin "${plugin.name}" failed to install:`, error)
      }
    }
  }

  const queued = Array.isArray(window.__ADMIN_PLUGINS__) ? [...window.__ADMIN_PLUGINS__] : []
  window.__ADMIN_PLUGINS__ = {
    push(...plugins) {
      for (const plugin of plugins) install(plugin)
      return teardowns.size
    },
  }
  for (const plugin of queued) install(plugin)

  return () => {
    for (const [name, teardown] of teardowns) {
      try {
        teardown()
      } catch (error) {
        if (typeof console !== 'undefined') console.error(`[laravel-admin] plugin "${name}" failed to tear down:`, error)
      }
    }
    teardowns.clear()
    stopped = true
    stopAuthEvents?.()
    stopFieldEvents?.()
    stopFieldEvents = null
    window.__ADMIN_PLUGINS__ = undefined
  }
}

/** The kinds of control whose focus is reported; the value of a control is never read. */
const TEXT_TYPES = new Set(['text', 'email', 'search', 'tel', 'url', 'number', ''])

function describeField(target: EventTarget | null): { sensitive: boolean; kind: FieldKind } | null {
  if (!(target instanceof HTMLElement)) return null

  const tag = target.tagName
  if (tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT') return null

  let kind: FieldKind = 'other'
  if (tag === 'INPUT') {
    const type = (target as HTMLInputElement).type
    if (type === 'password') kind = 'password'
    else if (TEXT_TYPES.has(type)) kind = 'text'
  } else if (tag === 'TEXTAREA') {
    kind = 'text'
  }

  const sensitive = kind === 'password' || target.closest('[data-sensitive="true"]') !== null
  return { sensitive, kind }
}

/**
 * One delegated listener pair for the whole document. It reads the control's
 * type and a `data-sensitive` mark, never its value.
 */
function listenToFields(): () => void {
  const onFocusIn = (event: FocusEvent): void => {
    const field = describeField(event.target)
    if (field !== null) emitAdminEvent('field:focus', field)
  }
  const onFocusOut = (event: FocusEvent): void => {
    if (describeField(event.target) !== null) emitAdminEvent('field:blur')
  }

  document.addEventListener('focusin', onFocusIn)
  document.addEventListener('focusout', onFocusOut)
  return () => {
    document.removeEventListener('focusin', onFocusIn)
    document.removeEventListener('focusout', onFocusOut)
  }
}
