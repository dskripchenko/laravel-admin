import { describe, it, expect, beforeEach } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { createMemoryHistory } from 'vue-router'
import { defineComponent, h } from 'vue'
import { createAdminRouter } from './index'
import { useAuthStore } from '../stores/auth'
import { useManifestStore } from '../stores/manifest'
import type { AdminManifest } from '../stores/manifest'
import type { AdminBootstrap, AdminUser } from '../types/bootstrap'

const stub = (name: string) => defineComponent({ name, render: () => h('div', name) })

const mkUser = (): AdminUser => ({
  id: 1, name: 'A', email: 'a@a',
  avatar: null, locale: null, theme: null, twoFactorEnabled: false,
})

const mkBootstrap = (overrides: Partial<AdminBootstrap> = {}): AdminBootstrap => ({
  csrf: '', baseUrl: '', apiUrl: '', locale: 'ru',
  availableLocales: [], theme: 'light', availableThemes: [],
  brand: {}, user: null, permissions: [], manifestVersion: null,
  plugins: [], unread_notifications_count: 0,
  config: { manifest: { etag: true }, bootstrap: { strategy: 'inline' } },
  ...overrides,
})

const mkRouter = () =>
  createAdminRouter({
    history: createMemoryHistory('/admin'),
    components: {
      login: stub('Login'),
      home: stub('Home'),
      forbidden: stub('Forbidden'),
      notFound: stub('NotFound'),
      profile: stub('Profile'),
      notifications: stub('Notifications'),
      resourceIndex: stub('RIndex'),
      resourceCreate: stub('RCreate'),
      resourceEdit: stub('REdit'),
      resourceView: stub('RView'),
      screen: stub('Screen'),
      settings: stub('Settings'),
      dashboard: stub('Dashboard'),
    },
    titleGuard: { brand: 'Test' },
  })

const sampleManifest: AdminManifest = {
  version: 'v1',
  locale: 'ru',
  resources: [
    {
      slug: 'users',
      label: 'Users',
      permissions: { view: 'admin.users.view' },
      fields: [], columns: [], filters: [], actions: [],
      searchable: [], with: [], features: {},
    },
  ],
  screens: [{ slug: 'reports', name: 'Reports', description: null, permission: null }],
  settings: [],
  dashboards: [],
  plugins: [],
  permissions: [],
}

describe('createAdminRouter', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('registers static routes', () => {
    const router = mkRouter()
    expect(router.hasRoute('admin.login')).toBe(true)
    expect(router.hasRoute('admin.home')).toBe(true)
    expect(router.hasRoute('admin.forbidden')).toBe(true)
    expect(router.hasRoute('admin.profile')).toBe(true)
    expect(router.hasRoute('admin.notifications')).toBe(true)
    expect(router.hasRoute('admin.notFound')).toBe(true)
  })

  it('blocks unauthenticated navigation to protected route', async () => {
    const router = mkRouter()
    await router.push('/profile')
    expect(router.currentRoute.value.name).toBe('admin.login')
    expect(router.currentRoute.value.query.redirect).toBe('/profile')
  })

  it('allows authenticated user with permission', async () => {
    const router = mkRouter()
    router.replaceManifestRoutes(sampleManifest)
    const auth = useAuthStore()
    auth.hydrate(mkBootstrap({ user: mkUser(), permissions: ['admin.users.view'] }))

    await router.push('/r/users')
    expect(router.currentRoute.value.name).toBe('admin.resource.users.index')
  })

  it('blocks user without permission → forbidden', async () => {
    const router = mkRouter()
    router.replaceManifestRoutes(sampleManifest)
    const auth = useAuthStore()
    auth.hydrate(mkBootstrap({ user: mkUser(), permissions: [] }))

    await router.push('/r/users')
    expect(router.currentRoute.value.name).toBe('admin.forbidden')
  })

  it('replaceManifestRoutes adds dynamic routes and removes stale ones', async () => {
    const router = mkRouter()
    router.replaceManifestRoutes(sampleManifest)
    expect(router.hasRoute('admin.resource.users.index')).toBe(true)
    expect(router.hasRoute('admin.screen.reports')).toBe(true)

    // Replacing them makes the old ones disappear.
    const m2: AdminManifest = { ...sampleManifest, resources: [], screens: [] }
    router.replaceManifestRoutes(m2)
    expect(router.hasRoute('admin.resource.users.index')).toBe(false)
    expect(router.hasRoute('admin.screen.reports')).toBe(false)

    // The catch-all is always last.
    expect(router.hasRoute('admin.notFound')).toBe(true)
  })

  it('catch-all 404 catches unknown paths', async () => {
    const router = mkRouter()
    const auth = useAuthStore()
    auth.hydrate(mkBootstrap({ user: mkUser(), permissions: ['*'] }))
    await router.push('/no-such-page')
    expect(router.currentRoute.value.name).toBe('admin.notFound')
  })

  it('гостя с прямой ссылки на раздел ведёт на логин, а не в 404', async () => {
    // The resource routes come from the manifest alone, and a guest never
    // loads it, so `/r/templates` matches nothing and lands in the catch-all.
    // Without requiresAuth on it, anyone whose session had expired saw "no
    // such page" instead of the login form.
    const router = mkRouter()
    const auth = useAuthStore()
    auth.hydrate(mkBootstrap({ user: null }))

    await router.push('/r/templates')

    expect(router.currentRoute.value.name).toBe('admin.login')
    expect(router.currentRoute.value.query.redirect).toBe('/r/templates')
  })

  it('updates document.title via title guard', async () => {
    document.title = ''
    const router = mkRouter()
    const auth = useAuthStore()
    auth.hydrate(mkBootstrap({ user: mkUser() }))
    await router.push('/')
    expect(document.title).toBe('Главная · Test')
  })

  it('does not put "404" in the tab while a deep link waits for the manifest', async () => {
    // The dynamic routes exist only after the manifest, so during boot every
    // deep link is a catch-all match. Reloading a page that exists flashed
    // "404" in the tab for as long as the manifest took.
    document.title = 'Server title'
    const router = mkRouter()
    useAuthStore().hydrate(mkBootstrap({ user: mkUser(), permissions: ['admin.users.view'] }))
    const manifest = useManifestStore()
    expect(manifest.bootResolved).toBe(false)

    await router.push('/r/users')
    expect(router.currentRoute.value.name).toBe('admin.notFound')
    expect(document.title).toBe('Server title')

    router.replaceManifestRoutes(sampleManifest)
    await router.replace(router.currentRoute.value.fullPath)
    expect(router.currentRoute.value.name).toBe('admin.resource.users.index')
    expect(document.title).toBe('Users · Test')
  })

  it('gives a genuine 404 its title once the manifest gate has opened', async () => {
    document.title = 'Server title'
    const router = mkRouter()
    useAuthStore().hydrate(mkBootstrap({ user: mkUser(), permissions: ['*'] }))
    await router.push('/no-such-page')
    expect(document.title).toBe('Server title')

    useManifestStore().bootResolved = true
    router.refreshTitle()
    expect(document.title).toBe('404 · Test')
  })
})
