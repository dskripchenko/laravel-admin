import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import MockAdapter from 'axios-mock-adapter'
import { setAdminClient, clearAdminClient } from './registry'
import { createAdminClient } from '../api/client'
import { useSettingsFormStore } from './settingsForm'
import { ValidationError } from '../api/errors'

describe('useSettingsFormStore', () => {
  let mock: MockAdapter

  beforeEach(() => {
    setActivePinia(createPinia())
    const client = createAdminClient({ baseURL: 'http://api.test' })
    setAdminClient(client)
    mock = new MockAdapter(client.raw)
  })

  afterEach(() => {
    mock.reset()
    clearAdminClient()
  })

  it('loads the values of a group into the state and the baseline', async () => {
    mock.onGet('/settings_brand/read').reply(200, { success: true, payload: { values: { name: 'A', tags: ['x'] } } })
    const store = useSettingsFormStore()

    await store.load('brand')

    expect(store.state).toEqual({ name: 'A', tags: ['x'] })
    expect(store.initial).toEqual({ name: 'A', tags: ['x'] })
    // The baseline is a copy: editing a list does not move it.
    ;(store.state.tags as string[]).push('y')
    expect(store.initial.tags).toEqual(['x'])
    expect(store.loading).toBe(false)
  })

  it('keeps a failed read in loadError, not in error', async () => {
    mock.onGet('/settings_brand/read').reply(500, { success: false, payload: { errorKey: 'server', message: 'Boom' } })
    const store = useSettingsFormStore()

    await expect(store.load('brand')).rejects.toThrow()

    expect(store.loadError).not.toBeNull()
    expect(store.error).toBeNull()
    expect(store.loading).toBe(false)
  })

  it('ignores the answer of a group that is no longer the open one', async () => {
    let release: (() => void) | undefined
    mock.onGet('/settings_a/read').reply(() => new Promise((resolve) => {
      release = () => resolve([200, { success: true, payload: { values: { who: 'a' } } }])
    }))
    mock.onGet('/settings_b/read').reply(200, { success: true, payload: { values: { who: 'b' } } })
    const store = useSettingsFormStore()

    const first = store.load('a')
    await store.load('b')
    release?.()
    await first

    expect(store.slug).toBe('b')
    expect(store.state).toEqual({ who: 'b' })
  })

  it('saves the state and takes the values the server answers with as the new baseline', async () => {
    mock.onGet('/settings_brand/read').reply(200, { success: true, payload: { values: { name: 'A' } } })
    mock.onPost('/settings_brand/update').reply(200, { success: true, payload: { values: { name: 'B!' }, message: 'Saved' } })
    const store = useSettingsFormStore()
    await store.load('brand')
    store.state.name = 'B'

    const message = await store.save()

    expect(JSON.parse(mock.history.post[0]!.data)).toEqual({ values: { name: 'B' } })
    expect(message).toBe('Saved')
    expect(store.state).toEqual({ name: 'B!' })
    expect(store.initial).toEqual({ name: 'B!' })
    expect(store.saving).toBe(false)
  })

  it('turns a 422 into field errors and leaves the state alone', async () => {
    mock.onGet('/settings_brand/read').reply(200, { success: true, payload: { values: { name: 'A' } } })
    mock.onPost('/settings_brand/update').reply(422, {
      success: false,
      payload: { errorKey: 'validation', message: 'V', messages: { name: ['Too short'] } },
    })
    const store = useSettingsFormStore()
    await store.load('brand')
    store.state.name = 'B'

    await expect(store.save()).rejects.toBeInstanceOf(ValidationError)

    expect(store.errors).toEqual({ name: ['Too short'] })
    expect(store.error).toBeNull()
    expect(store.state.name).toBe('B')
    expect(store.initial.name).toBe('A')
  })

  it('discard puts the baseline back and clears the errors', async () => {
    mock.onGet('/settings_brand/read').reply(200, { success: true, payload: { values: { name: 'A' } } })
    const store = useSettingsFormStore()
    await store.load('brand')
    store.state.name = 'B'
    store.setErrors({ name: ['x'] })

    store.discard()

    expect(store.state.name).toBe('A')
    expect(store.errors).toEqual({})
  })

  it('refuses to save before a group is loaded', async () => {
    await expect(useSettingsFormStore().save()).rejects.toThrow('before load')
  })

  it('reset empties the store', async () => {
    mock.onGet('/settings_brand/read').reply(200, { success: true, payload: { values: { name: 'A' } } })
    const store = useSettingsFormStore()
    await store.load('brand')

    store.reset()

    expect(store.slug).toBeNull()
    expect(store.state).toEqual({})
    expect(store.initial).toEqual({})
  })
})
