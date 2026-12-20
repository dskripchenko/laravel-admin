<script setup lang="ts">
/**
 * SheetField — the backend's Field\Sheet: SheetEditor of @dskripchenko/sheet
 * bound to the form state. The value is the workbook as JSON — a string, or
 * an object when the column is cast to an array (the field writes back what
 * it was given) — submitted with the form like any other field and checked
 * on the server.
 *
 * - `height` — the editor's height, 480px by default;
 * - `toolbar`, `formulaBar`, `tabs`, `statusBar` — parts of the interface;
 * - `currency` — the symbol of the currency button;
 * - `fileName` — the name of the files the editor saves;
 * - `readonly` / `disabled` — the editor becomes a viewer.
 *
 * The package is loaded on first use. The editor's own `.xlsx` and CSV
 * import and export stay in its toolbar.
 */
import { computed, shallowRef, toRaw, watch } from 'vue'
import { UidAlert, UidFormField, UidSkeleton } from '@dskripchenko/ui'
import type { WorkbookJSON } from '@dskripchenko/sheet'
import { useFormState } from '../render/formState'
import { loadSheetVue } from '../documents/loaders'
import { cssHeight, useLazyModule } from '../documents/useDocumentSource'
import { flowLocale } from '../flow/loadFlow'
import { trSafe as tr } from '../../stores/i18n'

defineOptions({ inheritAttrs: false })

interface Props {
  name: string
  label?: string | null
  help?: string | null
  required?: boolean
  disabled?: boolean
  readonly?: boolean
  height?: number | string | null
  toolbar?: boolean
  formulaBar?: boolean
  tabs?: boolean
  statusBar?: boolean
  currency?: string | null
  fileName?: string | null
}

const props = withDefaults(defineProps<Props>(), {
  label: null,
  help: null,
  required: false,
  disabled: false,
  readonly: false,
  height: null,
  toolbar: true,
  formulaBar: true,
  tabs: true,
  statusBar: true,
  currency: null,
  fileName: null,
})

const form = useFormState()
const { module, failed } = useLazyModule(loadSheetVue)

const errorMsg = computed<string | undefined>(() => form.errors[props.name]?.[0])

function toWorkbook(value: unknown): WorkbookJSON | undefined {
  if (value && typeof value === 'object') return toRaw(value) as WorkbookJSON
  if (typeof value !== 'string' || value.trim() === '') return undefined
  try {
    const parsed: unknown = JSON.parse(value)
    return parsed && typeof parsed === 'object' ? (parsed as WorkbookJSON) : undefined
  } catch {
    return undefined
  }
}

// The editor compares the workbook it is given with the one it last sent by
// identity, so the same object must go back in: a fresh parse of the form's
// value on every change would reopen the workbook under the user's hands.
const workbook = shallowRef<WorkbookJSON | undefined>(toWorkbook(form.getField(props.name)))
let written: unknown = form.getField(props.name)

watch(
  () => form.getField(props.name),
  (value) => {
    if (toRaw(value) === toRaw(written)) return
    written = value
    workbook.value = toWorkbook(value)
  },
)

function onUpdate(next: WorkbookJSON): void {
  if (props.readonly || props.disabled) return
  // An object stays an object, anything else (a JSON column read as text) is text.
  const out: unknown = typeof written === 'object' && written !== null ? next : JSON.stringify(next)
  written = out
  workbook.value = next
  form.setField(props.name, out)
}

const boxStyle = computed(() => ({ height: cssHeight(props.height) ?? '480px' }))
</script>

<template>
  <UidFormField
    :label="label ?? undefined"
    :hint="help ?? undefined"
    :error="errorMsg"
    :required="required"
    :disabled="disabled"
  >
    <div
      class="admin-editor-field admin-editor-field--sheet"
      :class="{ 'admin-editor-field--invalid': !!errorMsg }"
      :style="boxStyle"
    >
      <UidAlert v-if="failed" variant="danger">{{ tr('Не удалось загрузить редактор таблиц') }}</UidAlert>
      <UidSkeleton v-else-if="!module" height="100%" />
      <component
        :is="module.SheetEditor"
        v-else
        :model-value="workbook"
        :read-only="readonly || disabled"
        :locale="flowLocale()"
        :toolbar="toolbar"
        :formula-bar="formulaBar"
        :tabs="tabs"
        :status-bar="statusBar"
        :currency="currency ?? undefined"
        :file-name="fileName ?? undefined"
        height="100%"
        @update:model-value="onUpdate"
      />
    </div>
  </UidFormField>
</template>
