<script setup lang="ts">
/**
 * The app launcher's button, before the bell: a grid icon with the sum of what
 * waits in the pinned shortcuts. It opens LauncherDrawer (mounted once, in
 * AdminApp.vue) through the store, and is not drawn at all while the person has
 * no shortcut, so a panel without any looks as it always did.
 */
import { computed } from 'vue'
import { LayoutGrid } from 'lucide-vue-next'
import { UidIcon } from '@dskripchenko/ui'
import { useLauncherStore } from '../../../stores/launcher'
import { trSafe as tr, tRaw } from '../../../stores/i18n'

const launcher = useLauncherStore()

const display = computed(() => {
  const n = launcher.badgeTotal
  if (n <= 0) return null
  return n > 99 ? '99+' : String(n)
})
</script>

<template>
  <button
    v-if="launcher.hasApps"
    type="button"
    class="admin-topbar__icon-btn"
    data-testid="launcher-button"
    :aria-label="tr('Приложения')"
    aria-haspopup="dialog"
    :aria-expanded="launcher.isOpen"
    @click="launcher.toggle()"
  >
    <UidIcon :icon="LayoutGrid" :size="18" data-icon="layout-grid" />
    <span
      v-if="display !== null"
      class="admin-topbar__bell-badge"
      :title="tRaw('Ожидает: :count', { count: launcher.badgeTotal })"
    >
      {{ display }}
    </span>
  </button>
</template>
