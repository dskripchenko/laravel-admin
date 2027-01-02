---
title: Справочник API
audience: developer
status: stable
locale: ru
translated_from: en/api-reference.md
translated_at: 2026-10-02
---

# Справочник API

SPA админки общается с бэкендом JSON-запросами к `/api/admin/...`. Все ответы
приходят в конверте `{success, payload}` из `dskripchenko/laravel-api`.
Префикс следует за `config('laravel-api.prefix')`: при `api/v1` API админки
переезжает на `/api/v1/admin/...`.

Здесь — сводная карта эндпоинтов. Подробные контракты отдельных групп
(тела запросов, ответы, коды ошибок) — в разделе [API](api/README.md).

## Конверт

```json
{
  "success": true,
  "payload": { ... }
}
```

Ошибка:

```json
{
  "success": false,
  "payload": {
    "errorKey": "validation",
    "message": "...",
    "messages": { "field": ["..."] }
  }
}
```

HTTP-коды: 200 / 304 / 401 / 403 / 404 / 422 / 429 / 500.

Спецификация OpenAPI 3.0 генерируется автоматически и доступна по
`/api/admin/doc` (страница [@dskripchenko/openapi](https://github.com/dskripchenko/openapi) — та же, что laravel-api отдаёт на `/api/doc`) — см. [Спецификация OpenAPI](#спецификация-openapi).

## Эндпоинты

Базовый префикс: `/api/admin/`.

### system

| Метод | Путь | Что возвращает |
|---|---|---|
| GET | `system/bootstrap` | Стартовые данные SPA (CSRF, локаль, тема, бренд, пользователь, manifestVersion). Публичный. |
| GET | `system/manifest` | Полный манифест. Требует входа. Кешируется по ETag. |
| GET | `system/me` | Краткие данные текущего администратора. |
| GET | `system/menu` | Дерево sidebar (заданное вручную + автоматическое). |
| GET | `system/search` | Глобальный поиск (палитра ⌘K). |
| GET | `system/locales` | Доступные локали. Публичный. |
| POST | `system/setLocale` | Сохранить локаль пользователя. Публичный. |
| GET | `system/permissions` | Все зарегистрированные группы прав. |
| GET | `system/plugins` | Загруженные плагины. |
| GET | `system/status` | Индикаторы статуса для верхней панели (не кешируются). |
| GET | `system/theme` | Текущая тема. Публичный. |
| POST | `system/setTheme` | Сохранить тему пользователя. Публичный. |

### auth

| Метод | Путь | |
|---|---|---|
| POST | `auth/login` | Email + пароль → сессия. Если включена 2FA, вместо входа отвечает `success: false`, `errorKey: two_factor_required` и `challenge_token` (живёт 5 минут). |
| POST | `auth/twoFactorChallenge` | `challenge_token` + TOTP-код. |
| POST | `auth/twoFactorRecovery` | Резервный код. |
| POST | `auth/logout` | |
| POST | `auth/forgotPassword` | |
| POST | `auth/resetPassword` | |
| POST | `auth/verifyEmail` | |
| POST | `auth/resendEmailVerification` | |
| POST | `auth/startImpersonation` | Администратор входит от имени другого пользователя; в журнал аудита — `impersonation.started`. Цель, которая не может работать в панели, — 422 `target_cannot_sign_in`. |
| POST | `auth/stopImpersonation` | Возврат к администратору (`impersonation.stopped`); работает, даже если цель потеряла доступ к панели. |
| GET | `auth/previewRoles` | Роли, как которые можно посмотреть панель. |
| POST | `auth/startRolePreview` | Смотреть панель как роль. |
| POST | `auth/stopRolePreview` | Вернуться к своим ролям. |

### profile

| Метод | Путь | |
|---|---|---|
| GET | `profile/show` | |
| POST | `profile/update` | |
| POST | `profile/changePassword` | |
| GET | `profile/twoFactorStatus` | `enabled`, `confirmed_at`, `recovery_codes_remaining`. |
| POST | `profile/twoFactorEnable` | Новый `secret`, URI для QR-кода `qr_uri` и `recovery_codes`; до подтверждения 2FA не активна. |
| POST | `profile/twoFactorConfirm` | Проверка первого кода. |
| POST | `profile/twoFactorDisable` | |
| POST | `profile/twoFactorRegenerateCodes` | |
| GET | `profile/tokensList` | (Sanctum) |
| POST | `profile/tokenCreate` | |
| POST | `profile/tokenRevoke` | |

### dashboard

| Метод | Путь | |
|---|---|---|
| GET | `dashboard/get?key={slug}` | Раскладка, сохранённая пользователем (или null). |
| POST | `dashboard/save` | Сохранить раскладку пользователя. |
| POST | `dashboard/savePeriod` | Сохранить выбранный пользователем период, не трогая раскладку. |
| POST | `dashboard/reset` | Удалить пользовательскую раскладку (вернуться к манифесту). |
| GET | `dashboard/widgets?key={slug}&period={p}` | Перезапросить данные виджетов (для polling и смены периода). |

### Ресурсы (свои для каждого Resource)

Для каждого зарегистрированного Resource префикс — `{slug}/`:

| Метод | Путь | |
|---|---|---|
| GET | `{slug}/meta` | Метаданные ресурса (поля, колонки, фильтры, actions, экраны). |
| POST | `{slug}/search` | Список с фильтрами, сортировкой и пагинацией. Тело: `{filters, q, order: [{column, direction}], page, per_page, ids?, group_by?}`. |
| POST | `{slug}/summary` | Агрегаты для списка (sum/avg/count). |
| GET | `{slug}/read?id={id}` | Одна запись. |
| POST | `{slug}/create` | |
| POST | `{slug}/update` | |
| POST | `{slug}/inlineUpdate` | Изменение одного поля. |
| POST | `{slug}/delete` | |
| POST | `{slug}/restore` | Только для ресурсов с `SoftDeletes`. |
| POST | `{slug}/forceDelete` | Только для ресурсов с `SoftDeletes`. |
| POST | `{slug}/replicate` | Только если `replicable()`. |
| POST | `{slug}/reorder` | Только если `reorderable()`. |
| POST | `{slug}/board` | Только при `kanban()`. Колонки канбана с порцией карточек в каждой. Тело: `{filters, q}` списка, а также `column` и `offset` для следующей порции одной колонки, `limit`. |
| POST | `{slug}/boardMove` | Только при канбане без `readonly()`. Тело: `{id, value, lane?, position?}` плюс `{filters, q}` списка (для `position` — индекса карточки в целевой колонке). Требует `update`. |
| POST | `{slug}/calendar` | Только при `calendar()`. События, чей интервал пересекается с `{from, to}` (`Y-m-d`, включительно), с `{filters, q}` списка. |
| POST | `{slug}/calendarMove` | Только при календаре без `readonly()`. Тело: `{id, start, end?}` (`Y-m-d` или `Y-m-d H:i`). Требует `update`. |
| GET/POST | `{slug}/export?format=csv` | `format`: `csv` (по умолчанию), `xlsx`, `pdf` — какие экспортёры установлены; `columns[]` сужает набор колонок. |
| POST | `{slug}/action` | Общий диспетчер actions. Тело: `{key, ids[], payload}`. |
| GET | `{slug}/listScreen` | Скомпилированный снимок `GeneratedListScreen`. |
| GET | `{slug}/treeScreen` | Только для иерархических ресурсов. |
| POST | `{slug}/tree` | Узлы дерева (иерархические ресурсы). |
| GET | `{slug}/createScreen` | |
| GET | `{slug}/editScreen?id={id}` | |
| GET | `{slug}/viewScreen?id={id}` | |
| POST | `{slug}/listener` | Реактивные части формы (`Layout::listener`); только если они в форме есть. |

Action, которую ресурс не поддерживает, не регистрируется и отвечает 404.

Сохранённые представления: `{slug}_views/{list,create,update,delete}` —
регистрируются только для ресурсов, у которых `savedViews()` возвращает `true`.

### Экраны (свои для каждого Screen)

Для каждого зарегистрированного кастомного экрана префикс — `{slug}/`:

| Метод | Путь | |
|---|---|---|
| GET | `{slug}/state` | Результат `Screen::compile()`. |
| POST | `{slug}/runMethod` | Тело: `{method, payload, parameters?}`. |
| POST | `{slug}/listener` | Реактивные части формы. |

### Настройки (свои для каждого SettingsResource)

Префикс `settings_{slug}/`:

| Метод | Путь | |
|---|---|---|
| GET | `settings_{slug}/meta` | |
| GET | `settings_{slug}/read` | |
| POST | `settings_{slug}/update` | |

Панель рисует группу формой на `/settings/{slug}` (компонент `SettingsPage`,
его можно заменить через `createAdminApp({ pages: { settings } })`): поля
берутся из `meta`, значения из `read`, «Сохранить» отправляет их в `update`,
ошибки проверки из `422` встают на поля. Тот, у кого есть `.view`, но нет
`.update`, видит поля выключенными и без кнопки «Сохранить».

### audit

| Метод | Путь | |
|---|---|---|
| GET | `audit/list` | Все записи журнала аудита (фильтры: `subject_type`, `subject_id`, `actor_type`, `actor_id`, `event`, `from`, `to`). |
| GET | `audit/timeline?subject_type=&subject_id=` | Хронология одной записи. |

### notifications

| Метод | Путь | |
|---|---|---|
| GET | `notifications/list?type=all|unread|read` | |
| GET | `notifications/unread` | Для опроса счётчика на колокольчике. |
| POST | `notifications/markAsRead` | |
| POST | `notifications/markAllAsRead` | |
| POST | `notifications/destroy` | |

### launcher

| Метод | Путь | |
|---|---|---|
| GET | `launcher/state` | Ярлыки панели приложений у человека и те, что он может добавить. |
| POST | `launcher/layout` | Сохраняет раскладку человека, `{pinned: [keys]}`. |
| POST | `launcher/reset` | Возвращает умолчания. |

См. [Панель приложений](concepts/launcher.md#6-http-api).

### import

| Метод | Путь | |
|---|---|---|
| POST | `import/upload` | Загрузить CSV/XLSX в папку пользователя на `admin.imports.disk`. Все шаги импорта требуют `importable()` у ресурса и права `{permission}.create`. |
| POST | `import/preview` | Заголовки, пример строк и автоматическое сопоставление колонок. |
| POST | `import/start` | Запустить импорт: колонки — только на поля формы создания, строки — через валидацию и `fillModel()`. |
| GET | `import/status?id={id}` | Ход процесса импорта — владельцу или обладателю `{permission}.create`. |

### uploads

| Метод | Путь | |
|---|---|---|
| POST | `uploads/upload` | Загрузка произвольного файла. |
| POST | `uploads/image` | Загрузка изображения (её использует Wysiwyg). |
| GET | `uploads/serve?disk=&path=` | Отдать сохранённый файл из `admin.uploads.servable_disks`: диск по имени — только `admin.uploads.directory`, диск ключом — перечисленные каталоги (`'*'` — весь). |

### delayed (долгие задачи)

| Метод | Путь | |
|---|---|---|
| POST | `delayed/run` | Запустить процесс в очереди. Только разрешённые обработчики. |
| GET | `delayed/status?uuid={u}` | Опрос прогресса — тому, кто запустил, обладателям прав обработчика из белого списка или `admin.delayed.status_permission`. |

## Кеширование

- **Манифест** — ETag равен `version` манифеста (sha256 от версии пакета и
  содержимого, которое собирается для конкретной локали и панели, поэтому
  меняется и вместе с правами). С `If-None-Match` придёт 304.
- **Bootstrap** — не кешируется (CSRF-токен на каждый запрос).
- **Остальные эндпоинты** — без HTTP-кеша (требуют входа, запросы быстрые).

## Ограничение частоты запросов

По умолчанию `240/мин` на все эндпоинты админки
(`config('admin.api.throttle')`, `'240,1'`), плюс отдельные лимиты на вход:

- `auth/login`, `auth/twoFactorChallenge`, `auth/twoFactorRecovery` — 5/мин
  (`config('admin.auth.login_throttle')`, `'5,1'`)
- `auth/forgotPassword` — 3 за 5 минут
- `auth/resendEmailVerification` — 3/мин

## Спецификация OpenAPI

```
GET /api/admin/doc                    # API reference (interactive)
GET /api/admin/doc/specs/admin.json   # JSON-спецификация для этой страницы
GET /api/doc/admin                    # JSON-спецификация через laravel-api
```

Читать документацию может только вошедший в панель пользователь с правом
`admin.api_docs.permission` (по умолчанию `admin.systems.api-docs`); в
`production` она по умолчанию выключена (`admin.api_docs.enabled`, env
`ADMIN_API_DOCS_ENABLED`). Остальным — `404`, а на странице `/api/doc`
laravel-api версии панелей скрыты. Подробно — [api/README.md](api/README.md).

Страница включена по умолчанию; если `config('admin.openapi.ui')`
(env `ADMIN_OPENAPI_UI`) задан чем-то кроме `reference` (или `scalar` —
значения до 1.56), маршрут не регистрируется, а штатный `/api/doc` из
laravel-api остаётся. На странице — имя панели, её локаль и CSP nonce; скрипт
берётся из `admin.openapi.script` (env `ADMIN_OPENAPI_SCRIPT`), иначе из
`laravel-api.documentation.script` — локальную копию публикует
`php artisan api:doc-assets`. Try-it, прокси, хранение учётных данных и языки
примеров следуют `laravel-api.documentation`. Каждая версия передаётся странице
со слагом DocLink, поэтому якоря `DocLink::url()` открывают свою операцию.

Операции ресурсов описываются для каждого ресурса отдельно. `create` и
`update` перечисляют собственные поля ресурса — они строятся из `fields()` и
`validationRules()`: типы, форматы, обязательность, перечисления из опций и
границы. `search`, `export`, `action`, `reorder`, `inlineUpdate` и `update`
группы настроек описывают то, что зависит от ресурса (фильтры, сортируемые и
экспортируемые колонки, ключи actions, редактируемые колонки, значения
настроек). Контроллер, обслуживающий много маршрутов, может поступить так же:
объявите `@input [method]` и укажите в этом методе тип
`Dskripchenko\LaravelApi\Services\OpenApi\OperationContext` — в него придут
ключ контроллера и action описываемого маршрута.

`php artisan api:lint --strict` проверяет разметку, в том числе находит
actions, которые валидируют входные данные, но не объявляют их
(`input.undeclared`).

## См. также

- [Архитектура](architecture.md) — устройство манифеста и конверта
- [Frontend-расширение](frontend-extension.md) — добавление своих эндпоинтов
- [API](api/README.md) — подробные контракты по группам эндпоинтов
