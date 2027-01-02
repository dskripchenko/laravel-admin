# dskripchenko/laravel-admin

> 🌐 [English](../../README.md) · **Русский** · [Deutsch](../de/README.md) · [中文](../zh/README.md)

Конструктор админ-панели для Laravel в духе Orchid — с собственным Vue 3 SPA-фронтендом.

[![npm](https://img.shields.io/npm/v/@dskripchenko/laravel-admin?label=%40dskripchenko%2Flaravel-admin)](https://www.npmjs.com/package/@dskripchenko/laravel-admin)
[![Packagist](https://img.shields.io/packagist/v/dskripchenko/laravel-admin)](https://packagist.org/packages/dskripchenko/laravel-admin)
[![License](https://img.shields.io/packagist/l/dskripchenko/laravel-admin)](../../LICENSE)

**Живое демо: [laravel-admin.dskripchenko.space](https://laravel-admin.dskripchenko.space)** — магазин и блог с несколькими тысячами
записей, витрина, где каждое поле, раскладка и действие показывают свой
исходный код, и эта документация прямо в панели. Без регистрации: на странице
входа выберите администратора, редактора или наблюдателя; данные сбрасываются
каждый час.

```php
Admin::resources([UserResource::class, ArticleResource::class]);
Admin::screen([ContactScreen::class, SystemStatusScreen::class]);
Admin::menu()->add(
    MenuNode::make('content', 'Контент')->icon('book')->children([
        MenuNode::resource('articles'),
        MenuNode::dashboard('analytics'),
    ]),
);
```

## Что внутри

- **CRUD-pipeline** — объявите Eloquent-модель как `Resource` и
  получите list/create/edit/view-страницы автоматически.
- **Кастомные Screen'ы** — формы, отчёты, дашборды и любые non-CRUD
  страницы через `Admin::screen()`. State, layout, command-bar,
  валидация, permissions.
- **Иерархическое меню** — fluent API `Admin::menu()->add(MenuNode::...)`,
  любая глубина, auto-resolve `resource()`/`screen()`/`dashboard()`.
- **30+ типов полей** — Input/Number/Select/Combobox/DatePicker/
  ColorPicker/FileUpload/Wysiwyg/Markdown/TranslatableInput/Repeater/
  RelationSelect/Cascader/TreeSelect/Slug/KeyValue/TagsInput/...
- **15+ layout'ов** — Rows/Columns/Tabs/Wizard+Step/Block/Modal/Drawer/
  Wrapper/Infolist/Dashboard/Accordion/View/...
- **Таблицы** — sortable/searchable колонки, presets, фильтры,
  inline-edit, summary, saved views, group-by, polling, экспорт
  (CSV/XLSX/PDF).
- **Dashboard** — 8 типов виджетов (Stats/Chart/RecentList/Markdown/
  Iframe/Table/Heatmap/Gauge), per-user layout-override'ы, drag/resize,
  polling.
- **Auth & RBAC** — multi-guard; отдельная таблица `admin_users` или ваши
  существующие пользователи ([стратегия shared](integration.md#2-кто-входит-dedicated-или-shared)),
  роли, 2FA TOTP, профиль, impersonation, сброс пароля, подтверждение email.
- **Audit** — append-only журнал админских действий
  (`AuditLog` + trait `Loggable`).
- **Settings** — singleton-страницы конфигурации.
- **Уведомления** — bell-badge + drawer (Database notifications).
- **Панель приложений**: кнопка в верхней панели и боковая панель ярлыков на
  другие приложения, со счётчиками и личной раскладкой каждого.
- **API-токены** — Sanctum в Profile (опционально).
- **Темы** — light/dark + per-user, дизайн-токены `@dskripchenko/ui`.
- **i18n** — locale-resolver (6 уровней приоритета),
  `TranslatableField`-bridge с `dskripchenko/laravel-translatable`.
- **Tenancy** — `TenantResolver` / `TenantContext` / trait
  `TenantScoped`. Стратегия — на стороне host'а, мы даём контракт.
- **Plugins** — интерфейс `AdminPlugin`; sister-pack'и используют тот же hook.
- **Тестирование** — `AdminTestCase`, trait'ы `ActsAsAdmin` и
  `InteractsWithAdminResources`.
- **OpenAPI 3.0** — генерируется из docblock-тегов `@input`/`@output`.

## Установка

```bash
composer require dskripchenko/laravel-admin
php artisan admin:install
```

Всё: SPA админки поставляется собранной, Node не нужен. Откройте
`/admin/login`. В [быстром старте](getting-started.md) — первый ресурс и
режим своей сборки для собственных Vue-компонентов.

Подключаете к приложению, где уже есть пользователи, свой API или прокси?
См. [подключение к существующему приложению](integration.md) — в том числе
`admin:install --shared`, чтобы в админку входили ваши пользователи.

### TypeScript

npm-пакет содержит объявления типов для ESM (`.d.ts`) и CommonJS (`.d.cts`).
Известное ограничение: CommonJS-проект с `"module": "node16"` и
`"skipLibCheck": false` получает ошибку TS1479 в файлах `.d.cts` пакета,
потому что они реэкспортируют ESM-объявления. С `"module": "nodenext"`,
`"moduleResolution": "bundler"` или `"skipLibCheck": true` ошибки нет.

## Документация

- [Быстрый старт](getting-started.md)
- [Подключение к существующему приложению](integration.md)
- [Архитектура](architecture.md)
- Концепции: [Ресурсы](concepts/resources.md) ·
  [Экраны](concepts/screens.md) ·
  [Виджеты и дашборды](concepts/widgets-and-dashboards.md) ·
  [Меню](concepts/menu.md) ·
  [Навигация](concepts/navigation.md) ·
  [Панель приложений](concepts/launcher.md) ·
  [Состояния и формы](concepts/states-and-forms.md) ·
  [Действия](concepts/actions.md) ·
  [Права доступа](concepts/permissions.md) ·
  [i18n](concepts/i18n.md) ·
  [Мультитенантность](concepts/tenancy.md)
- [Каталог полей](fields-reference.md)
- [Каталог layout'ов](layouts-reference.md)
- [Справочник API](api-reference.md)
- [Расширение фронтенда](frontend-extension.md)
- [Плагины фронтенда](frontend-plugins.md)
- [API плагина](plugin-api.md)
- [Тестирование](testing.md)
- [Руководство по миграции](migration-guide.md)
- [Глоссарий](glossary.md)
- [Участие в разработке](contributing.md)

Дополнительно, только на русском:

- [Контракты HTTP API](api/README.md) — спецификации всех эндпоинтов
- [Рецепты](recipes/README.md) — типовые сценарии с готовым кодом
- [Sister-пакеты](sister-packs/README.md) — спецификации опциональных пакетов

## Стек

- **PHP** ^8.2
- **Laravel** 11 / 12 / 13
- **Vue** ^3.4 + TypeScript + Pinia + Vue Router
- **Фронтенд** — готовая SPA ~350 KB gz JS + ~35 KB gz CSS; npm-библиотека
  для своей сборки ~260 KB gz (Vue, Pinia и UI-kit — внешние)
- **WYSIWYG** — по умолчанию `@dskripchenko/wysiwyg`; адаптеры Quill и
  TinyMCE входят в npm-пакет (`/quill`, `/tinymce`)

## Sister-пакеты

Опциональные расширения, ставь только нужные:

| Пакет | Назначение |
|---|---|
| `dskripchenko/laravel-admin-starter` | Ресурсы пользователей, ролей и журнала аудита |
| `dskripchenko/laravel-admin-media` | Медиа-библиотека (без Spatie/medialibrary) |
| `dskripchenko/laravel-admin-health` | Health checks (без Spatie/laravel-health) |
| `dskripchenko/laravel-admin-pulse` | Telemetry (без laravel/pulse) |
| `dskripchenko/laravel-admin-jobs` | Failed jobs / batches viewer |

## Contributing

См. [CONTRIBUTING.md](../../.github/CONTRIBUTING.md). PR'ы welcome.

## Лицензия

[MIT](../../LICENSE) © Denis Skripchenko
