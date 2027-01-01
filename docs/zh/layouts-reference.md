---
title: 布局参考
audience: developer
status: stable
locale: zh
translated_from: en/layouts-reference.md
translated_at: 2026-10-02
---

# 布局参考

布局是可渲染的容器，用于承载字段和其他布局。它们可以任意深度地嵌套组合。

## 速查表

| 类 | 工厂方法 | 用途 |
|---|---|---|
| `Rows` | `Layout::rows([...])` | 垂直堆叠 |
| `Columns` | `Layout::columns([...])` | 等宽列 |
| `Block` | `Layout::block($title, [...])` | 带标题的分区 |
| `Tabs` | `Layout::tabs(['Label' => [...], ...])` | 选项卡分区 |
| `Wizard` + `Step` | `Layout::wizard([Layout::step(...), ...])` | 多步骤表单 |
| `Modal` | `Layout::modal($title, [...])` | 在模态对话框中显示 |
| `Drawer` | `Layout::drawer($title, [...])` | 滑入式侧边面板 |
| `Wrapper` | `Layout::wrapper([...])` | 普通 `<div>` 分组 |
| `Accordion` | `Layout::accordion(['Section' => [...]])` | 可折叠分区 |
| `Infolist` | `Layout::infolist([...])` | 只读的键/值展示 |
| `Dashboard` | `Layout::dashboard([...])` | 12 列网格（由 `DashboardScreen` 使用） |
| `View` | `Layout::view('component-name', $props)` | 自定义 Vue 组件 |
| `Markdown` | `Layout::markdown($text)` | 渲染后的 markdown：带锚点的标题、目录、高亮代码、表格、提示框 |
| `Code` | `Layout::code($code, 'php')` | 高亮且可复制的代码块 |
| `Flow` | `Layout::flow('process')` | 带实时监控、开关和子流程下钻的流程或状态机 |
| `Diagram` | `Layout::diagram('schema')` | 由文本绘制的图表：Mermaid、PlantUML、DOT、D2、DBML、Structurizr、Wardley 地图 |
| `Bpmn` / `Dmn` | `Layout::bpmn('process_xml')` | BPMN 流程模型或 DMN 决策模型，只读，支持平移、缩放和元素高亮 |
| `Drawio` | `Layout::drawio('network')` | 以 SVG 绘制的 draw.io（diagrams.net）文件 |
| `AsyncApi` | `Layout::asyncapi('spec')` | AsyncAPI 参考：服务器、通道、操作、消息 |
| `Kanban` | `Layout::kanban('board')` | 用标记写成的看板，可通过 Screen 方法编辑 |
| `Calendar` | `Layout::calendar('schedule')` | 用标记写成、支持重复的事件日历，可通过 Screen 方法编辑 |
| `BlockTree` | `Layout::blockTree('content')` | 页面构建器：带实时预览的块树，草稿与发布通过屏幕方法完成 |
| `Board` | `Layout::board()->endpoint('/boards/42')` | 多人同时编辑的协作白板；存储由 `laravel-admin-board` 提供 |
| `Video` | `Layout::video('/media/intro.mp4')` | 视频播放器：清晰度、HLS、字幕、章节、缩略图 |
| `Audio` | `Layout::audio([...])` | 音频播放器：单曲或播放列表、波形、迷你样式 |
| `AuditTrail` | `AuditTrail::for(User::class)` | 所显示记录的审计时间线 |
| `Listener` | `Layout::listener([...])->listen([...])` | 表单中的一部分，当被监听的字段变化时由服务器重新渲染 |
| `ResourceTable` | `ResourceTable::for(ItemResource::class)` | 属于当前编辑记录的另一个 Resource 的记录表格 |
| `ResourceIndex` | `Layout::resourceIndex(OrderResource::class)` | 在 Screen 上嵌入资源的实时列表页（表格、树、看板或日历） |

## 示例

### Rows

```php
Rows::make([
    Input::make('title'),
    Textarea::make('body'),
    Select::make('status')->options([...]),
]),
```

### Columns

```php
Columns::make([
    Input::make('first_name'),
    Input::make('last_name'),
])->ratios([1, 1]),
```

使用 `->ratios([2, 1])` 获得不等宽的列。

### Block（带标题的分区）

```php
Block::make('个人资料', [
    Input::make('name'),
    Input::make('email'),
])->description('个人数据'),
```

### Tabs

```php
Tabs::make([
    '常规' => [
        Input::make('title'),
        Textarea::make('description'),
    ],
    'SEO' => [
        Input::make('meta_title'),
        Textarea::make('meta_description'),
    ],
    '翻译' => [
        TranslatableInput::make('title'),
    ],
]),
```

当前激活的选项卡状态仅保存在页面本地；切换选项卡不会丢失表单 state（状态）。

### Wizard（多步骤表单）

```php
Layout::wizard([
    Layout::step('账户', [
        Input::make('email')->required(),
        Input::make('password')->type('password')->required(),
    ]),
    Layout::step('个人资料', [
        Input::make('name'),
        DatePicker::make('birthday'),
    ]),
    Layout::step('完成', [
        Layout::view('summary-step', ['fields' => [...]]),
    ]),
]),
```

前端会渲染一个带有“上一步/下一步”按钮的 `UidStepper` 头部。向前推进受校验约束：该步骤的字段会按照其自身规则（`required`、`email`、`numeric`、`integer`、`min`、`max`、`in`；其他规则交由服务器处理）以及该步骤的 `->rules([...])` 进行检查。

```php
Layout::wizard([...])
    ->submit('finish')          // 最后一步的按钮调用该 Screen 方法
    ->freeForm()                // 步骤可以按任意顺序访问
    ->persistKey('onboarding'), // 进度在页面重新加载后保留（localStorage）
```

不使用 `freeForm()` 时，步进器中只有已经完成的步骤可以点击。使用 `persistKey()` 时，当前步骤和已输入的值会保存在浏览器中，直到向导被提交；密码和文件永远不会被保存。

### Modal / Drawer

用于 Action：

```php
ModalAction::make('设置价格')
    ->method('setPrice')
    ->fields([
        Number::make('price')->required(),
    ]),
```

或者作为 Screen 中的布局，由指明其 id 的 Action 打开：

```php
public function layout(): array
{
    return [
        Layout::modal('编辑', [
            Input::make('title'),
        ])
            ->withId('edit-modal')
            ->size('lg')               // sm | md | lg | xl | full
            ->dismissable(false)       // 无关闭叉号、不响应遮罩点击、不响应 Escape
            ->footer([
                Button::make('取消')->withName('cancel'),
                Button::make('保存')->method('save')->primary(),
            ]),
    ];
}

public function commandBar(): array
{
    return [Button::make('编辑')->opens('edit-modal')];
}
```

带有方法的底部 Action 会在方法执行成功后关闭浮层；名为 `close` 或 `cancel` 的 Action 则直接关闭浮层。`Layout::drawer()` 的工作方式相同——包括 `->dismissable()` 和 `->footer([...])`——另外还有 `->position('left'|'right'|'top'|'bottom')` 和 `->size()`（`sm`、`md`、`lg`、`xl` 或一个 CSS 长度值）。

### Wrapper

用于应用 CSS 的普通元素：

```php
Layout::wrapper([
    Input::make('title'),
    Input::make('slug'),
])->className('two-col-grid')->tag('section'),
```

`tag()` 接受 `div`（默认）、`section`、`article`、`aside`、`header`、`footer`、`main`、`nav`、`fieldset` 和 `span`。

### Accordion

```php
Layout::accordion([
    '个人信息' => [Input::make('name')],
    '账单' => [Input::make('card_last4')->readonly()],
])->multi(),
```

`->multi()` 允许同时展开多个分区。各分区初始为折叠状态；`->section('Title', [...], defaultOpen: true)` 可让某个分区初始展开。

### Infolist（只读）

用于 `view` 模式（`ResourceViewPage`、自定义 Screen）：

```php
Layout::infolist([
    TextEntry::make('title'),
    BadgeEntry::make('status')->colors(['published' => 'success', 'draft' => 'default']),
    KeyValueEntry::make('meta'),
])->layout('rows'),  // 或 'columns'、'grid'
```

条目类型：`TextEntry`、`BadgeEntry`、`IconEntry`、`KeyValueEntry`、`ImageEntry`、`RelationEntry`、`RepeatableEntry`、`MapEntry`、`ColorEntry`。

`FlowEntry` 以只读方式显示已保存的流程模型（即 [`Flow` 字段](fields-reference.md#flow)的查看形式）：`FlowEntry::make('workflow')->height(420)`。

`BpmnEntry` 和 `DmnEntry` 使用 [BPMN 与 DMN 布局](#文档图表bpmndmndrawioasyncapi)的查看器以只读方式显示已保存的 BPMN 或 DMN 文件（即 [`Bpmn` 与 `Dmn` 字段](fields-reference.md#bpmn-与-dmn)的查看形式）：`BpmnEntry::make('process_xml')->height(420)->highlight(['Task_approve'])`、`->diagram()`；`DmnEntry::make('rules_xml')->decision('Decision_discount')`。`KanbanEntry` 和 `CalendarEntry` 以只读方式显示已保存的标记，不可编辑也没有锁（即 [`Kanban` 与 `Calendar` 字段](fields-reference.md#kanban-与-calendar)的查看形式）：`KanbanEntry::make('board')->height(420)`、`CalendarEntry::make('schedule')->initialView('agenda')`（还有 `date()` 和 `views()`，检查方式与 [`Layout::calendar()`](#kanban-与-calendar) 相同）。`MarkdownEntry` 将已保存的 Markdown 渲染显示，包括代码块语言（即 `Markdown` 与 [`MarkdownEditor`](fields-reference.md#markdowneditor) 字段的查看形式）：`MarkdownEntry::make('body')`。空值显示为短横线。

`SheetEntry` 使用 [@dskripchenko/sheet](https://github.com/dskripchenko/sheet) 的 `SheetView`
只读显示已保存的工作簿：带格式、合并单元格、条件格式和图表的表格，以及工作表标签
（即 [`Sheet` 字段](fields-reference.md#sheet)的查看形式）：
`SheetEntry::make('budget')->height(420)->tabs(false)->formulaBar(false)`。
值是工作簿的 JSON，字符串或对象均可。空值显示短横线。

`VideoEntry` 和 `AudioEntry` 播放记录中的文件——URL、存储路径（配合 `disk()`）、已上传的文件或列表：`AudioEntry::make('call_recording')->disk('local')`（单行迷你播放器；`->full()->waveform()` 为完整播放器），`VideoEntry::make('clip_path')->disk('public')->posterFrom('cover_path')`。见 [Video 与 Audio](#video-与-audio媒体播放器)。

在自定义 Screen 上，条目读取该 Screen 的 state。

### AuditTrail

```php
AuditTrail::for(\App\Models\User::class)
    ->fromState('user_id')          // 保存 id 的 state 键；默认为 'id'
    ->limit(20)
    ->withPermission('admin.audit'),
```

显示该记录的审计时间线（`GET /audit/timeline`）；当 state 中没有 id 时不显示任何内容。

### Dashboard

```php
Layout::dashboard([
    StatsOverviewWidget::make()->title('文章')->size(3),
    ChartWidget::make()->title('每日')->size(8)->rowSpan(2),
    // ...
]),
```

（由 `DashboardScreen` 使用，但你可以把 Dashboard 布局放入任何 Screen 中。）

### Listener（表单的响应式部分）

Listener 监听表单中的某些字段。当其中一个字段发生变化时，SPA 会等待用户停顿（默认 300 ms），将当前表单 state 提交到服务器，并用服务器针对该 state 渲染出的子元素替换 Listener 的子元素。可选的处理器（handler）还可以返回要合并到表单中的值。

```php
use Dskripchenko\LaravelAdmin\Field\Number;
use Dskripchenko\LaravelAdmin\Field\Select;
use Dskripchenko\LaravelAdmin\Layout\Layout;

public function layout(): array
{
    return [
        Layout::rows([
            Select::make('country_id')->fromModel(Country::class),

            // 以闭包形式提供子元素：基于当前 state 渲染。
            Layout::listener(fn (array $state) => [
                Select::make('city_id')
                    ->title('城市')
                    ->fromModel(City::where('country_id', $state['country_id'] ?? null)),
            ])->listen('country_id'),

            Number::make('price'),
            Number::make('quantity'),

            // 计算值的处理器：Screen 的一个 public 方法。
            Layout::listener([
                Number::make('total')->readonly(),
            ])->listen(['price', 'quantity'])->handler('recalculateTotal'),
        ]),
    ];
}

/** 返回一个补丁：需要修改的表单 state 键。 */
public function recalculateTotal(array $state, Request $request): array
{
    return ['total' => round((float) ($state['price'] ?? 0) * (int) ($state['quantity'] ?? 0), 2)];
}
```

| 方法 | 含义 |
|---|---|
| `Layout::listener(array\|Closure $children)` | 静态子元素，或 `fn (array $state): array` |
| `->listen(string\|array $fields)` | 被监听的字段名 |
| `->handler(string\|Closure $handler)` | Screen/Resource 的一个 public 方法，或一个闭包；以 `(array $state, Request $request)` 调用，返回 state 补丁（`array`、`Repository` 或 `null`） |
| `->debounce(int $ms)` | 发送请求前的静默期，默认 300 |
| `->withId(string $id)` | 显式 id；仅当两个使用闭包处理器的 Listener 监听相同字段时才需要 |

每次变化时的流程：处理器以提交的 state 运行，其补丁合并到该 state 中，然后用结果渲染子元素。响应同时包含补丁和子元素；SPA 将补丁合并到表单中（跳过用户在请求进行期间编辑过的字段），原地替换子元素——位置不变的字段保持焦点——取消过期的请求，并以 toast 提示显示错误（若为 `ValidationException`，则显示在字段下方）。

**在 Resource 表单中**，Listener 放在 `formLayout()` 里，字符串形式的处理器是该 Resource 的一个 public 方法：

```php
public function formLayout(string $context): array
{
    return [
        Select::make('country_id')->fromModel(Country::class),
        Layout::listener(fn (array $state) => [
            Select::make('city_id')->fromModel(City::where('country_id', $state['country_id'] ?? null)),
        ])->listen('country_id'),
        Layout::listener([Number::make('total')->readonly()])
            ->listen(['price', 'quantity'])
            ->handler('recalculateTotal'),
    ];
}

public function recalculateTotal(array $state): array
{
    return ['total' => ($state['price'] ?? 0) * ($state['quantity'] ?? 0)];
}
```

校验和保存仍然读取 `fields()`：由 Listener 渲染的字段也必须在那里声明。manifest（清单）的构建不涉及任何记录，因此闭包起初接收到的是空 state；它应当能够容忍缺失的键。当编辑表单打开时被监听的字段已有值，Listener 会向服务器请求一次，为该记录渲染其子元素（不修改任何值）。

**端点与安全。** Screen 获得 `POST /api/admin/{screen}/listener`，受该 Screen 的 `permission()` 保护；Resource 获得 `POST /api/admin/{resource}/listener`（仅当其表单包含 Listener 时），根据表单的上下文要求 `view` 权限加上 `create` 或 `update` 权限。请求体为 `{listener, state, context?, id?}`，响应为 `{listener, state, layouts}`。请求通过 id 指定 Listener，而不是指定方法：只有在该 Screen 的 `layout()` 或该 Resource 的 `formLayout()` 中由 Listener 声明的处理器才能运行，保留的 Screen 方法（`query`、`layout`……）会被拒绝。

处理 Listener 请求时，Screen 的 `layout()` 会在不调用 `query()` 的情况下被调用，因此 Listener 不应依赖由 `query()` 设置的属性。

### ResourceTable（嵌入的另一个 Resource 的表格）

```php
use Dskripchenko\LaravelAdmin\Layout\ResourceTable;

public function formLayout(string $context): array
{
    if ($context !== 'update') {
        return [];
    }

    return [
        Layout::tabs([
            '常规' => $this->fields(),
            '条目' => [
                ResourceTable::for(DictionaryItemResource::class)
                    ->foreignKey('dictionary_id')   // 子记录中指向父记录的列
                    ->parentField('id')             // 该列所保存的父记录列；默认为 'id'
                    ->hideColumns(['dictionary_id'])
                    ->features(['create' => true, 'delete' => true, 'bulkDelete' => true]),
            ],
        ]),
    ];
}
```

在父记录的编辑页面上，显示属于当前编辑记录的子 Resource 记录。该表格从 manifest 中获取子 Resource 的列（去掉 `hideColumns()` 指定的列），通过 `POST /{child}/search` 并带上 `filters: {foreign_key: parent[parent_field]}` 加载最多 100 行，并在子 Resource 的列为 `editable()` 时支持行内编辑单元格。`features()` 用于开启以下功能，默认全部关闭：

- `create` —— 顶部的草稿行，通过 `POST /{child}/create` 保存，并自动填入外键；
- `delete` —— 每行一个删除按钮（`POST /{child}/delete`）；
- `bulkDelete` —— 行选择与批量删除。

每个请求都会依据子 Resource 自身的权限（`.view`、`.create`、`.update`、`.delete`）进行检查。

外键只能通过子 Resource 在该列上声明的过滤器作用于查询——若没有该过滤器，表格会列出所有父记录的记录。请在子 Resource 中声明一个精确匹配的过滤器：

```php
public function filters(): array
{
    return [
        QueryFilter::for('dictionary_id')
            ->using(fn ($query, $value) => $query->where('dictionary_id', $value)),
    ];
}
```

请将其放在 `formLayout('update')` 中：正在创建的记录还没有键，在保存之前表格会保持为空。

### ResourceIndex（在 Screen 上的资源实时列表）

```php
use Dskripchenko\LaravelAdmin\Layout\Layout;

public function layout(): array
{
    return [
        Layout::markdown('表格展示的内容…'),
        Layout::resourceIndex(OrderResource::class),
    ];
}
```

把资源的列表页本身——搜索、筛选、排序、行操作和批量操作、单元格内编辑、拖拽排序、回收站，或层级资源的树——嵌入到 Screen 中。点击行会像列表页一样打开记录。没有该资源 `view` 权限的用户看不到它。

一个 Screen 上可以放多个列表，也可以放在 `Layout::tabs()` 中：每个列表有自己的状态（搜索、筛选、页码、排序、选择），未打开的标签页在打开前不加载数据。`queryKey('orders')` 为列表的 URL 参数加前缀（`?orders.q=…`）；不设置时沿用原来的普通参数。`rowOpen('drawer', 'lg')` 让行在列表上方的抽屉中打开（查看、表单、操作；‹ › 或 Alt+↑ / Alt+↓ 切换上一条和下一条），`nextAfterAction()` 在保存或执行操作后直接跳到下一条。`Resource::rowOpen()` 为资源本身设置该模式。标签页：`persistInQuery('tab')` 把当前标签保存在 URL 中，`keys([...])` 为标签命名，`vertical()` 把标签竖排在左侧。详见英文或俄文文档。

`initialView('kanban')`（或 `'calendar'`、`'list'`）让它以资源的该视图打开——参见[看板视图与日历视图](concepts/resources.md#看板视图与日历视图)；视图切换器仍提供其他视图，URL 中的 `?view=` 优先。（自然的名字本应是 `view()`，但 `Layout::view()` 已是 Blade 视图布局的工厂方法。）

```php
Layout::resourceIndex(TaskResource::class)->initialView('kanban'),
```

### Markdown

一段 markdown，由面板的内置渲染器渲染。源文本在生成任何标记之前都会被转义，因此原始 HTML 会以文本形式显示，绝不会被执行；链接和图片只能指向 http(s)、`mailto:`、相对路径和锚点目标。

```php
Layout::markdown(file_get_contents(base_path('docs/en/getting-started.md')))
    ->toc()                         // 由 h2/h3 标题生成目录
    ->linkBase('/admin/screens/')   // 相对链接的指向位置
    ->imageBase('/docs-assets/')    // 相对图片的加载位置
```

`Layout::markdown()` 也接受一个 callable，在 Screen 序列化时解析——当文本从磁盘或数据库读取时很方便：

```php
Layout::markdown(fn () => Page::whereSlug($slug)->value('body'))
```

文本按原样发送：请自行选择语言版本，例如依据 `app()->getLocale()`。

渲染器支持的内容：

| 语法 | 结果 |
|---|---|
| `# Heading` … `###### Heading` | 带锚点 id 的标题：`## Getting started` → `#getting-started`（保留任何文字系统的字母，重复的标题会追加 `-1`、`-2`） |
| 围栏代码块（三个反引号加语言名） | 高亮且可复制的代码；语言取自围栏标记（`php`、`js`、`ts`、`json`、`bash`、`sql`、`html`、`vue`、`css`……） |
| ` ```mermaid ` 代码块 | 图表：Mermaid 语法的 flowchart、sequence、state、ER、类图、C4、pie、gantt、timeline、XY 图表和思维导图，由 [@dskripchenko/diagrams](https://github.com/dskripchenko/diagrams) 绘制为 SVG |
| ` ```openapi ` 代码块 | API 组件：用 YAML 或 JSON 描述的请求（或完整的 OpenAPI 文档）会变成带 try-it、代码示例、TypeScript 类型和 PDF 的操作，由 [@dskripchenko/openapi](https://github.com/dskripchenko/openapi) 渲染 |
| ` ```flow ` 代码块 | 只读的流程视图：JSON 模型，或 Mermaid `stateDiagram-v2` / `flowchart` 源码，由 [@dskripchenko/flow](https://github.com/dskripchenko/flow) 绘制 |
| ` ```plantuml `、` ```dot `、` ```d2 `、` ```dbml `、` ```structurizr `、` ```wardley ` 代码块 | PlantUML、Graphviz DOT、D2、DBML、Structurizr DSL 与 Wardley 地图语法的图表（也可写 ` ```puml `、` ```graphviz `），由同一个包绘制 |
| ` ```bpmn `、` ```dmn `、` ```drawio ` 代码块 | 流程与决策模型（BPMN 2.0、DMN 1.1–1.5，并附每个决策的表格）以及 draw.io 文档，以图片形式绘制 |
| ` ```asyncapi ` 代码块 | AsyncAPI 2.x / 3.0 文档的参考：通道、操作、消息 |
| ` ```kanban `、` ```calendar ` 代码块 | 以文本书写的卡片看板与带重复规则的事件日历——此处只读，在 WYSIWYG 编辑器中可就地编辑 |
| `\| a \| b \|` + `\|---\|:---:\|` | 表格，支持列对齐 |
| `> quote` | 块引用 |
| `> **Note** …`、`> **Warning** …` | 提示框；也支持 `Tip`、`Important`、`Caution` 以及 GitHub 的 `> [!NOTE]` 形式 |
| `**bold**`、`*italic*`、`~~struck~~`、反引号代码片段 | 行内标记 |
| `[text](url)`、`![alt](src)` | 链接和图片 |
| `-`/`*`/`1.` 列表、`---` | 列表和分隔线 |

**图表。** 语言为 `mermaid` 的围栏代码块会变成图表——`flowchart`（含子图）、
`sequenceDiagram`、`stateDiagram-v2`、`erDiagram`、`classDiagram`、C4（`C4Context`、
`C4Container`、`C4Component`、`C4Dynamic`、`C4Deployment`）、`pie`、`gantt`、
`timeline`、`xychart-beta` 和 `mindmap`，由
[@dskripchenko/diagrams](https://github.com/dskripchenko/diagrams) 按面板的配色和主题绘制为 SVG。
该包没有任何依赖，只在页面含有图表时才加载。标签与其余文本一样会被转义，
因此图表不能携带标记或脚本。无法解析的代码块会显示为代码，并附上原因和行号。
支持的语法见该包的文档。

**API 块。** 语言为 `openapi` 的围栏代码块包含用 YAML 或 JSON 描述的请求——
`method`、`url`、`params`、`auth`、`body`、`responses`，多个请求用
`requests: [...]`——或完整的 OpenAPI 文档。它会变成
[@dskripchenko/openapi](https://github.com/dskripchenko/openapi) 的实时组件：
带参数和响应的操作、从读者浏览器发送请求的 try-it、代码示例、TypeScript 类型
以及操作的 PDF。只有页面中有这种块时才会加载该包。格式见该包文档（API blocks）。

**流程块。** 语言为 `flow` 的围栏代码块包含 JSON 形式的流程模型（见 [Flow](#flow带实时监控的流程)）或 Mermaid `stateDiagram-v2` / `flowchart` 源码；它会变成只读的流程视图——平移、缩放、子流程、步骤详情。只有页面上有这样的代码块时才会加载该包。

**媒体块。** 语言为 `video` 或 `audio` 的围栏代码块会变成 UI 套件的播放器。源可以是单独的 URL（播放列表或视频源每行一个）、JSON，或几行带 [Video 与 Audio](#video-与-audio媒体播放器) 选项的 YAML：视频用 `src`、`sources`、`poster`、`tracks`、`thumbnails`、`title`、`aspectRatio`、`maxWidth`、`autoplay`、`loop`；音频用 `src` 或 `tracks`、`title`、`artist`、`waveform`、`peaks`、`mini`。WYSIWYG 编辑器的斜杠菜单可用 `/video` 和 `/audio` 插入。

**其他记法与组件。** 同样的围栏代码块可以绘制其他语法的图表：`plantuml`
（或 `puml`）、`dot`（或 `graphviz`）、`d2`、`dbml`、`structurizr`、
`wardley`。`bpmn` 和 `dmn` 接受建模工具（Camunda Modeler、bpmn.io 等）保存
的 XML——BPMN 文件必须包含其布局；DMN 块先显示需求图，再显示每个决策的表格。
`drawio` 接受 draw.io 文档（`.drawio`，压缩或未压缩）。`asyncapi` 接受 YAML 或
JSON 格式的 AsyncAPI 文档。`kanban` 和 `calendar` 接受标记——列与卡片、以文字
描述重复规则的事件（"every month last fri"）——格式与 UI 套件的
[`UidKanban`](https://github.com/dskripchenko/ui/blob/main/docs/zh/kanban.md) 和
[`UidEventCalendar`](https://github.com/dskripchenko/ui/blob/main/docs/zh/event-calendar.md)
相同。在 WYSIWYG 字段中，看板和日历可直接在块内编辑，并把新的标记写回。每个包都在
首次使用时加载。

````markdown
```video
src: /media/intro.mp4
poster: /media/intro.jpg
tracks:
  - src: /media/intro.en.vtt
    srclang: en
    label: English
```
````

宿主以同样方式在 `onAppCreated` 中为其他语言添加渲染器：
`app.provide(markdownBlockRenderersKey, { ...builtinMarkdownRenderers, chart })`
（`markdownBlockRenderersKey` 来自 `@dskripchenko/ui`，
`builtinMarkdownRenderers` 来自 `@dskripchenko/laravel-admin`）。

选项：

| 方法 | 作用 |
|---|---|
| `toc(bool $enabled = true, int $depth = 3)` | 由 2 级到 `$depth` 级标题生成的目录，宽屏时位于正文旁边，窄屏时位于正文上方 |
| `tocLabel(string $label)` | 目录上方的标题；默认为 "On this page" |
| `linkBase(string $base, bool $stripExtension = true)` | 相对链接按照浏览器依据 `<base href>` 解析的方式相对于 `$base` 解析：使用 `/admin/screens/` 时，`docs-menu.md#items` 打开 `/admin/screens/docs-menu#items`；使用 `https://example.com/docs/en/` 时，`concepts/menu.md` 打开 `https://example.com/docs/en/concepts/menu`。除非 `$stripExtension` 为 false，否则会去掉 `.md` 扩展名。以 `/`、`#` 或协议开头的链接保持不变 |
| `imageBase(string $base)` | 对相对图片路径做同样的处理，但不改动扩展名 |
| `card(bool $card = true)` | 将文本绘制在卡片内 |

Screen 的 slug 是扁平的——Screen 位于 `/admin/screens/{slug}`，其下没有更深的层级——因此多页文档中的每一页都是一个独立的 Screen，页面之间的链接必须写明目标 Screen 的 slug。为文件树编写的 Markdown（`concepts/menu.md`、`../intro.md`）本身无法直接对应到这种结构：要么在传入文本之前把其中的链接改写为 slug（`concepts/menu.md` → `docs-concepts-menu`），并使用 `/admin/screens/` 作为 base；要么把 base 指向文件树原样所在的位置，例如代码仓库或文档站点。

链接的行为与网站一致：锚点在页面内滚动，留在面板内的链接无需重新加载即可导航，外部链接在新标签页中打开。

### Code

带复制按钮的高亮代码块：

```php
Layout::code(<<<'PHP'
    Layout::rows([
        Input::make('title')->required(),
    ]);
    PHP, 'php')
    ->title('app/Admin/Resources/PostResource.php')
    ->lineNumbers(),
```

| 方法 | 作用 |
|---|---|
| `title(string $title)` | 代码上方的标题，例如文件名 |
| `lineNumbers(bool $on = true)` | 行号 |
| `maxHeight(int\|string $height)` | 超过该高度后滚动：`400`（px）或 `'50vh'` |
| `wrap(bool $wrap = true)` | 长行自动换行，而不是横向滚动 |

### Flow（带实时监控的流程）

由 [@dskripchenko/flow](https://github.com/dskripchenko/flow) 绘制的流程或状态机：
平移、缩放、小地图、详情面板、运行中实例的实时状态（或所有实例的计数）、
启用和停用步骤的开关，以及进入子流程的下钻。只读——模型用
[`Flow` 字段](fields-reference.md#flow)编辑。只有页面上有流程时才会加载该包。

模型是该包的 JSON（`{version: 1, nodes, edges, groups?, meta?}`，见其模型文档）。
`Layout::flow()` 接受 Screen state 的键，或模型本身——数组或 JSON 字符串，
在构建布局时检查（模型有误时抛出 `InvalidArgumentException`）：

```php
Layout::flow('process')                 // $state['process']
Layout::flow($order->workflow)          // 数组形式的模型
Layout::flow(file_get_contents($path))  // 或 JSON
```

完整示例——订单状态机：轮询在下拉框中选择的订单的快照、开关步骤、按引用持有的
子流程，以及详情面板中的按钮：

```php
use Dskripchenko\LaravelAdmin\Action\Button;
use Dskripchenko\LaravelAdmin\Field\Select;
use Dskripchenko\LaravelAdmin\Layout\Layout;
use Dskripchenko\LaravelAdmin\Resource\ActionFailedException;

final class OrderProcessScreen extends Screen
{
    public function query(mixed ...$params): array
    {
        return [
            'order' => request('order'),
            'process' => OrderProcess::model(),   // 节点：new、payment（subgraph: 'payment'）、paid、shipped…
        ];
    }

    public function layout(): array
    {
        return [
            Layout::rows([Select::make('order')->options(Order::recentOptions())]),
            Layout::flow('process')
                ->poll('orderState', seconds: 5)
                ->onToggle('toggleStep', permission: 'orders.process.manage')
                ->subgraphs('loadSubprocess')
                ->instanceFrom('order')
                ->actions([
                    Button::make('重试步骤')->method('retryStep')->permission('orders.process.manage'),
                ])
                ->direction('LR')
                ->height(560),
        ];
    }

    /** 当前显示层级的快照：根流程或子流程。 */
    public function orderState(array $context): array
    {
        // $context = ['path' => ['payment'], 'ref' => 'payment', 'instance' => '1042']
        $order = Order::find($context['instance']);

        return [
            'nodes' => [
                'new' => ['status' => 'done'],
                'payment' => ['status' => 'done'],
                'shipped' => ['status' => 'active', 'updatedAt' => $order->updated_at->toIso8601String()],
            ],
            'path' => ['start', 'new', 'payment', 'paid', 'shipped'],
            'current' => ['shipped'],
            'updatedAt' => now()->toIso8601String(),
        ];
    }

    /** ['kind' => 'node'|'edge', 'id' => 'cancelled', 'enabled' => false, 'path' => []] */
    public function toggleStep(array $change): void
    {
        if ($change['id'] === 'cancelled') {
            throw new ActionFailedException('取消步骤不能关闭。');
        }
        OrderProcess::setEnabled($change['kind'], $change['id'], $change['enabled'], $change['path']);
    }

    public function loadSubprocess(string $ref, array $node): array
    {
        return OrderProcess::subprocess($ref);   // 与根流程相同的模型
    }

    /** ['kind' => 'node', 'id' => 'shipped', 'path' => [], 'instance' => '1042'] */
    public function retryStep(array $selection): array
    {
        RetryStep::dispatch($selection['instance'], $selection['id']);

        return ['message' => '已加入重试队列'];
    }
}
```

这些方法是 Screen 自己的公共方法，通过其 `runMethod` 动作以位置参数
`parameters` 调用——与按钮相同的会话、CSRF、层和检查。布局指定的每个方法都会
向服务器声明：布局对其隐藏（`canSee()`）的用户调用其中任何一个都会得到 403；
`onToggle(..., permission:)` 和详情面板的按钮还需要各自的权限——没有权限时
开关和按钮根本不会显示。

| 方法 | 作用 |
|---|---|
| `poll(string $method, int\|float $seconds = 5)` | 每 `$seconds` 秒调用 `$method(array $context)` 获取[监控快照](https://github.com/dskripchenko/flow/blob/main/docs/zh/monitoring.md)——`nodes`、`edges`、`path`、`current`、`updatedAt`。`$context` 包含 `path`（已进入的子流程）、`ref` 和 `instance`。同一时间只有一个请求，标签页隐藏时暂停，出错后退避；状态栏显示最后更新时间和过期提示 |
| `onToggle(string $method, ?string $permission = null)` | 节点和连线上的开关；`$method(array $change)` 保存 `{kind, id, enabled, path}`。要拒绝时抛出 `ActionFailedException`（或返回错误）：开关会复原，消息显示在提示中 |
| `toggleable(bool $on = true)` | 没有方法的开关：更改只保留在浏览器中 |
| `subgraphs(string\|array $subgraphs)` | 如何解析字符串形式的 `subgraph` 引用：返回模型的方法 `(string $ref, array $node): array`，或按引用给出的模型。内联子流程无需任何设置 |
| `instance(string\|int\|null $id)` / `instanceFrom(string $key)` | 当前关注的实例，传给轮询方法和详情面板的按钮；使用 `instanceFrom()` 时由 Screen 上的字段切换，并立即轮询 |
| `snapshot(array\|string $snapshot)` | 固定快照，或保存快照的 state 键；`poll()` 首次响应后取而代之 |
| `actions(array $buttons)` | 详情面板中的 `Button`；方法接收 `{kind, id, path, instance}`，响应中的 `message` 以提示显示，随后重新轮询 |
| `direction('LR'\|'TB'\|'auto')` | 布局方向；默认取模型的 `meta.direction`，否则为 `auto`（随区域形状） |
| `edgeStyle('orthogonal'\|'smooth')` | 直角（默认）或平滑曲线 |
| `height(int\|string $height)` | 区域高度：`560`（px）或 `'70vh'`；默认 480px |
| `minimap(bool)`、`details(bool)`、`statusBar(bool)` | 小地图、详情面板和状态栏；默认全部开启 |
| `title(string $title)` | 图上方的标题 |

内联模型的文字（节点和连线标签、描述、标题）与其他文字一样经过面板的 JSON 翻译；
从 state 读取的模型按存储原样显示。

### 文档（图表、BPMN、DMN、draw.io、AsyncAPI）

五个布局以只读方式显示由源文本绘制的文档：

| 工厂方法 | 绘制内容 | 包 |
|---|---|---|
| `Layout::diagram()` | Mermaid、PlantUML、Graphviz DOT、D2、DBML、Structurizr、Wardley 地图 | [@dskripchenko/diagrams](https://github.com/dskripchenko/diagrams) |
| `Layout::bpmn()` | BPMN 2.0 流程模型（Camunda Modeler、bpmn.io 及其他建模工具），支持平移和缩放 | [@dskripchenko/bpmn](https://github.com/dskripchenko/bpmn) |
| `Layout::dmn()` | DMN 决策模型；双击决策打开其决策表 | [@dskripchenko/bpmn](https://github.com/dskripchenko/bpmn) |
| `Layout::drawio()` | draw.io（diagrams.net）文件，以 SVG 显示在可滚动区域中 | [@dskripchenko/drawio](https://github.com/dskripchenko/drawio) |
| `Layout::asyncapi()` | AsyncAPI 文档（YAML 或 JSON）：服务器、通道、操作、消息及其载荷 | [@dskripchenko/openapi](https://github.com/dskripchenko/openapi) |

只有页面显示此类文档时才会加载对应的包；加载期间以骨架屏占位。包无法读取的源会以
带原因的提示代替图片显示（图表还会给出行号和提示）。

所有这些布局的源都相同——[Kanban 与 Calendar](#kanban-与-calendar) 也一样：

```php
Layout::diagram('schema')                      // 标识符：$state['schema']
Layout::diagram("flowchart LR\n  A --> B")     // 其他任何内容：源本身
Layout::bpmn('process')->url('/files/order.bpmn')   // 由浏览器获取
```

是标识符的字符串（`/^[A-Za-z_][\w.-]*$/`）是 Screen state 的键：它从表单
（或 infolist 记录）中读取，并随其变化而更新——同一 Screen 上的字段可以切换文档。
其他任何内容都是文档内容本身。`url()` 则改为在浏览器中加载内容：从面板自身站点的路径
或 URL，携带用户的会话；其他站点的地址会被拒绝。每个地址在页面上只请求一次。

```php
use Dskripchenko\LaravelAdmin\Layout\Layout;

final class ArchitectureScreen extends Screen
{
    public function query(mixed ...$params): array
    {
        return [
            'erd' => file_get_contents(database_path('schema.dbml')),
            'process' => Storage::get('bpmn/order.bpmn'),
            'rules' => Storage::get('dmn/discounts.dmn'),
            'step' => Order::find(request('order'))?->current_step,
        ];
    }

    public function layout(): array
    {
        return [
            Layout::diagram('erd')->syntax('dbml')->title('数据模型')->height(480),
            Layout::bpmn('process')->highlight(['Task_ship']),
            Layout::dmn('rules')->decision('Decision_discount'),
            Layout::drawio('network')->url('/docs/network.drawio')->page('Rack B'),
            Layout::asyncapi('spec')->url('/docs/asyncapi.yaml'),
        ];
    }
}
```

| 方法 | 布局 | 作用 |
|---|---|---|
| `url(string $url)` | 全部 | 在浏览器中从同一站点的路径（`/files/a.bpmn`）或 `http(s)` URL 加载内容，携带用户的会话；取代 state 键或内联内容 |
| `title(string $title)` | 全部 | 文档上方的标题 |
| `height(int\|string $height)` | 全部 | 区域高度：`560`（px）或 `'70vh'`。不设置时，图表、draw.io 和 AsyncAPI 随内容增高；设置后在区域内滚动；BPMN 和 DMN 默认 480px。非正数或不是 CSS 长度的字符串会抛出 `InvalidArgumentException` |
| `syntax(string $syntax)` | `diagram` | `mermaid`、`plantuml`、`dot`、`d2`、`dbml`、`structurizr` 或 `wardley`；不设置时根据源的开头识别记法（`@startuml`——PlantUML，`digraph`——DOT，`Table`——DBML……）。其他值会抛出 `InvalidArgumentException` |
| `highlight(array $ids)` | `bpmn`、`dmn` | 要描边高亮的元素 id——例如流程的当前步骤 |
| `showDiagram(string\|int $diagram)` | `bpmn` | 文件含多个图时显示哪一个：其 id 或索引；默认第一个 |
| `decision(string $id)` | `dmn` | 打开该决策的决策表，而不是图 |
| `page(int\|string $page)` | `drawio` | 显示哪一页：其索引、id 或名称；默认第一页 |

`showDiagram()` 没有命名为 `diagram()`，因为该名称已被工厂方法 `Layout::diagram()` 占用。

### Kanban 与 Calendar

用标记写成的看板和事件日历，由 UI 套件的 `UidKanban` 和 `UidEventCalendar` 绘制：
列中带标签、负责人和截止日期的卡片；全天和定时的事件，支持重复，提供日、周、月、年
和议程视图。源的用法与[文档](#文档图表bpmndmndrawioasyncapi)相同：state 键、
标记本身或 `url()`。

默认只读。使用 `editable()` 后，用户可以移动、添加和修改卡片与事件（并在源码标签页中
编辑标记）；每次更改后，布局都会以完整的新标记调用 Screen 方法：

```php
use Dskripchenko\LaravelAdmin\Layout\Layout;
use Dskripchenko\LaravelAdmin\Resource\ActionFailedException;

final class SprintScreen extends Screen
{
    public function query(mixed ...$params): array
    {
        $sprint = Sprint::current();

        return [
            'board' => $sprint->board,          // "## To do\n- Write docs #docs @anna\n## Done\n"
            'board_locked' => $sprint->closed,
            'schedule' => $sprint->calendar,
        ];
    }

    public function layout(): array
    {
        return [
            Layout::kanban('board')
                ->title('迭代看板')
                ->editable('saveBoard', permission: 'sprints.edit')
                ->lockable('lockBoard', permission: 'sprints.close')
                ->locked('board_locked'),
            Layout::calendar('schedule')
                ->initialView('week')
                ->views(['week', 'month', 'agenda'])
                ->editable('saveSchedule', permission: 'sprints.edit'),
        ];
    }

    public function saveBoard(string $markup): void
    {
        $sprint = Sprint::current();
        if ($sprint->closed) {
            throw new ActionFailedException('迭代已关闭。');
        }
        $sprint->update(['board' => $markup]);
    }

    public function lockBoard(bool $locked): void
    {
        Sprint::current()->update(['closed' => $locked]);
    }

    public function saveSchedule(string $markup): void
    {
        Sprint::current()->update(['calendar' => $markup]);
    }
}
```

更改会立即显示。要拒绝更改，抛出 `ActionFailedException`（或返回错误）：看板会回到
更改前的标记，消息显示在提示中。方法响应中的 `message` 也会以提示显示。标记与请求中的
其他字符串一样经过应用的中间件，因此 `TrimStrings` 会去掉其首尾的空白。

这些方法是 Screen 自己的公共方法，通过其 `runMethod` 动作以位置参数 `parameters`
调用——与按钮相同的会话、CSRF、层和检查。布局指定的每个方法都会向服务器声明：
布局对其隐藏（`canSee()`）的用户调用其中任何一个都会得到 403；带权限的方法还需要
该权限。没有权限的用户看到的是只读看板（且没有锁定按钮）：布局将 `editable` /
`lockable` 序列化为 false。

| 方法 | 布局 | 作用 |
|---|---|---|
| `editable(string $method, ?string $permission = null)` | `kanban`、`calendar` | 开启编辑；每次更改后 `$method(string $markup)` 接收完整的标记。抛出 `ActionFailedException` 拒绝即可回滚更改 |
| `lockable(string $method, ?string $permission = null)` | `kanban`、`calendar` | 锁定按钮；`$method(bool $locked)` 接收新状态。拒绝时按钮复原并显示提示 |
| `locked(bool\|string $locked = true)` | `kanban`、`calendar` | 无论 `editable()` 如何都只读：一个标志，或保存该标志的 state 键 |
| `initialView(string $view)` | `calendar` | 首先显示的视图：`day`、`week`、`month`、`year` 或 `agenda`；默认取标记中的 `view:`，否则为月视图 |
| `date(string $date)` | `calendar` | 首先显示的日期，`YYYY-MM-DD`；默认取标记中的 `date:`，否则为今天 |
| `views(array $views)` | `calendar` | 提供的视图，按此顺序 |
| `url()`、`title()`、`height()` | `kanban`、`calendar` | 与[文档](#文档图表bpmndmndrawioasyncapi)相同 |

未知的视图、不是 `YYYY-MM-DD` 格式的日期或空的视图列表会抛出
`InvalidArgumentException`。`initialView()` 没有命名为 `view()`，因为该名称已被
工厂方法 `Layout::view()` 占用。标记本身的说明见 UI 套件中 `UidKanban` 和
`UidEventCalendar` 的文档；同样的标记放在 [Markdown](#markdown) 的
` ```kanban ` 或 ` ```calendar ` 代码块中时以只读方式显示。

### Board（协作白板）

`Layout::board()` 绘制一个协作白板——
[@dskripchenko/board](https://github.com/dskripchenko/board) 的 BoardEditor：
便签、图形、连线、文本和框架，可由多人同时编辑，并实时看到彼此的光标与选区。

该布局只是负责绘制的一半。白板的存储、变更顺序和端点由
[`dskripchenko/laravel-admin-board`](https://github.com/dskripchenko/laravel-admin-board)
包提供，它会为白板自行构建这个布局（它的 Resource、某条记录的白板），很少需要手动构建。

```php
Layout::board()
    ->endpoint('/boards/42')                    // 白板的 API，相对于面板的客户端
    ->user(['id' => '7', 'name' => 'Anna', 'color' => '#ec4899'])
    ->realtime(['ticketUrl' => '/realtime/ticket', 'channel' => 'admin-board.42'])
    ->readonly(! $canEdit)
    ->height('70vh')
```

| 方法 | 作用 |
|---|---|
| `endpoint(string $path)` | 白板的 API 路径，相对于面板的 API 客户端（`/boards/42`）；必填 |
| `params(array $params)` | 客户端加到每个发往 endpoint 的请求体中的字段，用于在请求体中指明白板的 API：`->endpoint('/board_sync')->params(['board' => 42])` |
| `user(array $user)` | 谁在编辑：`id`、`name`、`color`，在光标旁显示给其他人 |
| `realtime(?array $realtime)` | `['ticketUrl' => …, 'channel' => …]`：服务器发布变更所用的 laravel-realtime 频道；`null` 表示轮询 |
| `pollInterval(int $ms)` | 无 realtime 时轮询他人变更的间隔，至少 250 毫秒；默认 1500 |
| `readonly(bool $readonly = true)` | 仅查看：不发送任何内容（服务器仍会检查权限） |
| `title()`、`height()` | 标题和区块高度（默认 600px） |

客户端从 `{endpoint}/snapshot` 加载白板，把每个变更发送到 `{endpoint}/batches`
（按顺序发送，网络错误后重试；服务器拒绝的变更会被丢弃并提示），通过
`{endpoint}/presence` 共享光标，并跟随他人的变更：

- **使用 realtime 时**——通过频道，借助 laravel-realtime 的浏览器客户端
  （`@dskripchenko/realtime`），当白板有频道时由面板自动加载。重新连接后，错过的变更从
  `{endpoint}/poll` 补取。使用自有客户端构建的宿主可通过
  `setBoardRealtime(RealtimeClient)` 传入。
- **不使用时**——在标签页可见期间每隔 `pollInterval` 轮询 `{endpoint}/poll`。
  不使用长轮询：它会为每个打开的白板占用一个 PHP worker。

如果白板已超出服务器日志仍保存的范围，编辑器会重新加载它。仪表盘上的同一个白板是
`Widget\BoardWidget`（[小部件](concepts/widgets-and-dashboards.md#board)）。

### BlockTree（页面构建器）

`Layout::blockTree('content')` 是带实时预览的块树编辑器，是页面构建器的基础：
结构（在嵌套规则内拖放、按插入位置过滤的类型面板、连同子块复制、可撤销的删除、
“新增 / 已修改 / 不显示”标记）、预览（为当前树以 POST 获取的页面 HTML 显示在
iframe 中，点击块即选中其节点）和属性（用面板自带字段绘制的块表单）。草稿、
发布和放弃通过屏幕方法（`draft()`、`publish()`、`discard()`）以整个 state 为参数
调用；`BlockTree::saved()`、`::conflict()`、`::invalid()` 构造返回值，
`TreeValidator` 按类型校验树。完整说明、屏幕示例和预览协议见
[英文参考](../en/layouts-reference.md#blocktree-page-builder)。

### Video 与 Audio（媒体播放器）

UI 套件的播放器 `UidVideo` 和 `UidAudio`：带缓冲区间、章节和缩略图预览的进度条，音量，速度、清晰度和字幕菜单，全屏，画中画，键盘快捷键以及 Media Session API。一个播放器开始播放时，页面上的其他播放器会暂停。控件使用面板的语言。HLS（`.m3u8`、fMP4 或 MPEG-TS、AES-128、备用音轨）通过套件的适配器播放，该适配器仅在出现流时才加载。

```php
Layout::video([
    ['src' => '/media/intro-1080.mp4', 'label' => '1080p'],   // 带 label 的源组成清晰度菜单
    ['src' => '/media/intro-720.mp4', 'label' => '720p'],
])
    ->title('简介')
    ->poster('/media/intro.jpg')
    ->subtitles('/media/intro.en.vtt', 'en', 'English', default: true)
    ->subtitles('/media/intro.zh.vtt', 'zh', '中文')
    ->chapters('/media/intro.chapters.vtt')
    ->thumbnails('/media/intro.thumbs.vtt')   // cue 指向雪碧图切片：sprite.jpg#xywh=0,0,160,90
    ->resume()                                // 在浏览器中记住播放位置
    ->maxWidth(760),

Layout::video('/streams/intro/master.m3u8'),          // 按扩展名识别为 HLS
Layout::video('videos/intro.mp4')->disk('public'),    // 存储路径
Layout::video('recording'),                           // 屏幕状态：$state['recording']

Layout::audio('/media/episode-12.mp3')->title('第 12 期')->artist('播客')->waveform(),
Layout::audio([
    ['src' => '/media/a.mp3', 'title' => '开场', 'artist' => '乐队', 'duration' => 64],
    ['src' => '/media/b.ogg', 'title' => '结尾', 'peaks' => $peaks],   // 预先计算的峰值，0..1
])->waveform(),
Layout::audio('calls/2026-10-26.ogg')->disk('local')->mini(),
```

**源。** 字符串可以是 URL、存储路径或状态键：带协议或斜杠、或以媒体扩展名结尾（`intro.mp4`）时视为媒体；否则表示屏幕状态的键，在查看页上则是记录的键（`fromState('media.url')` 可明确指定）。该值可以是 URL、路径、已上传的文件 `{url, mime, name, …}`（即 `FileUpload` 保存的内容）、它们的列表（播放列表或视频源），视频还可以是完整的 `{sources, poster, tracks, thumbnails}` 对象。值变化时（例如同一表单中的下拉框）播放器随之切换。

**存储路径。** 使用 `disk()` 时路径会转换为 URL——海报和 WebVTT 文件也是如此：有公开地址的磁盘（配置中有 `url` 或云驱动）用 `Storage::url()`，没有公开地址的本地磁盘用面板的流式端点 `uploads/serve`。该端点支持 Range 请求，拖动进度需要它（Safari 没有它根本无法播放视频）；该磁盘必须列在 `admin.uploads.servable_disks` 中。来自状态的值在浏览器中以同样方式解析。使用签名临时 URL 的磁盘，请直接把 URL 放入状态。

两种播放器通用：

| 方法 | 作用 |
|---|---|
| `disk(string $disk)` | 通过该磁盘解析存储路径 |
| `fromState(string $key)` | 从状态的键读取媒体 |
| `resume(?string $key = null)` | 记住播放位置（localStorage）；默认以媒体 URL 为键 |
| `loop()`、`preload('none'\|'metadata'\|'auto')` | |
| `exclusive(false)` | 与其他播放器同时播放，而不是暂停它们 |
| `hotkeys(false)`、`rates([1, 1.5, 2])` | 键盘快捷键、速度菜单 |
| `crossorigin('anonymous')` | 用于来自其他源的媒体、轨道和波形 |
| `maxWidth(int\|string $width)` | 最大宽度：`760`（px）或 `'40rem'` |
| `hlsOptions(array $options)` | HLS 适配器：`preferNative`（`false`——即使浏览器能原生播放 HLS 也使用适配器，带清晰度和音轨菜单）、`startLevel`、`audioLanguage`、`maxBufferAhead`、`maxBufferBehind`、`retries`、`initialBandwidth`、`capToPlayerSize` |

视频：

| 方法 | 作用 |
|---|---|
| `source($src, $label = null, $type = null)`、`quality($label, $src)` | 添加源；源按优先顺序排列，带 label 的组成清晰度菜单 |
| `hls($src, $label = null)`、`mime($type)` | 地址不以 `.m3u8` 结尾的流；未指定类型的源的类型 |
| `title($title)` | 播放器上方的标题及其无障碍名称 |
| `poster($url)`、`thumbnails($vtt)` | 播放前的图片；进度条上方雪碧图切片的 WebVTT |
| `subtitles($src, $lang, $label, $default)`、`captions(...)`、`chapters($src)`、`tracks([...])` | WebVTT 轨道 |
| `autoplay()` | 立即静音播放（浏览器禁止有声自动播放）；`muted()`、`controls(false)` |
| `aspectRatio('16 / 9')` | 视频尺寸未知前的宽高比；也可写 `'4:3'` |
| `autoHide(int $ms)` | 播放时控件隐藏前的空闲时间 |

音频：

| 方法 | 作用 |
|---|---|
| `track($src, ['title' => …, 'artist' => …, 'duration' => …, 'peaks' => […]])` | 添加曲目；两首及以上构成带上一首/下一首和曲目列表的播放列表 |
| `title()`、`artist()`、`mime()` | 用于单曲 |
| `waveform()` | 用波形代替进度条，在浏览器中解码（同源或 CORS；不适用于流） |
| `peaks([...])` | 预先计算的 0..1 峰值：无需解码即可绘制波形——适合长录音 |
| `mini()` | 单行：播放按钮、短进度条、时间 |
| `compact()` | 完整行，但不含音量和速度 |
| `playlist(false)`、`autoAdvance(false)` | 隐藏曲目列表；每首播完即停止 |

`VideoEntry` 和 `AudioEntry` 在查看页上显示记录的文件（见 [Infolist](#infolist只读)），`TableColumn::asAudio()` 和 `asVideo()` 用于表格（[列](concepts/resources.md#列表格)），`FileUpload` 字段会在上传的音频或视频文件下方显示播放器。

### View（自定义 Vue 组件）

```php
Layout::view('my-custom-card', [
    'count' => 42,
    'label' => '条目',
]),
```

前端：

```ts
import { registerLayout } from '@dskripchenko/laravel-admin'
import MyCustomCard from './MyCustomCard.vue'
registerLayout('my-custom-card', MyCustomCard)
```

## 可见性

```php
Layout::block('仅限管理员', [...])
    ->canSee(fn () => auth()->user()?->hasAccess('admin.*')),
```

## 组合

布局可以嵌套：

```php
Tabs::make([
    '表单' => [
        Block::make('基本信息', [
            Columns::make([
                Input::make('first_name'),
                Input::make('last_name'),
            ]),
        ]),
        Block::make('设置', [
            Switcher::make('is_active'),
            Select::make('plan')->options([...]),
        ]),
    ],
    '审计' => [
        AuditTrail::for(\App\Models\User::class),
    ],
]),
```

## toArray 约定

每个布局都会序列化为：

```json
{
  "id": "l-xxxxxxxx",
  "kind": "layout",
  "type": "rows",
  "items": [ ... ],
  "props": {},
  "children": [ ... ]
}
```

props 也会展开到顶层，`items` 重复 `children` 的内容。`children` 是递归的（其他布局的 `toArray` 或字段的 `toArray`）。前端的 `LayoutRenderer` 从注册表中解析类型并递归渲染。

## 另请参阅

- [字段参考](fields-reference.md)
- [前端扩展](frontend-extension.md) —— 注册自定义布局
- [Screens](concepts/screens.md)
