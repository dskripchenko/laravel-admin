<script setup lang="ts">
/**
 * LauncherDrawer: the side panel of the app launcher, the grid of shortcuts to
 * the apps and links the person works with. The contents are the UI kit's
 * UidAppLauncher; this is its container: the frame (AdminDrawerShell, shared
 * with the notifications), the header, saving the layout on the server, and the
 * polling of the counters over the shortcuts.
 *
 * Mounted once, in AdminApp.vue; whether it is open lives in the store
 * (stores/launcher.ts) and LauncherButton toggles it.
 */
import { computed, watch } from 'vue'
import { useRouter } from 'vue-router'
import { X } from 'lucide-vue-next'
import {
  UidAppLauncher,
  UidIcon,
  useAppBadges,
  type UidAppLauncherApp,
  type UidAppLauncherLayout,
} from '@dskripchenko/ui'
import AdminDrawerShell from './AdminDrawerShell.vue'
import { resolveIcon } from './iconRegistry'
import { useLauncherStore } from '../../stores/launcher'
import { adminToast } from '../../stores/toast'
import { trSafe as tr } from '../../stores/i18n'
import type { AdminLauncherApp } from '../../types/bootstrap'

const launcher = useLauncherStore()
const router = useRouter()

function toKitApp(app: AdminLauncherApp): UidAppLauncherApp {
  return {
    key: app.key,
    label: app.label,
    href: app.href,
    icon: resolveIcon(app.icon) ?? undefined,
    target: app.target,
    group: app.group ?? undefined,
    required: app.mode === 'required',
  }
}

const apps = computed(() => launcher.pinned.map(toKitApp))
const availableApps = computed(() => launcher.available.map(toKitApp))

/** A counter's address as a full URL: the server may give a path on this host. */
function absolute(address: string): string {
  try {
    return new URL(address, window.location.origin).href
  } catch {
    return address
  }
}

// Asked while the panel is mounted, open or not: the badge on the button needs them too.
const counts = useAppBadges(
  computed(() => launcher.badgeApps.map((app) => ({ key: app.key, url: absolute(app.badge ?? '') }))),
)
watch(counts, (next) => launcher.setBadges(next), { deep: true, immediate: true })

async function onLayout(layout: UidAppLauncherLayout): Promise<void> {
  try {
    await launcher.setPinned(layout.pinned)
  } catch {
    adminToast.error(tr('Не удалось сохранить набор приложений.'))
  }
}

async function onReset(): Promise<void> {
  try {
    await launcher.resetLayout()
  } catch {
    adminToast.error(tr('Не удалось вернуть набор приложений по умолчанию.'))
  }
}

/**
 * The path of a link inside the panel, the way the router knows it, or null
 * for any other address: those the browser follows itself.
 */
function panelPath(href: string): string | null {
  if (!href.startsWith('/') || href.startsWith('//')) return null
  const base = router.options.history.base
  let path = href
  if (base !== '') {
    if (href !== base && !href.startsWith(`${base}/`) && !href.startsWith(`${base}?`)) return null
    path = href.slice(base.length) || '/'
  }
  const resolved = router.resolve(path)
  return resolved.matched.length > 0 && resolved.name !== 'admin.notFound' ? path : null
}

function onSelect(app: UidAppLauncherApp, event: MouseEvent): void {
  // A new tab leaves this page as it is; the panel can stay for the next link.
  if (app.target === 'blank') return
  const plain = event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey
  if (!plain) return
  const path = panelPath(app.href)
  if (path !== null) {
    event.preventDefault()
    void router.push(path).catch(() => undefined)
  }
  launcher.close()
}
</script>

<template>
  <AdminDrawerShell
    :open="launcher.isOpen"
    labelledby="admin-launcher-drawer-title"
    class="admin-launcher-drawer"
    style="--admin-drawer-width: 400px"
    @close="launcher.close()"
  >
    <header class="admin-drawer__hd">
      <h2 id="admin-launcher-drawer-title" class="admin-drawer__title">{{ tr('Приложения') }}</h2>
      <button
        type="button"
        class="admin-drawer__close"
        :aria-label="tr('Закрыть')"
        @click="launcher.close()"
      >
        <UidIcon :icon="X" :size="16" />
      </button>
    </header>
    <div class="admin-launcher-drawer__body">
      <UidAppLauncher
        v-model:editing="launcher.editing"
        :apps="apps"
        :available="availableApps"
        :badges="launcher.badges"
        :editable="launcher.customizable"
        :label="tr('Приложения')"
        @update:layout="onLayout"
        @reset="onReset"
        @select="onSelect"
      />
    </div>
  </AdminDrawerShell>
</template>

<style>
.admin-launcher-drawer__body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: var(--uid-space-md);
}
</style>
