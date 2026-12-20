/**
 * The default bundle, with the minimal set of built-in components.
 *
 * Usage:
 *
 *     import { registerBuiltinComponents } from '@dskripchenko/laravel-admin'
 *     registerBuiltinComponents()
 */

import { defineAsyncComponent, defineComponent, h } from 'vue'
import { hasField, hasLayout, registerField, registerLayout } from './registry'
import TextField from '../fields/TextField.vue'
import SlugField from '../fields/SlugField.vue'
import SwitchField from '../fields/SwitchField.vue'
import TextAreaField from '../fields/TextAreaField.vue'
import NumberField from '../fields/NumberField.vue'
import SelectField from '../fields/SelectField.vue'
import ComboboxField from '../fields/ComboboxField.vue'
import CheckboxField from '../fields/CheckboxField.vue'
import DateField from '../fields/DateField.vue'
import TagsField from '../fields/TagsField.vue'
import TranslatableField from '../fields/TranslatableField.vue'
import WysiwygField from '../fields/WysiwygField.vue'
import FileField from '../fields/FileField.vue'
import ImageCropperField from '../fields/ImageCropperField.vue'
import KeyValueField from '../fields/KeyValueField.vue'
import RepeaterField from '../fields/RepeaterField.vue'
import BuilderField from '../fields/BuilderField.vue'
import RelationTableField from '../fields/RelationTableField.vue'
import ResourcePickerField from '../fields/ResourcePickerField.vue'
import GeneratedField from '../fields/GeneratedField.vue'
import MarkdownField from '../fields/MarkdownField.vue'
import CodeField from '../fields/CodeField.vue'
import ColorField from '../fields/ColorField.vue'
import SliderField from '../fields/SliderField.vue'
import RatingField from '../fields/RatingField.vue'
import RadioField from '../fields/RadioField.vue'
import TimeField from '../fields/TimeField.vue'
import DateRangeField from '../fields/DateRangeField.vue'
import TreeSelectField from '../fields/TreeSelectField.vue'
import CascaderField from '../fields/CascaderField.vue'
import MorphSwitcherField from '../fields/MorphSwitcherField.vue'
import LabelField from '../fields/LabelField.vue'
import HiddenField from '../fields/HiddenField.vue'
import GroupField from '../fields/GroupField.vue'
import FlowField from '../fields/FlowField.vue'
import BpmnField from '../fields/BpmnField.vue'
import DmnField from '../fields/DmnField.vue'
import KanbanField from '../fields/KanbanField.vue'
import CalendarField from '../fields/CalendarField.vue'
import MarkdownEditorField from '../fields/MarkdownEditorField.vue'
import SheetField from '../fields/SheetField.vue'
import PermissionMatrixField from '../fields/PermissionMatrixField.vue'
import RowsLayout from '../layouts/RowsLayout.vue'
import ColumnsLayout from '../layouts/ColumnsLayout.vue'
import SectionLayout from '../layouts/SectionLayout.vue'
import TabsLayout from '../layouts/TabsLayout.vue'
import EmbeddedResourceTable from '../layouts/EmbeddedResourceTable.vue'
import ResourceIndexLayout from '../layouts/ResourceIndexLayout.vue'
import EmbeddedScreenLayout from '../layouts/EmbeddedScreenLayout.vue'
import DashboardLayout from '../layouts/DashboardLayout.vue'
import AccordionLayout from '../layouts/AccordionLayout.vue'
import WizardLayout from '../layouts/WizardLayout.vue'
import StepLayout from '../layouts/StepLayout.vue'
import ModalLayout from '../layouts/ModalLayout.vue'
import DrawerLayout from '../layouts/DrawerLayout.vue'
import ViewLayout from '../layouts/ViewLayout.vue'
import WrapperLayout from '../layouts/WrapperLayout.vue'
import InfolistLayout from '../layouts/InfolistLayout.vue'
import AuditTrailLayout from '../layouts/AuditTrailLayout.vue'
import MarkdownLayout from '../layouts/MarkdownLayout.vue'
import CodeLayout from '../layouts/CodeLayout.vue'
import ListenerLayout from '../layouts/ListenerLayout.vue'
import FlowLayout from '../layouts/FlowLayout.vue'
import VideoLayout from '../layouts/VideoLayout.vue'
import AudioLayout from '../layouts/AudioLayout.vue'
import DiagramLayout from '../layouts/DiagramLayout.vue'
import BpmnLayout from '../layouts/BpmnLayout.vue'
import BoardLayout from '../layouts/BoardLayout.vue'
import DmnLayout from '../layouts/DmnLayout.vue'
import DrawioLayout from '../layouts/DrawioLayout.vue'
import AsyncApiLayout from '../layouts/AsyncApiLayout.vue'
import KanbanLayout from '../layouts/KanbanLayout.vue'
import CalendarLayout from '../layouts/CalendarLayout.vue'
import TimelineLayout from '../layouts/TimelineLayout.vue'

/**
 * A TextField with the input's `type` preset.
 *
 * The backend's `password`, `email`, `url`, `tel` and `search` fields were all
 * rendered by the same TextField, which defaults to `type="text"` — so
 * `Password::make()` showed the secret in the clear, and the mobile keyboard
 * did not adjust for an email or a phone number. The type now comes from the
 * registry key; an explicit `inputType` in the field's attributes still wins.
 */
type TextInputType = 'text' | 'email' | 'url' | 'password' | 'tel' | 'search'

function textFieldOfType(inputType: TextInputType) {
  return defineComponent({
    name: `TextField${inputType.charAt(0).toUpperCase()}${inputType.slice(1)}`,
    inheritAttrs: false,
    setup(_props, { attrs }) {
      // The props arrive through attrs, since the component does not declare
      // them, so h() cannot infer the type — we narrow it explicitly.
      const props = { ...attrs, inputType: (attrs.inputType as TextInputType | undefined) ?? inputType }

      return () => h(TextField, props as unknown as InstanceType<typeof TextField>['$props'])
    },
  })
}

/**
 * The built-in components do NOT override what the host registered:
 * a registerField(...) before createAdminApp() wins.
 */
function registerAbsent(
  bundle: { fields?: Record<string, unknown>; layouts?: Record<string, unknown> },
): void {
  for (const [k, v] of Object.entries(bundle.fields ?? {})) {
    if (!hasField(k)) registerField(k, v as never)
  }
  for (const [k, v] of Object.entries(bundle.layouts ?? {})) {
    if (!hasLayout(k)) registerLayout(k, v as never)
  }
}

export function registerBuiltinComponents(): void {
  registerAbsent({
    fields: {
      // The backend field classes of dskripchenko/laravel-admin return these
      // fieldType() strings; see core/src/Field/{Input,TextArea,Select,...}.php.
      input: TextField,
      text: TextField,
      email: textFieldOfType('email'),
      url: textFieldOfType('url'),
      password: textFieldOfType('password'),
      tel: textFieldOfType('tel'),
      search: textFieldOfType('search'),
      slug: SlugField,
      hidden: HiddenField,
      label: LabelField,
      textarea: TextAreaField,
      // The default WYSIWYG is our own @dskripchenko/wysiwyg: no
      // dependencies, about 7 KB gzipped. A host may override it:
      //   import { QuillField } from '@dskripchenko/laravel-admin/quill'
      //   registerField('wysiwyg', QuillField)
      wysiwyg: WysiwygField,
      markdown: MarkdownField,
      code: CodeField,
      number: NumberField,
      slider: SliderField,
      rating: RatingField,
      select: SelectField,
      combobox: ComboboxField,
      radio: RadioField,
      tags: TagsField,
      // Translatable: the backend's Field\TranslatableInput has
      // fieldType()='translatable'. The value is a Record<locale, string>, and
      // the UI shows a tab per locale.
      translatable: TranslatableField,
      'translatable-text': TranslatableField,
      // The backend's fieldType() returns snake_case, so that is what we
      // register; the dashed variants remain as historical aliases for host
      // code.
      morph_switcher: MorphSwitcherField,
      'morph-switcher': MorphSwitcherField,
      relation_select: SelectField,
      relation: SelectField,
      cascader: CascaderField,
      tree_select: TreeSelectField,
      'tree-select': TreeSelectField,
      checkbox: CheckboxField,
      switch: SwitchField,
      switcher: SwitchField,
      boolean: CheckboxField,
      date: DateField,
      datetime: DateField,
      datepicker: DateField,
      date_range: DateRangeField,
      'date-range': DateRangeField,
      time: TimeField,
      'time-picker': TimeField,
      color: ColorField,
      'color-picker': ColorField,
      file: FileField,
      image: FileField,
      image_cropper: ImageCropperField,
      // The composite fields, which used to be drawn by UnknownField.
      key_value: KeyValueField,
      repeater: RepeaterField,
      'generated-field': GeneratedField,
      // A field-level group: nested fields stored as one object under its name.
      group: GroupField,
      builder: BuilderField,
      relation_table: RelationTableField,
      // Records of another resource, picked in a dialog: Field\ResourcePicker.
      resource_picker: ResourcePickerField,
      // A process editor (Field\Flow), @dskripchenko/flow loaded on first use.
      flow: FlowField,
      // BPMN / DMN editors (Field\Bpmn, Field\Dmn), @dskripchenko/bpmn loaded on first use.
      bpmn: BpmnField,
      dmn: DmnField,
      // Markup edited by the kit's UidKanban / UidEventCalendar (Field\Kanban, Field\Calendar).
      kanban: KanbanField,
      calendar: CalendarField,
      // Field\MarkdownEditor, @dskripchenko/markdown-editor loaded on first use.
      markdown_editor: MarkdownEditorField,
      // A spreadsheet (Field\Sheet), @dskripchenko/sheet loaded on first use.
      sheet: SheetField,
      // The permissions of a role as a matrix (Field\PermissionMatrix).
      permission_matrix: PermissionMatrixField,
    },
    layouts: {
      rows: RowsLayout,
      columns: ColumnsLayout,
      section: SectionLayout,
      block: SectionLayout,
      tabs: TabsLayout,
      accordion: AccordionLayout,
      group: RowsLayout,
      step: StepLayout,
      wizard: WizardLayout,
      // Opened by an action carrying `attributes.opens` = the layout's id.
      modal: ModalLayout,
      drawer: DrawerLayout,
      // `Layout::view('name', $props)` — a host component registered as a layout.
      view: ViewLayout,
      wrapper: WrapperLayout,
      infolist: InfolistLayout,
      audit_trail: AuditTrailLayout,
      // `Layout::timeline(...)` — events of different kinds with chips by kind.
      timeline: TimelineLayout,
      // `Layout::markdown($text)` and `Layout::code($code, 'php')`.
      markdown: MarkdownLayout,
      code: CodeLayout,
      // `Layout::flow(...)` — a process with live monitoring.
      flow: FlowLayout,
      // `Layout::video(...)` and `Layout::audio(...)` — the kit's players.
      video: VideoLayout,
      audio: AudioLayout,
      // Documents drawn from text — `Layout::diagram(...)`, `bpmn`, `dmn`,
      // `drawio`, `asyncapi`; the packages load on first use.
      diagram: DiagramLayout,
      bpmn: BpmnLayout,
      board: BoardLayout,
      dmn: DmnLayout,
      drawio: DrawioLayout,
      asyncapi: AsyncApiLayout,
      // Markup the kit draws and edits — `Layout::kanban(...)`, `calendar`.
      kanban: KanbanLayout,
      calendar: CalendarLayout,
      // `Layout::blockTree('content')` — the block tree editor with a live
      // preview; a chunk of its own, loaded when a screen first draws one.
      block_tree: defineAsyncComponent(() => import('../blockTree/BlockTreeLayout.vue')),
      // `Layout::listener([...])->listen([...])` — re-rendered by the server
      // as the watched fields change.
      listener: ListenerLayout,
      // Widgets on an ordinary screen: `Layout\Dashboard::make([...])`.
      dashboard: DashboardLayout,
      'admin.resource-table': EmbeddedResourceTable,
      // `Layout::resourceIndex(Resource::class)` — the live list page of a resource on a screen.
      'admin.resource-index': ResourceIndexLayout,
      'admin.screen': EmbeddedScreenLayout,
    },
  })
}
