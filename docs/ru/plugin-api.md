---
title: API плагина
audience: developer
status: stable
locale: ru
translated_from: en/plugin-api.md
translated_at: 2026-12-30
---

# API плагина

Пакет-плагин может добавить в API панели свои точки входа: собственные
контроллеры, которые работают так же, как контроллеры панели, за тем же входом
и описаны в OpenAPI-документе панели. Для этого пакету больше не нужны
собственные маршруты.

Это серверная часть плагина. Скрипт, который работает в браузере, описан в
разделе [Плагины фронтенда](frontend-plugins.md). Они независимы друг от друга,
у плагина может быть любой из них или оба.

## 1. Объявление контроллеров

`AdminPlugin`, который реализует ещё и `ProvidesApi`, возвращает свои
контроллеры в формате `AdminApi::getMethods()`:

```php
use Dskripchenko\LaravelAdmin\Admin;
use Dskripchenko\LaravelAdmin\Permission\Middleware\AdminAccess;
use Dskripchenko\LaravelAdmin\Plugin\AdminPlugin;
use Dskripchenko\LaravelAdmin\Plugin\ProvidesApi;

final class ReportsPlugin implements AdminPlugin, ProvidesApi
{
    public function name(): string { return 'reports'; }
    public function version(): string { return '1.0.0'; }
    public function register(): void {}
    public function boot(Admin $admin): void {}

    public function apiControllers(): array
    {
        return [
            'reports' => [
                'controller' => ReportsController::class,
                'actions' => [
                    'summary' => ['method' => ['get']],
                    'export' => [
                        'method' => ['post'],
                        'middleware' => [AdminAccess::class.':admin.reports.export'],
                    ],
                ],
            ],
        ];
    }
}
```

Ключ становится сегментом URL: действия выше отвечают по адресам
`/api/admin/reports/summary` и `/api/admin/reports/export`. В ключе строчные
буквы, цифры, `_` и `-`, начинается он с буквы.

- **Спрашивают только плагины своей панели.** Плагин, зарегистрированный для
  панели `client`, добавляет контроллеры в API этой панели и больше ни в чьё
  (см. [Несколько панелей](integration.md#4-несколько-панелей)).
- **Занятый ключ это ошибка.** Ключ уже держит встроенный контроллер
  (`system`, `auth`, `profile`, `notifications` и другие), slug ресурса,
  страницы настроек (`settings_{slug}`), экрана или контроллер другого плагина.
  Запуск падает с сообщением, где названы плагин и ключ. Ничего не подменяется
  молча.
- **Неверное объявление тоже останавливает запуск:** ключ, который не годится
  в сегмент URL, `controller`, которого нет как класса, пустой `actions`.
- **Плагин, у которого `apiControllers()` бросает исключение,** попадает в
  `report()` и пропускается, как ресурс, который бросает исключение. Панель
  продолжает работать.
- `apiControllers()` вызывается при построении маршрутов. Ему не должны быть
  нужны ни запрос, ни база данных.

## 2. Что получают действия

- **Вход и middleware панели.** Анонимный вызов получает `401`, как и на
  встроенном действии. Применяется и API-middleware самой панели.
- **Права вы запрашиваете сами.** Добавьте `AdminAccess::class.':право'` в
  `middleware` действия, как в примере.
- **Отказ от защиты задаётся явно.** `'exclude-middleware' => [AdminAuth::class]`
  открывает действие анонимным вызовам, как открыт `login` панели. Делайте так
  только с тем, что должно быть публичным.
- **Демо-режим.** Шаблоны `admin.demo.blocked` подходят к действиям плагина в
  виде `controller.action` (`reports.export`), как и к любым другим.
- **Текущий человек.** Берите его из гарда панели, чтобы код работал в любой
  панели: `Auth::guard(Panels::currentGuard())->user()`.

Контроллер наследует `Dskripchenko\LaravelApi\Controllers\ApiController` и
отвечает через `$this->success([...])`, как контроллеры панели.

## 3. Описание действий

Действия плагина попадают в справочник панели (`/api/doc`) и проверяются
командой `php artisan api:lint`. Описание берётся из докблоков:

```php
/**
 * The totals for a period.
 *
 * @input string ?$from
 * @input string ?$to
 *
 * @output integer $orders
 * @output string $period
 *
 * @security AdminSession
 */
public function summary(Request $request): JsonResponse
```

- В `@security` указывают `AdminSession` (cookie браузера) или `AdminBearer`
  (персональный токен). Обе схемы определяет панель.
- Поля `@output` описывают данные ответа `200`. Как только у действия есть
  хотя бы одна строка `@response`, эти строки образуют весь список ответов, а
  `@output` больше не строит `200`. Поэтому `200` нужно назвать среди них.
- `@response` может ссылаться на шаблоны самой панели (`SuccessResponse`,
  `ValidationErrorResponse`, `ForbiddenErrorResponse` и остальные из
  `AdminApiCommonSchemas`). Свои шаблоны плагин пока добавить не может: для
  собственных данных используйте поля `@output`.

## 4. Тесты

laravel-api хранит подготовленные методы в статическом кеше. Тест, который
регистрирует плагин после запуска приложения, сбрасывает его:

```php
$registry = app(PluginRegistry::class);
$registry->clear();
$registry->add(ReportsPlugin::class);
$registry->registerAll();
AdminApi::clearCache();

$this->getJson('/api/admin/reports/summary')->assertOk();
```

Сбросьте его ещё раз в `afterEach`, чтобы следующий тест не унаследовал плагин.

## 5. Что остаётся снаружи

Действие отвечает по адресу `/api/admin/{key}/{action}` конвертом JSON, в сессии панели. Три вида маршрутов сюда не подходят, и пакет обслуживает их своими маршрутами:

- **Путь, в котором есть значение**, например `/boards/{id}/snapshot`. В API нет параметров пути: значение называют в теле. Для клиента доски это делает `Layout::board()->params(['board' => 42])`.
- **Публичный кэшируемый файл**, которого не должна касаться сессия, например пак маскота (`/api/admin/mascot/pack/{id}/{hash}`).
- **Редирект браузера или вызов снаружи**: вход через провайдер идентификации, вебхук.

Такой маршрут перечислен с причиной в документации пакета, который его обслуживает. Всё остальное, что пакет добавляет в панель, идёт через `apiControllers()`, чтобы попасть в справочник и в `api:lint`.
