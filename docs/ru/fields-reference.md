---
title: Каталог полей
audience: developer
status: stable
locale: ru
translated_from: en/fields-reference.md
translated_at: 2026-10-02
---

# Каталог полей

Все поля наследуют `Dskripchenko\LaravelAdmin\Field\Field`. Общие методы:

```php
->required()           // добавляет 'required' в правила валидации
->placeholder('text')
->help('Подсказка под полем')
->title('Своя подпись') // по умолчанию — имя в читаемом виде: `opens_at` → «Opens At»
->default('value')     // начальное состояние формы
->onCreate(false)      // скрыть на форме создания; также onUpdate(), onView()
->visibleWhen('driver', 's3')          // показывать, пока другое поле равно значению
->visibleWhen('driver', ['s3', 'minio']) // ...или любому из нескольких
->visibleWhenParent('counters', false)   // условие из внешнего вложенного контекста
->span(6)              // ширина в 12-колоночной сетке layout'а Rows
->canSee(fn () => Gate::allows('manage-billing')) // видимость на стороне сервера
->readonly()
->disabled()
->rules(['min:3', 'max:255'])  // явные правила Laravel
```

`rules()` заменяет ранее заданные явные правила; `required()` при этом
сохраняется. Поверх явных правил каждое поле добавляет неявные, по своему типу:
`numeric`/`integer` и `min`/`max` для чисел, `email` для `->type('email')`,
`date` для дат, `array` для множественного выбора и так далее — ограничения
объявляются один раз, на самом поле.

Методы, которых нет в классе поля, сохраняются как атрибуты и передаются
компоненту SPA как props. Так работают `->placeholder()`, `->type()` или
`->rows()` — и поэтому же опечатка в имени метода не даёт ошибки: она просто
становится атрибутом, который никто не читает.

## Текстовые поля

### Input

```php
Input::make('title')->required(),
Input::make('email')->type('email'),
Input::make('phone')->type('tel'),
Input::make('website')->type('url'),
```

Для пароля используйте `Password` (ниже), для цвета — `ColorPicker`.

### Textarea

```php
Textarea::make('description')->rows(6),
```

### Number

```php
Number::make('price')->min(0)->max(99999)->step(0.01),
Number::make('quantity')->integer(),
Number::make('quantity')->min(0)->clampOnBlur(false), // передать отрицательное значение серверной валидации
Number::make('price')->step(0.1)->precision(1),
```

`visibleWhen()` ищет поле только в текущем контексте. Для полей внутри
`Repeater`, `Builder` или `Group`, которым нужно реагировать на поле внешней
формы, используйте `visibleWhenParent()`. Поле ищется от ближайшей внешней формы
наружу, отвечает первая форма, в которой оно есть (внутреннее поле с тем же именем
закрывает внешнее). Несколько условий складываются по И, список означает «любое из»,
а поле, которого нет ни в одной внешней форме, скрывает это. Значения скрытых полей
не очищаются.

По умолчанию `Number` при потере фокуса возвращает введённое значение в `min` и
`max`. `clampOnBlur(false)` оставляет введённое число, чтобы ответила серверная
валидация; кнопки увеличения и уменьшения и клавиши со стрелками всё равно
ограничены `min` и `max`. `precision(n)` округляет до `n` знаков.

### Slug

URL-slug, производный от другого поля формы:

```php
Slug::make('slug')->from('title')->separator('-'),
```

`from()` указывает поле-источник. SPA заполняет slug по мере изменения
источника, пока его не отредактировали вручную; если очистить поле, slug снова
следует за источником. Сохранённый slug, который уже не совпадает с
источником, не трогается. С `reactive(false)` заполняется только пустой slug:
у новой записи он следует за источником до ручной правки, у сохранённой —
никогда не переписывается.

Преобразование — `Slug::generate($title, $separator)`, а SPA выполняет его
порт по той же таблице транслитерации, поэтому предложенный slug совпадает с
серверным: кириллица (русский, украинский, белорусский, сербский, казахский),
греческий и латиница с диакритикой транслитерируются
(`Щука и ёж` → `shchuka-i-yozh`), пробелы, тире и `_` становятся
разделителем, `@` — словом `at`, прочие символы отбрасываются. Где формы нет —
импорт, сидер, хук сохранения — вызывайте `Slug::generate()` на сервере.

### Code

Редактор кода с подсветкой синтаксиса:

```php
Code::make('snippet')->language('javascript')->lineNumbers()->height(400),
```

`theme()` принимается, но игнорируется: редактор следует теме панели.

### Markdown

Markdown-редактор с живым предпросмотром:

```php
Markdown::make('content')->height('300px'),
Markdown::make('notes')->preview(false)->toolbar(false),
```

Предпросмотр рисует и диаграммы из блоков ```` ```mermaid ```` (см. [Markdown-раскладку](layouts-reference.md#markdown)); ссылки в нём открываются в новой вкладке, чтобы не уйти с формы.

### Wysiwyg

Редактор по умолчанию — `@dskripchenko/wysiwyg` (без зависимостей).

```php
Wysiwyg::make('body'),
Wysiwyg::make('summary')->preset('minimal'),     // 'minimal' | 'default' | 'full'
Wysiwyg::make('page')->preset('full')->uploadImages(),
```

HTML по умолчанию санитизируется при сохранении; `->sanitize(false)` отключает
это для контента, которому вы доверяете.

В редакторе блок кода ` ```mermaid ` показывается диаграммой, а
` ```openapi ` — API-виджетом, который редактируется на месте: предпросмотр,
исходник на YAML или JSON и конструктор запроса (метод, URL, параметры,
аутентификация, тело, ответы). Вставляет их слэш-меню: «Диаграмма»
(`/diagram`) и «API-запрос» (`/api`). В сохранённом HTML остаётся блок кода,
поэтому тот же контент так же отрисуется в Markdown-раскладке или везде, где
работает `renderBlocks` из @dskripchenko/openapi.

Все языки блоков, которые рисует панель (см. [Markdown](layouts-reference.md#markdown)),
так же показываются и в редакторе. Блок ` ```kanban ` или ` ```calendar `
правится прямо в нём — карточки перетаскиваются, события двигаются, работает
конструктор события, — а разметка блока обновляется. В слэш-меню есть ещё
«Процесс» (`/flow`), «Канбан» (`/kanban`), «Календарь» (`/calendar`),
«AsyncAPI» (`/asyncapi`), «Видео» (`/video`) и «Аудио» (`/audio`) — каждый с
примером для начала. Санитайзер сохраняет класс `language-…` у блока кода (и
`text-align` у ячейки таблицы), поэтому блок рисуется и после сохранения.

Кнопка полноэкранного режима на панели разворачивает редактор на всё окно; Escape возвращает обратно.

Адаптеры Quill и TinyMCE входят в npm-пакет как subpath-экспорты; сам редактор
хост ставит сам (`quill` + `@vueup/vue-quill` или `tinymce` +
`@tinymce/tinymce-vue`) и регистрирует компонент под типом `wysiwyg`:

```ts
import { registerField } from '@dskripchenko/laravel-admin'
import { QuillField } from '@dskripchenko/laravel-admin/quill'
// или: import { TinymceField } from '@dskripchenko/laravel-admin/tinymce'

registerField('wysiwyg', QuillField)
```

#### Движки: Quill и TinyMCE в готовой сборке

`->driver()` переключает поле на другой редактор — в том числе в готовой
сборке (`public/`, без своей сборки фронтенда у хоста). Это нужно, когда
HTML поля исторически писал Quill или TinyMCE (например, Orchid) и должен
сохраняться тем же редактором.

```php
// Quill 2 — HTML как в Orchid: innerHTML корня редактора.
Wysiwyg::make('answer')->driver('quill'),
Wysiwyg::make('answer')->driver('quill', [
    'toolbar' => ['text', 'header', 'list'],   // группы Orchid или тулбар Quill
    'modules' => ['clipboard' => ['matchVisual' => false]],
    'formats' => ['bold', 'italic', 'link', 'list', 'header'],
    'output'  => 'html',                       // 'html' | 'delta' (JSON)
]),
Wysiwyg::make('note')->output('delta'),          // то же, что driver('quill', ['output' => 'delta'])

// TinyMCE — самохостинг, без облака и API-ключа.
Wysiwyg::make('text')->driver('tinymce', [
    'script'  => '/js/platform/tinymce/tinymce/tinymce.min.js',
    'height'  => 400,
    'plugins' => 'lists link code',
    'toolbar' => 'bold italic underline strikethrough | numlist bullist | link | code',
    'init'    => ['toolbar_mode' => 'wrap'],   // любые другие опции TinyMCE
]),
Wysiwyg::make('text')->driver('default'),        // вернуть редактор по умолчанию
```

- Оба движка — ленивые чанки: страница без такого поля их не загружает,
  основной бандл не растёт.
- **Quill** (BSD-3-Clause, 2.0.3 — та же версия, что в Orchid 14) входит в
  сборку вместе с темой snow. Значение загружается как в Orchid
  (`root.innerHTML`), без события изменения: пока пользователь не правит
  поле, оно не меняется. Без `toolbar` — тулбар Orchid по умолчанию (те же
  кнопки и палитра цветов). Разметку, для которой у Quill 2 нет блота
  (`<ul>`/`<pre class="ql-syntax">` из Quill 1, `<div>`), поле читает через
  буфер обмена Quill, а не теряет вместе с текстом.
- **TinyMCE** в сборку не входит: версии 7+ распространяются под
  GPL-2.0-or-later, пакет — MIT. Хост отдаёт свою копию (`tinymce.min.js` и
  рядом skins, icons, models, themes, plugins) и указывает адрес скрипта в
  поле или один раз в `config/admin.php` →
  `wysiwyg.tinymce.script` (`ADMIN_TINYMCE_SCRIPT`). Поле запускает её с
  `license_key: 'gpl'` и `base_url` = папка скрипта; значение — `getContent()`.
  Без скрипта поле показывает HTML в обычном textarea, ничего не переписывая.
- Санитайзер для такого поля расширяет белый список под разметку движка
  (`data-list` и классы `ql-*` у Quill, inline-стили у TinyMCE); вывод
  `delta` не санитизируется. `->sanitize(false)` — для доверенного HTML,
  который должен остаться байт в байт (например, видео-iframe Quill).
- `->sanitizerAllow(['a' => ['style'], 'figure' => []])` расширяет белый
  список санитайзера для одного поля: атрибуты добавляются к уже разрешённым,
  новый тег становится разрешённым. Обработчики `on*`, `srcdoc` и теги,
  которые санитайзер вырезает целиком (`script`, `style`, `iframe`, `object`,
  `form` и т. п.), не разрешаются — вызов бросает `InvalidArgumentException`;
  адреса с `javascript:` по-прежнему вырезаются.

В своей сборке хост регистрирует нужные движки сам:

```ts
import { registerWysiwygDriver } from '@dskripchenko/laravel-admin'
import 'quill/dist/quill.snow.css'

registerWysiwygDriver('quill', () => import('@dskripchenko/laravel-admin/quill').then(m => m.QuillDriver))
registerWysiwygDriver('tinymce', () => import('@dskripchenko/laravel-admin/tinymce').then(m => m.TinymceDriver))
```

## Выбор

### Select

```php
Select::make('status')->options([
    'draft' => 'Черновик',
    'published' => 'Опубликовано',
])->required(),
```

Варианты можно взять и из enum или модели:

```php
Select::make('status')->fromEnum(ArticleStatus::class),
Select::make('category_id')->fromModel(Category::class, 'id', 'title'),
Select::make('country')->options([...])->searchable()->clearable(),
```

### Combobox

Select, который принимает и значение вне списка: варианты — подсказки, а не
ограничение. Где набор действительно закрыт, используйте `Select`.

```php
Combobox::make('model')
    ->options(['claude-opus-5' => 'Claude Opus 5', 'claude-sonnet-5' => 'Claude Sonnet 5'])
    ->clearable(),
```

`creatable()` включён по умолчанию; `->creatable(false)` ограничивает выбор
списком.

### Radio

```php
Radio::make('plan')->options([...])->inline(),
```

### Checkbox / Switch

```php
Checkbox::make('agree')->title('Я согласен'),
Switcher::make('is_active')->title('Активен'),
Switcher::make('published')->title('Статус')->labels('Опубликовано', 'Черновик'),
```

`Switcher` — переключатель. С `labels($on, $off)` подпись рядом с ним
меняется вместе с состоянием, а заголовок поля стоит над ним.

## Дата и время

```php
DatePicker::make('start_date'),
DatePicker::make('birthday')->min('1900-01-01')->max(now()),
DatePicker::make('publish_at')->withTime(),
DateRange::make('period')->presets(['today', 'last_7_days']),
TimePicker::make('start_time')->step(15),
```

`withTime()` добавляет рядом с датой выбор времени и переключает формат
хранения на `Y-m-d H:i:s`. Другой `format()` задаёт запись значения:
`Y-m-d H:i` — без секунд, `Y-m-d\TH:i:s` — через `T`. Время, выбранное раньше
даты, сохраняется до выбора даты; если время не выбрано, это полночь. `DateRange` хранит
`{from: 'YYYY-MM-DD', to: 'YYYY-MM-DD'}`.

Дата в `DatePicker` — текстовое поле с кнопкой календаря: дату можно набрать
или вставить (`ДД.ММ.ГГГГ`, `ДД/ММ/ГГГГ`, `ГГГГ-ММ-ДД`, восемь цифр подряд),
а можно выбрать. Текст, который не является датой, не превращается в пустое
значение: поле сразу помечается ошибкой, а сервер отклонит значение, как любую
неверную дату.

## Числовые

```php
Slider::make('volume')->min(0)->max(100)->step(5)->marks([0 => 'Выкл', 100 => 'Макс']),
Rating::make('quality')->count(5)->half(),
```

## Файлы

```php
FileUpload::make('contract')
    ->maxSize(5 * 1024)        // КБ
    ->accept(['application/pdf', '.docx']),

FileUpload::make('avatar')->image(),   // только изображения, с превью

ImageCropper::make('hero')
    ->aspectRatio(16 / 9)
    ->minCrop(800, 450)
    ->outputSize(1600, 900)
    ->quality(0.85),
```

SPA сначала загружает файл через эндпоинт панели `uploads` и кладёт в
состояние формы `{disk, path, url, name, size, mime}`. Диск и каталог берутся
из `config('admin.uploads.disk')` и `config('admin.uploads.directory')`. Один
файл на поле: `multiple()` и `maxFiles()` влияют на правила валидации, но
загрузчик SPA работает с одним файлом.

Под аудио- или видеофайлом появляется плеер UI-кита, под изображением — картинка; страница просмотра показывает поле так же, со ссылкой на файл. Видео с локального диска отдаётся с поддержкой Range, поэтому перематывается и играет и в Safari.

## Связи

### RelationSelect

```php
RelationSelect::make('author_id')
    ->relation(User::class, 'name')   // модель, колонка подписи, колонка значения = 'id'
    ->preload(['team']),
```

Варианты загружаются из связанной модели при сериализации формы (до 100 строк;
`->eager(500)` поднимает лимит), поэтому поле подходит для справочников. Для
больших таблиц используйте `ResourcePicker`.

### RelationTable

Таблица связанных записей на форме редактирования, только для чтения —
HasMany или BelongsToMany. Строки берутся из значения поля, поэтому связь
нужно загрузить вместе с записью:

```php
RelationTable::make('items')
    ->relation('items')
    ->columns([
        TableColumn::make('name')->label('Название'),
        TableColumn::make('price')->asMoney('USD'),
    ]),
```

Колонки — это `TableColumn` с теми же пресетами, что и в списке ресурса.

### ResourcePicker

Записи другого зарегистрированного ресурса, выбираемые в диалоге. В отличие от
`RelationSelect`, который читает модель в select, пикер работает через целевой
**ресурс**: диалог показывает то же, что его список, — с его поиском,
фильтрами и пагинацией, и только пользователям с правом `admin.{slug}.view`
целевого ресурса.

```php
ResourcePicker::make('cover_id')
    ->resource(MediaResource::class),       // или slug: 'media-library'

ResourcePicker::make('related_ids')
    ->resource('products')
    ->multiple()                            // упорядоченный список ключей
    ->maxItems(5)
    ->filters(['status' => 'active'])       // фиксированные, скрыты из тулбара
    ->perPage(24)
    ->layout('list')                        // 'grid' | 'list'; по умолчанию grid, если у записей есть превью
    ->dialogSize('xl'),                     // 'lg' | 'xl' | 'full'
```

Значение — ключ записи, а с `multiple()` — список ключей в том порядке, в
каком их расставил пользователь; колонку множественного пикера кастуйте к
`array`. При сохранении каждый ключ должен указывать на запись из
`indexQuery()` целевого ресурса — ограничив список, вы ограничиваете и то, что
можно привязать.

Каждую запись диалог рисует по `Resource::pickerItem()`: заголовок — из
`recordTitle()`, подзаголовок — из `recordSubtitle()`, картинка превью — из
`pickerPreview()`. Переопределите их в целевом ресурсе:

```php
public function pickerPreview(Model $row): ?string
{
    return $row->avatar_url;
}
```

`uploadTo()` добавляет в диалог кнопку загрузки. Файл отправляется как
multipart на путь в API панели; ответ — новая запись (или объект, где она лежит
под `responseKey`), и она сразу выбирается:

```php
ResourcePicker::make('document_id')
    ->resource('documents')
    ->uploadTo('/documents/files/upload', permission: 'admin.documents.create',
        fileField: 'file', responseKey: 'document', data: ['folder' => 'contracts'],
        accept: 'application/pdf'),
```

Кнопку видят пользователи с правом `permission` — по умолчанию это право
`create` целевого ресурса. На странице просмотра поле показывает выбранные
записи с превью, каждая ведёт на страницу просмотра в целевом ресурсе.

### MorphSwitcher

Для полиморфных связей:

```php
MorphSwitcher::make('subject')
    ->morph('article', Article::class, 'title')
    ->morph('product', Product::class),          // колонка подписи по умолчанию — 'name'

// или несколько сразу, alias => model:
MorphSwitcher::make('subject')->morphMany([
    'article' => Article::class,
    'product' => Product::class,
]),
```

Состояние — `{type, id}`. Записи каждого типа (до 100) загружаются в форму как
варианты выбора.

## Составные

### Repeater

Список подформ переменной длины:

```php
Repeater::make('tags')
    ->fields([
        Input::make('name')->required(),
        Input::make('color'),
    ])
    ->minItems(0)->maxItems(10)
    ->defaultItem(['color' => '#888888']),
```

`addable()`, `removable()` и `reorderable()` включают и выключают кнопки.

### Group

Вложенные поля, которые хранятся в состоянии одним объектом —
`contact.email`, `contact.phone` — и валидируются как массив:

```php
Group::make('contact')
    ->title('Контакты')
    ->fields([
        Input::make('email'),
        Input::make('phone'),
    ])
    ->layout('columns')        // 'rows' (по умолчанию) | 'columns' | 'inline'
    ->collapsed(),
```

Для чисто визуальной группировки используйте layout, например
`Layout::block()`, — см. [каталог layout'ов](layouts-reference.md).

### KeyValue

Произвольные пары ключ/значение:

```php
KeyValue::make('headers')
    ->keyLabel('Заголовок')
    ->valueLabel('Значение')
    ->allowedKeys(['Accept', 'Authorization']),  // необязательно
```

### TagsInput

```php
TagsInput::make('tags')
    ->suggestions(['php', 'vue', 'laravel'])
    ->maxItems(8),
```

Подсказки ввод не ограничивают: добавить можно любую строку.

## Деревья и иерархии

### TreeSelect

```php
TreeSelect::make('category_id')
    ->tree([
        ['value' => 1, 'label' => 'Электроника', 'children' => [
            ['value' => 2, 'label' => 'Телефоны'],
        ]],
    ])
    ->multiple(),

// или из модели со ссылкой на родителя:
TreeSelect::make('category_id')
    ->fromModel(Category::class, 'parent_id', 'id', 'name')
    ->selectableParents(false),   // только листья
```

### Cascader

Каскадные выпадающие списки для вложенных вариантов:

```php
Cascader::make('location')
    ->options([
        ['value' => 'us', 'label' => 'USA', 'children' => [...]],
    ]),
```

## Специальные

### TranslatableInput

Вкладка на каждую локаль; состояние — `{en: '...', ru: '...'}`:

```php
TranslatableInput::make('title')->locales(['en', 'ru', 'de']),
TranslatableInput::make('body')->multiline()->locales(['en', 'ru']),
TranslatableInput::make('name')->requireAllLocales(),
```

Без `locales()` список берётся из `config('admin.ui.available_locales')`.
См. [i18n](concepts/i18n.md).

### Builder

Список блоков в духе page-builder'а (для CMS). Каждый тип блока объявляется со
своими полями; состояние — список `{type, data}`:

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

Только отображение — не редактируется и не отправляется. Показывает значение
состояния под своим именем или фиксированный `->value()`:

```php
Label::make('id')->title('ID записи'),
Label::make('note')->value('Изменения вступят в силу после перезапуска.'),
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

`confirmed()` добавляет правило `confirmed`, поэтому в форме нужно и поле
`password_confirmation`.

### Generated

Случайная строка, которая генерируется в браузере при открытии формы создания,
— токены, секретные ключи — с кнопкой «Сгенерировать»:

```php
Generated::make('api_key')->length(40)->charset('abcdef0123456789'),
```

### Flow

Визуальный редактор процессов и машин состояний — FlowEditor из
[@dskripchenko/flow](https://github.com/dskripchenko/flow): палитра типов
узлов, соединение перетаскиванием, отмена и повтор, выравнивание и
автораскладка, панель свойств, список проблем, редактирование подпроцессов на
месте, экспорт в JSON и импорт JSON/Mermaid. Значение — модель в виде
JSON-объекта: храните её в JSON-колонке с приведением `array`; она
отправляется вместе с формой, как любое другое поле. Пакет загружается, только
когда в форме есть это поле.

```php
Flow::make('workflow')
    ->palette(['start', 'state', 'task', 'decision', 'end', 'note'])
    ->locked(['start'])
    ->height(560)
    ->required(),
```

| Метод | Эффект |
|---|---|
| `palette(array $types)` | Типы узлов в панели элементов, по порядку; по умолчанию все. Сервер тогда принимает только эти типы (и заблокированные) |
| `locked(array $types)` | Типы узлов, которые редактор не даёт менять и удалять |
| `readonly()` | Только просмотр |
| `height(int\|string)` | Высота редактора; по умолчанию 520px |
| `direction('LR'\|'TB'\|'auto')`, `edgeStyle('orthogonal'\|'smooth')` | Как в [`Layout::flow()`](layouts-reference.md#flow-процесс-с-живым-мониторингом) |
| `minimap(bool)`, `snapGrid(int)` | Миникарта (по умолчанию выключена) и сетка привязки узлов (`0` выключает привязку) |
| `mermaidImport(bool)` | «Импорт Mermaid» в меню JSON/Mermaid; по умолчанию включён |
| `exportName(string)` | Имя файла экспорта JSON; по умолчанию `{name}.json` |

`ValidationRulesExporter` добавляет `array` и правило `FlowModel`: форма
модели (узлы, переходы и группы с уникальными id, переходы между
существующими узлами, встроенные подпроцессы проверяются так же) и, если задана
палитра, типы узлов. Для собственного валидатора: `'workflow' => ['required',
Flow::rule()]`. Предупреждения редактора — недостижимые шаги, тупики — не
проваливают валидацию. Заблокированные типы соблюдает только редактор;
проверьте их на сервере, если это важно.

На странице просмотра поле показывается только для чтения через `FlowEntry`.

### Bpmn и Dmn

Редакторы процессов BPMN 2.0 и моделей решений DMN — `BpmnEditor` и
`DmnEditor` из [@dskripchenko/bpmn](https://github.com/dskripchenko/bpmn):
палитра, выделение, перемещение и изменение размера, соединение, контекстная
панель, ввод имён на месте, панель свойств (BPMN), таблицы решений и
литеральные выражения в один щелчок (DMN), отмена, панорамирование и
масштаб. Значение — XML файла: тот же файл, который читают и пишут Camunda
Modeler, bpmn.io и другие редакторы, их расширения сохраняются. Храните его в
текстовой колонке (`MEDIUMTEXT` или больше для крупных моделей); он
отправляется вместе с формой, как любое другое поле. Пакет загружается, только
когда в форме есть это поле, а редактор говорит на языке панели (английский
или русский).

```php
use Dskripchenko\LaravelAdmin\Field\Bpmn;
use Dskripchenko\LaravelAdmin\Field\Dmn;

Bpmn::make('process_xml')
    ->title('Процесс')
    ->height(640)
    ->properties()
    ->required(),

Dmn::make('rules_xml')
    ->title('Правила скидок')
    ->decision('Decision_discount')
    ->maxSize(512 * 1024),
```

| Метод | Поля | Эффект |
|---|---|---|
| `height(int\|string)` | `Bpmn`, `Dmn` | Высота редактора; по умолчанию 560px |
| `maxSize(int $bytes)` | `Bpmn`, `Dmn` | Наибольший файл, который принимает сервер; по умолчанию 2 МБ. Не превышайте вместимость колонки |
| `readonly()`, `disabled()` | `Bpmn`, `Dmn` | Редактор становится просмотрщиком |
| `properties(bool)` | `Bpmn` | Панель свойств открыта с самого начала |
| `diagram(string\|int)` | `Bpmn` | Какую диаграмму файла с несколькими показывать: id или номер; по умолчанию первую |
| `decision(string $id)` | `Dmn` | Открывает логику этого решения вместо диаграммы |

`ValidationRulesExporter` добавляет `string` и правило `BpmnModel` /
`DmnModel`. Пустое значение проходит (обязательность задаёт `required()`);
любое другое должно быть:

- не больше предела — он проверяется до разбора XML;
- XML без DOCTYPE, разобранным с выключенной сетью и без подстановки
  сущностей — так что ни внешние сущности, ни раздувание сущностей
  использовать нельзя; ошибка разбора становится сообщением валидации;
- документом, корень которого — `definitions` в пространстве имён модели
  BPMN (`http://www.omg.org/spec/BPMN/20100524/MODEL`) или в пространстве
  имён модели DMN (DMN 1.1–1.5 — те, что читает `@dskripchenko/bpmn`).

Правило проверяет, что редактор сможет открыть файл, а не сам процесс:
шлюзы без исходящих потоков, решения без правил и тому подобное проходят.
Для собственного валидатора: `'process_xml' => ['required', Bpmn::rule()]`,
`Dmn::rule(maxBytes: 1024 * 1024)`.

На странице просмотра поля показываются только для чтения через `BpmnEntry` и
`DmnEntry` (просмотрщики [раскладок BPMN и DMN](layouts-reference.md#документы-диаграммы-bpmn-dmn-drawio-asyncapi)).

### Kanban и Calendar

Канбан-доска и календарь событий, записанные разметкой, — той же, что в
[`Layout::kanban()` / `Layout::calendar()`](layouts-reference.md#kanban-и-calendar)
и в блоках ` ```kanban ` / ` ```calendar `, — редактируются в форме
компонентами UI-кита `UidKanban` и `UidEventCalendar`. Карточки переносятся
между колонками, добавляются и меняются; события перетаскиваются, растягиваются,
добавляются и меняются; разметку можно править на вкладке исходника. Каждое
изменение записывается в значение формы и сохраняется вместе с ней. Значение —
разметка, строка в текстовой колонке.

```php
use Dskripchenko\LaravelAdmin\Field\Calendar;
use Dskripchenko\LaravelAdmin\Field\Kanban;

Kanban::make('board')
    ->title('Доска')
    ->height(480),

Calendar::make('schedule')
    ->initialView('week')
    ->date('2026-11-02')
    ->views(['week', 'month', 'agenda']),
```

| Метод | Поля | Эффект |
|---|---|---|
| `height(int\|string)` | `Kanban`, `Calendar` | Высота рамки, содержимое в ней прокручивается; без неё рамка растёт вместе с содержимым |
| `maxLength(int $characters)` | `Kanban`, `Calendar` | Самая длинная разметка, которую принимает сервер; по умолчанию 65 535 (вместимость колонки `TEXT`) |
| `readonly()`, `disabled()` | `Kanban`, `Calendar` | Только чтение |
| `initialView(string $view)` | `Calendar` | Вид при открытии: `day`, `week`, `month`, `year` или `agenda`; иначе `view:` из разметки, иначе месяц |
| `date(string $date)` | `Calendar` | Дата при открытии, `YYYY-MM-DD`; иначе `date:` из разметки, иначе сегодня |
| `views(array $views)` | `Calendar` | Предлагаемые виды, в этом порядке |

Кнопки замка в поле нет: доску или календарь делает доступными только для
чтения собственный `readonly()` или `disabled()` поля. Параметры календаря
проверяются так же, как у раскладки: неизвестный вид, дата не в формате
`YYYY-MM-DD` или пустой список видов бросают `InvalidArgumentException`.

`ValidationRulesExporter` добавляет `string` и `max:` с пределом длины. На
странице просмотра поля показываются только для чтения через `KanbanEntry` и
`CalendarEntry`.

### MarkdownEditor

Markdown-редактор, который правит текст как текстовый процессор, —
[@dskripchenko/markdown-editor](https://github.com/dskripchenko/markdown-editor):
визуальный режим (WYSIWYG-движок панели с панелью инструментов, слэш-меню и
сочетаниями клавиш), исходник Markdown и оба рядом. Значение — строка
Markdown; если ничего не менялось, она сохраняется как была написана. В
отличие от [`Markdown`](#markdown) (текстовое поле с предпросмотром),
пользователю не нужно знать синтаксис.

Языки блоков панели рисуются прямо в редакторе — ` ```mermaid ` и другие
нотации диаграмм, ` ```bpmn `, ` ```openapi `, ` ```kanban `, ` ```calendar `
и всё, что зарегистрировало приложение (см.
[Markdown](layouts-reference.md#markdown)). Редактор говорит на языке панели
(английский или русский); пакет загружается, только когда в форме есть это
поле.

```php
use Dskripchenko\LaravelAdmin\Field\MarkdownEditor;

MarkdownEditor::make('body')
    ->modes(['visual', 'source'])
    ->placeholder('Пишите…')
    ->minHeight(320)
    ->maxHeight('70vh'),
```

| Метод | Эффект |
|---|---|
| `modes(array $modes)` | Предлагаемые режимы, в этом порядке, — `visual`, `source`, `split`; первый показывается при открытии. По умолчанию все три |
| `placeholder(string)` | Текст в пустом редакторе |
| `minHeight(int\|string)`, `maxHeight(int\|string)` | Высота области правки: по умолчанию не меньше 240px; выше максимума она прокручивается |
| `readonly()`, `disabled()` | Только просмотр |

Неизвестный режим или пустой список бросают `InvalidArgumentException`.
`ValidationRulesExporter` добавляет `string`. На странице просмотра значение
показывается как отрисованный Markdown (`MarkdownEntry`), вместе с языками
блоков.

### Sheet

Электронная таблица — `SheetEditor` из
[@dskripchenko/sheet](https://github.com/dskripchenko/sheet): формулы,
числовые форматы, условное форматирование, проверка данных, диаграммы,
закреплённые области, объединённые ячейки, фильтры, открытие и сохранение
файлов `.xlsx` и CSV с панели инструментов. Значение — книга в JSON, тот же
документ, что пишет `Session::toJSON()` пакета. Хранить его можно в колонке
`JSON` или в `TEXT` / `MEDIUMTEXT` (для больших книг нужен второй). Поле
отправляет JSON-строку; если запись уже хранит объект (каст `array` у записи,
где значение есть), оно вернёт объект — такой колонке нужна книга по
умолчанию, либо возьмите обычную текстовую колонку. Пакет загружается, только
когда на форме есть это поле.

```php
use Dskripchenko\LaravelAdmin\Field\Sheet;

Sheet::make('budget')
    ->title('Бюджет')
    ->height(560)
    ->currency('₽')
    ->fileName('budget-2026')
    ->maxSize(1024 * 1024),
```

| Метод | Действие |
|---|---|
| `height(int\|string)` | Высота редактора; по умолчанию 480px |
| `toolbar(bool)`, `formulaBar(bool)`, `tabs(bool)`, `statusBar(bool)` | Показать или скрыть часть интерфейса; по умолчанию всё включено |
| `currency(string)` | Символ, который пишет кнопка валюты на панели |
| `fileName(string)` | Имя без расширения для файлов, которые сохраняет редактор |
| `maxSize(int $bytes)` | Самая большая книга, которую примет сервер, в байтах JSON; по умолчанию 5 МБ. Держите в пределах колонки |
| `readonly()`, `disabled()` | Редактор становится просмотрщиком |

`ValidationRulesExporter` добавляет правило `SheetWorkbook`: JSON-объект (или
уже разобранный массив) с `"version": 1` и от 1 до 256 листов с неповторяющимися
именами, в пределах лимита размера. Проверяется только форма: что неверно внутри
ячейки, диаграммы или стиля, отвергнет собственный разбор редактора при
открытии книги. Для своего валидатора: `'budget' => ['required', Sheet::rule()]`
или `Sheet::rule(maxBytes: 512 * 1024)`.

На странице просмотра поле показывает `SheetEntry` только для чтения (таблица
с форматами и диаграммами, вкладки листов).

## См. также

- [Resources](concepts/resources.md)
- [Каталог layout'ов](layouts-reference.md)
- [Frontend-расширение](frontend-extension.md) — регистрация своего поля
