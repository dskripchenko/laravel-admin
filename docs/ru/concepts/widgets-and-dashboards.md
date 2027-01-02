---
title: Widgets & Dashboards
audience: developer
status: stable
locale: ru
translated_from: en/concepts/widgets-and-dashboards.md
translated_at: 2026-10-02
---

# Widgets & Dashboards

**Dashboard** — это Screen, хостящий 12-колоночный grid из **Widget'ов**.

```php
use Dskripchenko\LaravelAdmin\Widget\DashboardScreen;
use Dskripchenko\LaravelAdmin\Widget\StatsOverviewWidget;
use Dskripchenko\LaravelAdmin\Widget\ChartWidget;

final class ContentDashboardScreen extends DashboardScreen
{
    public static function slug(): string { return 'content'; }
    public function name(): string { return 'Аналитика'; }

    public function widgets(): array
    {
        return [
            StatsOverviewWidget::make()
                ->title('Статьи')
                ->size(3)
                ->stat('TOTAL', Article::count())
                ->trend(12.4, 'up'),

            ChartWidget::make()
                ->title('Публикации по дням')
                ->size(8)
                ->rowSpan(2)
                ->chartType('bar')
                ->labels($days)
                ->dataset('Опубликовано', $values, '#10b981'),
        ];
    }
}
```

`stat()` принимает число как есть, панель форматирует его в своей локали. Для
денег вызовите на карточке `money()`: `->stat('Выручка', $revenue)->money('USD')`
покажет `$1,591,285` по-английски и `1 591 285 $` по-русски. `precision()`,
`prefix()` и `suffix()` тоже описывают последнюю добавленную карточку.

Регистрация: `Admin::screen([ContentDashboardScreen::class])`. URL:
`/admin/dashboard/content`.

## Встроенные типы виджетов

| Класс | `widgetType()` | Назначение |
|---|---|---|
| `StatsOverviewWidget` | `stats` | KPI-карточка с числом + trend. |
| `ChartWidget` | `chart` | Line / bar / area / radar (сколько угодно серий `dataset()`, `stacked()` для bar и area) и doughnut / pie. |
| `RecentListWidget` | `recent_list` | Последние N записей Eloquent-модели. |
| `MarkdownWidget` | `markdown` | Статичный rich text; блоки ```` ```mermaid ```` становятся диаграммами. |
| `IframeWidget` | `iframe` | Embed внешнего URL. |
| `TableWidget` | `table` | Плоские read-only данные. |
| `HeatmapWidget` | `heatmap` | Матрица `rows × cols × value`. |
| `GaugeWidget` | `gauge` | Одно значение 0..max с зонами. |
| `DiagramWidget` | `diagram` | Диаграмма из текста: Mermaid, PlantUML, DOT, D2, DBML, Structurizr, Wardley. |
| `BpmnWidget` | `bpmn` | Модель процесса BPMN или решений DMN, только просмотр. |
| `KanbanWidget` | `kanban` | Канбан-вид ресурса или доска, записанная разметкой. |
| `CalendarWidget` | `calendar` | Вид «календарь» ресурса или календарь, записанный разметкой. |
| `ListWidget` | `list` | Список без шапки таблицы: подпись, вторичный текст, бейдж с тоном, ссылка (1.75). |
| `ActionsWidget` | `actions` | Ряд кнопок-ссылок по правам — пункты «+ Создать» (1.75). |

## Форматирование значений

Колонки `RecentListWidget` принимают `TableColumn` и форматируются так же, как
в списке ресурса: `format()`, `asMoney()`, `asDate()`/`asDateTime()` с
PHP-форматом, `asBadge()` с подписями, `asLink()`, `align()`. SPA рисует их
тем же рендерером ячеек, в локали панели. Имя с подписью по-прежнему работает:

```php
RecentListWidget::make()
    ->model(Order::class)
    ->column('number', 'Номер')
    ->column(TableColumn::make('total')->label('Сумма')->asMoney('RUB')->align('right'))
    ->column(TableColumn::make('status')->asBadge(['paid' => ['label' => 'Оплачен', 'tone' => 'success']]))
    ->column(TableColumn::make('created_at')->label('Создан')->asDateTime('d.m.Y H:i'))
    ->linkTo('orders');
```

`TableWidget::columns()` принимает те же `TableColumn`. График показывает
значения (тултипы, таблица данных, ось) деньгами через
`ChartWidget::money('RUB')` или с фиксированным числом знаков через
`precision(2)`; сами наборы данных остаются числами.

## Рабочий стол: доли, списки, плитки, кнопки (1.75)

**Доля в процентных пунктах.** `share()` помечает последнюю карточку как долю
в процентах: изменение к прошлому периоду (`previous()`) показывается в п. п. —
«▼ 0,2 п.п.» для 0,8 % → 0,6 %, а не «▼ 25 %». `trend()` у такой карточки тоже
в п. п.; явно — `trend(0.2, 'down', 'pp')`.

```php
StatsOverviewWidget::make()->title('Итоги периода')
    ->stat('Сбои оформления', 0.6, 'danger', 'triangle-alert', $url, '12 из 2 000 процессов')
    ->precision(1)->suffix('%')->share()->previous(0.8);
```

**Компактные цифры и список в одной карточке.** `compact()` ставит цифры в
одну строку внутри одной карточки — подпись сверху, число под ней, без
минимальной ширины: три цифры помещаются в колонку 4/12. Число окрашено
тоном карточки, если это success, warning или danger. Строки `item()` идут
списком под цифрами в той же карточке (строки без `compact()` тоже делают
карточку компактной). Высоту такой карточки задайте `rowSpan()`.

```php
StatsOverviewWidget::make()->title('Отложенные процессы')->size(4)->rowSpan(2)->compact()
    ->stat('В очереди', 142, null, null, '/r/processes?status=new')
    ->stat('Сбои за сутки', 3, 'danger')
    ->stat('Зависли > 15 мин', 1, 'warning')
    ->item('Выпуск полиса ВЗР', '14:12', 'ошибка КИАС', 'danger', '/r/processes/15')
    ->item('Синхронизация справочников', null, '23 мин', 'warning')
    ->emptyText('Сбоев нет')
    ->headerLink('Сводка процессов', '/dashboard/process-summary', 'summary');
```

**Плитки.** `tiles()` рисует цифры маленькими плитками с рамкой: подпись,
крупное число и подпись под числом (`stat(..., hint: …)`) рядом с ним.
`hintTone()` делает подпись бейджем с тоном — возраст старейшей записи
очереди красным. Плитка с `url()` — ссылка.

```php
StatsOverviewWidget::make()->title('Очереди')->size(12)->tiles()
    ->stat('Обращения и претензии', 12, 'danger', null, '/screens/queue?tab=claims', 'старейшее 26 ч')->hintTone('danger')
    ->stat('Заявки', 31, null, null, '/screens/queue?tab=requests', '3 ч')->hintTone('neutral');
```

`hintTone()` работает и в карточках по умолчанию.

**Список.** `ListWidget` — строки без шапки таблицы: подпись, вторичный текст,
бейдж с тоном (neutral, info, success, warning, danger и другие имена словаря
тонов), ссылка у строки; пустое состояние — `emptyText()` («Нет данных» по
умолчанию). Строки можно посчитать в `data()` наследника: `item()`/`items()` и
`return parent::data()`.

```php
ListWidget::make()->title('Очереди')->size(4)->rowSpan(2)
    ->item('Обращения и претензии', 'старейшее 26 ч', 12, 'danger', '/screens/queue?tab=claims', 'claims')
    ->items([['label' => 'Заявки', 'secondary' => '3 ч', 'badge' => 31, 'tone' => 'neutral', 'url' => '/screens/queue?tab=requests']])
    ->emptyText('Очереди пусты');
```

**Полоса доли в таблице.** `TableColumn::asProgress($max = 100, $decimals = 0, $tone = null)`
рисует значение 0..max полосой с подписью «42 %»; для долей 0..1 —
`asProgress(1)`. Пресет общий для ячеек: работает в `TableWidget`,
`RecentListWidget`, списке ресурса и встроенной таблице.

**Тон ячейки.** `TableColumn::tone()` — тон, посчитанный по строке: строка
(один тон на колонку) или функция `($value, $row) => ?string`. Тон красит
текст ячейки, бейдж (`asBadge()`) или полосу (`asProgress()`). Тона едут рядом
со строкой в `__tones`, значение не меняется (сортировка, правка в строке,
экспорт). Форматтер может вернуть и `['value' => …, 'tone' => …]` для одной
ячейки.

```php
TableWidget::make()->title('Продажи по продуктам')->size(8)->columns([
    TableColumn::make('product')->label('Продукт')->asLink('{url}'),
    TableColumn::make('change')->label('К прошлому')->align('right')
        ->format(fn ($v) => ($v > 0 ? '+' : '').$v.'%')
        ->tone(fn ($v) => $v > 0 ? 'success' : ($v < 0 ? 'danger' : null)),
    TableColumn::make('share')->label('Доля премий')->asProgress(),
])->headerLink('Отчёт целиком', '/screens/sales', 'report');
```

**Ссылки в шапке виджета.** `Widget::headerLink($label, $url, $key = null, $permission = null)`
и `headerLinks(['Журнал' => '/r/log', …])` — ссылки справа от заголовка у
любого виджета. Путь панели открывается на месте, внешний адрес — в новой
вкладке; ссылка с `$permission` видна только с этими правами. Виджет без
своей шапки (одна карточка цифры, например) показывает их в правом верхнем
углу.

**Кнопки действий.** `ActionsWidget` — ряд кнопок, первая основная. Пункты —
те же `QuickCreate`, что у «+ Создать» в шапке, и по тем же правилам: ресурс —
по праву `.create`, произвольная ссылка — по своим `permission()`.
`fromQuickCreate()` ставит первыми пункты «+ Создать» панели. Ресурсы
разрешаются только при расчёте данных виджета, не при сборке маршрутов.

```php
ActionsWidget::make()->title('Создать')->size(12)->actions([
    QuickCreate::resource(NewsResource::class),
    QuickCreate::resource(PostResource::class, 'Статья блога'),
    QuickCreate::make('import', 'Импорт прайса', '/screens/price-import')->permission('admin.prices.import'),
]);
```

`data-testid`: `widget-header-link-{key}` (без ключа — `widget-header-link`),
`widget-list`, `list-item-{key}` (без ключа — `list-item`), `widget-list-empty`,
`widget-stats-compact`, `widget-stats-tiles`, `stat-item`, `stat-tile`,
`stat-trend`, `stat-hint`, `widget-actions`, `widget-action-{key}`,
`widget-actions-empty`, `cell-progress`.

## Тепловая карта

`HeatmapWidget` рисует матрицу строки × столбцы через `UidHeatmapMatrix` из
kit'а. Подписан каждый столбец (если подписи не помещаются, они поворачиваются
и прореживаются), при наведении и фокусе ячейка показывает «строка × столбец:
значение», легенда идёт от минимального значения к максимальному.

```php
HeatmapWidget::make()->title('Orders by weekday and month')
    ->axes(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], ['May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct'])
    ->matrix($rows)          // $rows[$weekday][$month]: int|float|null
    ->colorScale('viridis')
    ->precision(1);
```

- `matrix()` приводится к размеру осей. `null` — или отсутствующая ячейка —
  означает «нет данных»: пустая ячейка с обводкой, в отличие от `0`. Так
  показывают день, который ещё не наступил.
- `colorScale()` принимает `default` (акцент панели, по умолчанию), `viridis`,
  `magma`, `plasma`, `inferno`, `blues`, `greens`, `reds`, один CSS-цвет или
  список CSS-цветов — свои опорные цвета от меньшего к большему.
- `range($min, $max)` фиксирует домен цвета; по умолчанию это min и max самой
  матрицы.
- `money('RUB')` и `precision(2)` форматируют тултип и легенду в локали панели,
  как у графика.

## Диаграммы, BPMN, канбан и календарь

Четыре виджета показывают документы и ресурсные виды страницы списка. Каждый
прокручивает содержимое внутри себя, поэтому виджет сохраняет высоту, заданную
`rowSpan()` (по умолчанию 3 строки; канбан по умолчанию на всю ширину).

```php
use Dskripchenko\LaravelAdmin\Widget\{BpmnWidget, CalendarWidget, DiagramWidget, KanbanWidget};

DiagramWidget::make()->title('Путь заказа')
    ->content("flowchart LR\n  new --> paid --> shipped")   // или callable
    ->syntax('mermaid');                                       // без него — по началу текста

BpmnWidget::make()->title('Процесс заказа')
    ->xml(fn () => Storage::get('processes/order.bpmn'))
    ->highlight(['Task_approve']);
BpmnWidget::make()->title('Скидки')->dmn()->url('/files/discount.dmn')->decision('Decision_1');

KanbanWidget::make()->title('Открытые задачи')
    ->resource(TaskResource::class)          // его вид Resource::kanban()
    ->filters(['assignee' => 'me'])          // фильтры списка, по имени
    ->search('срочно')
    ->editable();                            // перетаскивание — только с правом на изменение

CalendarWidget::make()->title('Эта неделя')
    ->resource(MeetingResource::class)       // его вид Resource::calendar()
    ->initialView('agenda');                 // day, week, month, year или agenda

KanbanWidget::make()->title('Роадмап')->markup("## Сейчас\n- Биллинг #api\n\n## Дальше\n- Отчёты");
CalendarWidget::make()->markup("every mon 10:00-10:30 Планирование")->initialView('week');
```

- `DiagramWidget` рисует как [`Layout::diagram()`](../layouts-reference.md);
  `syntax()` принимает `mermaid`, `plantuml`, `dot`, `d2`, `dbml`,
  `structurizr` или `wardley`.
- `BpmnWidget` показывает модель только для просмотра, с панорамой и
  масштабом: `xml()` (строка или callable) или `url()` — путь сайта панели или
  URL того же origin, загружается с сессией пользователя; `dmn()`,
  `highlight()`, `decision()` и `showDiagram()` — как у раскладок BPMN/DMN.
- `KanbanWidget` и `CalendarWidget` берут **ресурс** или **разметку**. С
  `resource()` виджет — собственный вид ресурса, как на его странице списка:
  карточки и события приходят из его эндпоинтов `board` и `calendar`, с его
  scope, фильтрами и правами; щелчок открывает запись. Виджет только для
  чтения, если не вызван `editable()`, и даже тогда — только для
  пользователя с правом на изменение ресурса (и никогда для вида,
  объявленного `readonly()`). Виджет скрыт от пользователя без права на
  просмотр ресурса, а также когда ресурс не зарегистрирован в текущей панели
  или не объявляет этот вид. С `markup()` это `UidKanban` / `UidEventCalendar`
  кита только для чтения, в [той же разметке](../layouts-reference.md#kanban-и-calendar),
  что у `Layout::kanban()` / `Layout::calendar()`.
- `CalendarWidget::initialView()` заменяет первый вид ресурсного календаря (и
  добавляется к его видам, если его там нет); `views()` задаёт предлагаемые
  виды, `date()` — первую дату календаря по разметке.

### Добавленные пользователем

Те же четыре типа добавляются через **Редактировать → Добавить виджет**;
диалог спрашивает:

| Тип | Настройки |
|---|---|
| Диаграмма | Нотация (или определить по тексту) и исходный текст |
| BPMN / DMN | Нотация и адрес файла на сайте панели или XML целиком |
| Канбан | Источник: ресурс — только с видом «канбан» и доступный пользователю — с необязательным поиском и «разрешить перетаскивание», или разметка |
| Календарь | То же для ресурсов с видом «календарь», плюс первый вид (по умолчанию повестка) |

Настройки сохраняются как `config` виджета в раскладке пользователя.
Добавленный пользователем канбан или календарь над ресурсом подчиняется тем же
правилам, что и класс: `dashboard/save` и `dashboard/get` отбрасывают виджет,
ресурс которого пользователь не может смотреть (или который потерял вид), а
данные идут через собственные эндпоинты ресурса, которые проверяют права ещё
раз. Как хосту добавить в диалог свои типы — в
[Расширении фронтенда](../frontend-extension.md#добавление-пользователем).

## Доска

`Widget\BoardWidget` — совместная доска на дашборде:
[раскладка доски](../layouts-reference.md#board-совместная-доска) в рамке
виджета, по умолчанию высотой в четыре ряда. Как и раскладка, только рисует:
пакет `dskripchenko/laravel-admin-board` строит её для доски, которую хранит,
с теми же свойствами.

```php
BoardWidget::make()->title('Доска спринта')->size(12)->rowSpan(4)
    ->endpoint('/boards/42')->user([...])->realtime([...])
```

В **Добавить виджет** её нет: виджету доски нужна доска, которую создаёт пакет.

## Размеры

Каждый widget имеет `size()` (1..12 cols, default 6) и опциональный
`rowSpan()` (1..6 rows × 140px, default по типу: stat=1,
chart/heatmap=2..3).

```php
ChartWidget::make()->size(8)->rowSpan(2);    // ~half-width, ~296px высота
StatsOverviewWidget::make()->size(3);        // quarter-width, default rowSpan=1
```

В edit-mode пользователь может override обе оси (drag за нижний-правый
угол).

## Polling

```php
ChartWidget::make()->title('Live signups')->refresh(30);  // каждые 30 секунд
```

Frontend считает минимальный `refresh` среди видимых виджетов и
пуллит `/api/admin/dashboard/widgets?key={slug}&period={p}` с этим
интервалом. Один таймер на весь dashboard.

## Edit-mode

Click "Редактировать" в toolbar. На каждом виджете overlays:

- **☰** drag-handle — reorder
- **⚙** configure — диалог настройки (title/size/type-specific)
- **×** remove (или hide для manifest-widget — soft override)
- **↘** resize — drag по обеим осям

`+ Add widget` — открывает type-picker. Custom-виджет получает
`slug = "custom.{type}.{timestamp}"`.

Save → POST `/api/admin/dashboard/save` с полным массивом виджетов.
Сохраняется per-user в `admin_dashboard_layouts`.

## Per-user override'ы

Модель:

```
Manifest объявляет widgets (host-код задаёт canonical layout).
User layout (DashboardLayout row) сидит поверх — те же slug'и, разные
{size, position, hidden, rowSpan}; плюс custom-добавленные виджеты.
```

Если manifest меняется (новый widget в коде), он появляется в конце
user grid'а по умолчанию.

### Несколько виджетов одного класса

Дашборд различает виджеты по slug, а slug виджета берётся из его класса — так
что два `ChartWidget` делили бы один. Не делят: второй и следующие экземпляры
получают `-2`, `-3` в порядке объявления (`chart`, `chart-2`). Первый
сохраняет slug как есть, так что сохранённый раньше layout указывает на него
же.

Суффикс зависит от порядка объявления, поэтому если порядок может меняться,
назовите экземпляры — сохранённые layout'ы останутся привязаны к нужному
виджету:

```php
public function widgets(): array
{
    return [
        ChartWidget::make()->withSlug('revenue')->title('Выручка'),
        ChartWidget::make()->withSlug('signups')->title('Регистрации'),
    ];
}
```

## Права доступа

Закрыть можно и дашборд, и каждый виджет:

```php
final class SalesDashboardScreen extends DashboardScreen
{
    public function permission(): array|string|null
    {
        return 'sales.dashboard';            // массив — нужны все права
    }

    public function widgets(): array
    {
        return [
            RevenueWidget::make()->permission('sales.revenue'),
            OrdersWidget::make()->canSee(fn () => auth('admin')->user()?->is_manager),
        ];
    }
}
```

Правила проверяются на сервере везде, где отдаётся дашборд:

- дашборд, к которому у пользователя нет доступа, не попадает ни в манифест,
  ни в меню, а любой вызов `/api/admin/dashboard/*` для него отвечает `403`;
- виджет, который пользователю не положен, отбрасывается до вызова `data()` —
  его запросы не выполняются — в манифесте, в `dashboard/widgets` (смена
  периода и polling) и в `layout()`;
- сохранённый layout такой виджет не вернёт: `dashboard/get` и
  `dashboard/save` его вычищают.

Дорогие вычисления держите внутри `data()` виджета. То, что считается прямо в
`widgets()` при сборке списка (например `->stat('TOTAL', Article::count())`),
выполняется для каждого, кто может открыть дашборд, независимо от прав самого
виджета.

## Период

В тулбаре дашборда есть переключатель периода (7 / 30 / 90 дней / всё время).
Выбранный период уходит в `/api/admin/dashboard/widgets?key={slug}&period={p}`,
сохраняется для пользователя и передаётся каждому виджету как
`DashboardContext`:

```php
use Dskripchenko\LaravelAdmin\Widget\Widget;

class NewOrdersWidget extends Widget
{
    public function widgetType(): string { return 'stats'; }

    public function data(): array
    {
        $context = $this->dashboardContext();   // ->period, ->days(), ->from(), ->to()

        $count = $context->constrain(Order::query(), 'created_at')->count();

        return ['stats' => [['label' => 'Новые заказы', 'value' => $count]]];
    }
}
```

`DashboardContext::constrain($query, $column)` добавляет
`where($column, '>=', from)`, а для `all` оставляет запрос как есть. Период — это
`all` или число дней с суффиксом `d` (`7d`, `14d`, `90d`).

Встроенные списочные виджеты включают фильтр через `withinPeriod()`:

```php
RecentListWidget::make()->model(Order::class)->column('number')->withinPeriod();
TableWidget::make()->model(Order::class)->withinPeriod('paid_at');
```

Экран дашборда может и сам читать период при сборке виджетов —
`$this->period()`, `$this->periodDays()` или `$this->dashboardContext()`: так
дашборды писались до появления контекста у виджетов. Виджеты, которым период
безразличен, работают как раньше.

Переключатель показывается, только если от периода что-то зависит: виджет читает
`dashboardContext()` в `data()`, помечен `->periodAware()` (или
`withinPeriod()`), либо экран читает период в `widgets()`. Задать набор явно:

```php
public function periods(): ?array
{
    return ['7d', '14d', '30d'];   // [] скрывает переключатель, null — автоматически
}

public function defaultPeriod(): string
{
    return '14d';
}
```

## Custom widget

```php
namespace App\Admin\Widgets;

use Dskripchenko\LaravelAdmin\Widget\Widget;

class WeatherWidget extends Widget
{
    public static function slug(): string { return 'weather'; }
    public function widgetType(): string { return 'weather'; }
    public function data(): array
    {
        return ['temp' => 23, 'icon' => 'sunny', 'city' => 'Москва'];
    }
}
```

```php
public function widgets(): array
{
    return [WeatherWidget::make()->title('Погода')->size(3)];
}
```

Frontend регистрирует Vue-компонент для этого типа:

```ts
import { registerWidget } from '@dskripchenko/laravel-admin'
import WeatherWidget from './WeatherWidget.vue'
registerWidget('weather', WeatherWidget)
```

## Виджеты от плагинов

Пакету негде объявить виджет — класс дашборда принадлежит хосту. Поэтому
`$admin->widgets([...])` регистрирует классы, а любой `DashboardScreen` текущей
панели подхватывает их сам, после собственных:

```php
public function boot(Admin $admin): void
{
    $admin->widgets([QueueDepthWidget::class]);
}
```

Виджет собирается через контейнер, так что зависимость можно попросить в
конструкторе. Такие виджеты появляются везде, где отдаётся дашборд, — в
манифесте, в обновлении `dashboard/widgets` и в сохранённых layout'ах — по тем
же правилам доступа, что и объявленные: виджет плагина с `permission()` видят
только те, у кого это право. Дубли отсекаются по slug: если хост поставил тот же виджет сам —
со своим заголовком или размером, — второй копии не появится. Виджет, который не
удалось собрать, пропускается: сломанный биндинг плагина не должен ронять
дашборд.

До 1.30.0 у этого реестра не было ни одного читателя — зарегистрированный виджет
не появлялся нигде.

## Индикаторы в шапке

Соседний механизм для того же случая «пакету есть что сказать, а места нет»:
`$admin->statusIndicators([...])` и интерфейс
`Dskripchenko\LaravelAdmin\Status\StatusIndicator`. Панель рисует, плагин
отвечает — см. [system.status](../api/system.md).

В шапке это одна кнопка, сколько бы индикаторов ни было. Пока у всех статус
`ok`, кнопки нет вовсе. Как только что-то не в порядке, она появляется: иконка
цвета худшего статуса, число индикаторов не в порядке, а по клику меню со
списком, худшие выше. В пункте меню виден `label`, под ним `detail`, а клик
ведёт на `url` (путь внутри панели открывается без перезагрузки страницы,
адрес `http(s)://` в новой вкладке; без `url` пункт только сообщает). До
1.91.0 каждый индикатор был отдельным чипом в шапке, и три подряд сдвигали поиск
и хлебные крошки.

## См. также

- [Screens](screens.md) — `DashboardScreen` наследует `Screen`
- [Permissions](permissions.md)
- [Архитектура](../architecture.md) — форма `toArray()` виджета
