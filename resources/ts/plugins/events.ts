/**
 * The typed event bus the panel offers to frontend plugins.
 *
 * The panel emits an event where something happens (a request starts, a toast
 * appears, a dialog opens); a plugin subscribes through `ctx.events`. The bus
 * is deliberately narrow:
 *
 *   - Payloads carry types and technical numbers only. Never typed text, a
 *     search query, a record or a toast message: a plugin must not be able to
 *     read what a person writes (see the guard in events.test.ts).
 *   - Delivery is synchronous. A handler that throws is reported to the
 *     console and does not stop the panel or the other handlers.
 *   - With no subscribers an emit costs one map lookup.
 */

export type PageKind =
  | 'resource'
  | 'screen'
  | 'dashboard'
  | 'settings'
  | 'profile'
  | 'login'
  | 'forbidden'
  | 'notFound'
  | 'other'

export type RequestErrorKind =
  | 'network'
  | 'unauthenticated'
  | 'forbidden'
  | 'notFound'
  | 'validation'
  | 'server'

/**
 * What the server reports about its own time for one request, in milliseconds
 * to a tenth. Numbers only. `total` is the application's time, the rest is there
 * when the server sent it: a guest gets `total` alone.
 */
export interface RequestTiming {
  total: number
  /** The database time, and the number of its queries. */
  db?: number
  dbCount?: number
  /** The time of the HTTP calls the server made. */
  http?: number
}

export type FieldKind = 'text' | 'password' | 'other'

export type NotificationLevel = 'info' | 'success' | 'warning' | 'error'

export type StatusLevel = 'ok' | 'warning' | 'error' | 'unknown'

export type ImportState = 'running' | 'done' | 'failed'

type Empty = Record<string, never>

/**
 * The catalogue of events, version 1 of the frontend API. Adding an event or a
 * field does not change the API version; removing one or changing its meaning
 * does.
 */
export interface AdminEventMap {
  'navigation:start': Empty
  'navigation:end': Empty
  'page:enter': { kind: PageKind }
  /** `background` marks a request the panel makes on its own, a poll for instance. */
  'request:start': { id: number; background: boolean }
  /** `timing` is read from the `Server-Timing` header of the answer and is there only when the header has the `app` metric. */
  'request:end': { id: number; ms: number; ok: boolean; error?: RequestErrorKind; timing?: RequestTiming }
  toast: { level: 'success' | 'error' | 'warning' | 'info' }
  /** A file the panel fetches from the server to save: the export of a resource list. A link the browser follows is not reported. */
  'download:start': Empty
  'download:end': { ok: boolean }
  /** `origin`: the panel-wide dialog, or the dialog of a resource action. */
  'confirm:open': { destructive: boolean; origin: 'dialog' | 'action' }
  'confirm:close': { accepted: boolean }
  'reveal:open': Empty
  'reveal:close': Empty
  'search:open': Empty
  'search:close': Empty
  /** The count of hits; the query itself is never passed. */
  'search:results': { count: number; empty: boolean }
  'field:focus': { sensitive: boolean; kind: FieldKind }
  'field:blur': Empty
  'auth:change': { authenticated: boolean; impersonating: boolean; rolePreview: boolean }
  'theme:change': { theme: 'light' | 'dark' }
  'locale:change': { locale: string }
  /** `ctx.config` of the plugins was read again: it is what the signed-in person gets, not what the page was opened with. */
  'config:change': Empty
  /**
   * The unread count of the bell was read again and is not what it was. `added` is the
   * growth since the last count (0 when the count fell), `level` the most severe level
   * among the added notifications, null when none was added or the panel did not fetch
   * them. The count the page arrives with is the starting point, not an event. Titles,
   * bodies and addresses are never passed.
   */
  'notifications:change': { unread: number; added: number; level: NotificationLevel | null }
  /**
   * An indicator of the top bar changed its status. `key` is the identifier the package
   * that registered the indicator gave it; an indicator not seen before counts as `ok`,
   * so the first status that is not `ok` is an event too. Its label, detail and address
   * stay with the panel.
   */
  'status:change': { key: string; status: StatusLevel }
  /**
   * The default import of a file into a resource: `running` when it starts, then one of
   * `done` (the process completed, row errors or not) or `failed` (any error, a timeout
   * too). An import a host handles with its own wizard is not reported.
   */
  'import:progress': { state: ImportState }
}

export type AdminEventName = keyof AdminEventMap
export type AdminEventHandler<K extends AdminEventName> = (payload: AdminEventMap[K]) => void
export type AdminAnyEventHandler = (name: AdminEventName, payload: unknown) => void

/** What a plugin gets: subscribing only, emitting belongs to the panel. */
export interface AdminEvents {
  /** Subscribes to one event; the returned function unsubscribes. */
  on<K extends AdminEventName>(name: K, handler: AdminEventHandler<K>): () => void
  /** Subscribes to every event, for tools such as a logger. */
  onAny(handler: AdminAnyEventHandler): () => void
  /** The number of active subscriptions, for diagnostics and leak tests. */
  readonly size: number
}

type StoredHandler = (payload: unknown) => void

const handlers = new Map<AdminEventName, Set<StoredHandler>>()
const anyHandlers = new Set<AdminAnyEventHandler>()

function guarded(fn: () => void): void {
  try {
    fn()
  } catch (error) {
    if (typeof console !== 'undefined') console.error('[laravel-admin] an event handler failed:', error)
  }
}

export const adminEvents: AdminEvents = {
  on(name, handler) {
    let set = handlers.get(name)
    if (set === undefined) {
      set = new Set()
      handlers.set(name, set)
    }
    const stored = handler as StoredHandler
    set.add(stored)
    return () => {
      const current = handlers.get(name)
      current?.delete(stored)
      if (current !== undefined && current.size === 0) handlers.delete(name)
    }
  },
  onAny(handler) {
    anyHandlers.add(handler)
    return () => {
      anyHandlers.delete(handler)
    }
  },
  get size() {
    let n = anyHandlers.size
    for (const set of handlers.values()) n += set.size
    return n
  },
}

/**
 * Emits an event. The panel's own code calls this; an event without a payload
 * takes no second argument.
 */
export function emitAdminEvent<K extends AdminEventName>(
  name: K,
  ...args: AdminEventMap[K] extends Empty ? [] : [AdminEventMap[K]]
): void {
  const set = handlers.get(name)
  if (set === undefined && anyHandlers.size === 0) return

  const payload: unknown = args[0] ?? {}
  if (set !== undefined) {
    // A copy: a handler may unsubscribe itself while the event is delivered.
    for (const handler of [...set]) guarded(() => handler(payload))
  }
  for (const handler of [...anyHandlers]) guarded(() => handler(name, payload))
}

/** Drops every subscription. For tests and for a host that tears the panel down. */
export function clearAdminEvents(): void {
  handlers.clear()
  anyHandlers.clear()
}

let currentPage: PageKind | null = null

/** The kind of the page the panel shows now, null before the first navigation ends. */
export function currentAdminPage(): PageKind | null {
  return currentPage
}

export function setCurrentAdminPage(kind: PageKind | null): void {
  currentPage = kind
}

/** Maps a route name onto the kind of page it shows. */
export function pageKindOf(name: unknown): PageKind {
  if (typeof name !== 'string') return 'other'
  if (name === 'admin.login' || name === 'admin.forgotPassword' || name === 'admin.resetPassword') return 'login'
  if (name === 'admin.forbidden') return 'forbidden'
  if (name === 'admin.notFound') return 'notFound'
  if (name === 'admin.profile') return 'profile'
  if (name === 'admin.home' || name.startsWith('admin.dashboard.')) return 'dashboard'
  if (name.startsWith('admin.resource.')) return 'resource'
  if (name.startsWith('admin.screen.')) return 'screen'
  if (name.startsWith('admin.settings.')) return 'settings'
  return 'other'
}
