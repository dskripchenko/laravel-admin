---
title: App launcher
audience: developer
status: stable
locale: en
---

# App launcher

Since 1.90 the top bar can carry a button, before the bell, that opens a side
panel with a grid of shortcuts: to the other applications of the family, to the
documentation, to the repository, to any page the people of the panel work with.
A shortcut may carry a counter (the number of new tasks, say). Some shortcuts
are required, some a person may remove, some they add themselves, and what a
person sees depends on their permissions and roles.

Only the mechanism ships. The package registers no shortcut, so a panel that
registers none looks and works as it always did: no button, no request.

Each person's layout is kept on the server (`admin_launcher_states`) and follows
them to another browser. After the upgrade, run `php artisan migrate`.

## 1. Registering shortcuts

```php
use Dskripchenko\LaravelAdmin\Launcher\LauncherApp;

Admin::launcherApps([
    LauncherApp::make('docs', 'Documentation')
        ->icon('book-open')
        ->href('/admin/screens/docs')
        ->required(),
    LauncherApp::make('repo', 'Repository')
        ->icon('code')
        ->href('https://github.com/acme/app')
        ->blank()
        ->optional(),
    LauncherApp::make('orders', 'New orders')
        ->icon('store')
        ->href('/admin/r/orders')
        ->can('admin.orders.view')
        ->badge('/counters/orders'),
]);
```

`Admin::launcherApps()` takes one shortcut or a list and registers them for the
panel being registered, the way `menu()` and `resources()` do. A shortcut with a
key that is already taken replaces the earlier one, so a host can override what
a plugin added.

| Method | Meaning |
|---|---|
| `make($key, $label)` | The key is 1 to 64 characters of `[a-z0-9._-]`. The layout is stored by it, so do not rename it later. The label is a translation key or a plain string, printed as text. |
| `href($href)` | Required. An absolute `http(s)` URL or a path on this host (`/tasks`). |
| `icon($name)` | A name from the panel's icon registry, the one menu nodes use. Without an icon, or with an unknown name, the tile shows the first letter of the label. |
| `blank()` | Opens the link in a new tab (`rel="noopener noreferrer"`). |
| `group($title)` | A heading over the tiles that share it. Groups follow the order in which their first shortcut stands in the panel. |
| `required()` | Always in the panel, first. The person can neither remove nor move it. |
| `pinned()` | The default. In the panel until the person removes it. |
| `optional()` | Waits in the "Available" list until the person adds it. |
| `order($n)` | The order before the person changes anything, ascending; 100 when not set. Equal values keep the registration order. |
| `can($permissions)` | One of the permissions is enough, the rule a menu node follows. |
| `roles($slugs)` | One of the role slugs is enough. Together with `can()` a person has to satisfy both. |
| `badge($url)` | The address of the counter, see [Counters](#4-counters). |

An address that is neither `http(s)` nor a path on this host (`javascript:`,
`data:`, `//host`, anything with whitespace) is refused on the spot: `href()` and
`badge()` throw `InvalidArgumentException`, so the mistake shows up when the
application boots, not in somebody's browser. A shortcut without `href()` is
refused when it is added.

A link to a page of the panel opens through the router without a reload and
closes the panel. Any other address is followed by the browser. A click with
Ctrl, Cmd or Shift, and a middle click, behave as they do on any link.

## 2. Who sees what

The server decides. A shortcut the person has no permission (`can()`) or role
(`roles()`) for is in neither the bootstrap nor an API answer, and a crafted
request cannot pin it either. One that is hidden right now but was pinned
earlier stays in the saved layout and comes back with the permission.

A person gets, in this order:

1. the required shortcuts, always first;
2. the ones they pinned, in the order they set;
3. the default shortcuts they have not removed (a default shortcut added after
   they saved their layout lands here, at the end);
4. everything else waits in "Available".

A person who never touched the layout gets the required and the default
shortcuts by `order`.

## 3. The panel

- The button (a grid icon) stands before the bell and is drawn only while the
  person has at least one shortcut. It shows the sum of the counters of the
  pinned shortcuts, `99+` above 99.
- The panel slides in from the right, like the notifications, and the two are
  never open together: opening one closes the other. Escape closes it and puts
  the focus back on the button, Tab stays inside while it is open, and the slide
  is off under `prefers-reduced-motion`.
- "Customize" switches to editing: drag a tile or use the arrows to reorder,
  "Remove" takes a shortcut out, "Available" lists what can be added, "Reset to
  defaults" brings the host's layout back. Required shortcuts show a lock. The
  button is there only when there is something to change.
- Every change is saved at once. If the server refuses, the list goes back to
  what it was and a toast says so.

## 4. Counters

```php
LauncherApp::make('tasks', 'Tasks')
    ->href('https://tracker.acme.test')
    ->badge('https://tracker.acme.test/api/v1/badge/count');
```

`badge()` names an address that answers a `GET` with

```json
{ "success": true, "payload": { "count": 7 } }
```

This is the format the UI kit's `useProductBadges` reads, and the products of
the family already answer it at `/api/v1/badge/count`. The panel asks for the
pinned shortcuts that have an address, once a minute and whenever the tab comes
back to the front, with the person's cookies (`credentials: 'include'`). A
shortcut without `badge()` costs no request.

An error, an answer that is not 2xx and anything but a number from 0 up mean no
counter, and so does 0. The panel counts nothing itself: cache in the answering
route if the query is heavy.

A path on the panel's own host needs nothing more:

```php
Route::get('/counters/orders', fn () => [
    'success' => true,
    'payload' => ['count' => Order::where('status', 'pending')->count()],
])->middleware('auth:admin');
```

An address on another origin is a cross-origin request. That origin has to
answer with `Access-Control-Allow-Origin` set to the panel's origin (not `*`)
and `Access-Control-Allow-Credentials: true`, the person's session cookie has to
be sent to it, and the panel's `connect-src`, if the host sets a CSP, has to list
it.

## 5. The layout on the server

`admin_launcher_states` holds one row per person (`owner_type`, `owner_id`) and
panel: `pinned`, the keys they pinned in order, and `removed`, the default
shortcuts they took out, so that one does not come back on its own with the next
release.

Saving drops every key that is unknown or that the person may not see, and works
out `removed` itself instead of trusting the client. "Reset to defaults" deletes
the row. Until the migration has run a person has no saved layout and gets the
defaults, and saving fails.

## 6. HTTP API

| Method | Path | Body | |
|---|---|---|---|
| GET | `launcher/state` | | The shortcuts in the person's panel and the ones they can add. |
| POST | `launcher/layout` | `{pinned: [keys]}` | Saves the layout and answers with it. Required shortcuts need no mention; an unknown key is dropped; `pinned` must be an array of at most 200 strings of up to 64 characters, or the answer is 422. |
| POST | `launcher/reset` | | Back to the defaults. |

All three answer `{ success, payload: { pinned: [...], available: [...] } }`,
each shortcut being

```json
{
  "key": "orders",
  "label": "New orders",
  "icon": "store",
  "href": "/admin/r/orders",
  "target": "same",
  "group": null,
  "mode": "default",
  "order": 100,
  "badge": "/counters/orders",
  "source": "registry"
}
```

`mode` is `required`, `default` or `optional`; `source` is `registry` for a
shortcut registered in code. The bootstrap carries the same object as
`launcher` whenever the person sees at least one shortcut, so the button does
not blink in after the page loads; a sign-in without a reload reads
`launcher/state`. Other products of the family can answer this format and mount
the same `UidAppLauncher` component.

## 7. A custom build

The package exports `useLauncherStore`, `LauncherButton`, `LauncherDrawer` and
`AdminDrawerShell`, and the types `AdminLauncher` and `AdminLauncherApp`. The
grid itself is `UidAppLauncher` from `@dskripchenko/ui` 1.73 and later, so the
peer dependency moves to `^1.73.0`. `AdminDrawerShell` is the frame the
notifications and the launcher share (backdrop, slide, Escape, focus), and a
host that builds its own side panel can stand it up the same way.

## data-testid

`launcher-button`.

## See also

- [Navigation](navigation.md)
- [Menu](menu.md)
- [Permissions](permissions.md)
