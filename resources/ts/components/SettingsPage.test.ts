import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { setActivePinia, createPinia } from 'pinia'
import { createRouter, createMemoryHistory } from 'vue-router'
import { defineComponent, h } from 'vue'
import MockAdapter from 'axios-mock-adapter'
import SettingsPage from './SettingsPage.vue'
import { setAdminClient, clearAdminClient } from '../stores/registry'
import { createAdminClient } from '../api/client'
import { useManifestStore } from '../stores/manifest'
import { useAuthStore } from '../stores/auth'
import { useSettingsFormStore } from '../stores/settingsForm'
import { adminToast } from '../stores/toast'
import { clearRegistry } from './render/registry'
import { registerBuiltinComponents as registerBuiltin } from './render/builtin'

const Stub = defineComponent({ name: 'Stub', render: () => h('div') })

const READ = '/settings_general/read'
const UPDATE = '/settings_general/update'

function seed(permissions: string[] = ['*']): void {
  useManifestStore().manifest = {
    version: 'v1',
    locale: 'ru',
    resources: [],
    screens: [],
    settings: [
      {
        kind: 'settings',
        slug: 'general',
        label: 'Общие',
        permissions: { view: 'admin.settings.general.view', update: 'admin.settings.general.update' },
        fields: [
          { kind: 'field', type: 'text', name: 'site_name', label: 'Название сайта', required: true },
          { kind: 'field', type: 'number', name: 'per_page', label: 'Записей на странице' },
        ],
      },
    ],
    dashboards: [],
    plugins: [],
    permissions: [],
  }
  useAuthStore().permissions = permissions
}

// The route path carries the slug literally, as the router's builder makes it: no `:slug` param.
async function mountPage(path = '/settings/general', slug = 'general') {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path, component: SettingsPage, meta: { slug } }, { path: '/', component: Stub }],
  })
  await router.push(path)
  await router.isReady()
  const wrapper = mount(SettingsPage, { global: { plugins: [router] } })
  await flushPromises()
  return wrapper
}

const values = { site_name: 'Acme', per_page: 20 }

describe('SettingsPage', () => {
  let mock: MockAdapter

  beforeEach(() => {
    setActivePinia(createPinia())
    const client = createAdminClient({ baseURL: 'http://api.test' })
    setAdminClient(client)
    mock = new MockAdapter(client.raw)
    clearRegistry()
    registerBuiltin()
    seed()
    mock.onGet(READ).reply(200, { success: true, payload: { values } })
  })

  afterEach(() => {
    mock.reset()
    clearAdminClient()
    clearRegistry()
    vi.restoreAllMocks()
  })

  it('takes the slug from the route meta and draws the fields with the stored values', async () => {
    const wrapper = await mountPage()

    expect(wrapper.find('[data-testid="settings-general"]').exists()).toBe(true)
    expect(wrapper.find('h1').text()).toBe('Общие')
    expect((wrapper.find('[data-testid="field-site-name"] input').element as HTMLInputElement).value).toBe('Acme')
    expect(wrapper.find('[data-testid="field-per-page"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="form-savebar"]').exists()).toBe(false)
  })

  it('names the group in the "not found" hint', async () => {
    const wrapper = await mountPage('/settings/missing', 'missing')

    expect(wrapper.find('[data-testid="settings-not-found"]').text()).toContain('«missing»')
    expect(mock.history.get).toHaveLength(0)
  })

  it('shows the bar of unsaved changes and saves what was typed', async () => {
    mock.onPost(UPDATE).reply(200, {
      success: true,
      payload: { values: { site_name: 'Acme Inc', per_page: 20 }, message: 'Saved' },
    })
    const toast = vi.spyOn(adminToast, 'success')
    const wrapper = await mountPage()

    await wrapper.find('[data-testid="field-site-name"] input').setValue('Acme Inc')
    const bar = wrapper.find('[data-testid="form-savebar"]')
    expect(bar.exists()).toBe(true)
    expect(bar.text()).toContain('Название сайта')

    await wrapper.find('[data-testid="form-save"]').trigger('click')
    await flushPromises()

    expect(JSON.parse(mock.history.post[0]!.data)).toEqual({ values: { site_name: 'Acme Inc', per_page: 20 } })
    expect(toast).toHaveBeenCalledWith('Настройки сохранены.')
    expect(wrapper.find('[data-testid="form-savebar"]').exists()).toBe(false)
  })

  it('"Cancel" in the bar puts the stored values back', async () => {
    const wrapper = await mountPage()

    await wrapper.find('[data-testid="field-site-name"] input').setValue('Other')
    await wrapper.find('[data-testid="form-savebar-cancel"]').trigger('click')
    await flushPromises()

    expect((wrapper.find('[data-testid="field-site-name"] input').element as HTMLInputElement).value).toBe('Acme')
    expect(wrapper.find('[data-testid="form-savebar"]').exists()).toBe(false)
    expect(mock.history.post).toHaveLength(0)
  })

  it('puts the server\'s validation errors on the fields and keeps the changes', async () => {
    mock.onPost(UPDATE).reply(422, {
      success: false,
      payload: { errorKey: 'validation', message: 'V', messages: { site_name: ['Name is required'] } },
    })
    const wrapper = await mountPage()

    await wrapper.find('[data-testid="field-site-name"] input').setValue('')
    await wrapper.find('[data-testid="form-save"]').trigger('click')
    await flushPromises()

    expect(useSettingsFormStore().errors.site_name).toEqual(['Name is required'])
    expect(wrapper.find('[data-testid="field-site-name"]').text()).toContain('Name is required')
    expect(wrapper.find('[data-testid="form-savebar"]').exists()).toBe(true)
  })

  it('shows another failure of the save as an alert', async () => {
    mock.onPost(UPDATE).reply(500, { success: false, payload: { errorKey: 'server', message: 'Disk is full' } })
    const wrapper = await mountPage()

    await wrapper.find('[data-testid="field-site-name"] input').setValue('x')
    await wrapper.find('[data-testid="form-save"]').trigger('click')
    await flushPromises()

    expect(wrapper.find('[data-testid="form-error"]').text()).toContain('Disk is full')
  })

  it('is read-only without the update permission', async () => {
    seed(['admin.settings.general.view'])
    const wrapper = await mountPage()

    expect(wrapper.find('[data-testid="settings-readonly"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="form-save"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="field-site-name"] input').attributes('disabled')).toBeDefined()
    expect(wrapper.find('[data-testid="form-savebar"]').exists()).toBe(false)
  })

  it('answers a 403 on the read with the "forbidden" state and no form', async () => {
    mock.onGet(READ).reply(403, { success: false, payload: { errorKey: 'forbidden', message: 'Доступ запрещён: admin.settings.general.view' } })
    const wrapper = await mountPage()

    expect(wrapper.find('[data-testid="settings-load-error"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="field-site-name"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="form-save"]').exists()).toBe(false)
  })

  it('offers a retry after a failed read', async () => {
    mock.resetHandlers()
    mock.onGet(READ).replyOnce(500, { success: false, payload: { errorKey: 'server', message: 'Boom' } })
    mock.onGet(READ).reply(200, { success: true, payload: { values } })
    const wrapper = await mountPage()
    expect(wrapper.find('[data-testid="settings-load-error"]').exists()).toBe(true)

    await wrapper.find('[data-testid="state-retry"]').trigger('click')
    await flushPromises()

    expect(wrapper.find('[data-testid="settings-load-error"]').exists()).toBe(false)
    expect((wrapper.find('[data-testid="field-site-name"] input').element as HTMLInputElement).value).toBe('Acme')
  })
})
