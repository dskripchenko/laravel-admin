import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import MockAdapter from 'axios-mock-adapter'
import { createAdminClient } from './client'
import { adminEvents, clearAdminEvents } from '../plugins/events'
import {
  ApiError,
  ForbiddenError,
  NetworkError,
  NotFoundError,
  UnauthenticatedError,
  ValidationError,
} from './errors'

describe('AdminClient', () => {
  let client: ReturnType<typeof createAdminClient>
  let mock: MockAdapter
  const onUnauthenticated = vi.fn()

  beforeEach(() => {
    onUnauthenticated.mockClear()
    client = createAdminClient({
      baseURL: 'http://api.test',
      csrfToken: 'csrf-test',
      locale: 'ru',
      onUnauthenticated,
    })
    mock = new MockAdapter(client.raw)
  })

  afterEach(() => {
    mock.reset()
  })

  it('unwraps successful envelope to payload', async () => {
    mock.onGet('/users/list').reply(200, { success: true, payload: { id: 1, name: 'X' } })
    const data = await client.get<{ id: number; name: string }>('/users/list')
    expect(data).toEqual({ id: 1, name: 'X' })
  })

  it('throws ValidationError on 422 with field messages', async () => {
    mock.onPost('/users/create').reply(422, {
      success: false,
      payload: {
        errorKey: 'validation',
        message: 'Validation failed',
        messages: { email: ['Required'] },
      },
    })

    try {
      await client.post('/users/create', {})
      expect.fail('expected throw')
    } catch (err) {
      expect(err).toBeInstanceOf(ValidationError)
      const v = err as ValidationError
      expect(v.fields.email).toEqual(['Required'])
      expect(v.firstFieldMessage()).toBe('Required')
    }
  })

  it('читает ошибки полей и из формы laravel-api (errors)', async () => {
    // laravel-api's default ValidationException handler puts the field map
    // into `errors` and sets the errorKey to `validation_error`. While only
    // `messages` was read, the form showed nothing at all in response —
    // neither a highlighted field nor any text — and one pressed "Save" in
    // vain.
    mock.onPost('/users/create').reply(422, {
      success: false,
      payload: {
        errorKey: 'validation_error',
        message: 'The email field is required. (and 1 more error)',
        errors: { email: ['Required'] },
      },
    })

    try {
      await client.post('/users/create', {})
      expect.fail('expected throw')
    } catch (err) {
      const v = err as ValidationError
      expect(v).toBeInstanceOf(ValidationError)
      expect(v.fields.email).toEqual(['Required'])
    }
  })

  it('throws UnauthenticatedError on 401 and triggers onUnauthenticated', async () => {
    mock.onGet('/users/me').reply(401, {
      success: false,
      payload: { errorKey: 'unauthenticated', message: 'Login required' },
    })

    await expect(client.get('/users/me')).rejects.toThrow(UnauthenticatedError)
    expect(onUnauthenticated).toHaveBeenCalledTimes(1)
  })

  it('throws ForbiddenError on 403', async () => {
    mock.onGet('/users/list').reply(403, {
      success: false,
      payload: { errorKey: 'forbidden', message: 'Access denied' },
    })
    await expect(client.get('/users/list')).rejects.toThrow(ForbiddenError)
  })

  it('throws NotFoundError on 404', async () => {
    mock.onGet('/users/read').reply(404, {
      success: false,
      payload: { errorKey: 'not_found', message: 'Not found' },
    })
    await expect(client.get('/users/read')).rejects.toThrow(NotFoundError)
  })

  it('throws generic ApiError on 500 with envelope', async () => {
    mock.onGet('/x').reply(500, {
      success: false,
      payload: { errorKey: 'server', message: 'Internal error' },
    })
    try {
      await client.get('/x')
      expect.fail('throw expected')
    } catch (err) {
      expect(err).toBeInstanceOf(ApiError)
      expect(err).not.toBeInstanceOf(NotFoundError)
      expect((err as ApiError).status).toBe(500)
    }
  })

  it('throws NetworkError on no-response', async () => {
    mock.onGet('/x').networkError()
    await expect(client.get('/x')).rejects.toThrow(NetworkError)
  })

  it('sends X-CSRF-TOKEN fallback when no XSRF cookie', async () => {
    // There is deliberately no XSRF-TOKEN cookie, so the bootstrap fallback is used.
    document.cookie = 'XSRF-TOKEN=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT'
    mock.onGet('/x').reply((config) => {
      expect(config.headers?.['X-CSRF-TOKEN']).toBe('csrf-test')
      return [200, { success: true, payload: {} }]
    })
    await client.get('/x')
  })

  it('drops the stale X-CSRF-TOKEN when a fresh XSRF cookie is present', async () => {
    // Laravel prefers X-CSRF-TOKEN over the cookie, so a stale header would
    // give a 419; when a fresh cookie is there, the header is removed.
    document.cookie = 'XSRF-TOKEN=fresh-cookie-token; path=/'
    mock.onGet('/x').reply((config) => {
      expect(config.headers?.['X-CSRF-TOKEN']).toBeUndefined()
      expect(config.headers?.['X-XSRF-TOKEN']).toBe('fresh-cookie-token')
      return [200, { success: true, payload: {} }]
    })
    await client.get('/x')
    document.cookie = 'XSRF-TOKEN=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT'
  })

  it('sends X-Admin-Locale from constructor option', async () => {
    mock.onGet('/x').reply((config) => {
      expect(config.headers?.['X-Admin-Locale']).toBe('ru')
      return [200, { success: true, payload: {} }]
    })
    await client.get('/x')
  })

  it('sends X-XSRF-TOKEN from cookie when present', async () => {
    document.cookie = 'XSRF-TOKEN=cookie-token-456; path=/'
    mock.onGet('/x').reply((config) => {
      expect(config.headers?.['X-XSRF-TOKEN']).toBe('cookie-token-456')
      return [200, { success: true, payload: {} }]
    })
    await client.get('/x')
  })

  it('setLocale changes default header', async () => {
    client.setLocale('en')
    mock.onGet('/x').reply((config) => {
      expect(config.headers?.['X-Admin-Locale']).toBe('en')
      return [200, { success: true, payload: {} }]
    })
    await client.get('/x')
  })

  it('post sends body and unwraps response', async () => {
    mock.onPost('/users/create', { name: 'Alice' }).reply(201, {
      success: true,
      payload: { id: 42, name: 'Alice' },
    })
    const data = await client.post<{ id: number }>('/users/create', { name: 'Alice' })
    expect(data.id).toBe(42)
  })

  it('passes through non-envelope responses (binary streams etc.)', async () => {
    mock.onGet('/export').reply(200, 'csv,data\n1,2', {
      'content-type': 'text/csv',
    })
    // Not an envelope, so the raw data comes back.
    const data = await client.get<string>('/export')
    expect(data).toBe('csv,data\n1,2')
  })
})

describe('AdminClient: request events', () => {
  let client: ReturnType<typeof createAdminClient>
  let mock: MockAdapter
  const starts: Array<{ id: number; background: boolean }> = []
  const ends: Array<{
    id: number
    ms: number
    ok: boolean
    error?: string
    timing?: { total: number; db?: number; dbCount?: number; http?: number }
  }> = []

  beforeEach(() => {
    starts.length = 0
    ends.length = 0
    client = createAdminClient({ baseURL: 'http://api.test', csrfToken: 'csrf-test', locale: 'ru' })
    mock = new MockAdapter(client.raw)
    adminEvents.on('request:start', (p) => starts.push(p))
    adminEvents.on('request:end', (p) => ends.push(p))
  })

  afterEach(() => {
    mock.reset()
    clearAdminEvents()
  })

  it('reports the start and the successful end of a request', async () => {
    mock.onGet('/ping').reply(200, { success: true, payload: { ok: true } })

    await client.get('/ping')

    expect(starts).toEqual([{ id: 1, background: false }])
    expect(ends).toHaveLength(1)
    expect(ends[0]).toMatchObject({ id: 1, ok: true })
    expect(ends[0]!.ms).toBeGreaterThanOrEqual(0)
  })

  it('marks a request the panel makes on its own as background', async () => {
    mock.onGet('/poll').reply(200, { success: true, payload: {} })

    await client.get('/poll', { background: true })

    expect(starts[0]!.background).toBe(true)
  })

  it.each([
    [401, 'unauthenticated'],
    [403, 'forbidden'],
    [404, 'notFound'],
    [422, 'validation'],
    [500, 'server'],
  ])('reports a %s answer as %s', async (status, error) => {
    mock.onGet('/fail').reply(status, { success: false, payload: { errorKey: 'x', message: 'x', messages: {} } })

    await expect(client.get('/fail')).rejects.toBeDefined()

    expect(ends).toHaveLength(1)
    expect(ends[0]).toMatchObject({ ok: false, error })
  })

  it('reports a network failure', async () => {
    mock.onGet('/down').networkError()

    await expect(client.get('/down')).rejects.toBeInstanceOf(NetworkError)

    expect(ends[0]).toMatchObject({ ok: false, error: 'network' })
  })

  describe('timing', () => {
    const timingHeader = 'app;dur=412.34, db;desc="db x5";dur=120.5, http;dur=80'

    it('carries the numbers of the Server-Timing header of a successful answer', async () => {
      mock.onGet('/slow').reply(200, { success: true, payload: {} }, { 'server-timing': timingHeader })

      await client.get('/slow')

      expect(ends[0]).toMatchObject({ ok: true, timing: { total: 412.3, db: 120.5, dbCount: 5, http: 80 } })
    })

    it('carries only the total when the header has the application metric alone', async () => {
      mock.onGet('/guest').reply(200, { success: true, payload: {} }, { 'server-timing': 'app;dur=250.0' })

      await client.get('/guest')

      expect(ends[0]!.timing).toEqual({ total: 250 })
    })

    it('has no timing field when the answer has no header', async () => {
      mock.onGet('/plain').reply(200, { success: true, payload: {} })

      await client.get('/plain')

      expect(ends[0]).not.toHaveProperty('timing')
    })

    it('has no timing field when the header has no application metric', async () => {
      mock.onGet('/odd').reply(200, { success: true, payload: {} }, { 'server-timing': 'cache;dur=5' })

      await client.get('/odd')

      expect(ends[0]).not.toHaveProperty('timing')
    })

    it('carries the numbers of a failed answer as well', async () => {
      mock
        .onGet('/boom')
        .reply(500, { success: false, payload: { errorKey: 'x', message: 'x', messages: {} } }, { 'server-timing': timingHeader })

      await expect(client.get('/boom')).rejects.toBeDefined()

      expect(ends[0]).toMatchObject({ ok: false, error: 'server', timing: { total: 412.3 } })
    })

    it('carries the numbers of an answer the server refused with success: false', async () => {
      mock
        .onGet('/refused')
        .reply(200, { success: false, payload: { errorKey: 'x', message: 'x', messages: {} } }, { 'server-timing': 'app;dur=30' })

      await expect(client.get('/refused')).rejects.toBeDefined()

      expect(ends[0]).toMatchObject({ ok: false, timing: { total: 30 } })
    })

    it('does not take the header of one request for another', async () => {
      mock.onGet('/first').reply(200, { success: true, payload: {} }, { 'server-timing': 'app;dur=500' })
      mock.onGet('/second').reply(200, { success: true, payload: {} })

      await client.get('/first')
      await client.get('/second')

      expect(ends[0]!.timing).toEqual({ total: 500 })
      expect(ends[1]).not.toHaveProperty('timing')
    })

    it('puts nothing but numbers into the event', async () => {
      mock
        .onGet('/dirty')
        .reply(200, { success: true, payload: {} }, { 'server-timing': 'app;desc="/admin/users?q=secret";dur=40, db;desc="select secret x2";dur=9' })

      await client.get('/dirty')

      expect(JSON.stringify(ends[0])).not.toContain('secret')
      expect(Object.values(ends[0]!.timing ?? {}).every((v) => typeof v === 'number')).toBe(true)
    })
  })})
