/**
 * Field\Sheet and SheetEntry against a stand-in for @dskripchenko/sheet's
 * editor and viewer: what the field passes in, how a change reaches the form
 * state (as text, or as an object when the record holds one), that the editor
 * is handed the same object back, the read-only modes and the field error.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h, nextTick, toRaw, type PropType } from 'vue'
import { setSheetLoader, type SheetVueModule } from '../documents/loaders'
import SheetField from './SheetField.vue'
import SheetEntry from '../infolist/SheetEntry.vue'
import { provideFormState, type FormStateContext } from '../render/formState'
import { provideRecord } from '../infolist/recordContext'
import { clearRegistry, getField } from '../render/registry'
import { registerBuiltinComponents } from '../render/builtin'
import { registerBuiltinInfolistEntries } from '../infolist/builtin'
import { getInfolistEntry } from '../infolist/registry'

const BOOK = { version: 1, sheets: [{ name: 'Budget', cells: { A1: { v: 'Total' } } }] }
const NEXT = { version: 1, sheets: [{ name: 'Budget', cells: { A1: { v: 'Total' }, A2: { v: 5 } } }] }

let seen: Record<string, Record<string, unknown>> = {}

function stub(name: string) {
  return defineComponent({
    name,
    props: {
      modelValue: { type: Object, default: undefined },
      readOnly: Boolean,
      locale: { type: String, default: undefined },
      toolbar: { type: Boolean, default: true },
      formulaBar: { type: Boolean, default: true },
      tabs: { type: Boolean, default: true },
      statusBar: { type: Boolean, default: true },
      currency: { type: String, default: undefined },
      fileName: { type: String, default: undefined },
      height: { type: String, default: undefined },
    },
    emits: ['update:modelValue'],
    setup(props) {
      return () => {
        seen[name] = { ...props }
        return h('div', { class: `stub-${name}` })
      }
    },
  })
}

const EditorStub = stub('SheetEditor')
const ViewStub = stub('SheetView')
const sheetVue = { SheetEditor: EditorStub, SheetView: ViewStub } as unknown as SheetVueModule

let wrapper: VueWrapper | null = null
let form: FormStateContext

function host(component: unknown, props: Record<string, unknown>, options: { state?: Record<string, unknown>; record?: Record<string, unknown> } = {}): VueWrapper {
  const Host = defineComponent({
    props: { inner: { type: Object as PropType<Record<string, unknown>>, required: true } },
    setup(p) {
      form = provideFormState(options.state ?? {})
      if (options.record) provideRecord(options.record)
      return () => h(component as never, p.inner as never)
    },
  })
  wrapper = mount(Host, { props: { inner: props } })
  return wrapper
}

beforeEach(() => {
  seen = {}
  setSheetLoader(async () => sheetVue)
})

afterEach(() => {
  wrapper?.unmount()
  wrapper = null
  setSheetLoader(null)
})

describe('registration', () => {
  it('draws the sheet type as a field and as an entry', () => {
    clearRegistry()
    registerBuiltinComponents()
    registerBuiltinInfolistEntries()
    expect(getField('sheet')).toBe(SheetField)
    expect(getInfolistEntry('sheet')).toBe(SheetEntry)
  })
})

describe('SheetField', () => {
  it('opens a workbook stored as text and writes edits back as text', async () => {
    host(SheetField, { name: 'budget', label: 'Budget', height: 560, currency: '€', fileName: 'budget-2026', tabs: false }, { state: { budget: JSON.stringify(BOOK) } })
    await flushPromises()
    expect(seen.SheetEditor).toMatchObject({ modelValue: BOOK, readOnly: false, tabs: false, toolbar: true, currency: '€', fileName: 'budget-2026', height: '100%' })
    expect(wrapper!.text()).toContain('Budget')
    expect((wrapper!.find('.admin-editor-field').element as HTMLElement).style.height).toBe('560px')

    wrapper!.findComponent(EditorStub).vm.$emit('update:modelValue', NEXT)
    await nextTick()
    expect(form.getField('budget')).toBe(JSON.stringify(NEXT))
    // The editor gets the very object it sent, so it does not reopen the workbook.
    expect(seen.SheetEditor!.modelValue).toBe(NEXT)
  })

  it('keeps an object an object', async () => {
    host(SheetField, { name: 'budget' }, { state: { budget: BOOK } })
    await flushPromises()
    expect(toRaw(seen.SheetEditor!.modelValue)).toBe(BOOK)
    wrapper!.findComponent(EditorStub).vm.$emit('update:modelValue', NEXT)
    await nextTick()
    expect(toRaw(form.getField('budget'))).toBe(NEXT)
  })

  it('starts empty, and takes a value the form sets from outside', async () => {
    host(SheetField, { name: 'budget' }, { state: { budget: null } })
    await flushPromises()
    expect(seen.SheetEditor!.modelValue).toBeUndefined()

    form.setField('budget', JSON.stringify(BOOK))
    await nextTick()
    expect(seen.SheetEditor!.modelValue).toEqual(BOOK)
  })

  it('treats broken text as an empty workbook', async () => {
    host(SheetField, { name: 'budget' }, { state: { budget: '{ nope' } })
    await flushPromises()
    expect(seen.SheetEditor!.modelValue).toBeUndefined()
  })

  it('is a viewer when readonly or disabled, and writes nothing', async () => {
    host(SheetField, { name: 'budget', readonly: true }, { state: { budget: JSON.stringify(BOOK) } })
    await flushPromises()
    expect(seen.SheetEditor!.readOnly).toBe(true)
    wrapper!.findComponent(EditorStub).vm.$emit('update:modelValue', NEXT)
    await nextTick()
    expect(form.getField('budget')).toBe(JSON.stringify(BOOK))
    wrapper!.unmount()

    host(SheetField, { name: 'budget', disabled: true }, { state: { budget: JSON.stringify(BOOK) } })
    await flushPromises()
    expect(seen.SheetEditor!.readOnly).toBe(true)
  })

  it('shows the field error', async () => {
    host(SheetField, { name: 'budget' }, { state: {} })
    form.setErrors({ budget: ['The workbook is too large'] })
    await flushPromises()
    expect(wrapper!.text()).toContain('The workbook is too large')
    expect(wrapper!.find('.admin-editor-field--invalid').exists()).toBe(true)
  })

  it('says so when the package cannot be loaded', async () => {
    setSheetLoader(() => Promise.reject(new Error('offline')))
    host(SheetField, { name: 'budget' }, { state: {} })
    await flushPromises()
    expect(wrapper!.text()).toContain('Не удалось загрузить редактор таблиц')
  })
})

describe('SheetEntry', () => {
  it('draws the stored workbook read-only', async () => {
    host(SheetEntry, { name: 'budget', height: 420, tabs: false }, { record: { budget: JSON.stringify(BOOK) } })
    await flushPromises()
    expect(seen.SheetView).toMatchObject({ modelValue: BOOK, tabs: false, formulaBar: true, height: '100%' })
    expect((wrapper!.find('.admin-editor-field').element as HTMLElement).style.height).toBe('420px')
  })

  it('reads an object too, and shows a dash for nothing or for broken text', async () => {
    host(SheetEntry, { name: 'budget' }, { record: { budget: BOOK } })
    await flushPromises()
    expect(seen.SheetView!.modelValue).toEqual(BOOK)
    wrapper!.unmount()

    host(SheetEntry, { name: 'budget' }, { record: { budget: '' } })
    await flushPromises()
    expect(wrapper!.text()).toBe('—')
    wrapper!.unmount()

    host(SheetEntry, { name: 'budget' }, { record: { budget: '{ nope' } })
    await flushPromises()
    expect(wrapper!.text()).toBe('—')
  })
})
