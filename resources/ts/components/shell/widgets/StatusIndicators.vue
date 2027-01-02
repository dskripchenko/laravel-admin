<script setup lang="ts">
/**
 * The system status button of the top bar.
 *
 * The panel draws it; what it says comes from the backend, from whichever
 * plugins registered a StatusIndicator. That division is why this component
 * knows nothing about health checks or queues: a package must not have to ship
 * a Vue build of its own to put a status in the header.
 *
 * Everything that is not ok collapses into one icon button, coloured by the
 * worst status and counting the indicators, with the list in a menu beneath
 * it. A chip per indicator used to sit in the bar itself: three of them, each
 * with a sentence, pushed the search field and the breadcrumbs off the bar.
 * Now the bar pays the width of one button however many indicators speak.
 *
 * Silent when there is nothing to say: an installation with no indicators
 * registered gets no empty slot in its header, and neither does one whose
 * endpoint failed. A header that reports its own inability to report is noise.
 */
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import type { Component } from 'vue'
import { useRouter } from 'vue-router'
import { UidIcon, UidMenu, UidMenuItem, UidMenuLabel } from '@dskripchenko/ui'
import { CircleAlert, CircleHelp, TriangleAlert } from 'lucide-vue-next'
import { getAdminClient } from '../../../stores/registry'
import { useAuthStore } from '../../../stores/auth'
import { trSafe as tr, tRaw } from '../../../stores/i18n'
import { emitAdminEvent } from '../../../plugins/events'

type StatusLevel = 'ok' | 'warning' | 'error' | 'unknown'
/** What the header can have to say: every level but ok. */
type Problem = Exclude<StatusLevel, 'ok'>

interface Indicator {
  key: string
  status: StatusLevel
  label: string
  detail?: string | null
  url?: string | null
}

/** How often to re-ask, in ms. A minute: this is a header, not a monitor. */
const POLL_MS = 60_000

/**
 * The last answer, kept for the tab.
 *
 * A minute between requests is what a mounted header costs; a full page load
 * used to cost one on top of it, and a session that reloads — a sweep, a test
 * suite, anyone working through a list of records by URL — paid per
 * navigation. Measured on a real stand: 110 status requests in two minutes,
 * near a quarter of all panel traffic, enough to push the whole run through
 * the API's rate limit and turn unrelated screens red.
 *
 * The cache holds the freshness promise rather than weakening it: an answer
 * younger than a minute is reused, and the next request is scheduled for when
 * that minute is up, not a minute after the reload.
 */
type CachedStatus = { at: number; indicators: Indicator[] }

const indicators = ref<Indicator[]>([])
/** What the frontend plugins were last told, by indicator key. */
let reported = new Map<string, StatusLevel>()
let timer: ReturnType<typeof setTimeout> | null = null
/** Whether the session is signed in and the header is polling. */
let running = false

const icons: Record<Problem, Component> = {
  warning: TriangleAlert,
  error: CircleAlert,
  unknown: CircleHelp,
}

/** The worst first: the menu opens on what needs attention most. */
const RANK: Record<Problem, number> = { error: 0, warning: 1, unknown: 2 }

/**
 * The backend turns a status outside the four levels into unknown already;
 * this keeps a plugin that answers by hand from drawing a blank with no icon.
 */
function levelOf(indicator: Indicator): Problem {
  return indicator.status === 'error' || indicator.status === 'warning' ? indicator.status : 'unknown'
}

/**
 * A green dot per indicator is a row of decorations nobody reads. Everything
 * healthy collapses into nothing at all: the header speaks only when
 * something is off.
 */
const visible = computed<Indicator[]>(() =>
  indicators.value
    .filter((i) => i.status !== 'ok')
    .sort((a, b) => RANK[levelOf(a)] - RANK[levelOf(b)]),
)

/** The button wears the worst level, and the list is already sorted by it. */
const worst = computed<Problem>(() => {
  const first = visible.value[0]

  return first ? levelOf(first) : 'unknown'
})

/** Capped the way the bell's badge is. */
const display = computed(() => (visible.value.length > 99 ? '99+' : String(visible.value.length)))

const summary = computed(() => tRaw('Состояние системы, требуют внимания: :count', { count: visible.value.length }))

/** Per panel: the service panel and a client panel are different answers. */
function cacheKey(): string {
  const base = getAdminClient().raw.defaults.baseURL ?? 'admin'

  return `admin.status:${base}`
}

function readCache(): CachedStatus | null {
  try {
    const raw = sessionStorage.getItem(cacheKey())
    if (raw === null) return null

    const parsed = JSON.parse(raw) as CachedStatus

    return typeof parsed?.at === 'number' && Array.isArray(parsed?.indicators) ? parsed : null
  } catch {
    // Storage can be unavailable (private mode, a locked-down browser) and its
    // contents can be anything. Neither is a reason for a header to fail.
    return null
  }
}

function writeCache(value: Indicator[]): void {
  try {
    sessionStorage.setItem(cacheKey(), JSON.stringify({ at: Date.now(), indicators: value }))
  } catch {
    // Nothing to do and nothing to say: the cache is an optimisation.
  }
}

/**
 * Tells the plugins (`status:change`) about every indicator whose status is not
 * what they were last told. An indicator never seen counts as `ok`, and one
 * that is gone from the answer is back to `ok`.
 */
function report(next: Indicator[]): void {
  const now = new Map<string, StatusLevel>()
  for (const indicator of next) {
    if (typeof indicator?.key === 'string') now.set(indicator.key, indicator.status)
  }
  const before = reported
  reported = now
  for (const [key, status] of now) {
    if ((before.get(key) ?? 'ok') !== status) emitAdminEvent('status:change', { key, status })
  }
  for (const [key, status] of before) {
    if (!now.has(key) && status !== 'ok') emitAdminEvent('status:change', { key, status: 'ok' })
  }
}

async function load(): Promise<void> {
  try {
    const client = getAdminClient()
    // A poll is the panel's own request. The flag keeps the listeners of
    // request:start from taking a slow answer for a person who waits.
    const response = await client.get<{ indicators: Indicator[] }>('/system/status', { background: true })
    if (!running) return
    indicators.value = Array.isArray(response?.indicators) ? response.indicators : []
    writeCache(indicators.value)
    report(indicators.value)
  } catch {
    // A status endpoint that is unreachable says nothing rather than shouting:
    // it fails on every deploy restart, and a header that cries wolf during a
    // deploy is a header people learn to ignore. The cache is left alone —
    // a failed request is not news about the system. The plugins are not told
    // either: they keep the last status until an answer says otherwise.
    indicators.value = []
  }
}

function schedule(delay: number): void {
  timer = setTimeout(() => {
    void load().then(() => {
      if (running) schedule(POLL_MS)
    })
  }, delay)
}

function start(): void {
  if (running) return
  running = true

  const cached = readCache()
  const age = cached === null ? Number.POSITIVE_INFINITY : Date.now() - cached.at

  if (cached !== null && age >= 0 && age < POLL_MS) {
    indicators.value = cached.indicators
    report(indicators.value)
    schedule(POLL_MS - age)

    return
  }

  void load().then(() => {
    if (running) schedule(POLL_MS)
  })
}

function stop(): void {
  running = false
  if (timer !== null) clearTimeout(timer)
  timer = null
  indicators.value = []
  report([])
  // The next user to sign in on this tab must not inherit this one's answer.
  try {
    sessionStorage.removeItem(cacheKey())
  } catch {
    // Storage unavailable: there is no cache to clear either.
  }
}

/**
 * The endpoint sits behind the panel's auth. The shell — and this header with
 * it — mounts before the router has resolved the first navigation, so an
 * unauthenticated visitor on their way to the login page used to fire a
 * request that could only answer 401 and leave a red line in the console.
 * Polling therefore follows the session: it starts once a user is signed in
 * and stops on logout.
 */
const auth = useAuthStore()
watch(
  () => auth.isAuthenticated,
  (signedIn) => (signedIn ? start() : stop()),
  { immediate: true },
)

onBeforeUnmount(() => {
  running = false
  if (timer !== null) clearTimeout(timer)
  timer = null
})

const router = useRouter()

/**
 * An in-panel address goes through the router, the same rule a screen's
 * message link follows: a full page load would throw away the panel's state
 * over what is, after all, a hint in the header. An external one opens in a
 * tab of its own. An indicator with no address is a statement and nothing
 * more: choosing it only closes the menu.
 */
function follow(indicator: Indicator): void {
  const url = indicator.url
  if (typeof url !== 'string') return

  if (url.startsWith('/')) {
    void router.push(url).catch(() => undefined)
  } else if (/^https?:\/\//.test(url)) {
    window.open(url, '_blank', 'noopener')
  }
}

/** The level is said in words too, so that it does not rest on colour and shape alone. */
function accessibleName(indicator: Indicator): string {
  const level = levelOf(indicator)
  const name = level === 'error' ? tr('Ошибка') : level === 'warning' ? tr('Внимание') : tr('Нет данных')

  return [name, indicator.label, indicator.detail].filter(Boolean).join(', ')
}
</script>

<template>
  <UidMenu v-if="visible.length > 0" placement="bottom-end">
    <template #trigger>
      <button
        type="button"
        class="admin-topbar__icon-btn admin-topbar__status-btn"
        :class="`admin-topbar__status-btn--${worst}`"
        data-testid="status-button"
        :data-status="worst"
        :aria-label="summary"
        :title="summary"
      >
        <UidIcon :icon="icons[worst]" :size="18" data-icon="status" />
        <span
          class="admin-topbar__bell-badge"
          :class="`admin-topbar__status-badge--${worst}`"
          aria-hidden="true"
        >
          {{ display }}
        </span>
      </button>
    </template>

    <UidMenuLabel>{{ tr('Состояние системы') }}</UidMenuLabel>
    <UidMenuItem
      v-for="indicator in visible"
      :key="indicator.key"
      class="admin-topbar__status-item"
      :class="`admin-topbar__status-item--${levelOf(indicator)}`"
      :icon="icons[levelOf(indicator)]"
      :hint="indicator.detail || undefined"
      :aria-label="accessibleName(indicator)"
      :data-status="levelOf(indicator)"
      :data-testid="`status-${indicator.key}`"
      @click="follow(indicator)"
    >
      {{ indicator.label }}
    </UidMenuItem>
  </UidMenu>
</template>

<style scoped>
/* The button wears the colour of the worst status. The hover rule of the
   icon buttons would turn it back to the neutral text colour. */
.admin-topbar__status-btn--error,
.admin-topbar__status-btn--error:hover {
  color: var(--uid-danger);
}

.admin-topbar__status-btn--warning,
.admin-topbar__status-btn--warning:hover {
  color: var(--uid-warning);
}

/* The badge is the bell's, which is red: right for an error, too loud for a
   warning. The digit is dark ink on amber because white on amber is hard to
   read in either theme. */
.admin-topbar__status-badge--warning {
  background: var(--uid-warning);
  color: var(--uid-color-zinc-900, #18181b);
}

.admin-topbar__status-badge--unknown {
  background: var(--uid-text-secondary);
  color: var(--uid-surface-raised);
}

.admin-topbar__status-item--error :deep(.uid-menu-item__icon) {
  color: var(--uid-danger);
}

.admin-topbar__status-item--warning :deep(.uid-menu-item__icon) {
  color: var(--uid-warning);
}

.admin-topbar__status-item--unknown :deep(.uid-menu-item__icon) {
  color: var(--uid-text-secondary);
}
</style>
