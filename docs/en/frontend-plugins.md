---
title: Frontend Plugins
audience: developer
status: stable
locale: en
---

# Frontend Plugins

A plugin package can ship a script, and a stylesheet, that runs inside the
panel: a floating helper, a feedback widget, an analytics tag. The panel loads
it after its own bundle, hands it a narrow context and a typed event bus, and
keeps everything else (stores, Vue, the UI kit) out of reach.

This is not the same as [Frontend extension](frontend-extension.md). That page
is for a host project that builds the panel together with its own Vue
components. A frontend plugin needs no build step in the host: it is a
finished script that a package publishes.

## 1. The PHP side

An `AdminPlugin` that also implements `ProvidesFrontend` tells the panel what
to load and what to pass:

```php
use Dskripchenko\LaravelAdmin\Admin;
use Dskripchenko\LaravelAdmin\Plugin\AdminPlugin;
use Dskripchenko\LaravelAdmin\Plugin\ProvidesFrontend;
use Illuminate\Http\Request;

final class HelperPlugin implements AdminPlugin, ProvidesFrontend
{
    public function name(): string { return 'helper'; }
    public function version(): string { return '1.0.0'; }
    public function register(): void {}
    public function boot(Admin $admin): void {}

    public function frontendAssets(): array
    {
        return [
            'js' => ['/vendor/helper/helper.js'],
            'css' => ['/vendor/helper/helper.css'],
        ];
    }

    public function frontendConfig(?Request $request = null): array
    {
        return ['greeting' => 'Hello'];
    }
}
```

- The shell prints the scripts as `<script type="module">` with the CSP nonce,
  and the stylesheets as `<link>`, after the panel's own assets, so the
  panel's bundle runs first. Only the plugins of the panel being rendered are
  asked (see [Several panels](integration.md#4-several-panels)).
- `frontendConfig()` arrives in the page as `bootstrap.extensions[name]` and in
  the script as `ctx.config`. It must be JSON-serializable and must hold no
  secrets: the page source shows it to everyone who may open the panel. An
  empty array travels as `[]`, so read it defensively.
- When no plugin ships a frontend, `bootstrap.extensions` is absent and the
  page renders exactly as before.
- A plugin whose methods throw is reported (`report()`) and skipped. A broken
  extension does not take the panel down.

## 2. Publishing the assets

Register the built files in the plugin package's service provider under the
tag `ProvidesFrontend::PUBLISH_TAG` (the string `admin-plugin-assets`):

```php
public function boot(): void
{
    $this->publishes(
        [__DIR__.'/../public' => public_path('vendor/helper')],
        [ProvidesFrontend::PUBLISH_TAG, 'helper-assets'],
    );
}
```

`php artisan admin:publish` copies them together with the panel's bundle, and
`admin:install` runs the same command. A host that keeps the composer hook
(`post-update-cmd`) therefore refreshes the plugin's files with every
update, and needs no step of its own for the plugin. The plugin's files go out
even when `public/vendor/admin` is a symlink made by `admin:link`.

Nothing forces you to publish: `frontendAssets()` returns plain URLs, so a CDN
address or the output of the host's own Vite build works too.

## 3. The browser side

The script is loaded as a module after the panel's bundle. It installs itself
by pushing to a queue:

```js
// helper.js
;(window.__ADMIN_PLUGINS__ ??= []).push({
  name: 'helper',
  api: 1,
  install(ctx) {
    const stop = ctx.events.on('toast', ({ level }) => {
      if (level === 'success') console.log(ctx.config?.greeting)
    })

    // Optional: undo everything, so the plugin can be switched off without a reload.
    return () => stop()
  },
})
```

- The order of loading does not matter. The panel installs what is already
  queued when it starts and replaces the array with an object whose `push`
  installs at once. A plugin is installed exactly once either way.
- `api` is the major version of the frontend API the plugin was written for.
  This panel speaks `1`. A plugin for another major is not installed, and the
  console says so.
- A plugin needs a `name` and an `install()` function. A second plugin with
  the same name is ignored. An `install()` that throws is logged and does not
  stop the other plugins.
- Types are exported from the package entry: `AdminFrontendPlugin`,
  `AdminPluginContext`, `adminEvents` and `ADMIN_FRONTEND_API`.

## 4. The context

`install()` receives `ctx`. The properties that can change are read at the
moment you use them, so they always show the present state.

| Member | What it holds |
| --- | --- |
| `api` | The frontend API major the panel speaks. |
| `config` | `bootstrap.extensions[name]` from the PHP side, `null` when there is none. |
| `events` | The event bus, see below. |
| `user` | `{ name, locale }` of the person signed in, `null` on the login page. |
| `session` | `{ authenticated, impersonating, rolePreview }`, for a plugin that starts after the sign-in. |
| `theme` | `'light'` or `'dark'`. |
| `locale` | The panel's current locale. |
| `page` | The kind of the page shown: `resource`, `screen`, `dashboard`, `settings`, `profile`, `login`, `forbidden`, `notFound` or `other`. `null` until the first navigation ends. |
| `base` | The panel's mount path, `/admin` for instance. |
| `panel` | The id of the panel, or `null`. |
| `t(key, fallback?)` | The panel's translator. A key with no translation gives `fallback` when one is passed. |
| `search.open()` | Opens the ⌘K palette, as the shortcut does. Does nothing where the panel has no palette (the login page). It takes no text: a plugin cannot fill in the query. |
| `warn(message)` | A console warning prefixed with the plugin's name. |

### `ctx.config` follows the person

A page opened on the login form carries the config of a guest. The person may
sign in without a reload, and then `bootstrap.extensions` of the page is out
of date: the PHP side may answer differently for a signed-in user. So after
every sign-in the panel reads `GET /system/bootstrap` in the background
(a request that `request:start` marks with `background: true`), swaps what
`ctx.config` returns and sends `config:change`. Read `ctx.config` again in
that handler.

- A sign-out changes nothing by itself. Listen to `auth:change` to drop what
  you showed to the person who left.
- If the read fails, the earlier config stays and the console gets a warning.
- A response that arrives after a newer request, a sign-out or a teardown is
  dropped.
- With no plugin installed the panel does not ask. The first plugin to install
  after a sign-in reads the config then.

## 5. Events

`ctx.events.on(name, handler)` subscribes to one event and returns the function
that unsubscribes. `ctx.events.onAny((name, payload) => ...)` subscribes to all
of them, for a logger.

| Event | Payload | When |
| --- | --- | --- |
| `navigation:start` | none | A navigation begins. |
| `navigation:end` | none | A navigation ends. |
| `page:enter` | `{ kind }` | A page of that kind is shown (the values of `ctx.page`). |
| `request:start` | `{ id, background }` | A request to the panel's API starts. `background` marks the panel's own polling: the status indicators, the auto-refresh of the dashboard, the unread count of the bell, the menu counters and the bootstrap read. |
| `request:end` | `{ id, ms, ok, error?, timing? }` | It ends. `error` is `network`, `unauthenticated`, `forbidden`, `notFound`, `validation` or `server`. `timing` is the server's own time, see below. |
| `toast` | `{ level }` | A toast appears: `success`, `error`, `warning` or `info`. |
| `download:start` | none | The panel starts fetching a file from the server to save it (the export of a resource list). |
| `download:end` | `{ ok }` | The file is saved, or the attempt failed. |
| `confirm:open` | `{ destructive, origin }` | A confirmation opens. `origin` is `dialog` or `action` (a resource action). |
| `confirm:close` | `{ accepted }` | It closes. |
| `reveal:open` | none | The dialog that shows a value once (a new token, a password) opens. |
| `reveal:close` | none | It closes. |
| `search:open` | none | The global search opens. |
| `search:close` | none | It closes. |
| `search:results` | `{ count, empty }` | A search answered. |
| `field:focus` | `{ sensitive, kind }` | A control takes focus. `kind` is `text`, `password` or `other`. |
| `field:blur` | none | It loses focus. |
| `auth:change` | `{ authenticated, impersonating, rolePreview }` | A sign-in, a sign-out, or a change of the session's flags. |
| `theme:change` | `{ theme }` | The theme changes. |
| `locale:change` | `{ locale }` | The locale changes. |
| `config:change` | none | `ctx.config` was read again after a sign-in. |
| `notifications:change` | `{ unread, added, level }` | The unread count of the bell was read again and changed. `added` is the growth since the last count (0 when it fell), `level` the most severe level (`info`, `success`, `warning`, `error`) among the added notifications, `null` when none was added. The count the page arrives with is not an event. |
| `status:change` | `{ key, status }` | An indicator of the top bar changed its status (`ok`, `warning`, `error`, `unknown`). `key` is the identifier its package gave it. The first status that is not `ok` is an event too. |
| `import:progress` | `{ state }` | The panel's own import of a file: `running` when it starts, then `done` or `failed`. |

The download events cover a file the panel asks the server for. A file the
browser fetches by following a link (an action with `download`) and a snapshot
built in the page (the dashboard's JSON export) are not reported. The events
never carry the file's name, URL or size.

The signal events carry numbers and levels only. `notifications:change` never
carries the title, the text or the address of a notification, and
`status:change` never carries the label, the detail or the address of an
indicator: they stay with the panel. The bell is polled every
`admin.navigation.poll_interval` seconds (60 by default, 0 turns it off) while
the tab is visible, so `notifications:change` follows what arrives while a
person works. `import:progress` covers the panel's own import: a host that
intercepts `@import` and runs a wizard of its own sends no such events.

`timing` of `request:end` is read from the `Server-Timing` header of the answer
(the `laravel-telemetry` package writes it). It is `{ total, db?, dbCount?, http? }`
in milliseconds to a tenth: `total` is the application's time (the `app`
metric), `db` the database time with `dbCount` queries, `http` the time of the
HTTP calls the server made. When `timing` is there, `total` is there; the rest
are there only if the server sent them, and a guest, or a server in the `total`
mode, gets `total` alone. An answer without the header, or without the `app`
metric, has no `timing`. Any other metric and any description text is dropped,
so the field carries numbers and nothing else. A header longer than 2000
characters is not read. A failed answer carries `timing` too, when it has the
header.

The bus is narrow on purpose:

- **Payloads carry types and technical numbers only.** Never typed text, a
  search query, a record or the text of a toast. A plugin cannot read what a
  person writes, and a test guards that.
- **Delivery is synchronous.** A handler that throws is logged to the console
  and does not stop the panel or the other handlers.
- **Adding an event or a field does not change the API version.** Removing one,
  or changing what it means, does.

### Sensitive fields

`field:focus` tells a plugin that a person is about to type something
private, so a helper can look away or stay quiet. A password input is always
`sensitive`. Mark any other field with `Field::sensitive()`:

```php
Input::make('passport_number')->sensitive();
Textarea::make('recovery_codes')->sensitive();
```

The mark travels in the field's manifest as `attributes.sensitive` and reaches
the page as `data-sensitive="true"` on the field's wrapper. It changes nothing
else about the field: validation, storage and rendering stay as they were. The
plugin sees the flag and the kind of the control, never its value.

### Keeping clear of the toasts

A floating plugin shares the bottom corner with the panel's toasts. The toasts
sit in one element with the class `uid-toast-list`, which is in the document by
the next tick after the `toast` event. The panel has a test that holds that
class, so a UI kit update cannot rename it unnoticed. Look it up when a toast
appears and step out of its way.
