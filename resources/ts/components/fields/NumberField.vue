<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { UidNumberInput, UidFormField } from '@dskripchenko/ui'
import { useFormState } from '../render/formState'

interface Props {
  name: string
  label?: string | null
  help?: string | null
  required?: boolean
  placeholder?: string | null
  min?: number | null
  max?: number | null
  step?: number | null
  precision?: number | null
  integer?: boolean
  clampOnBlur?: boolean
  disabled?: boolean
  readonly?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  label: null,
  help: null,
  placeholder: null,
  min: null,
  max: null,
  step: null,
  precision: null,
  integer: false,
  clampOnBlur: true,
  required: false,
  disabled: false,
  readonly: false,
})

const form = useFormState()
const stepValue = computed<number>(() => props.step ?? (props.integer ? 1 : 1))
const value = computed<number | null>(() => {
  const v = form.getField(props.name)
  if (v === null || v === undefined || v === '') return null
  return typeof v === 'number' ? v : Number(v)
})
const errorMsg = computed<string | undefined>(() => form.errors[props.name]?.[0])
const draft = ref<string>(value.value === null ? '' : String(value.value))

watch(value, (next) => {
  if (props.clampOnBlur) return
  const current = draft.value === '' ? null : Number(draft.value)
  if (current === next || (current === null && next === null)) return
  draft.value = next === null ? '' : String(next)
})

function onUpdate(next: number | null): void {
  form.setField(props.name, next)
}

function onDraftInput(event: Event): void {
  const input = event.target as HTMLInputElement
  draft.value = input.value
  if (input.value === '') {
    form.setField(props.name, null)
    return
  }

  const next = Number(input.value)
  if (Number.isFinite(next)) form.setField(props.name, next)
}

function stepped(direction: -1 | 1): void {
  const current = Number(draft.value)
  const base = Number.isFinite(current) ? current : (props.min ?? 0)
  let next = base + direction * stepValue.value
  if (props.integer) next = Math.trunc(next)
  if (props.min !== null && props.min !== undefined) next = Math.max(props.min, next)
  if (props.max !== null && props.max !== undefined) next = Math.min(props.max, next)
  const formatted = props.precision === null || props.precision === undefined
    ? String(next)
    : next.toFixed(props.precision)
  draft.value = formatted
  form.setField(props.name, next)
}
</script>

<template>
  <UidFormField
    :label="label ?? undefined"
    :hint="help ?? undefined"
    :error="errorMsg"
    :required="required"
    :disabled="disabled"
  >
    <UidNumberInput
      v-if="clampOnBlur"
      :model-value="value"
      :min="min ?? undefined"
      :max="max ?? undefined"
      :step="stepValue"
      :placeholder="placeholder ?? undefined"
      :disabled="disabled"
      :readonly="readonly"
      :name="name"
      @update:model-value="onUpdate"
    />
    <div v-else class="admin-number-input">
      <input
        :value="draft"
        type="number"
        :min="min ?? undefined"
        :max="max ?? undefined"
        :step="stepValue"
        :name="name"
        :disabled="disabled"
        :readonly="readonly"
        :placeholder="placeholder ?? undefined"
        @input="onDraftInput"
      >
      <div class="admin-number-input__buttons">
        <button type="button" tabindex="-1" aria-label="Increase" :disabled="disabled || readonly" @click="stepped(1)">+</button>
        <button type="button" tabindex="-1" aria-label="Decrease" :disabled="disabled || readonly" @click="stepped(-1)">−</button>
      </div>
    </div>
  </UidFormField>
</template>

<style scoped>
.admin-number-input {
  display: flex;
  align-items: stretch;
}

.admin-number-input > input {
  min-width: 0;
  flex: 1;
}

.admin-number-input__buttons {
  display: flex;
  flex-direction: column;
}

.admin-number-input__buttons button {
  flex: 1;
  min-width: 2rem;
}
</style>
