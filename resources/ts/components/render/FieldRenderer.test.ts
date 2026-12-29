import { describe, it, expect, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { defineComponent, h, inject, nextTick, provide, type Component, type InjectionKey } from 'vue'
import FieldRenderer from './FieldRenderer.vue'
import { clearRegistry, registerField } from './registry'
import { provideFormState, provideScopedFormState } from './formState'
import { registerBuiltinComponents } from './builtin'

const PARENT_KEY: InjectionKey<ReturnType<typeof provideFormState>> = Symbol('test-parent-form')

const Wrapper = defineComponent({
  props: { initial: { type: Object, default: () => ({}) }, node: { type: Object, required: true } },
  setup(props) {
    provideFormState(props.initial as Record<string, unknown>)
    return () => h(FieldRenderer, { node: props.node as { type: string; name: string } })
  },
})

describe('FieldRenderer', () => {
  beforeEach(() => {
    clearRegistry()
  })

  it('renders UnknownField for unregistered type (UidAlert внутри)', () => {
    const wrapper = mount(Wrapper, {
      props: {
        initial: {},
        node: { type: 'no-such-type', name: 'x' },
      },
    })
    // UnknownField is a UidAlert now, so we look for the text carrying the type
    expect(wrapper.text()).toContain('no-such-type')
    // The heading goes through UidAlert's `title` prop: it has no title slot.
    expect(wrapper.find('.uid-alert__title').text()).toBe('Неизвестный тип поля: no-such-type')
  })

  it('renders TextField (UidInput) from builtin registry', () => {
    registerBuiltinComponents()
    const wrapper = mount(Wrapper, {
      props: {
        initial: { title: 'Hello' },
        node: { type: 'text', name: 'title', label: 'Заголовок' },
      },
    })
    const input = wrapper.find('input')
    expect(input.exists()).toBe(true)
    expect((input.element as HTMLInputElement).value).toBe('Hello')
  })

  it('passes inputType through (email)', () => {
    registerBuiltinComponents()
    const wrapper = mount(Wrapper, {
      props: {
        initial: {},
        node: { type: 'email', name: 'email', label: 'Email', inputType: 'email' },
      },
    })
    expect(wrapper.find('input').attributes('type')).toBe('email')
  })

  it('uses host-registered custom field', () => {
    const Custom = defineComponent({
      props: ['name', 'label'],
      template: '<div class="custom-field">{{ label }}</div>',
    })
    registerField('custom', Custom)
    const wrapper = mount(Wrapper, {
      props: {
        initial: {},
        node: { type: 'custom', name: 'x', label: 'Custom!' },
      },
    })
    expect(wrapper.find('.custom-field').text()).toBe('Custom!')
  })
})

describe('FieldRenderer sensitive mark', () => {
  beforeEach(() => {
    clearRegistry()
    registerBuiltinComponents()
  })

  function render(attributes: Record<string, unknown> | undefined) {
    return mount(Wrapper, {
      props: { initial: {}, node: { type: 'text', name: 'passport', label: 'Passport', attributes } },
    })
  }

  it('marks the wrapper of a sensitive field', () => {
    const slot = render({ sensitive: true }).find('.admin-field-slot')
    expect(slot.attributes('data-sensitive')).toBe('true')
  })

  it('does not mark an ordinary field, or one with the mark cleared', () => {
    expect(render(undefined).find('.admin-field-slot').attributes('data-sensitive')).toBeUndefined()
    expect(render({ sensitive: false }).find('.admin-field-slot').attributes('data-sensitive')).toBeUndefined()
  })

  it('keeps the flag off the control itself', () => {
    const input = render({ sensitive: true }).find('input')
    expect(input.attributes('sensitive')).toBeUndefined()
    expect(input.attributes('data-sensitive')).toBeUndefined()
  })

  it('reaches the field:focus event through the wrapper', () => {
    const wrapper = mount(Wrapper, {
      attachTo: document.body,
      props: { initial: {}, node: { type: 'text', name: 'passport', attributes: { sensitive: true } } },
    })
    const seen: boolean[] = []
    const onFocusIn = (event: FocusEvent): void => {
      seen.push((event.target as HTMLElement).closest('[data-sensitive="true"]') !== null)
    }
    document.addEventListener('focusin', onFocusIn)
    wrapper.find('input').element.focus()
    document.removeEventListener('focusin', onFocusIn)
    wrapper.unmount()
    expect(seen).toEqual([true])
  })
})

describe('FieldRenderer visibility by form mode', () => {
  beforeEach(() => {
    clearRegistry()
  })

  const ModeWrapper = defineComponent({
    props: {
      node: { type: Object, required: true },
      mode: { type: String, default: undefined },
    },
    setup(props) {
      provideFormState({}, {}, props.mode as 'create' | 'update' | undefined)
      return () => h(FieldRenderer, { node: props.node as { type: string; name: string } })
    },
  })

  it('hides a field with visibility.update=false in update mode', () => {
    registerBuiltinComponents()
    const wrapper = mount(ModeWrapper, {
      props: {
        mode: 'update',
        node: { type: 'text', name: 'password', visibility: { create: true, update: false } },
      },
    })
    expect(wrapper.find('input').exists()).toBe(false)
  })

  it('shows the same field in create mode', () => {
    registerBuiltinComponents()
    const wrapper = mount(ModeWrapper, {
      props: {
        mode: 'create',
        node: { type: 'text', name: 'password', visibility: { create: true, update: false } },
      },
    })
    expect(wrapper.find('input').exists()).toBe(true)
  })

  it('renders everything when mode is not provided (BC)', () => {
    registerBuiltinComponents()
    const wrapper = mount(ModeWrapper, {
      props: {
        node: { type: 'text', name: 'password', visibility: { create: true, update: false } },
      },
    })
    expect(wrapper.find('input').exists()).toBe(true)
  })
})

describe('FieldRenderer visibility by enclosing form context', () => {
  it('reacts to a parent field without using a nested row field', async () => {
    registerBuiltinComponents()
    let parent: ReturnType<typeof provideFormState> | undefined
    const Nested = defineComponent({
      setup() {
        if (!parent) throw new Error('parent form is not ready')
        provideFormState({ is_default: true }, {}, undefined, parent)
        return () => h(FieldRenderer, {
          node: {
            type: 'text',
            name: 'is_default',
            parentReactive: { counters: false },
          },
        })
      },
    })
    const Host = defineComponent({
      setup() {
        parent = provideFormState({ counters: false })
        return () => h(Nested)
      },
    })
    const wrapper = mount(Host)

    expect(wrapper.find('input').exists()).toBe(true)
    parent!.setField('counters', true)
    await nextTick()
    expect(wrapper.find('input').exists()).toBe(false)
  })

  it('does not resolve a parent condition from the nested row itself', () => {
    registerBuiltinComponents()
    const Nested = defineComponent({
      setup() {
        provideFormState({ counters: true }, {}, undefined, inject(PARENT_KEY))
        return () => h(FieldRenderer, {
          node: { type: 'text', name: 'x', parentReactive: { counters: false } },
        })
      },
    })
    const Host = defineComponent({
      setup() {
        provide(PARENT_KEY, provideFormState({ counters: false }))
        return () => h(Nested)
      },
    })

    expect(mount(Host).find('input').exists()).toBe(true)
  })
})

describe('FieldRenderer visibleWhenParent resolution', () => {
  type Ctx = ReturnType<typeof provideFormState>

  /** One form context per level, each nested in the one before; the field sits in the last. */
  function mountChain(states: Record<string, unknown>[], node: Record<string, unknown>) {
    registerBuiltinComponents()
    const contexts: Ctx[] = []
    const levels: Component[] = states.map((initial, i) =>
      defineComponent({
        setup() {
          contexts[i] = provideFormState(initial, {}, undefined, contexts[i - 1])
          return () => (i === states.length - 1 ? h(FieldRenderer, { node: node as never }) : h(levels[i + 1]))
        },
      }),
    )
    return { wrapper: mount(levels[0]), contexts }
  }

  it('reads the nearest enclosing context that holds the field', async () => {
    const { wrapper, contexts } = mountChain(
      [{ flag: true }, { flag: false }, {}],
      { type: 'text', name: 'x', parentReactive: { flag: false } },
    )
    expect(wrapper.find('input').exists()).toBe(true)

    contexts[0].setField('flag', false)
    contexts[1].setField('flag', true)
    await nextTick()
    expect(wrapper.find('input').exists()).toBe(false)
  })

  it('goes on to an outer context when the nearer one does not hold the field', async () => {
    const { wrapper, contexts } = mountChain(
      [{ flag: false }, { other: 1 }, {}],
      { type: 'text', name: 'x', parentReactive: { flag: false } },
    )
    expect(wrapper.find('input').exists()).toBe(true)

    contexts[0].setField('flag', true)
    await nextTick()
    expect(wrapper.find('input').exists()).toBe(false)
  })

  it('needs every condition, and any of the values of a list', async () => {
    const { wrapper, contexts } = mountChain(
      [{ mode: 'a', on: true }, {}],
      { type: 'text', name: 'x', parentReactive: { mode: ['a', 'b'], on: true } },
    )
    expect(wrapper.find('input').exists()).toBe(true)

    contexts[0].setField('mode', 'b')
    await nextTick()
    expect(wrapper.find('input').exists()).toBe(true)

    contexts[0].setField('mode', 'c')
    await nextTick()
    expect(wrapper.find('input').exists()).toBe(false)

    contexts[0].setField('mode', 'a')
    contexts[0].setField('on', false)
    await nextTick()
    expect(wrapper.find('input').exists()).toBe(false)
  })

  it('hides a field whose parent condition names a field no context holds', () => {
    const { wrapper } = mountChain([{ other: 1 }, {}], { type: 'text', name: 'x', parentReactive: { flag: false } })
    expect(wrapper.find('input').exists()).toBe(false)
  })

  it('reaches the form from inside a Group scope', async () => {
    registerBuiltinComponents()
    let root: Ctx | undefined
    const Scoped = defineComponent({
      setup() {
        provideScopedFormState(root!, 'address')
        return () => h(FieldRenderer, { node: { type: 'text', name: 'city', parentReactive: { counters: false } } as never })
      },
    })
    const wrapper = mount(defineComponent({
      setup() {
        root = provideFormState({ counters: false, address: { city: 'X' } })
        return () => h(Scoped)
      },
    }))
    expect(wrapper.find('input').exists()).toBe(true)

    root!.setField('counters', true)
    await nextTick()
    expect(wrapper.find('input').exists()).toBe(false)
  })
})
