<script setup lang="ts">
/**
 * The status dots of the top bar.
 *
 * The panel draws them; what they say comes from the backend, from whichever
 * plugins registered a StatusIndicator. That division is why this component
 * knows nothing about health checks or queues: a package must not have to ship
 * a Vue build of its own to put a dot in the header.
 *
 * Silent when there is nothing to say — an installation with no indicators
 * registered gets no empty slot in its header, and neither does one whose
 * endpoint failed. A header that reports its own inability to report is noise.
 */
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import type { Component } from 'vue'
import { UidIcon, UidTooltip } from '@dskripchenko/ui'
import { CircleAlert, CircleCheck, CircleHelp, TriangleAlert } from 'lucide-vue-next'
import { getAdminClient } from '../../../stores/registry'
import { useAuthStore } from '../../../stores/auth'
import { trSafe as tr } from '../../../stores/i18n'
import { emitAdminEvent } from '../../../plugins/events'

type StatusLevel = 'ok' | 'warning' | 'error' | 'unknown'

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

const icons: Record<StatusLevel, Component> = {
  ok: CircleCheck,
  warning: TriangleAlert,
  error: CircleAlert,
  unknown: CircleHelp,
}

/**
 * A green dot per indicator is a row of decorations nobody reads. Everything
 * healthy collapses into nothing at all — the header speaks only when
 * something is off.
 */
const visible = computed<Indicator[]>(() => indicators.value.filter((i) => i.status !== 'ok'))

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

function tooltip(indicator: Indicator): string {
  return indicator.detail ? `${indicator.label} — ${indicator.detail}` : indicator.label
}

/**
 * An in-panel address goes through the router, the same rule a screen's
 * message link follows: a full page load would throw away the panel's state
 * over what is, after all, a hint in the header.
 */
function isInternal(indicator: Indicator): boolean {
  return typeof indicator.url === 'string' && indicator.url.startsWith('/')
}
</script>

<template>
  <div v-if="visible.length > 0" class="admin-topbar__status" :aria-label="tr('Состояние системы')">
    <template v-for="indicator in visible" :key="indicator.key">
      <router-link
        v-if="isInternal(indicator)"
        :to="indicator.url!"
        class="admin-topbar__status-item"
        :class="`admin-topbar__status-item--${indicator.status}`"
        :data-status="indicator.status"
        :data-testid="`status-${indicator.key}`"
      >
        <UidTooltip :content="tooltip(indicator)">
          <span class="admin-topbar__status-inner">
            <UidIcon :icon="icons[indicator.status]" :size="16" />
            <span class="admin-topbar__status-label">{{ indicator.label }}</span>
          </span>
        </UidTooltip>
      </router-link>
      <component
        :is="indicator.url ? 'a' : 'span'"
        v-else
        :href="indicator.url ?? undefined"
        :target="indicator.url ? '_blank' : undefined"
        :rel="indicator.url ? 'noopener' : undefined"
        class="admin-topbar__status-item"
        :class="`admin-topbar__status-item--${indicator.status}`"
        :data-status="indicator.status"
        :data-testid="`status-${indicator.key}`"
      >
        <UidTooltip :content="tooltip(indicator)">
          <span class="admin-topbar__status-inner">
            <UidIcon :icon="icons[indicator.status]" :size="16" />
            <span class="admin-topbar__status-label">{{ indicator.label }}</span>
          </span>
        </UidTooltip>
      </component>
    </template>
  </div>
</template>

<style scoped>
.admin-topbar__status {
  display: inline-flex;
  align-items: center;
  gap: var(--uid-space-xs);
  /* A squeezed pill wraps onto two lines; the breadcrumbs give way instead. */
  flex-shrink: 0;
  white-space: nowrap;
}

.admin-topbar__status-item {
  display: inline-flex;
  align-items: center;
  color: inherit;
  text-decoration: none;
}

.admin-topbar__status-inner {
  display: inline-flex;
  align-items: center;
  gap: var(--uid-space-xs);
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 12px;
  line-height: 18px;
}

.admin-topbar__status-item--warning .admin-topbar__status-inner {
  color: var(--uid-color-warning);
  background: var(--uid-color-warning-subtle);
}

.admin-topbar__status-item--error .admin-topbar__status-inner {
  color: var(--uid-color-danger);
  background: var(--uid-color-danger-subtle);
}

.admin-topbar__status-item--unknown .admin-topbar__status-inner {
  color: var(--uid-text-secondary);
  background: var(--uid-color-bg-subtle, #f3f4f6);
}

/* The word goes first on a narrow screen: the icon and its colour already
   carry the alarm (the tooltip still names it), and the header has the
   breadcrumbs to fit. The same width shrinks the search field to its icon. */
@media (max-width: 1100px) {
  .admin-topbar__status-label {
    display: none;
  }
}
</style>
