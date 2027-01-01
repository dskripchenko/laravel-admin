---
title: Plugin API
audience: developer
status: stable
locale: en
---

# Plugin API

A plugin package can add endpoints to the panel's API: controllers of its own,
served the way the panel's are, behind the same sign-in, and described in the
panel's OpenAPI document. A package no longer needs routes of its own for it.

This is the server side of a plugin. The script that runs in the browser is
described in [Frontend plugins](frontend-plugins.md); the two are independent,
and a plugin may have either or both.

## 1. Declaring the controllers

An `AdminPlugin` that also implements `ProvidesApi` returns its controllers in
the format of `AdminApi::getMethods()`:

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

The key is the URL segment: the actions above answer at
`/api/admin/reports/summary` and `/api/admin/reports/export`. A key holds
lowercase letters, digits, `_` and `-`, and starts with a letter.

- **Only the panel's own plugins are asked.** A plugin registered for the
  `client` panel adds its controllers to that panel's API and to no other (see
  [Several panels](integration.md#4-several-panels)).
- **A key that is taken is an error.** A built-in controller (`system`,
  `auth`, `profile`, `notifications`, and so on), the slug of a resource, a
  settings page (`settings_{slug}`), a screen, or another plugin's controller
  already holds it. The start fails with a message that names the plugin and the
  key. Nothing is replaced quietly.
- **A wrong declaration stops the start too:** a key that is not a URL segment,
  a `controller` that is not an existing class, an empty `actions`.
- **A plugin whose `apiControllers()` throws** is reported (`report()`) and
  skipped, the way a resource that throws is. The panel keeps running.
- `apiControllers()` runs while the routes are built. It must not need the
  request or the database.

## 2. What the actions get

- **The panel's sign-in and middleware.** An anonymous call gets `401`, as it
  does on a built-in action. A panel's own API middleware applies as well.
- **Permissions are yours to ask for.** Add `AdminAccess::class.':permission'`
  to an action's `middleware`, as the example does.
- **Opting out is explicit.** `'exclude-middleware' => [AdminAuth::class]`
  opens an action to anonymous callers, as the panel's own `login` is. Use it
  only for what has to be public.
- **Demo mode.** The patterns of `admin.demo.blocked` match the plugin's
  actions as `controller.action` (`reports.export`) like any other.
- **The current person.** Read them from the panel's guard, so the code works in
  every panel: `Auth::guard(Panels::currentGuard())->user()`.

The controller extends `Dskripchenko\LaravelApi\Controllers\ApiController` and
answers with `$this->success([...])`, as the panel's controllers do.

## 3. Documenting the actions

The plugin's actions appear in the panel's reference (`/api/doc`) and are
checked by `php artisan api:lint`, from their docblocks:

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

- `@security` names `AdminSession` (the browser's cookie) or `AdminBearer` (a
  personal token). Both are defined by the panel.
- `@output` fields describe the `200` payload. Once an action carries any
  `@response` line, those lines are the whole list of responses and `@output`
  no longer builds the `200`, so name the `200` among them.
- `@response` can point at the panel's own templates (`SuccessResponse`,
  `ValidationErrorResponse`, `ForbiddenErrorResponse`, and the rest of
  `AdminApiCommonSchemas`). A plugin cannot add templates of its own yet: for a
  payload of its own, use `@output` fields.

## 4. Testing

laravel-api keeps the prepared methods in a static cache. A test that registers
a plugin after the application has booted resets it:

```php
$registry = app(PluginRegistry::class);
$registry->clear();
$registry->add(ReportsPlugin::class);
$registry->registerAll();
AdminApi::clearCache();

$this->getJson('/api/admin/reports/summary')->assertOk();
```

Reset it again in `afterEach`, so the next test does not inherit the plugin.

## 5. What stays outside

An action answers at `/api/admin/{key}/{action}` with the JSON envelope, in the panel's session. Three kinds of routes do not fit that, and a package serves them with routes of its own:

- **A path that carries a value**, like `/boards/{id}/snapshot`. The API has no path parameters: name the value in the body instead. `Layout::board()->params(['board' => 42])` does that for the board client.
- **A public file that is cached** and that no session may touch, such as the mascot's pack (`/api/admin/mascot/pack/{id}/{hash}`).
- **A redirect of the browser or a call from outside**: a sign-in through an identity provider, a webhook.

Such a route is listed, with the reason, in the documentation of the package that serves it. Everything else a package adds to the panel goes through `apiControllers()`, so it appears in the reference and in `api:lint`.
