---
title: Fields Reference
audience: developer
status: stable
locale: en
---

# Fields Reference

All fields extend `Dskripchenko\LaravelAdmin\Field\Field`. They share:

```php
->required()           // adds 'required' to validation rules
->placeholder('text')
->help('Hint shown under the field')
->title('Custom label') // default: the name made readable, `opens_at` → "Opens At"
->default('value')     // initial form-state
->onCreate(false)      // hide on the create form; also onUpdate(), onView()
->visibleWhen('driver', 's3')          // show only while another field holds a value
->visibleWhen('driver', ['s3', 'minio']) // ...or any of several values
->visibleWhenParent('counters', false)   // condition from an enclosing context
->span(6)              // width in the 12-column grid of a Rows layout
->canSee(fn () => Gate::allows('manage-billing')) // server-side visibility
->readonly()
->disabled()
->rules(['min:3', 'max:255'])  // explicit Laravel rules
```

`rules()` replaces the explicit rules set before it; `required()` is kept
either way. On top of the explicit rules every field adds implicit ones from its
type: `numeric`/`integer` and `min`/`max` for numbers, `email` for
`->type('email')`, `date` for dates, `array` for multiple choices, and so on —
so the limits are declared once, on the field.

Methods a field class does not define are stored as attributes and passed to
the SPA component as props. That is how `->placeholder()`, `->type()` or
`->rows()` work, and also why a misspelt method fails silently: it becomes an
attribute nobody reads.

## Text inputs

### Input

```php
Input::make('title')->required(),
Input::make('email')->type('email'),
Input::make('phone')->type('tel'),
Input::make('website')->type('url'),
```

For a password use `Password` (below), for a color `ColorPicker`.

### Textarea

```php
Textarea::make('description')->rows(6),
```

### Number

```php
Number::make('price')->min(0)->max(99999)->step(0.01),
Number::make('quantity')->integer(),
Number::make('quantity')->min(0)->clampOnBlur(false), // keep a negative input for server validation
Number::make('price')->step(0.1)->precision(1),
```

`visibleWhen()` resolves fields only in the current context. Use
`visibleWhenParent()` inside `Repeater`, `Builder`, or `Group` when visibility
depends on an enclosing form field. The field is looked up outward from the
nearest enclosing form, and the first form that holds it answers (an inner field
of the same name shadows an outer one). Several conditions are combined with
AND, a list means any-of, and a field no enclosing form holds hides this one.
Hidden values are never cleared.

On blur `Number` pulls a typed value into `min` and `max` by default. With
`clampOnBlur(false)` the typed number is kept, so server-side validation can
answer it, while the increment and decrement buttons and the arrow keys still
honour `min` and `max`. `precision(n)` rounds to `n` decimals.

### Slug

A URL slug derived from another field of the form:

```php
Slug::make('slug')->from('title')->separator('-'),
```

`from()` names the source field. The SPA fills the slug as the source
changes, until it is edited by hand; clearing it hands it back to the source.
A saved slug that no longer matches its source is left alone. With
`reactive(false)` only an empty slug is filled: a new record's slug follows
the source until edited, a saved record's slug is never rewritten.

The conversion is `Slug::generate($title, $separator)`, and the SPA runs a
port of it over the same transliteration table, so the suggested slug is the
one the server would produce: Cyrillic (Russian, Ukrainian, Belarusian,
Serbian, Kazakh), Greek and Latin letters with diacritics are transliterated
(`Щука и ёж` → `shchuka-i-yozh`), whitespace, dashes and `_` become the
separator, `@` becomes `at`, other characters are dropped. Use
`Slug::generate()` on the server where no form is involved — an import, a
seeder, a save hook.

### Code

Code editor with syntax highlighting:

```php
Code::make('snippet')->language('javascript')->lineNumbers()->height(400),
```

`theme()` is accepted but ignored: the editor follows the panel's theme.

### Markdown

Markdown editor with live preview:

```php
Markdown::make('content')->height('300px'),
Markdown::make('notes')->preview(false)->toolbar(false),
```

The preview draws ```` ```mermaid ```` diagrams too (see the [Markdown layout](layouts-reference.md#markdown)); its links open in a new tab, so the form is not left.

### Wysiwyg

Default editor: `@dskripchenko/wysiwyg` (no dependencies).

```php
Wysiwyg::make('body'),
Wysiwyg::make('summary')->preset('minimal'),     // 'minimal' | 'default' | 'full'
Wysiwyg::make('page')->preset('full')->uploadImages(),
```

The HTML is sanitized on save by default; `->sanitize(false)` turns that off for
content you trust.

In the editor, an ` ```mermaid ` code block shows as its diagram, and an
` ```openapi ` block as an API widget edited in place: a preview, the source in
YAML or JSON, and a request constructor (method, URL, parameters,
authentication, body, responses). The slash menu inserts them: «Diagram»
(`/diagram`) and «API request» (`/api`). The stored HTML keeps the code block,
so the same content renders the same way in a Markdown layout or anywhere
`renderBlocks` of @dskripchenko/openapi runs.

Every block language the panel draws (see [Markdown](layouts-reference.md#markdown))
shows the same way in the editor. A ` ```kanban ` or ` ```calendar ` block is
edited right there — cards moved, events dragged, the event builder — and the
block's markup follows. The slash menu also offers «Process» (`/flow`),
«Kanban» (`/kanban`), «Calendar» (`/calendar`), «AsyncAPI» (`/asyncapi`),
«Video» (`/video`) and «Audio» (`/audio`), each with a starting example. The
sanitizer keeps a code block's `language-…` class (and a table cell's
`text-align`), so a block is still drawn after the content is saved.

The toolbar's fullscreen button spreads the editor over the window; Escape leaves it.

Quill and TinyMCE adapters ship in the npm package as subpath exports; the host
installs the editor itself (`quill` + `@vueup/vue-quill`, or `tinymce` +
`@tinymce/tinymce-vue`) and registers the component under the `wysiwyg` type:

```ts
import { registerField } from '@dskripchenko/laravel-admin'
import { QuillField } from '@dskripchenko/laravel-admin/quill'
// or: import { TinymceField } from '@dskripchenko/laravel-admin/tinymce'

registerField('wysiwyg', QuillField)
```

#### Engines: Quill and TinyMCE in the prebuilt app

`->driver()` switches the field to another editor — the prebuilt application
(`public/`, for a host without a frontend build of its own) included. Use it
when a field's HTML was historically written by Quill or TinyMCE (Orchid, for
one) and must be saved by the same editor.

```php
// Quill 2 — HTML as Orchid stores it: the editor root's innerHTML.
Wysiwyg::make('answer')->driver('quill'),
Wysiwyg::make('answer')->driver('quill', [
    'toolbar' => ['text', 'header', 'list'],   // Orchid's groups or a Quill toolbar
    'modules' => ['clipboard' => ['matchVisual' => false]],
    'formats' => ['bold', 'italic', 'link', 'list', 'header'],
    'output'  => 'html',                       // 'html' | 'delta' (JSON)
]),
Wysiwyg::make('note')->output('delta'),          // same as driver('quill', ['output' => 'delta'])

// TinyMCE — self-hosted, no cloud, no API key.
Wysiwyg::make('text')->driver('tinymce', [
    'script'  => '/js/platform/tinymce/tinymce/tinymce.min.js',
    'height'  => 400,
    'plugins' => 'lists link code',
    'toolbar' => 'bold italic underline strikethrough | numlist bullist | link | code',
    'init'    => ['toolbar_mode' => 'wrap'],   // any other TinyMCE option
]),
Wysiwyg::make('text')->driver('default'),        // back to the default editor
```

- Both engines are lazy chunks: a page without such a field never loads
  them, and the main bundle does not grow.
- **Quill** (BSD-3-Clause, 2.0.3 — the version Orchid 14 ships) is bundled
  with its snow theme. A value loads the way Orchid loads it
  (`root.innerHTML`) and without a change event, so the field stays as it was
  until the user edits it. Without `toolbar` it gets Orchid's default toolbar
  (the same buttons and colour palette). Markup Quill 2 has no blot for
  (Quill 1's `<ul>` / `<pre class="ql-syntax">`, a `<div>`) is read through
  Quill's clipboard instead of being dropped with its text.
- **TinyMCE** is not bundled: 7.x and later are GPL-2.0-or-later, the package
  is MIT. The host serves its own copy (`tinymce.min.js` with skins, icons,
  models, themes and plugins beside it) and names the script per field or once
  in `config/admin.php` → `wysiwyg.tinymce.script` (`ADMIN_TINYMCE_SCRIPT`).
  The field runs it with `license_key: 'gpl'` and `base_url` at the script's
  folder; the value is `getContent()`. Without a script the field shows the
  HTML in a plain textarea and rewrites nothing.
- The sanitizer widens its whitelist for such a field to the engine's markup
  (Quill's `data-list` and `ql-*` classes, TinyMCE's inline styles); `delta`
  output is not sanitized. Use `->sanitize(false)` for trusted HTML that must
  stay byte for byte (Quill's video iframes, say).
- `->sanitizerAllow(['a' => ['style'], 'figure' => []])` widens the
  sanitizer's whitelist for one field: the attributes are added to those
  already allowed, a new tag becomes allowed. `on*` handlers, `srcdoc` and the
  tags the sanitizer removes whole (`script`, `style`, `iframe`, `object`,
  `form` and the like) are refused with an `InvalidArgumentException`;
  `javascript:` addresses are still removed.

A host with its own build registers the engines it uses:

```ts
import { registerWysiwygDriver } from '@dskripchenko/laravel-admin'
import 'quill/dist/quill.snow.css'

registerWysiwygDriver('quill', () => import('@dskripchenko/laravel-admin/quill').then(m => m.QuillDriver))
registerWysiwygDriver('tinymce', () => import('@dskripchenko/laravel-admin/tinymce').then(m => m.TinymceDriver))
```

## Selection

### Select

```php
Select::make('status')->options([
    'draft' => 'Draft',
    'published' => 'Published',
])->required(),
```

Options also come from an enum or a model:

```php
Select::make('status')->fromEnum(ArticleStatus::class),
Select::make('category_id')->fromModel(Category::class, 'id', 'title'),
Select::make('country')->options([...])->searchable()->clearable(),
```

### Combobox

A select that also accepts a value outside its list — the options are hints,
not a rule. Use `Select` where the set really is closed.

```php
Combobox::make('model')
    ->options(['claude-opus-5' => 'Claude Opus 5', 'claude-sonnet-5' => 'Claude Sonnet 5'])
    ->clearable(),
```

`creatable()` is on by default; `->creatable(false)` restricts it to the list.

### Radio

```php
Radio::make('plan')->options([...])->inline(),
```

### Checkbox / Switch

```php
Checkbox::make('agree')->title('I agree'),
Switcher::make('is_active')->title('Active'),
Switcher::make('published')->title('Status')->labels('Published', 'Draft'),
```

`Switcher` is a toggle switch. With `labels($on, $off)` the caption next to
it follows the state, and the field's title sits above.

## Date / time

```php
DatePicker::make('start_date'),
DatePicker::make('birthday')->min('1900-01-01')->max(now()),
DatePicker::make('publish_at')->withTime(),
DateRange::make('period')->presets(['today', 'last_7_days']),
TimePicker::make('start_time')->step(15),
```

`withTime()` adds a time picker next to the date and switches the stored
format to `Y-m-d H:i:s`. Another `format()` decides how the value is written:
`Y-m-d H:i` drops the seconds, `Y-m-d\TH:i:s` joins with a `T`. A time picked
before the date is kept until the date is chosen; a missing time is midnight. `DateRange` stores
`{from: 'YYYY-MM-DD', to: 'YYYY-MM-DD'}`.

The date of `DatePicker` is a text field with a calendar button: a date can be
typed or pasted (`DD.MM.YYYY`, `DD/MM/YYYY`, `YYYY-MM-DD`, eight digits in a
row) as well as picked. Text that is not a date is not turned into an empty
value: the field is marked as invalid at once and the server refuses the
value, like any other wrong date.

## Numeric

```php
Slider::make('volume')->min(0)->max(100)->step(5)->marks([0 => 'Off', 100 => 'Max']),
Rating::make('quality')->count(5)->half(),
```

## Files

```php
FileUpload::make('contract')
    ->maxSize(5 * 1024)        // KB
    ->accept(['application/pdf', '.docx']),

FileUpload::make('avatar')->image(),   // image-only, with a preview

ImageCropper::make('hero')
    ->aspectRatio(16 / 9)
    ->minCrop(800, 450)
    ->outputSize(1600, 900)
    ->quality(0.85),
```

The SPA uploads the file first, through the panel's `uploads` endpoint, and
puts `{disk, path, url, name, size, mime}` into the form state. The disk and the
directory come from `config('admin.uploads.disk')` and
`config('admin.uploads.directory')`. One file per field: `multiple()` and
`maxFiles()` shape the validation rules, but the SPA's uploader handles a single
file.

An audio or video file shows the kit's player under its name, an image its picture; the view page shows the field the same way, with the file's link. Videos uploaded to a local disk are streamed with Range support, so they seek and play in Safari too.

## Relations

### RelationSelect

```php
RelationSelect::make('author_id')
    ->relation(User::class, 'name')   // model, label column, value column = 'id'
    ->preload(['team']),
```

The options are loaded from the related model when the form is serialized (up
to 100 rows; `->eager(500)` raises the limit), so this suits reference tables.
For a large table use `ResourcePicker`.

### RelationTable

A read-only table of related records on the edit form — a HasMany or a
BelongsToMany. The rows come from the field's value, so load the relation with
the record:

```php
RelationTable::make('items')
    ->relation('items')
    ->columns([
        TableColumn::make('name')->label('Name'),
        TableColumn::make('price')->asMoney('USD'),
    ]),
```

The columns are `TableColumn`s, with the same presets as a resource list.

### ResourcePicker

Records of another registered resource, picked in a dialog. Unlike
`RelationSelect`, which reads a model into a select, the picker goes through
the target **resource**: the dialog lists what its index lists, with its search,
filters and pagination, and only for users who hold the target's
`admin.{slug}.view` permission.

```php
ResourcePicker::make('cover_id')
    ->resource(MediaResource::class),       // or a slug: 'media-library'

ResourcePicker::make('related_ids')
    ->resource('products')
    ->multiple()                            // an ordered list of keys
    ->maxItems(5)
    ->filters(['status' => 'active'])       // fixed, hidden from the toolbar
    ->perPage(24)
    ->layout('list')                        // 'grid' | 'list'; default: grid when records have previews
    ->dialogSize('xl'),                     // 'lg' | 'xl' | 'full'
```

The value is the record's key, or with `multiple()` a list of keys in the order
the user arranged them; cast a multiple picker's column to `array`. On save
every key must name a record of the target's `indexQuery()`, so scoping the
index scopes what can be attached.

The dialog draws each record from `Resource::pickerItem()`: the title from
`recordTitle()`, the subtitle from `recordSubtitle()` and the preview image
from `pickerPreview()`. Override them on the target resource:

```php
public function pickerPreview(Model $row): ?string
{
    return $row->avatar_url;
}
```

`uploadTo()` adds an upload button to the dialog. The file is posted as
multipart data to a path under the panel's API; the response is the new record
(or holds it under `responseKey`), and it gets selected:

```php
ResourcePicker::make('document_id')
    ->resource('documents')
    ->uploadTo('/documents/files/upload', permission: 'admin.documents.create',
        fileField: 'file', responseKey: 'document', data: ['folder' => 'contracts'],
        accept: 'application/pdf'),
```

The button is shown to users holding `permission` — the target's `create`
permission by default. On the view page the field shows the picked records
with their previews, each linking to the target's view page.

### MorphSwitcher

For polymorphic relations:

```php
MorphSwitcher::make('subject')
    ->morph('article', Article::class, 'title')
    ->morph('product', Product::class),          // display column 'name' by default

// or several at once, alias => model:
MorphSwitcher::make('subject')->morphMany([
    'article' => Article::class,
    'product' => Product::class,
]),
```

The state is `{type, id}`. Each type's records (up to 100) are loaded into the
form as options.

## Composite

### Repeater

Variable-length list of sub-forms:

```php
Repeater::make('tags')
    ->fields([
        Input::make('name')->required(),
        Input::make('color'),
    ])
    ->minItems(0)->maxItems(10)
    ->defaultItem(['color' => '#888888']),
```

`addable()`, `removable()` and `reorderable()` toggle the buttons.

### Group

Nested fields stored as one object in the state — `contact.email`,
`contact.phone` — and validated as an array:

```php
Group::make('contact')
    ->title('Contact info')
    ->fields([
        Input::make('email'),
        Input::make('phone'),
    ])
    ->layout('columns')        // 'rows' (default) | 'columns' | 'inline'
    ->collapsed(),
```

For purely visual grouping use a layout such as `Layout::block()` — see the
[layouts reference](layouts-reference.md).

### KeyValue

Free-form key/value pairs:

```php
KeyValue::make('headers')
    ->keyLabel('Header')
    ->valueLabel('Value')
    ->allowedKeys(['Accept', 'Authorization']),  // optional
```

### TagsInput

```php
TagsInput::make('tags')
    ->suggestions(['php', 'vue', 'laravel'])
    ->maxItems(8),
```

Suggestions do not restrict input: any string can be added.

## Tree / hierarchy

### TreeSelect

```php
TreeSelect::make('category_id')
    ->tree([
        ['value' => 1, 'label' => 'Electronics', 'children' => [
            ['value' => 2, 'label' => 'Phones'],
        ]],
    ])
    ->multiple(),

// or from a self-referencing model:
TreeSelect::make('category_id')
    ->fromModel(Category::class, 'parent_id', 'id', 'name')
    ->selectableParents(false),   // leaves only
```

### Cascader

Cascading dropdown for nested options:

```php
Cascader::make('location')
    ->options([
        ['value' => 'us', 'label' => 'USA', 'children' => [...]],
    ]),
```

## Special

### TranslatableInput

Tabs per locale; the state is `{en: '...', ru: '...'}`:

```php
TranslatableInput::make('title')->locales(['en', 'ru', 'de']),
TranslatableInput::make('body')->multiline()->locales(['en', 'ru']),
TranslatableInput::make('name')->requireAllLocales(),
```

Without `locales()` the list comes from `config('admin.ui.available_locales')`.
See [i18n](concepts/i18n.md).

### Builder

Page-builder style block list (for CMS hosts). Each block type is declared
with its own fields; the state is a list of `{type, data}`:

```php
Builder::make('blocks')
    ->block('hero', [
        Input::make('title')->required(),
        Markdown::make('subtitle'),
    ], label: 'Hero', icon: 'image')
    ->block('gallery', [
        FileUpload::make('image')->image(),
    ])
    ->maxBlocks(20),
```

### Hidden

```php
Hidden::make('uuid'),
```

### Label

Read-only display only — neither editable nor submitted. Shows the state's
value for its name, or a fixed `->value()`:

```php
Label::make('id')->title('Record ID'),
Label::make('note')->value('Changes apply after a restart.'),
```

### ColorPicker

```php
ColorPicker::make('brand_color')
    ->format('hex')                       // 'hex' | 'rgb' | 'hsl'
    ->palette(['#1e88e5', '#43a047'])
    ->withAlpha(),
```

### Password

```php
Password::make('password')->required()->confirmed()->revealable(),
```

`confirmed()` adds the `confirmed` rule, so the form also needs a
`password_confirmation` field.

### Generated

A random string generated in the browser when the create form opens — tokens,
secret keys — with a "Generate" button:

```php
Generated::make('api_key')->length(40)->charset('abcdef0123456789'),
```

### Flow

A visual editor of processes and state machines,
[@dskripchenko/flow](https://github.com/dskripchenko/flow)'s FlowEditor: a
palette of node types, drag-to-connect, undo/redo, align and auto layout, a
properties panel, a list of issues, sub-processes edited in place, JSON export
and JSON/Mermaid import. The value is the model as a JSON object — store it in
a JSON column with an `array` cast; it is submitted with the form like any
other field. The package is loaded only when a form has the field.

```php
Flow::make('workflow')
    ->palette(['start', 'state', 'task', 'decision', 'end', 'note'])
    ->locked(['start'])
    ->height(560)
    ->required(),
```

| Method | Effect |
|---|---|
| `palette(array $types)` | The node types the elements panel offers, in order; all by default. The server then accepts only these types (and the locked ones) |
| `locked(array $types)` | Node types the editor does not let users change or delete |
| `readonly()` | Browse only |
| `height(int\|string)` | The editor's height; 520px by default |
| `direction('LR'\|'TB'\|'auto')`, `edgeStyle('orthogonal'\|'smooth')` | As in [`Layout::flow()`](layouts-reference.md#flow-process-with-live-monitoring) |
| `minimap(bool)`, `snapGrid(int)` | The minimap (off by default) and the grid nodes snap to (`0` turns snapping off) |
| `mermaidImport(bool)` | "Import Mermaid" in the JSON/Mermaid menu; on by default |
| `exportName(string)` | The file name of the JSON export; `{name}.json` by default |

`ValidationRulesExporter` adds `array` and the `FlowModel` rule: the shape of
the model (nodes, edges and groups with unique ids, edges between existing
nodes, inline sub-processes checked the same way) and, with a palette, the
node types. For a validator of your own: `'workflow' => ['required',
Flow::rule()]`. The editor's warnings — unreachable steps, dead ends — do not
fail validation. Locked types are enforced in the editor only; check them on
the server if it matters.

On the view page the field is shown read-only by `FlowEntry`.

### Bpmn and Dmn

Editors of BPMN 2.0 processes and DMN decision models,
[@dskripchenko/bpmn](https://github.com/dskripchenko/bpmn)'s `BpmnEditor` and
`DmnEditor`: a palette, selection, moving and resizing, connecting, a context
pad, names typed in place, a properties panel (BPMN), decision tables and
literal expressions one click away (DMN), undo, pan and zoom. The value is the
file's XML — the same file Camunda Modeler, bpmn.io and other modelers read
and write, their extensions kept. Store it in a text column (`MEDIUMTEXT` or
larger for big models); it is submitted with the form like any other field.
The package is loaded only when a form has the field, and the editor speaks
the panel's language (English or Russian).

```php
use Dskripchenko\LaravelAdmin\Field\Bpmn;
use Dskripchenko\LaravelAdmin\Field\Dmn;

Bpmn::make('process_xml')
    ->title('Process')
    ->height(640)
    ->properties()
    ->required(),

Dmn::make('rules_xml')
    ->title('Discount rules')
    ->decision('Decision_discount')
    ->maxSize(512 * 1024),
```

| Method | Fields | Effect |
|---|---|---|
| `height(int\|string)` | `Bpmn`, `Dmn` | The editor's height; 560px by default |
| `maxSize(int $bytes)` | `Bpmn`, `Dmn` | The largest file the server accepts; 2 MB by default. Keep it within the column |
| `readonly()`, `disabled()` | `Bpmn`, `Dmn` | The editor becomes a viewer |
| `properties(bool)` | `Bpmn` | The properties panel open from the start |
| `diagram(string\|int)` | `Bpmn` | Which diagram of a file that has several: its id or index; the first by default |
| `decision(string $id)` | `Dmn` | Opens this decision's logic instead of the diagram |

`ValidationRulesExporter` adds `string` and the `BpmnModel` / `DmnModel` rule.
An empty value passes (whether it is required is up to `required()`);
anything else must be:

- no larger than the cap, checked before the XML is parsed;
- XML without a DOCTYPE, parsed with the network off and no entity
  substitution — so neither external entities nor entity expansion can be
  used; a parser error becomes the validation message;
- a document whose root is `definitions` in the BPMN model namespace
  (`http://www.omg.org/spec/BPMN/20100524/MODEL`) or in a DMN model namespace
  (DMN 1.1 to 1.5 — the namespaces `@dskripchenko/bpmn` reads).

The rule checks the file is one the editor can open, not the process itself:
gateways without outgoing flows, decisions without rules and the like pass.
For a validator of your own: `'process_xml' => ['required', Bpmn::rule()]`,
`Dmn::rule(maxBytes: 1024 * 1024)`.

On the view page the fields are shown read-only by `BpmnEntry` and `DmnEntry`
(the viewers of the [BPMN and DMN layouts](layouts-reference.md#documents-diagrams-bpmn-dmn-drawio-asyncapi)).

### Kanban and Calendar

A kanban board and an event calendar written as markup — the same markup as
in [`Layout::kanban()` / `Layout::calendar()`](layouts-reference.md#kanban-and-calendar)
and in ` ```kanban ` / ` ```calendar ` blocks — edited in the form with the UI
kit's `UidKanban` and `UidEventCalendar`. Cards are moved between columns,
added and changed; events are dragged, resized, added and changed; the markup
can be edited on the source tab. Each change is written into the form's value
and saved with the form. The value is the markup, a string in a text column.

```php
use Dskripchenko\LaravelAdmin\Field\Calendar;
use Dskripchenko\LaravelAdmin\Field\Kanban;

Kanban::make('board')
    ->title('Board')
    ->height(480),

Calendar::make('schedule')
    ->initialView('week')
    ->date('2026-11-02')
    ->views(['week', 'month', 'agenda']),
```

| Method | Fields | Effect |
|---|---|---|
| `height(int\|string)` | `Kanban`, `Calendar` | The height of the box, which then scrolls; without it the box grows with the content |
| `maxLength(int $characters)` | `Kanban`, `Calendar` | The longest markup the server accepts; 65 535 (what a `TEXT` column holds) by default |
| `readonly()`, `disabled()` | `Kanban`, `Calendar` | Read-only |
| `initialView(string $view)` | `Calendar` | The view shown first: `day`, `week`, `month`, `year` or `agenda`; the markup's `view:`, else the month |
| `date(string $date)` | `Calendar` | The date shown first, `YYYY-MM-DD`; the markup's `date:`, else today |
| `views(array $views)` | `Calendar` | The views offered, in this order |

There is no lock button in a field: the form's own `readonly()` or
`disabled()` makes the board or the calendar read-only. The calendar options
are checked as the layout's are: an unknown view, a date that is not
`YYYY-MM-DD` or an empty list of views throws `InvalidArgumentException`.

`ValidationRulesExporter` adds `string` and `max:` with the length cap. On
the view page the fields are shown read-only by `KanbanEntry` and
`CalendarEntry`.

### MarkdownEditor

A Markdown editor that edits like a word processor,
[@dskripchenko/markdown-editor](https://github.com/dskripchenko/markdown-editor):
a visual mode — the panel's WYSIWYG engine with its toolbar, slash menu and
shortcuts — the Markdown source, and both side by side. The value is a
Markdown string, kept as written when nothing was changed. Unlike
[`Markdown`](#markdown) (a text area with a preview), the user need not know
the syntax.

The panel's block languages draw inside the editor — ` ```mermaid ` and the
other diagram notations, ` ```bpmn `, ` ```openapi `, ` ```kanban `,
` ```calendar ` and whatever a host has registered (see
[Markdown](layouts-reference.md#markdown)). The editor speaks the panel's
language (English or Russian); the package is loaded only when a form has the
field.

```php
use Dskripchenko\LaravelAdmin\Field\MarkdownEditor;

MarkdownEditor::make('body')
    ->modes(['visual', 'source'])
    ->placeholder('Write…')
    ->minHeight(320)
    ->maxHeight('70vh'),
```

| Method | Effect |
|---|---|
| `modes(array $modes)` | The modes offered, in this order — `visual`, `source`, `split`; the first is shown first. All three by default |
| `placeholder(string)` | The text shown in an empty editor |
| `minHeight(int\|string)`, `maxHeight(int\|string)` | The editing area's height: at least 240px by default; past the maximum it scrolls |
| `readonly()`, `disabled()` | Browse only |

An unknown mode or an empty list throws `InvalidArgumentException`.
`ValidationRulesExporter` adds `string`. On the view page the value is
rendered as Markdown (`MarkdownEntry`), the block languages included.

### Sheet

A spreadsheet, [@dskripchenko/sheet](https://github.com/dskripchenko/sheet)'s
`SheetEditor`: formulas, number formats, conditional formats, data validation,
charts, frozen panes, merged cells, filters, and opening and saving `.xlsx`
and CSV files from the toolbar. The value is the workbook as JSON — the same
document the package's `Session::toJSON()` writes. Keep it in a `JSON` column,
or in `TEXT` / `MEDIUMTEXT` (big workbooks need the latter). The field
submits a JSON string; when the record already holds an object (an `array`
cast on a record that has a value), it writes an object back — give such a
column a default workbook, or use a plain text column. The package is
loaded only when a form has the field.

```php
use Dskripchenko\LaravelAdmin\Field\Sheet;

Sheet::make('budget')
    ->title('Budget')
    ->height(560)
    ->currency('€')
    ->fileName('budget-2026')
    ->maxSize(1024 * 1024),
```

| Method | Effect |
|---|---|
| `height(int\|string)` | The editor's height; 480px by default |
| `toolbar(bool)`, `formulaBar(bool)`, `tabs(bool)`, `statusBar(bool)` | Show or hide a part of the interface; all on by default |
| `currency(string)` | The symbol the toolbar's currency button writes |
| `fileName(string)` | The name, without extension, of the files the editor saves |
| `maxSize(int $bytes)` | The largest workbook the server accepts, in bytes of JSON; 5 MB by default. Keep it within the column |
| `readonly()`, `disabled()` | The editor becomes a viewer |

`ValidationRulesExporter` adds the `SheetWorkbook` rule: a JSON object (or a
decoded array) with `"version": 1` and from 1 to 256 sheets, each with a
unique name, within the size cap. It checks the shape only; the editor's own
parser refuses what is wrong inside a cell, a chart or a style when it opens
the workbook. For a validator of your own: `'budget' => ['required', Sheet::rule()]`,
or `Sheet::rule(maxBytes: 512 * 1024)`.

On the view page the field is shown read-only by `SheetEntry` (the grid, its
formats and charts, the sheet tabs).

## See also

- [Resources](concepts/resources.md)
- [Layouts reference](layouts-reference.md)
- [Frontend extension](frontend-extension.md) — register custom field
