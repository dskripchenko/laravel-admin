<script setup lang="ts">
/**
 * AdminDrawerShell: the frame of a side panel that slides in from the right.
 *
 * It owns what every such panel needs and a panel should not redo: the dimmed
 * backdrop that closes it, the slide (off under prefers-reduced-motion),
 * Escape, and the focus: it moves into the panel when it opens, stays inside
 * on Tab and goes back to where it came from when the panel closes. The
 * notifications and the app launcher stand on it; what goes inside (the header,
 * the body) is theirs, as is whether it is open.
 *
 * The markup is teleported to the body. Attributes land on its root, so a
 * panel keeps its own class (`admin-notif-drawer`) for a host's CSS.
 */
import { nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { useFocusTrap } from '@dskripchenko/ui'

defineOptions({ inheritAttrs: false })

const props = defineProps<{
  open: boolean
  /** The id of the element that names the dialog. */
  labelledby: string
  /** Extra classes for the panel and the backdrop, for a host's CSS written against a panel's own names. */
  panelClass?: string
  backdropClass?: string
}>()

const emit = defineEmits<{ close: [] }>()

const panel = ref<HTMLElement | null>(null)
const trap = useFocusTrap(panel)

function onKey(event: KeyboardEvent): void {
  if (event.key === 'Escape') emit('close')
}

watch(
  () => props.open,
  async (open) => {
    if (open) {
      document.addEventListener('keydown', onKey)
      await nextTick()
      if (props.open) trap.activate()
    } else {
      document.removeEventListener('keydown', onKey)
      trap.deactivate()
    }
  },
  { immediate: true },
)

onBeforeUnmount(() => {
  document.removeEventListener('keydown', onKey)
  trap.deactivate()
})
</script>

<template>
  <Teleport to="body">
    <Transition name="admin-drawer">
      <div
        v-if="open"
        v-bind="$attrs"
        class="admin-drawer"
        role="dialog"
        aria-modal="true"
        :aria-labelledby="labelledby"
      >
        <div :class="['admin-drawer__backdrop', backdropClass]" @click="emit('close')" />
        <aside ref="panel" :class="['admin-drawer__panel', panelClass]" tabindex="-1">
          <slot />
        </aside>
      </div>
    </Transition>
  </Teleport>
</template>

<style>
.admin-drawer {
  position: fixed;
  inset: 0;
  z-index: var(--uid-z-drawer, 400);
  pointer-events: none;
}
.admin-drawer__backdrop {
  position: absolute;
  inset: 0;
  /*
   * The translucent layer dimming the interface underneath. We do not use
   * --uid-color-overlay: in @dskripchenko/ui that is the opaque surface of
   * popovers (white in the light theme, dark grey in the dark one), which
   * would make the backdrop opaque and hide the content entirely. So a hard
   * rgba(0,0,0,0.4), the usual dim of a modal layer.
   */
  background: rgba(0, 0, 0, 0.4);
  pointer-events: auto;
}
.admin-drawer__panel {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  width: min(var(--admin-drawer-width, 480px), 100%);
  display: flex;
  flex-direction: column;
  background: var(--uid-surface-raised);
  border-left: 1px solid var(--uid-border-subtle);
  box-shadow: var(--uid-shadow-lg);
  pointer-events: auto;
}
.admin-drawer__panel:focus {
  outline: none;
}

/* The header of a panel that has none of its own: the title and the close button. */
.admin-drawer__hd {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--uid-space-sm);
  padding: var(--uid-space-md);
  border-bottom: 1px solid var(--uid-border-subtle);
}
.admin-drawer__title {
  margin: 0;
  font-family: var(--uid-font-family-display);
  font-size: 16px;
  font-weight: var(--uid-font-weight-semibold);
  color: var(--uid-text-primary);
}
.admin-drawer__close {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border: 0;
  background: transparent;
  border-radius: var(--uid-radius-sm);
  color: var(--uid-text-secondary);
  cursor: pointer;
}
.admin-drawer__close:hover {
  background: var(--uid-color-surface-hover, var(--uid-border-subtle));
  color: var(--uid-text-primary);
}

/* Slide transition */
.admin-drawer-enter-active,
.admin-drawer-leave-active {
  transition: opacity 200ms ease-out;
}
.admin-drawer-enter-active .admin-drawer__panel,
.admin-drawer-leave-active .admin-drawer__panel {
  transition: transform 240ms cubic-bezier(0.2, 0.8, 0.2, 1);
}
.admin-drawer-enter-from,
.admin-drawer-leave-to {
  opacity: 0;
}
.admin-drawer-enter-from .admin-drawer__panel,
.admin-drawer-leave-to .admin-drawer__panel {
  transform: translateX(100%);
}
@media (prefers-reduced-motion: reduce) {
  .admin-drawer-enter-active,
  .admin-drawer-leave-active,
  .admin-drawer-enter-active .admin-drawer__panel,
  .admin-drawer-leave-active .admin-drawer__panel {
    transition-duration: 1ms;
  }
  .admin-drawer-enter-from .admin-drawer__panel,
  .admin-drawer-leave-to .admin-drawer__panel {
    transform: none;
  }
}
</style>
