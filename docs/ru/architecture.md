---
title: Архитектура
audience: developer
status: stable
locale: ru
translated_from: en/architecture.md
translated_at: 2026-10-02
---

# Архитектура

Высокоуровневое описание дизайна `laravel-admin`. Подробный
архитектурный документ с обоснованием решений — в
`docs/internal/architecture.md` в репозитории (~1500 строк).

## Цели

1. **Resource-first.** Большинство страниц в админке — CRUD. Объяви
   Eloquent-модель как `Resource` и получи list/create/edit/view
   автоматически.
2. **Композируется за пределы CRUD.** Примитивы `Screen`/`Layout`/
   `Field`/`Action` позволяют делать non-CRUD страницы (формы, отчёты,
   дашборды) через тот же render-pipeline.
3. **JSON-driven SPA.** Один bundle от `@dskripchenko/laravel-admin`,
   гидратируется из manifest'а. Host пишет PHP, SPA рендерит.
4. **Без vendor lock-in.** Editor / charts / file-storage / queue —
   pluggable. Sister-pack'и опциональны.
5. **Multi-tenant ready.** Резолвинг tenant'а на стороне host'а; мы
   даём контракты (`TenantResolver`/`TenantContext`/`TenantScoped`).

## Высокоуровневый flow

Запрос к API админки проходит через один модуль, который отдаёт его методу, скомпилированному панелью для ресурса, настроек или экрана:

```mermaid
flowchart TB
    req([HTTP-запрос]) --> module["AdminApiModule<br>RunVersionMiddleware выбирает стек"]
    module --> methods["AdminApi::getMethods()"]
    methods --> system["system · auth · profile<br>dashboard · audit · …"]
    methods --> resources["resources<br>ResourceCompiler"]
    methods --> settings["settings<br>SettingsCompiler"]
    methods --> screens["screens<br>ScreenCompiler"]
    screens --> controller["ScreenController::state / runMethod"]
    controller --> compile["Screen::compile()<br>state · layout · command_bar"]
```

SPA стартует с bootstrap, загружает манифест и меню и строит по ним маршруты; дальше каждая страница запрашивает у API свои данные:

```mermaid
sequenceDiagram
    autonumber
    actor U as Пользователь
    participant S as SPA
    participant A as API админки
    U->>S: Открывает /admin
    S->>S: createAdminApp(bootstrap)
    S->>A: system/manifest (If-None-Match)
    A-->>S: Манифест или 304
    S->>A: system/menu
    A-->>S: Дерево меню
    S->>S: Маршруты из манифеста
    U->>S: Открывает /admin/r/articles
    S->>A: POST articles/search
    A-->>S: Строки по колонкам и фильтрам манифеста
```

## PHP-слои

| Слой | Что | Файл |
|---|---|---|
| `Admin` | Manager-фасад. Точка входа для `resources/screen/menu/...`. | `src/Admin.php` |
| `Resource` | Обёртка модели: fields/columns/filters/actions. | `src/Resource/Resource.php` |
| `Screen` | Абстрактная страница (`query`/`layout`/`commandBar`). | `src/Screen/Screen.php` |
| `Field` | Дескриптор формы. | `src/Field/*` |
| `Layout` | Renderable-контейнер (Rows/Columns/Tabs/...). | `src/Layout/*` |
| `Action` | Button/Link/Bulk/Modal/Async. | `src/Action/*` |
| `Filter` | Табличный фильтр. | `src/Filter/*` |
| `Widget` | Плитка дашборда. | `src/Widget/*` |
| `MenuNode/MenuRegistry` | Иерархическое дерево sidebar'а. | `src/Menu/*` |
| `Permission` | RBAC (Role/Permission, AdminAccess middleware). | `src/Permission/*` |
| `Audit` | `AuditLog` + trait `Loggable`. | `src/Audit/*` |
| `Settings` | Singleton-страницы конфига. | `src/Settings/*` |
| `Tenancy` | Контракты Resolver/Context. | `src/Tenancy/*` |
| `Plugin` | Интерфейс `AdminPlugin`, `PluginRegistry`, `ProvidesFrontend`, `ProvidesApi`. | `src/Plugin/*` |
| `Theme/I18n` | ThemeManager, LocaleResolver. | `src/Theme/*`, `src/I18n/*` |
| `Http/AdminApi` | Маппит всё выше в `getMethods()` для laravel-api. | `src/Http/AdminApi.php` |

## Frontend-слои

| Слой | Что | Путь |
|---|---|---|
| `createAdminApp` | Точка входа: client, stores, router, registries, mount. | `resources/ts/createAdminApp.ts` |
| Stores (Pinia) | auth/manifest/menu/theme/locale/notifications/launcher/resourceIndex/resourceForm/screen/dashboard. | `resources/ts/stores/*` |
| Router | `buildRoutesFromManifest` + auth-guard + title-guard. | `resources/ts/router/*` |
| Render | `FieldRenderer`, `LayoutRenderer`, `WidgetRenderer`, `provideFormState`. | `resources/ts/components/render/*` |
| Pages | `HomePage`, `ResourceIndexPage`, `ResourceFormPage`, `ResourceViewPage`, `ScreenPage`, `DashboardPage`, `ProfilePage`, `ImportWizardPage`, `FieldGalleryPage`. | `resources/ts/components/*` |
| Shell | `AdminApp`, `AdminTopBar`, `AdminSidebar`, `AdminSidebarNode`, `BrandLogo`, `NotificationsDrawer`, `LauncherButton`, `LauncherDrawer`, `AdminDrawerShell`. | `resources/ts/components/shell/*` |

## Ключевые контракты

### Manifest

Single source of truth для SPA, отдаётся `/api/admin/system/manifest`:

```json
{
  "version": "3f9a0c…",
  "locale": "ru",
  "panel": "admin",
  "resources": [{ "slug": "articles", "label": "Статьи", "fields": [...], ... }],
  "screens":   [{ "slug": "contact", "name": "Связаться", "permission": null }],
  "settings":  [{ "slug": "brand", "fields": [...] }],
  "dashboards":[{ "slug": "content", "label": "Аналитика", "widgets": [...] }],
  "plugins":   [...],
  "permissions": []
}
```

Кэшируется через ETag (`If-None-Match` / `304`).

### Screen::compile()

Универсальный payload для любого Screen'а:

```json
{
  "state": { "form_field": "value" },
  "name": "Связаться",
  "description": "Свяжитесь с командой",
  "layout": [ { "type": "rows", "children": [...] } ],
  "command_bar": [ { "kind": "action", "type": "button", "name": "send" } ],
  "permissions": [],
  "etag": "0123abcd..."
}
```

### Action dispatch

Действие вызывает метод на стороне PHP. Действие `Screen` идёт в
`ScreenController::runMethod` и называет публичный метод экрана:

```json
{ "method": "send", "payload": { "form_field": "value" } }
```

Путь действия экрана — от клика до того, что видит пользователь:

```mermaid
sequenceDiagram
    actor U as Пользователь
    participant S as SPA
    participant C as ScreenController
    participant X as Screen
    U->>S: Клик по Button с ->method('send')
    S->>+C: runMethod {method, payload}
    C->>C: AdminAccess проверяет permission()
    C->>+X: send(state)
    alt Валидация не прошла
        X-->>C: ValidationException
        C-->>S: 422 с ошибками полей
    else Успех
        X-->>-C: array
        C-->>-S: payload: message, state, alerts, refresh, redirect_url
    end
    S->>U: Тост, новое состояние или переход
```

Действие `Resource` идёт в `ResourceController::action`: оно называет
действие по ключу и передаёт выбранные записи, а метод ресурса вызывается как
`$resource->{method}(array $ids, array $payload)`:

```json
{ "key": "publish", "ids": [1, 2], "payload": {} }
```

Оба возвращают нормализованный shape:
`message`, `alerts`, `state`, `refresh`, `redirect_url`,
`download_url`.

## Permissions model

- Permission — строка: `admin.{resource}.{action}` (например
  `admin.articles.update`).
- Wildcards: `admin.articles.*`, `*`.
- Roles держат списки permissions (`Role::permissions = ['*']`).
- Users держат roles. `User::hasAccess($p)` транзитивно проверяет.
- Middleware `AdminAccess` гейтит на каждом действии.
- `ResourceCompiler` авто-привязывает правильный `AdminAccess:{p}` к
  каждому сгенерированному route'у.

## Pluggable области

| Область | Default | Как переопределить |
|---|---|---|
| WYSIWYG | `@dskripchenko/wysiwyg` | `registerField('wysiwyg', QuillField)` |
| File storage | `config('admin.uploads.disk')` (`ADMIN_UPLOADS_DISK`, по умолчанию `local`) | конфиг / диски host'а |
| PDF rendering | `dskripchenko/php-pdf`, если установлен | `admin.exports.pdf.options.php-pdf` |
| Charts | Built-in SVG widgets | `registerWidget('chart', MyChart)` |
| Auth guard | `auth.guard = admin` | config |
| User model | `AdminUser` | host `Authenticatable` |
| Источник локали | `LocaleResolver`, 6 уровней | `admin.ui.default_locale` и остальной конфиг |

## См. также

- [Глоссарий](glossary.md) — терминология
- [API reference](api-reference.md) — REST-эндпоинты
- [Frontend extension](frontend-extension.md) — свои компоненты на стороне host'а
