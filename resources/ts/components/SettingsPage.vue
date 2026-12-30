<script setup lang="ts">
/**
 * SettingsPage: the default page behind the `/settings/{slug}` routes, the
 * form of one SettingsResource.
 *
 * The fields come from the manifest (`settings[].fields`), the values from
 * `settings_{slug}/read`, and "Save" posts them to `settings_{slug}/update`;
 * the server's validation errors land on the fields. A person who may open the
 * group but not change it (`permissions.update`) sees the fields disabled and
 * no "Save". A host overrides the page through
 * `createAdminApp({ pages: { settings: MySettings } })` when it wants
 * something more particular, side-tab navigation across the groups, say.
 */
import { computed, onMounted, watch } from 'vue'
import { useRoute } from 'vue-router'
import { UidAlert, UidButton, UidCard, UidSkeleton } from '@dskripchenko/ui'
import { testIdOf } from '../composables/testId'
import { changedFields, namesOf, provideChangedFields, useLeaveGuard, type ChangedField } from '../composables/useUnsavedChanges'
import { apiErrorMessage, ForbiddenError } from '../api/errors'
import { useAuthStore } from '../stores/auth'
import { trSafe as tr, tRaw } from '../stores/i18n'
import { useManifestStore } from '../stores/manifest'
import { useSettingsFormStore } from '../stores/settingsForm'
import { adminToast } from '../stores/toast'
import { provideFormState } from './render/formState'
import RowsLayout from './layouts/RowsLayout.vue'
import type { LayoutNode } from './render/LayoutRenderer.vue'
import AdminState from './states/AdminState.vue'

interface Props {
  /** The group's slug; when null it comes from the route. */
  slug?: string | null
}

const props = withDefaults(defineProps<Props>(), { slug: null })

const route = useRoute()
const manifest = useManifestStore()
const auth = useAuthStore()
const form = useSettingsFormStore()

// The route path carries the slug literally (one route per group), so it
// is in `meta`, not in `params`.
const slug = computed<string>(() => props.slug ?? String(route.params.slug ?? route.meta?.slug ?? ''))
const meta = computed(() => manifest.manifest?.settings?.find((s) => s.slug === slug.value) ?? null)

const updatePermission = computed<string | null>(() => {
  const key = meta.value?.permissions?.update
  return typeof key === 'string' && key !== '' ? key : null
})
const canUpdate = computed<boolean>(() => updatePermission.value === null || auth.hasPermission(updatePermission.value))

// A group the person may only read: the same fields, none of them editable.
const layoutNodes = computed<LayoutNode[]>(() => {
  const fields = (meta.value?.fields ?? []) as unknown as LayoutNode[]
  if (canUpdate.value) return fields
  return fields.map((node) => ({
    ...node,
    attributes: { ...((node.attributes as Record<string, unknown> | undefined) ?? {}), disabled: true },
  }))
})

// provideFormState MUST be called inside setup(); it is bound to the store's
// state, so the fields' writes land there and the errors flow back.
const ctx = provideFormState(form.state, form.errors, 'update')

const changes = computed<ChangedField[]>(() =>
  canUpdate.value && !form.loading ? changedFields(layoutNodes.value, form.state, form.initial) : [],
)
provideChangedFields(namesOf(changes))
useLeaveGuard(() => changes.value.length > 0 && !form.saving)

const changesTrail = computed<string>(() =>
  changes.value.slice(0, 3).map((c) => c.path.join(' › ')).join(', ')
  + (changes.value.length > 3 ? ` ${tRaw('и ещё :n', { n: changes.value.length - 3 })}` : ''),
)

watch(
  () => form.errors,
  (next) => {
    ctx.setErrors({ ...next })
  },
)

async function load(): Promise<void> {
  if (meta.value === null) return
  await form.load(slug.value).catch(() => undefined)
}

onMounted(load)
watch(slug, load)

async function onSave(): Promise<void> {
  if (!canUpdate.value || form.saving || form.loading) return
  try {
    await form.save()
    adminToast.success(tr('Настройки сохранены.'))
  } catch {
    // A validation error is on the fields already; any other one is the alert below.
  }
}

function onDiscard(): void {
  form.discard()
}
</script>

<template>
  <section class="admin-page admin-settings-page" :data-testid="testIdOf('settings', slug)">
    <UidCard v-if="meta === null" padding="lg">
      <p class="admin-settings-page__hint" data-testid="settings-not-found">
        {{ tRaw('Раздел настроек «:slug» не найден в манифесте.', { slug }) }}
      </p>
    </UidCard>

    <template v-else>
      <header class="admin-page__hd">
        <div class="admin-page__title-wrap">
          <h1 class="admin-page__title">{{ meta.label }}</h1>
        </div>
        <div v-if="canUpdate && !form.loadError" class="admin-page__actions">
          <UidButton
            variant="primary"
            :disabled="form.saving || form.loading"
            :loading="form.saving"
            data-testid="form-save"
            @click="onSave"
          >
            {{ tr('Сохранить') }}
          </UidButton>
        </div>
      </header>

      <AdminState
        v-if="form.loadError && !form.loading"
        :kind="form.loadError instanceof ForbiddenError ? 'forbidden' : 'error'"
        :section="meta.label"
        :error="form.loadError"
        data-testid="settings-load-error"
        @retry="load"
      />

      <template v-else>
        <UidAlert v-if="!canUpdate" variant="info" class="admin-settings-page__alert" role="status" data-testid="settings-readonly">
          {{ tr('Только просмотр: нет права менять эти настройки.') }}
        </UidAlert>

        <UidAlert
          v-if="form.hasError"
          variant="danger"
          class="admin-settings-page__alert"
          role="alert"
          data-testid="form-error"
        >
          {{ apiErrorMessage(form.error, tr('Не удалось сохранить настройки')) }}
        </UidAlert>

        <div v-if="form.loading" class="admin-settings-page__loading">
          <UidSkeleton v-for="i in 6" :key="i" height="40px" />
        </div>

        <UidCard v-else padding="md" class="admin-settings-page__body">
          <RowsLayout :items="layoutNodes" />
        </UidCard>

        <div v-if="changes.length > 0" class="admin-settings-page__savebar" role="status" data-testid="form-savebar">
          <span class="admin-settings-page__savebar-hint">{{ tr('Есть несохранённые изменения') }}</span>
          <span class="admin-settings-page__savebar-trail" data-testid="form-savebar-fields">· {{ changesTrail }}</span>
          <span class="admin-settings-page__savebar-spacer" />
          <UidButton variant="ghost" size="sm" :disabled="form.saving" data-testid="form-savebar-cancel" @click="onDiscard">{{ tr('Отмена') }}</UidButton>
          <UidButton variant="primary" size="sm" :loading="form.saving" :disabled="form.saving" data-testid="form-savebar-save" @click="onSave">{{ tr('Сохранить') }}</UidButton>
        </div>
      </template>
    </template>
  </section>
</template>

<style>
.admin-settings-page__hint {
  margin: 0;
  color: var(--uid-text-secondary);
}
.admin-settings-page__alert {
  margin-bottom: var(--uid-space-md);
}
.admin-settings-page__loading {
  display: flex;
  flex-direction: column;
  gap: var(--uid-space-sm);
}
.admin-settings-page__body {
  margin-bottom: var(--uid-space-2xl);
}
.admin-settings-page__savebar {
  position: sticky;
  bottom: 0;
  z-index: 5;
  display: flex;
  align-items: center;
  gap: var(--uid-space-sm, 8px);
  padding: var(--uid-space-sm, 8px) var(--uid-space-md, 12px);
  border: 1px solid var(--uid-border-default, rgba(0, 0, 0, 0.1));
  border-radius: var(--uid-radius-md, 8px);
  background: var(--uid-surface-raised, #fff);
  box-shadow: var(--uid-shadow-md, 0 4px 16px rgba(0, 0, 0, 0.08));
  font-size: var(--uid-font-size-sm, 13px);
}
.admin-settings-page__savebar-hint {
  font-weight: var(--uid-font-weight-medium, 500);
}
.admin-settings-page__savebar-trail {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--uid-text-secondary);
}
.admin-settings-page__savebar-spacer {
  flex: 1;
}
</style>
