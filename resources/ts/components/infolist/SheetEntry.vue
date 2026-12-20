<script setup lang="ts">
/**
 * SheetEntry — a stored workbook, read-only: the backend's
 * Infolist\SheetEntry and the view of a Field\Sheet on a view page.
 * SheetView of @dskripchenko/sheet draws it (the grid with its formats and
 * charts, the sheet tabs); the package is loaded on first use.
 */
import { computed, toRaw } from 'vue'
import { UidAlert, UidSkeleton } from '@dskripchenko/ui'
import type { WorkbookJSON } from '@dskripchenko/sheet'
import { useEntryValue } from './entryValue'
import { loadSheetVue } from '../documents/loaders'
import { cssHeight, useLazyModule } from '../documents/useDocumentSource'
import { flowLocale } from '../flow/loadFlow'
import { trSafe as tr } from '../../stores/i18n'

// The field's attributes (toolbar, currency, …) reach an entry drawn for a
// field too; they are not the box's HTML attributes.
defineOptions({ inheritAttrs: false })

interface Props {
  name?: string
  value?: unknown
  height?: number | string | null
  tabs?: boolean
  formulaBar?: boolean
  placeholder?: string
}

const props = withDefaults(defineProps<Props>(), {
  name: '',
  value: undefined,
  height: null,
  tabs: true,
  formulaBar: true,
  placeholder: '—',
})

const raw = useEntryValue(props)
const { module, failed } = useLazyModule(loadSheetVue)

const workbook = computed<WorkbookJSON | null>(() => {
  const v = raw.value
  if (v && typeof v === 'object') return toRaw(v) as WorkbookJSON
  if (typeof v !== 'string' || v.trim() === '') return null
  try {
    const parsed: unknown = JSON.parse(v)
    return parsed && typeof parsed === 'object' ? (parsed as WorkbookJSON) : null
  } catch {
    return null
  }
})

const boxStyle = computed(() => ({ height: cssHeight(props.height) ?? '360px' }))
</script>

<template>
  <span v-if="!workbook" class="admin-infolist-text">{{ placeholder }}</span>
  <div v-else class="admin-editor-field admin-editor-field--sheet" :style="boxStyle">
    <UidAlert v-if="failed" variant="danger">{{ tr('Не удалось загрузить редактор таблиц') }}</UidAlert>
    <UidSkeleton v-else-if="!module" height="100%" />
    <component
      :is="module.SheetView"
      v-else
      :model-value="workbook"
      :locale="flowLocale()"
      :tabs="tabs"
      :formula-bar="formulaBar"
      height="100%"
    />
  </div>
</template>
