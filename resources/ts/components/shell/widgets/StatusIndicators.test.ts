import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount, flushPromises, RouterLinkStub } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'
import MockAdapter from 'axios-mock-adapter'
import StatusIndicators from './StatusIndicators.vue'
import { setAdminClient, clearAdminClient } from '../../../stores/registry'
import { createAdminClient } from '../../../api/client'
import { useAuthStore } from '../../../stores/auth'
import { adminEvents, clearAdminEvents, type AdminEventMap } from '../../../plugins/events'

const global = { stubs: { RouterLink: RouterLinkStub } }

describe('StatusIndicators', () => {
  let mock: MockAdapter

  beforeEach(() => {
    sessionStorage.clear()
    setActivePinia(createPinia())
    signIn()
    const client = createAdminClient({ baseURL: 'http://api.test' })
    setAdminClient(client)
    mock = new MockAdapter(client.raw)
  })

  afterEach(() => {
    mock.reset()
    clearAdminClient()
    vi.useRealTimers()
  })

  function signIn(): void {
    useAuthStore().user = { id: 1, name: 'Admin', email: 'admin@example.com' } as never
  }

  function reply(indicators: unknown[]): void {
    mock.onGet('/system/status').reply(200, { success: true, payload: { indicators } })
  }

  it('draws an indicator that is not ok', async () => {
    reply([{ key: 'admin.health', status: 'error', label: 'Проверки', detail: '2 из 5 не прошли' }])
    const wrapper = mount(StatusIndicators, { global })
    await flushPromises()

    const item = wrapper.find('[data-testid="status-admin.health"]')
    expect(item.exists()).toBe(true)
    expect(item.attributes('data-status')).toBe('error')
    expect(wrapper.text()).toContain('Проверки')
  })

  it('stays silent when everything is ok', async () => {
    reply([{ key: 'admin.health', status: 'ok', label: 'Проверки' }])
    const wrapper = mount(StatusIndicators, { global })
    await flushPromises()

    // A green dot per plugin is decoration nobody reads — the header speaks
    // only when something is off.
    expect(wrapper.find('.admin-topbar__status').exists()).toBe(false)
  })

  it('routes an in-panel url through the router', async () => {
    reply([{ key: 'admin.health', status: 'warning', label: 'Проверки', url: '/r/health' }])
    const wrapper = mount(StatusIndicators, { global })
    await flushPromises()

    // A router-link rather than an href: a full reload would throw away the
    // panel's state over a hint in the header.
    expect(wrapper.findComponent(RouterLinkStub).props('to')).toBe('/r/health')
  })

  it('renders an external url as a plain link', async () => {
    reply([{ key: 'ext', status: 'warning', label: 'Статус', url: 'https://status.example.com' }])
    const wrapper = mount(StatusIndicators, { global })
    await flushPromises()

    const link = wrapper.find('a[href="https://status.example.com"]')
    expect(link.exists()).toBe(true)
    expect(link.attributes('target')).toBe('_blank')
  })

  it('says nothing when the endpoint fails', async () => {
    mock.onGet('/system/status').reply(500)
    const wrapper = mount(StatusIndicators, { global })
    await flushPromises()

    // Every deploy restart makes this call fail; a header that cries wolf then
    // is a header people learn to ignore.
    expect(wrapper.find('.admin-topbar__status').exists()).toBe(false)
  })

  it('re-asks on a timer and drops it on unmount', async () => {
    vi.useFakeTimers()
    reply([{ key: 'admin.health', status: 'warning', label: 'Проверки' }])
    const wrapper = mount(StatusIndicators, { global })
    await vi.advanceTimersByTimeAsync(0)
    expect(mock.history.get.length).toBe(1)

    await vi.advanceTimersByTimeAsync(60_000)
    expect(mock.history.get.length).toBe(2)

    wrapper.unmount()
    await vi.advanceTimersByTimeAsync(120_000)
    expect(mock.history.get.length).toBe(2)
  })

  // The status poll is the panel's own request: a listener of request:start (the
  // mascot, for one) must not take a slow answer for a person who waits.
  it('marks its requests as background, the first one and the repeats', async () => {
    vi.useFakeTimers()
    const flags: boolean[] = []
    adminEvents.on('request:start', (p) => flags.push(p.background))
    reply([{ key: 'admin.health', status: 'warning', label: 'Проверки' }])
    const wrapper = mount(StatusIndicators, { global })
    await vi.advanceTimersByTimeAsync(0)
    await vi.advanceTimersByTimeAsync(60_000)

    expect(flags).toEqual([true, true])
    wrapper.unmount()
    clearAdminEvents()
  })

  // The defect this guards: the header asked on every mount, and a session that
  // reloads pages — a panel sweep, an e2e run, anyone walking a list by URL —
  // paid one request per navigation. On a real stand that came to a quarter of
  // all panel traffic and pushed the run past the API's rate limit, failing
  // screens that had nothing to do with it.
  it('does not ask again on a remount within the minute', async () => {
    reply([{ key: 'admin.health', status: 'error', label: 'Проверки' }])

    const first = mount(StatusIndicators, { global })
    await flushPromises()
    first.unmount()

    const asked = mock.history.get.length
    expect(asked).toBe(1)

    const second = mount(StatusIndicators, { global })
    await flushPromises()

    expect(mock.history.get.length).toBe(asked)
    expect(second.find('[data-testid="status-admin.health"]').exists()).toBe(true)
  })

  it('asks again once the cached answer is a minute old', async () => {
    reply([{ key: 'admin.health', status: 'error', label: 'Проверки' }])

    const first = mount(StatusIndicators, { global })
    await flushPromises()
    first.unmount()

    // Aged by hand rather than by waiting: the point is the age of the answer,
    // not the passage of time.
    const key = Object.keys(sessionStorage).find((k) => k.startsWith('admin.status:'))!
    const cached = JSON.parse(sessionStorage.getItem(key)!)
    sessionStorage.setItem(key, JSON.stringify({ ...cached, at: cached.at - 61_000 }))

    mount(StatusIndicators, { global })
    await flushPromises()

    expect(mock.history.get.length).toBe(2)
  })

  it('keeps the last good answer when a request fails', async () => {
    reply([{ key: 'admin.health', status: 'error', label: 'Проверки' }])

    const first = mount(StatusIndicators, { global })
    await flushPromises()
    first.unmount()

    const key = Object.keys(sessionStorage).find((k) => k.startsWith('admin.status:'))!
    const before = sessionStorage.getItem(key)

    mock.reset()
    mock.onGet('/system/status').reply(500)
    sessionStorage.setItem(key, JSON.stringify({ ...JSON.parse(before!), at: Date.now() - 61_000 }))

    mount(StatusIndicators, { global })
    await flushPromises()

    // A failed request is not news about the system: it must not be written
    // down as one.
    const after = JSON.parse(sessionStorage.getItem(key)!)
    expect(after.indicators).toHaveLength(1)
  })

  it('does not ask before anyone is signed in, and starts once they are', async () => {
    useAuthStore().user = null
    reply([{ key: 'admin.health', status: 'error', label: 'Проверки' }])
    const wrapper = mount(StatusIndicators, { global })
    await flushPromises()

    // The shell mounts before the router sends a guest to the login page;
    // an unauthenticated request could only answer 401.
    expect(mock.history.get.filter((r) => r.url === '/system/status')).toHaveLength(0)

    signIn()
    await flushPromises()
    expect(mock.history.get.filter((r) => r.url === '/system/status')).toHaveLength(1)
    expect(wrapper.find('[data-testid="status-admin.health"]').exists()).toBe(true)
  })

  it('stops and clears on logout', async () => {
    reply([{ key: 'admin.health', status: 'error', label: 'Проверки' }])
    const wrapper = mount(StatusIndicators, { global })
    await flushPromises()
    expect(wrapper.find('[data-testid="status-admin.health"]').exists()).toBe(true)
    expect(Object.keys(sessionStorage).filter((k) => k.startsWith('admin.status:'))).toHaveLength(1)

    useAuthStore().user = null
    await flushPromises()
    expect(wrapper.find('[data-testid="status-admin.health"]').exists()).toBe(false)
    expect(Object.keys(sessionStorage).filter((k) => k.startsWith('admin.status:'))).toHaveLength(0)
  })
})

describe('StatusIndicators: status:change', () => {
  let mock: MockAdapter
  let seen: Array<AdminEventMap['status:change']>

  beforeEach(() => {
    sessionStorage.clear()
    setActivePinia(createPinia())
    useAuthStore().user = { id: 1, name: 'Admin', email: 'admin@example.com' } as never
    const client = createAdminClient({ baseURL: 'http://api.test' })
    setAdminClient(client)
    mock = new MockAdapter(client.raw)
    seen = []
    adminEvents.on('status:change', (p) => seen.push(p))
  })

  afterEach(() => {
    mock.reset()
    clearAdminClient()
    clearAdminEvents()
    vi.useRealTimers()
  })

  const one = (key: string, status: string) => ({ key, status, label: '\u041F\u0440\u043E\u0432\u0435\u0440\u043A\u0438 ' + key, detail: '\u041F\u043E\u0434\u0440\u043E\u0431\u043D\u043E\u0441\u0442\u0438', url: '/r/health' })

  /** One answer per poll; the last one repeats. A number stands for a failed request. */
  function answers(...queue: Array<unknown[] | number>): void {
    let last: unknown[] | number = []
    mock.onGet('/system/status').reply(() => {
      last = queue.length > 0 ? queue.shift()! : last
      return typeof last === 'number' ? [last] : [200, { success: true, payload: { indicators: last } }]
    })
  }

  async function polls(times: number): Promise<void> {
    for (let i = 0; i < times; i++) await vi.advanceTimersByTimeAsync(60_000)
  }

  it('reports the first status that is not ok, with no label and no detail', async () => {
    answers([one('admin.health', 'error')])
    mount(StatusIndicators, { global })
    await flushPromises()

    expect(seen).toEqual([{ key: 'admin.health', status: 'error' }])
    expect(Object.keys(seen[0]).sort()).toEqual(['key', 'status'])
  })

  it('is silent for an indicator that is ok from the start', async () => {
    answers([one('admin.health', 'ok')])
    mount(StatusIndicators, { global })
    await flushPromises()

    expect(seen).toEqual([])
  })

  it('reports each change of level and the return to ok, and nothing while the status holds', async () => {
    vi.useFakeTimers()
    answers(
      [one('admin.health', 'warning')],
      [one('admin.health', 'warning')],
      [one('admin.health', 'error')],
      [one('admin.health', 'ok')],
      [one('admin.health', 'ok')],
    )
    mount(StatusIndicators, { global })
    await vi.advanceTimersByTimeAsync(0)
    await polls(4)

    expect(seen).toEqual([
      { key: 'admin.health', status: 'warning' },
      { key: 'admin.health', status: 'error' },
      { key: 'admin.health', status: 'ok' },
    ])
  })

  it('tells each indicator on its own', async () => {
    answers([one('admin.health', 'warning'), one('admin.jobs', 'ok')])
    mount(StatusIndicators, { global })
    await flushPromises()

    expect(seen).toEqual([{ key: 'admin.health', status: 'warning' }])
  })

  it('reports ok for an indicator that is gone from the answer', async () => {
    vi.useFakeTimers()
    answers([one('admin.health', 'error')], [])
    mount(StatusIndicators, { global })
    await vi.advanceTimersByTimeAsync(0)
    await polls(1)

    expect(seen).toEqual([
      { key: 'admin.health', status: 'error' },
      { key: 'admin.health', status: 'ok' },
    ])
  })

  it('keeps quiet when the endpoint fails, and does not repeat the status when it is back', async () => {
    vi.useFakeTimers()
    answers([one('admin.health', 'error')], 500, [one('admin.health', 'error')])
    const wrapper = mount(StatusIndicators, { global })
    await vi.advanceTimersByTimeAsync(0)
    await polls(2)

    expect(seen).toEqual([{ key: 'admin.health', status: 'error' }])
    expect(wrapper.find('[data-testid="status-admin.health"]').exists()).toBe(true)
  })

  it('reports the status it starts from when the answer comes from the tab cache', async () => {
    answers([one('admin.health', 'error')])
    const first = mount(StatusIndicators, { global })
    await flushPromises()
    first.unmount()
    seen.length = 0

    mount(StatusIndicators, { global })
    await flushPromises()

    expect(mock.history.get).toHaveLength(1)
    expect(seen).toEqual([{ key: 'admin.health', status: 'error' }])
  })

  it('reports ok for what was not ok when the person signs out', async () => {
    answers([one('admin.health', 'error'), one('admin.jobs', 'warning'), one('admin.pulse', 'ok')])
    mount(StatusIndicators, { global })
    await flushPromises()
    seen.length = 0

    useAuthStore().user = null
    await flushPromises()

    expect(seen).toEqual([
      { key: 'admin.health', status: 'ok' },
      { key: 'admin.jobs', status: 'ok' },
    ])
  })

  it('ignores an entry with no key', async () => {
    answers([{ status: 'error', label: 'No key' }, one('admin.health', 'warning')])
    mount(StatusIndicators, { global })
    await flushPromises()

    expect(seen).toEqual([{ key: 'admin.health', status: 'warning' }])
  })
})
