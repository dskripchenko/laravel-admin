/**
 * useSettingsFormStore: the values of one settings group (SettingsResource) on
 * its page.
 *
 * The endpoints, per the laravel-admin contract (docs/en/api/settings.md):
 *   GET  /settings_{slug}/read    the values: the stored ones over the defaults
 *   POST /settings_{slug}/update  { values } -> { values, message }
 *
 * The state is the working copy the fields edit; `initial` is what the server
 * last said, so that unsaved changes can be told from the saved ones.
 */

import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { getAdminClient } from './registry'
import { ValidationError } from '../api/errors'

interface ValuesResponse {
  values: Record<string, unknown>
  message?: string
}

export const useSettingsFormStore = defineStore('admin-settings-form', () => {
  const slug = ref<string | null>(null)
  const state = ref<Record<string, unknown>>({})
  const initial = ref<Record<string, unknown>>({})
  const errors = ref<Record<string, string[]>>({})
  const loading = ref(false)
  const saving = ref(false)
  /** The failure of a save. */
  const error = ref<Error | null>(null)
  /** The failure of the load: the form is not drawn, the page offers a retry. */
  const loadError = ref<Error | null>(null)

  const hasError = computed(() => error.value !== null)

  /** An in-place replacement: the form context holds the very object, so the identity must stay. */
  function replaceObject(target: Record<string, unknown>, next: Record<string, unknown>): void {
    for (const key of Object.keys(target)) delete target[key]
    Object.assign(target, next)
  }

  function copy(values: Record<string, unknown>): Record<string, unknown> {
    return JSON.parse(JSON.stringify(values)) as Record<string, unknown>
  }

  function reset(): void {
    replaceObject(state.value, {})
    replaceObject(initial.value, {})
    errors.value = {}
    error.value = null
    loadError.value = null
    loading.value = false
    saving.value = false
    slug.value = null
  }

  /** Loads the group's values; a failure stays in `loadError` and is thrown. */
  async function load(groupSlug: string): Promise<void> {
    slug.value = groupSlug
    loading.value = true
    error.value = null
    loadError.value = null
    errors.value = {}
    try {
      const res = await getAdminClient().get<ValuesResponse>(`/settings_${groupSlug}/read`)
      // Another group was opened while this one loaded: its answer is not for the page any more.
      if (slug.value !== groupSlug) return
      replaceObject(state.value, copy(res.values ?? {}))
      replaceObject(initial.value, copy(res.values ?? {}))
    } catch (err) {
      if (slug.value === groupSlug) loadError.value = err instanceof Error ? err : new Error(String(err))
      throw err
    } finally {
      if (slug.value === groupSlug) loading.value = false
    }
  }

  /** Puts every value back as the server last said it. */
  function discard(): void {
    replaceObject(state.value, copy(initial.value))
    errors.value = {}
  }

  function setErrors(next: Record<string, string[]>): void {
    errors.value = { ...next }
  }

  /**
   * Saves the working copy. The answer carries the full set of values after
   * the save, which becomes both the state and the new baseline: the server
   * may have normalised a value.
   *
   * @returns the server's message
   */
  async function save(): Promise<string | null> {
    if (!slug.value) throw new Error('useSettingsFormStore.save() before load()')
    if (saving.value) throw new Error('Already saving')

    saving.value = true
    error.value = null
    errors.value = {}
    try {
      const res = await getAdminClient().post<ValuesResponse>(`/settings_${slug.value}/update`, {
        values: state.value,
      })
      if (res.values) {
        replaceObject(state.value, copy(res.values))
        replaceObject(initial.value, copy(res.values))
      } else {
        replaceObject(initial.value, copy(state.value))
      }
      return typeof res.message === 'string' ? res.message : null
    } catch (err) {
      if (err instanceof ValidationError) {
        errors.value = { ...err.fields }
      } else {
        error.value = err instanceof Error ? err : new Error(String(err))
      }
      throw err
    } finally {
      saving.value = false
    }
  }

  return { slug, state, initial, errors, loading, saving, error, loadError, hasError, reset, load, discard, setErrors, save }
})
