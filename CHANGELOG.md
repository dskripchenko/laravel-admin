# Changelog

All notable changes to `dskripchenko/laravel-admin` will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## 1.91.0

### Changed

- **The status indicators of the top bar are one button.** Each indicator that
  was not `ok` used to be a chip of its own in the bar, with its sentence
  beside the icon, and three of them pushed the search field and the
  breadcrumbs aside. They now collapse into a single icon button coloured by
  the worst status and counting the indicators that are not `ok`, with the
  list in a menu beneath it: the worst first, each item with its `label`, its
  `detail` under it and a link to its `url` (an in-panel address goes through
  the router, an `http(s)://` one opens in a new tab). The bar pays the width
  of one button however many indicators speak, and it still holds nothing while
  every status is `ok`. The polling, the tab cache and the `status:change`
  event are unchanged. The chip row is gone from the DOM, and an item exists
  only while the menu is open (`[data-testid="status-button"]` opens it). See
  the [Migration guide](docs/en/migration-guide.md).

## 1.90.0

### Added

- **An app launcher in the top bar.** A button before the bell opens a side
  panel with a grid of shortcuts to other applications and pages, each with an
  optional counter. The host registers them with `Admin::launcherApps()`
  (`LauncherApp::make($key, $label)` with `href()`, `icon()`, `blank()`,
  `group()`, `can()`, `roles()`, `badge()` and one of `required()`,
  `pinned()` or `optional()`). The server hides what a person has no
  permission or role for. A person customizes their own set (reorder, remove,
  add, reset) and it is kept in the new `admin_launcher_states` table, so run
  `php artisan migrate`. `launcher/state`, `launcher/layout` and
  `launcher/reset` serve the panel, and the bootstrap carries `launcher`. A
  counter comes from an address of the shortcut's own that answers
  `{success, payload: {count}}`, polled once a minute; a shortcut without one
  asks for nothing. The package registers no shortcut, and a panel that
  registers none is unchanged: no button, no request. The frame of the side
  panels is now a shared `AdminDrawerShell` (the notifications drawer stands on
  it and looks as before), opening one panel closes the other, and the peer
  dependency on `@dskripchenko/ui` is `^1.73.0`. See
  [App launcher](docs/en/concepts/launcher.md).

### Changed

- **The editors and the board move to newer releases.** The WYSIWYG goes from
  0.6 to 0.16, the Markdown editor from 0.1 to 0.11, the board from 0.3 to 0.4
  and the realtime client from 0.1 to 0.2, and the prebuilt bundle is rebuilt
  with them. The peer dependency on `@dskripchenko/wysiwyg` is now `^0.16.2`
  (for a 0.x package the caret stops at the minor), so a host that builds its
  own entry needs that version of the WYSIWYG.

## 1.89.2

### Changed

- **The bundle's fingerprint no longer reacts to tooling.** `npm run check:app`
  used to hash the whole `devDependencies` block, so a bump of size-limit, a
  linter or a test runner (the usual Dependabot pull request) failed CI on
  "Prebuilt bundle is up to date" although `public/` could not have changed.
  It now hashes `dependencies`, `peerDependencies` and only the
  devDependencies that end up in the bundle (the UI kit, the WYSIWYG, Vue, the
  router, Pinia, axios, Quill, Vite and its Vue plugin). A bump of any of those
  still asks for `npm run build:app`.

### Fixed

- **Reloading a page no longer flashes "404" in the tab and the breadcrumbs.**
  The dynamic routes exist only once the manifest has arrived, so during boot
  every deep link resolves into the catch-all. The shell already held the page
  back behind a skeleton, but the tab's title and the top bar's breadcrumb still
  read the catch-all's "404" for as long as the manifest took (about a second on
  the demo stand). Until the manifest has answered, the title guard leaves the
  tab's title alone (`TitleGuardOptions.hold`) and the breadcrumbs of the
  catch-all are empty. Once it has, the title of the current route is set again
  (`router.refreshTitle()`), so an address that really does not exist still gets
  its "404".

## 1.89.1

### Fixed

- **The reference no longer lists the screen's machinery as commands.** The
  request schema of `runMethod` named `saveMethod` for every screen, and the
  `period`, `withPeriod` and `widgets` of a dashboard, because `runMethod`
  answers any public method that is not reserved. `ScreenCommandSchema::commands()`
  now leaves out the methods the framework's abstract classes (`Screen`,
  `DashboardScreen`) declare, the ones a screen implements or overrides
  included, so `undeclared()` of a dashboard is empty. What `runMethod` accepts
  does not change.
## 1.89.0

### Added

- **The commands of a screen are described in the API reference.** `runMethod`
  used to say only that `method` is a string. The request schema now lists the
  screen's commands as the values of `method`, and gives each one an entry of
  its own with what it reads: the `@input` lines of the command's docblock
  (the keys of `payload`, and `params.` for the button's own parameters). A
  command with neither a summary nor an `@input` line is undeclared;
  `ScreenCommandSchema::undeclared(MyScreen::class)` lists them for a
  package's tests. See [Screens](docs/en/concepts/screens.md#describing-a-command).
- **`params` for the board layout and widget.** `Layout::board()->params([...])`
  and `BoardWidget::params([...])` name fields the board client adds to the body
  of every request it makes to the endpoint, so a board package can serve
  `/board_sync/snapshot` and friends with the board named in the body, as the
  panel's API takes its input, instead of a path that carries the id. A layout
  without `params` works as before. Documented in [Plugin API](docs/en/plugin-api.md#5-what-stays-outside).

## 1.88.0

### Changed

- **Keyboard focus is a soft glow instead of a solid outline.** The ring that
  controls drew on Tab, including the teal frames around the sidebar brand,
  inline-editable cells, image and video thumbnails and the block tree rows, is
  now a halo in the focus colour with no line around it. It comes with
  `@dskripchenko/ui` 1.72.0 (the `--uid-focus-glow` tokens), so the peer range
  is now `^1.72.0`. The glow goes away after a pointer click as the ring did,
  and forced-colors mode still paints a plain outline. The focused row of a
  block tree used an invalid shadow value and drew nothing; it glows now too.
  The prebuilt bundle in `public/` is rebuilt.
## 1.87.0

### Added

- **`timing` in `request:end` for frontend plugins.** The event of a finished
  request carries the server's own time when the answer has a `Server-Timing`
  header with the `app` metric: `{ total, db?, dbCount?, http? }` in milliseconds
  to a tenth. `total` is the application's time, `db` and `dbCount` the database
  time and its number of queries, `http` the time of the server's HTTP calls. A
  guest, or a server in the `total` mode of `laravel-telemetry`, gets `total`
  alone. Only these three metrics are read, and only as numbers: other metrics
  and every description text are dropped, and a header longer than 2000
  characters is not read. A failed answer carries `timing` too. The frontend API
  major stays 1: a field was added. The prebuilt bundle in `public/` is rebuilt.

## 1.86.0

### Added

- **`ctx.search.open()` for frontend plugins.** It opens the ⌘K palette as the
  shortcut does, so a plugin can offer "Search" in its own menu without a
  palette of its own. It takes no text, so a plugin cannot fill in the query,
  and does nothing where the panel has no palette. The frontend API major stays
  1: a member was added. A plugin that must also run on an older panel checks
  `ctx.search?.open` first.

## 1.85.1

### Fixed

- **A sign-out forgets the notifications of the person who left.** The bell's
  store kept the last list, the filter, the count and an open drawer, so the
  next person to sign in in the same tab saw the list of the one before until
  the first answer came. The panel now empties the store at the sign-out and
  closes the drawer. The reset is silent (no `notifications:change`, and the
  first count of the next person is a starting point again). An answer that was
  asked for before the sign-out is dropped, so a slow response of the person who
  left does not fill the list of the next one or hold back the next person's
  first read.
- **The poll of the menu counters stops at the sign-out.** `GET
  /system/menuCounters` went on every `admin.navigation.poll_interval` seconds
  after the logout and could only answer 401. It starts again at the next
  sign-in, as before.

## 1.85.0

### Added

- **The bell's unread count is polled.** The store's comment said the UI polled
  it, but nothing did: the badge changed on a page load, when the drawer opened
  and when a notification was read, so a notification that arrived while a person
  worked stayed unseen until a reload. The panel now reads
  `GET /notifications/unread` every `admin.navigation.poll_interval` seconds
  (60 by default, 0 turns it off) while somebody is signed in and the tab is
  visible, and once when the tab becomes visible again. The request is a
  background one. It stops at the logout.
- **Three events for frontend plugins.** `notifications:change`
  `{ unread, added, level }` when the bell's count changes (the count the page
  arrives with is not an event; `level` is the most severe among the added
  notifications), `status:change` `{ key, status }` when an indicator of the top
  bar changes its status (an indicator not seen before counts as `ok`), and
  `import:progress` `{ state }` (`running`, then `done` or `failed`) for the
  panel's own import of a file. None of them carries a title, a text, a label or
  an address; `key` is the identifier the indicator's package gave it. Documented
  in `docs/*/frontend-plugins.md`.
- **Plugin API: `ProvidesApi`.** An `AdminPlugin` that also implements
  `ProvidesApi` adds controllers to its panel's API, in the format of
  `AdminApi::getMethods()`: `apiControllers()` returns
  `['key' => ['controller' => ..., 'actions' => [...]]]`, and the actions answer
  at `/api/admin/{key}/{action}`. They sit behind the panel's sign-in and
  middleware, appear in the panel's OpenAPI document (`/api/doc`) and pass
  `api:lint`, and demo mode's `admin.demo.blocked` patterns match them. Only the
  plugins of the panel being compiled are asked, so `PanelApi` panels get their
  own. A key that is already taken (a built-in controller, the slug of a
  resource, a settings page or a screen, another plugin's controller) stops the
  start with a message that names the plugin and the key; a malformed
  declaration does too. A plugin whose `apiControllers()` throws is reported
  and skipped. Packages no longer need routes of their own for their endpoints.
  See [Plugin API](docs/en/plugin-api.md).

## 1.84.1

### Fixed

- **The status poll and the dashboard auto-refresh are background requests.**
  `GET /system/status` (once a minute) and `GET /dashboard/widgets` on the timer
  of a widget's `refresh()` went out without the `background` flag, so
  `request:start` reported them as work a person waits for. A frontend plugin
  that shows "busy" while a request runs lit up on every slow poll. Both polls
  now carry `background: true`. Changing the period or the comparison on the
  dashboard stays an ordinary request. The prebuilt bundle in `public/` is
  rebuilt.

## 1.84.0

### Fixed

- **The page of a settings group works.** `/settings/{slug}` used to print the
  group's fields as JSON, and for the stand's routes even that failed with
  "section «» is not in the manifest": the route carries the slug literally, so
  the page looked for it in `params`. `SettingsPage` is now the form its own
  comment promised: the fields from the manifest, the values from
  `settings_{slug}/read`, "Save" to `settings_{slug}/update`, the `422`
  errors on the fields, the bar of unsaved changes and the question before
  leaving with them, a retry or the "forbidden" state when the read fails. A
  person with `.view` but not `.update` sees the fields disabled and no
  "Save". New test ids: `settings-{slug}`, `settings-readonly`,
  `settings-load-error`, `settings-not-found`.

## 1.83.0

### Added

- **Frontend plugins: `ProvidesFrontend` and a typed event bus.** An
  `AdminPlugin` that also implements `ProvidesFrontend` ships a script (and a
  stylesheet) next to the prebuilt panel bundle. The shell prints the assets of
  the current panel's plugins after the panel's own, with the CSP nonce, and the
  plugin's `frontendConfig()` arrives as `bootstrap.extensions[name]`; the key
  is absent when no plugin has anything to say, so a panel without such
  plugins renders exactly as before. A plugin whose methods throw is reported
  and skipped. On the browser side the script installs itself with
  `(window.__ADMIN_PLUGINS__ ??= []).push({ name, api: 1, install })`, in any
  load order, and gets a narrow context (config, user, session flags, theme, locale, page,
  a translator) and `ctx.events`, a typed bus of what happens in the panel:
  navigation, requests (with a flag for the panel's own polls), toasts,
  confirm and reveal dialogs, search, focus in a field, theme and locale
  changes. The payloads carry types and technical numbers only, never typed
  text, a query or a record, and a type-level guard keeps it that way. The bus
  and the plugin types are exported from the package entry (`adminEvents`,
  `AdminFrontendPlugin`, `AdminPluginContext`, `ADMIN_FRONTEND_API`). The
  new page [Frontend plugins](docs/en/frontend-plugins.md) (en, ru, de, zh)
  covers the contract and the event catalogue.
- **`ctx.config` follows the person who signs in.** A page opened on the login
  form carries a guest's `bootstrap.extensions`. After a sign-in without a
  reload the panel reads `GET /system/bootstrap` in the background (flagged
  `background: true` in `request:start`), swaps what `ctx.config` returns and
  sends the new event `config:change`. A sign-out changes nothing by itself;
  a failed read keeps the earlier config and warns in the console; an answer
  that arrives after a newer request, a sign-out or a teardown is dropped; with
  no plugin installed the panel does not ask until the first one installs.
- **`download:start` and `download:end` events.** The export of a resource list
  (CSV, JSON, XLSX, PDF) tells frontend plugins when the file is requested and
  when it is saved or failed (`ok`). A link the browser follows and the
  dashboard's in-page JSON snapshot are not reported, and the events carry no
  file name, URL or size.
- **`Field::sensitive()`.** Marks a field that holds something private (a
  passport number, recovery codes). The mark rides in the manifest as
  `attributes.sensitive` and reaches the page as `data-sensitive="true"` on the
  field's wrapper, so the `field:focus` event reports `sensitive: true` for it,
  as it already did for a password input. Nothing else about the field changes.
- **`admin:publish` publishes the assets of frontend plugins.** A plugin's
  service provider registers its built files under the tag
  `ProvidesFrontend::PUBLISH_TAG` (`admin-plugin-assets`), and `admin:publish`
  (hence `admin:install` and the composer hook) copies them next to the panel's
  bundle, also when `public/vendor/admin` is an `admin:link` symlink.
  `ProvidesFrontend` gains only the constant; its methods are unchanged.

## 1.82.1

### Fixed

- **Code blocks scroll as one.** `Layout::code()` with `maxHeight()` had two
  scrollers: the code scrolled inside the block on its own while the line
  numbers scrolled with the body, so the numbers ran past the end of the code
  and the horizontal scrollbar floated under the last line. The body now
  scrolls both together, the scrollbar sits at the bottom edge and the line
  numbers stay in view while a long line scrolls sideways. Comes with
  `@dskripchenko/ui` 1.71.1 (`UidCode`); the prebuilt bundle in `public/` is
  rebuilt and the peer range is now `^1.71.1`.

## 1.82.0

### Added

- **`Field::visibleWhenParent()`: visibility by a field of an enclosing form.**
  `visibleWhen()` looks only in the form the field sits in, which inside a
  `Repeater`, `Builder` or `Group` is the item. `visibleWhenParent('counters', false)`
  looks outward from the nearest enclosing form and the first form that holds
  the field answers; several conditions are combined with AND and a list means
  any-of. Nothing changes for fields that never call it.
- **`Number::clampOnBlur(false)`.** A typed value outside `min`/`max` is kept
  when the input loses focus, so server-side validation can answer it; the
  steppers and the arrow keys still stay in range. On by default, so nothing
  changes. Needs `@dskripchenko/ui` with the `clampOnBlur` prop of
  `UidNumberInput`. `Number::precision()` is documented and reaches the input.

### Changed

- **The panel needs `@dskripchenko/ui` 1.71.0**, which adds the `clampOnBlur`
  prop of `UidNumberInput`.

## 1.81.1

### Fixed

- **The bottom corners of a list's table are rounded.** The panel rounds only
  the bottom corners of the table's wrap, but the rows were not clipped to
  them and their square background stuck out over the border. The fix is in
  `@dskripchenko/ui` 1.70.1 (`UidTable`: the scroll box takes the wrap's
  `border-radius`), which the panel now requires.

## 1.81.0

### Changed

- **The panel needs `@dskripchenko/ui` 1.70.0.** The clear and chip-remove
  buttons inside the fields (date, date range, time, select, combobox, tree
  select, cascader, tags) no longer take Tab focus: Tab goes to the next field
  instead of the clear cross with a focus ring. A filled field is cleared from
  the keyboard with Delete or Backspace (a combobox: by emptying its input).

## 1.80.0

### Changed

- **XLSX and PDF go through the packages of the same author, not through
  third-party ones.** `XlsxExporter` and the XLSX reading of the import
  (preview and run) use `dskripchenko/php-excel` (MIT); `PdfExporter` uses the
  new `Export\Pdf\PhpPdfRenderer` on `dskripchenko/php-pdf` (MIT). For Cyrillic
  in a PDF install `dskripchenko/php-pdf-fonts-liberation`: without it the base
  PDF fonts have no Cyrillic. All three are optional (`suggest`), as
  `openspout/openspout` and `mpdf/mpdf` were.
- On import, an XLSX date comes as text (`YYYY-MM-DD`, with the time when it is
  not midnight) and a formula as its cached value; the first row that has
  cells holds the headers.
- The PDF options are `admin.exports.pdf.options.php-pdf`: `font_size`
  (points, 12 by default) and `local_files` (off: `<img src>` cannot read a
  file of the server).

### Removed

- `Export\Pdf\MpdfRenderer`, `Export\Pdf\DompdfRenderer`,
  `Export\NativeXlsxExporter` (its job is done by php-excel) and the
  `admin.exports.pdf.driver` setting with `ADMIN_PDF_DRIVER` and the `mpdf` and
  `dompdf` options. A project that installed `openspout/openspout`,
  `mpdf/mpdf` or `dompdf/dompdf` for the export should require
  `dskripchenko/php-excel` and `dskripchenko/php-pdf` instead. A host that
  called the renderers directly should use `PhpPdfRenderer`.

### Fixed

- The hint of a `DatePicker` field about an invalid date ("Неверная дата.
  Формат: ДД.ММ.ГГГГ") has its English translation. 1.79.0 shipped without it,
  so an English panel showed the Russian text.
- CI: PHP 8.2 jobs no longer fail on the resolution of `openspout/openspout`
  4.33.1, which needs PHP 8.3 (the package is no longer a dependency).
## 1.79.0

### Added

- **A date can be typed or pasted into a `DatePicker` field.** The date is a
  text field with a calendar button (`UidDatePicker` `editable`):
  `DD.MM.YYYY`, `DD/MM/YYYY`, `YYYY-MM-DD` or eight digits in a row are
  accepted. Text that is not a date goes to the server as it is and is
  refused there, and the field is marked as invalid at once. Needs
  `@dskripchenko/ui` 1.69.0 or newer.

### Changed

- The peer dependency on `@dskripchenko/ui` is `^1.69.0`, and the bundled admin
  SPA is rebuilt with 1.69.0.

## 1.78.0

### Added

- **`Field\Sheet` and `Infolist\SheetEntry`: spreadsheets in forms.** The
  field is the editor of [@dskripchenko/sheet](https://github.com/dskripchenko/sheet)
  (formulas, number formats, conditional formats, validation, charts, and
  `.xlsx` and CSV import and export in its toolbar); the value is the
  workbook as JSON, a string or an object, whichever the record holds.
  `SheetWorkbook` (added by the rules exporter) checks the shape and a size
  cap (`maxSize()`, 5 MB by default). On a view page the field is drawn
  read-only by `SheetEntry`. The package is a new dependency, loaded only
  when a screen has the field or the entry.

### Documentation

- The README (English and Russian) notes a known TypeScript limitation: a
  CommonJS project with `"module": "node16"` and `"skipLibCheck": false` gets
  TS1479 in the package's `.d.cts` files, which re-export the ESM
  declarations. `nodenext`, `bundler` or `skipLibCheck` avoid it.

## 1.77.1

### Fixed

- Updated the UI dependency and rebuilt the bundled admin SPA with
  `@dskripchenko/ui` 1.67.3. Selecting text across the edge of a dialog no
  longer closes it. The updated UI package also resolves its declarations
  in TypeScript's `node16` and `nodenext` modes.

## 1.77.0

### Added

- **`Action::keepsRecord()`: an action that leaves its record open.** With
  `Layout::resourceIndex()->nextAfterAction()` every action run in the record
  drawer moved on to the next record — a comment or a reminder too. An action
  marked `->keepsRecord()` leaves the record open (the list still reloads).
  The action's method may decide per run: `['keep_record' => true|false]` in
  its array answer is passed in the `{slug}/action` response
  (`AffectedPayload.keep_record`) and wins over the flag. Unmarked actions
  move on as before.
- **`Wysiwyg::sanitizerAllow()`: a field's own sanitizer whitelist.** The
  whitelist was fixed inside the package (the default one plus the engine's
  markup) and the field class is final. `->sanitizerAllow(['a' => ['style']])`
  merges tag => attributes over it per field; a tag not on the list yet
  becomes allowed. `on*` handlers, `srcdoc`, malformed names and the tags the
  sanitizer removes with their content (`script`, `style`, `iframe`,
  `object`, `form`…) are refused with an `InvalidArgumentException`.
- `PermissionRegistry::label($key)` and the static
  `PermissionRegistry::labelOf($key)`: a permission's label in the current
  locale, the key when no group declares it.

### Changed

- **Refusals name the missing permission by its label.** «Нет права
  :permission» and «Доступ запрещён: :permission» (AdminAccess, impersonation,
  role preview, actions, the form listener, import, delayed processes) put the
  raw key into the message; they now use the label from the permission
  registry, falling back to the key. The `permission` field of the 403
  answers keeps the key.
- **The bundle size budget is raised** to 265 KB per bundle (from 260): the
  ESM bundle stood at 259.9 KB after 1.76.0, and the record drawer's
  `keepsRecord` handling took it a few hundred bytes over.

### Security

- **`HtmlSanitizer` hardening.** An `on*` handler is dropped even when a
  whitelist names it; every address attribute (`srcset`, `ping`, `poster`,
  `formaction`, `action`, `background`, `cite`, `data`, `longdesc`,
  `usemap`, `xlink:href`, besides `href` and `src`) is checked for
  `javascript:`, `vbscript:` and `data:text/html`; whitespace and control
  characters inside a scheme (`java&#09;script:`), which browsers skip, no
  longer hide it.

## 1.76.0

A minor release rather than a patch: the audit log's morph ids become strings
(see the migration guide) — a raw query comparing `subject_id`/`actor_id` with
an integer on PostgreSQL has to compare with a string or use
`forSubject()`/`forActor()`.

### Fixed

- **Auditing a record with a uuid or string key failed with a 500.** The
  audit log's morph ids were `bigint` (`nullableMorphs`), so on PostgreSQL any
  entry about such a record — `{slug}/reveal` of a masked column, a
  `Loggable` change, an impersonation of a uuid-keyed user — failed with
  `invalid input syntax for type bigint`, and the request with it (MySQL refused
  or truncated it, depending on its SQL mode). A new migration,
  `make_admin_audit_logs_morph_ids_strings`, makes `actor_id`, `subject_id`
  and `impersonator_id` `varchar(64)`, keeping the data and the indexes; it
  rolls back while every stored id is numeric. The ids are written as strings
  (the `MorphKey` cast) and an integer key reads back as an int, as before.
  `AuditLog::forSubject()` / `forActor()` and `Loggable::auditLogs()` compare
  the key as a string, eager loading included (PostgreSQL has no
  `varchar = integer`). `audit/list` and `audit/timeline` document
  `subject_id` / `actor_id` as strings.
- **The SPA's import did nothing but fail.** The list's Import button sent
  `upload_id`, read `mapping` and `process_id` and waited for status `done`,
  while `import/*` takes and returns `path`, `auto_mapping`, `process.id` and
  `completed`: every import ended with the error toast. The flow now follows
  the documented contract (`composables/importFlow.ts`), counts created and
  updated rows, reports a failed import's own error and stops polling when
  `start` already returns a finished process.
- **The import's OpenAPI schemas described a different API.**
  `ImportUploadPayload` and `ImportPreviewPayload` now describe what
  `import/upload` and `import/preview` return; `ImportProcessPayload.process`
  references a new `ImportProcess` schema. The unused `ImportTargetField`,
  `ImportPreviewRow` and `ImportPreviewSummary` were removed.

### Added

- The package's tests run on PostgreSQL or MySQL/MariaDB as well:
  `ADMIN_TEST_DB_DRIVER=pgsql|mysql|mariadb` with `ADMIN_TEST_DB_HOST`,
  `_PORT`, `_DATABASE`, `_USERNAME`, `_PASSWORD`.

## 1.75.1

### Security

- **Import wrote into any resource, without permission checks (critical).**
  `import/upload`, `import/preview` and `import/start` checked only that the
  resource was registered: any user signed in to the panel could create
  records in any resource — read-only and create-denied ones included — and
  the mapping could target any column of the model, written with `forceFill`
  past the resource's `fillModel()`. `preview` and `start` also took the disk
  from the request, so the first rows of any CSV/XLSX file on any disk could
  be read by its path. Now every step requires `Resource::importable()` (still
  `false` by default) and the resource's `{permission}.create`, checked
  through the user model's `hasAccess()` like the create action; columns map
  onto the create form's fields only (`422 invalid_mapping`); a row is
  validated and written through the same path as `{slug}/create`
  (`RecordWriter::create()`: WYSIWYG sanitizing, translatable fields,
  `fillModel()`), and the runner drops any stored mapping outside the form.
  The disk is `admin.imports.disk` only (a different one — `422
  forbidden_disk`); files go to a per-user folder under
  `admin.imports.directory` and `preview`/`start` read only from the caller's
  own folder (`ImportUploads`). `import/status` answers the owner of the
  process or a holder of `{permission}.create`, anyone else a 404.
- **`uploads/serve` streamed any file of a servable disk (high).** With the
  default `servable_disks` — the uploads disk — every panel user could read
  every file on that disk by its path: private attachments, other users'
  import files. A disk listed by name now serves `admin.uploads.directory`
  only; a disk given as a key serves the folders it lists, or all of it for
  `'*'`. Paths with `..` or `.` segments, backslashes, a leading slash, a NUL
  byte or a scheme are refused.
- **Impersonation left no trace and could lock the administrator in (high).**
  The start and the end were logged as two `login` entries — of the target,
  then of the administrator — and changes made meanwhile named only the
  target. Now `impersonation.started` / `impersonation.stopped` are written
  (actor — the administrator, subject — the target), the switch is no longer
  logged as a login, and every audit entry written during an impersonation —
  by any code — carries `impersonator_type` / `impersonator_id` (new
  migration). `block_higher_powered` let any target through whose model had
  no `getAllPermissions()` — which switched the check off for such hosts —
  and compared wildcard keys literally; it now refuses a target it cannot
  compare and asks the impersonator's `hasAccess()` for each of the target's
  keys. A target who cannot use the panel or is switched off is refused
  (`422 target_cannot_sign_in`); if the target loses access meanwhile, the
  session is kept and `auth/stopImpersonation` still works. Coming back does
  not restore an administrator switched off or with a password changed since
  the start.
- **`delayed/status` showed any process's result to any panel user
  (medium).** It now answers the user who started the process through
  `delayed/run` (remembered by uuid, `admin.delayed.owner_ttl`), holders of
  the permissions the handler was allowlisted with, and holders of
  `admin.delayed.status_permission`; anyone else gets a 404.
  `ProcessOwnership::remember()` marks a process started by the host's code.
- **The panels' API documentation was public (medium).** `/api/admin/doc`
  and laravel-api's `/api/doc/{panel}` served the full map of the back office
  to anyone. Both now need a user signed in to the panel with
  `admin.api_docs.permission` (`admin.systems.api-docs` by default) and are
  off by default in production (`admin.api_docs.enabled`); laravel-api's
  `/api/doc` index hides the panel versions from other readers
  (`AdminApiModule::getDocMiddleware()` adds `ApiDocsAccess`). The page reads
  its specs from the guarded `/api/admin/doc/specs/{version}.json` instead of
  files written into `public/openapi`.
- **A password reset skipped 2FA (medium).** `auth/resetPassword` signed the
  user in right away, so access to the mailbox was enough for an account with
  2FA. Such a user is no longer signed in (`payload.user` is `null`) and goes
  through the login form and its code.

### Changed

- Impersonation messages are in Russian, with English translations.
- See the migration guide for what a host has to check.

## 1.75.0

- **A fall that is good.** `StatsOverviewWidget::lowerIsBetter()` swaps the
  trend's colours of the card added last — for failures or waiting time a fall
  is green and a rise red; the arrow keeps its direction.

### Added

- **A share in percentage points.** `StatsOverviewWidget::share()` marks the
  card added last as a share in per cent: its change against the previous
  period is shown as «▼ 0,2 п.п.» rather than per cent of the value;
  `trend($delta, $direction, 'pp')` sets such a trend explicitly.
- **`ListWidget`** (`list`) — rows without a table header: a caption, a
  secondary text, a badge with its tone, a link per row, and an empty state
  (`item()`, `items()`, `emptyText()`).
- **A progress column.** `TableColumn::asProgress($max = 100, $decimals = 0, $tone = null)`
  draws a 0..max value as a bar captioned «42 %» — in a table widget, a recent
  list, a resource list and an embedded table.
- **A cell's tone.** `TableColumn::tone()` — a tone for the whole column or a
  function of the value and the row; it colours the cell's text, badge or
  bar. The tones travel beside the row under `__tones`, the value is
  untouched. A formatter may also return `['value' => …, 'tone' => …]`.
- **Links in a widget's header.** `Widget::headerLink($label, $url, $key, $permission)`
  and `headerLinks([...])` — «Full report», «Journal» right of the title, by
  permission; a widget without a header shows them in its corner.
- **Compact numbers and a list in one card.** `StatsOverviewWidget::compact()`
  puts the numbers in one row inside one card, without the 180 px minimum
  width of a stat card; rows added with `item()` follow under them in the same
  card.
- **Tiles.** `StatsOverviewWidget::tiles()` — small bordered tiles: a caption,
  the number large and its hint; `hintTone()` draws the hint as a toned badge
  (in the default cards too).
- **`ActionsWidget`** (`actions`) — a row of buttons, the first one primary,
  from `QuickCreate` items shown by the same permission rules as the top bar's
  «+ Create»; `fromQuickCreate()` takes the panel's own items.

## 1.74.2

### Fixed

- **Vertical tabs: the active marker scrolled away with a long name.** The
  kit leaves a tab list scrollable sideways; in a vertical column a name longer
  than the column scrolled, and the marker on the tab's right edge moved with
  the text. The column no longer scrolls sideways and long names wrap onto a
  second line; a tab's counter never breaks and the counters stand at the
  column's right edge.

## 1.74.1

### Added

- **A recommended length.** `->counter(60, soft: true)` counts against 60
  without capping the input; past it the hint says «— длиннее рекомендуемого».
  For SEO titles and descriptions whose existing values are often longer.

### Fixed

- **The confirmation opened behind a record drawer.** «Unsaved changes —
  leave?» and the other questions of `useConfirm()` showed under the drawer
  they were asked from, so nothing could be answered. The kit gives modals and
  drawers one layer and teleports each where it was mounted; the panel-wide
  dialog, mounted first, came out behind. It is now raised above drawers and
  other modals.

## 1.74.0

### Added

- **One look for empty, nothing found, failed and no access.**
  `Resource::emptyState()` and `Layout::resourceIndex()->emptyState($title, $description, $action)`
  (`Support\EmptyState`; the action: null — "Create", a string — its caption,
  an `Action`, false — none; `->noResults()`). "Nothing found" lists the
  applied filters and offers "Reset the filters". A failed load shows the
  reason, "Retry" and the request code with "Copy the code": the client puts
  `X-Request-Id` on every request, the server echoes it and logs it as
  `admin_request_id`. "No access" names the section and the missing key with
  "Copy the key": the router passes them to the 403 page, `AdminAccess` sends
  `payload.permission`. A screen that fails to load and the embedded table of
  related records show the same states. `AdminState` is exported.
- **`Field\PermissionMatrix`** — a role's permissions as a matrix: folding
  groups with a three-state checkbox and "N of M", a search over labels,
  hints and keys, "Only selected", "Select all", "Selected N of M", an
  optional second column (`extraColumn()`). The value is a list of keys;
  groups from an array, a closure or `fromRegistry()`.
- **A list or a screen in a side panel by a link.** `Link::inDrawer()` /
  `target('drawer')`, `TableColumn::asLink($template, 'drawer')`,
  `openInDrawer($url)`: a resource's list filtered, sorted and scoped by the
  link's query (kept out of the page's address), or a screen with its query,
  over the current page; "Open as a page".
- **`Layout::timeline()`** — events of different kinds with icon, tone,
  time, title, folded details and a link; chips by kind with counts and
  "Only errors"; from a state key, a list or a closure; `limit()`.
- **Before / after in the audit history**: long texts line by line (one long
  line word by word), JSON as `path: value` lines, changes marked, unchanged
  runs folded. `AuditValueDiff` is exported.
- **`Tabs::searchable()`** — a search over the fields of every tab: finds per
  tab, dimmed tabs without any, the fields and blocks it does not find
  hidden, the ones it does marked.
- **Unsaved changes.** `Screen::saveMethod()` — a sticky bar naming the
  changed fields by tab and block, Discard and Save, a mark on each changed
  field, a question before leaving. A resource form asks before leaving with
  changes too.
- `Field::counter(?max)` — "27 of 120 characters" under a text field;
  `StatsOverviewWidget::stat(..., hint:)` — a line under the number.

### Changed

- An empty list reads "No records" (was "Nothing here yet"). See the
  migration guide for the other visible changes.

### Not in this release

- Rolling a value back from the audit log: the package has no restore from
  the log; a project action does it.
- A cross-resource trash, the top bar and widget odds and ends (a search
  field in the top bar, the role under the user's name, title badges,
  "1 of N" in the record drawer) and the page builder's additions.

## 1.73.0

### Added

- **Menu counters computed per request.** `MenuNode::badge(fn (?Model $user) => …, 'danger')`
  — the closure runs on every menu request for the signed-in user, only
  when the node is visible to them, and may return a number, a text, null or
  `['value' => …, 'tone' => …]`; one that throws shows nothing. A red tone
  (`danger`), `99+` above 99. `GET system/menuCounters` returns the computed
  badges alone, and the panel polls it every
  `admin.navigation.poll_interval` seconds (60; 0 — off) and when the browser
  tab becomes visible. `MenuNode::sumBadges()` (or
  `admin.navigation.sum_badges`) — a folded group or area shows the sum of
  its descendants' counters, red when one of them is.
- **Folded groups, remembered; titled sections.** `MenuNode::collapsed()` /
  `->expanded()` set a group's initial state, `admin.navigation.groups_expanded`
  the panel's default (folded, as before); the user's own folding is saved on
  the server per user and comes with the menu (`groups`).
  `MenuNode::section('Pinned', [...])` — a titled block of the root whose
  items are listed flat; the breadcrumbs leave it out.
- **Favourites and recent pages.** A star in the top bar keeps any page with
  its query (a tab, a list's filters) in the user's favourites — a block above
  the menu, reordered by dragging or Alt+↑/↓, at most
  `admin.navigation.favorites_limit` (7). The last `recent_limit` (10) screens
  and records opened are kept as well. Both live on the server — the new
  package migration `admin_navigation_states` — behind `navigation/state`,
  `favorite`, `unfavorite`, `reorderFavorites`, `visit` and `group`, and are
  shown only where the user's permissions let them in right now
  (`Navigation\UrlAccess`).
- **The Ctrl+K palette.** An empty query shows the favourites and the recent
  pages; the sections include the tabs of the menu's screens kept in the
  address (`GET system/menuTabs`), found by the label, the menu path and the
  tab's key; the "+ Create" items are its actions.
  `$admin->searchProviders([SearchProvider::make($key, $label)->recognizes($regexOrClosure)->priority(…)->using(fn ($q, $user) => [...])])`
  — the host's own searches, with `recognizesPhone()`, `recognizesEmail()`,
  `onlyWhenRecognized()`, `permission()` and `limit()`: a group whose
  recognizer recognized the input goes on top. `Support\Mask` masks the
  items.
- **A list's condition and default filters, tab badges.**
  `Resource::scopes()` — named conditions — and
  `Layout::resourceIndex(X::class)->scope('pending')`: every request of the
  list carries `scope`, which the user cannot lift (an unknown one is a 422);
  `->defaultFilters([...])` — the filters a list opens with, which the user
  may clear (`filter=none` keeps it cleared). `Resource::countIn($scope)`.
  `Layout::tabs()->badges([key => number|closure|['value', 'tone']])` /
  `->badge($key, $value, $tone)`.
- **"+ Create".** `$admin->menu()->quickCreate([QuickCreate::resource(NewsResource::class), QuickCreate::make($key, $label, $url)->permission(…)])`
  — a menu in the top bar filtered by permission (`.create` for a resource).
- **`Layout::screen(ScreenClass::class, $params)`** — another screen in
  place, a tab say, with its own state, command bar, methods and
  permissions (a store of its own in the SPA).
- **Dashboard periods.** `DashboardContext` takes `today`, `month`,
  `quarter` and ranges `Y-m-d..Y-m-d` besides `Nd` and `all`, with
  `label()`/`labelFor()`, `previous()`, `compare()`/`comparing()`,
  `filterQuery($field)` and `listUrl($path, $field)`.
  `DashboardScreen::customRange()` (a range picker) and `comparable()`
  ("Compare with the previous period", `dashboard/widgets?compare=1`); the
  manifest carries `periodLabels`. `Widget::link($url)` — a link on a widget;
  `StatsOverviewWidget::url()` / `stat(..., url: …)` and `previous()` — a link
  and the previous value of each number.
- **Masked personal data.** `TableColumn::masked('phone'|'email'|'name'|'passport'|'full'|Closure, ?$permission)`
  — the value leaves the server masked, in the export too; the cell's "Show"
  calls `POST /{slug}/reveal` with the permission (`{base}.reveal` by
  default), and the reveal is written to the audit log as `pii.revealed`
  (actor, record, field). The list's `meta.revealable` names what the user may
  reveal.
- **Breadcrumbs.** `admin.navigation.breadcrumbs = 'compact'` —
  Area › Screen › Tab › Record without the menu's groups; the open tabs kept
  in the address are named after the screen; a crumb of a list or a screen
  leads back with the query it was left with.

### Changed

- A list's address keeps a date range as `filter[x][from]` /
  `filter[x][to]` (it used to be written as `[object Object]`) and reads it
  back, so a widget can link "to the journal for the period".
- `Layout::dashboard()` on an ordinary screen leaves out the widgets whose
  `permission()` the user lacks, as a `DashboardScreen` does.
- `dashboard/savePeriod` and `dashboard/widgets` take periods up to 32
  characters.

### Fixed

- **Columns of a resource were read while the routes were being built.**
  Deciding whether a resource needs the `reveal` endpoint called its
  `columns()` from the route compiler — before the host's own routes exist, so
  a column that builds a URL with `route()` broke the whole panel API. The
  endpoint is now registered for every resource; the controller already
  refuses a column that is not masked (`422 not_masked`).

## 1.72.0

### Added

- **`Layout::blockTree()`: palette presets.** `->presets([BlockPreset::make($key, $label, $type)->data([...])->meta([...])])`
  (or `->preset($key, $label, $type, $data, $meta, $group, $icon)`, or arrays
  through `BlockPreset::fromArray`) — a palette item that inserts a ready
  node: of an ordinary type, with its own data, meta and, maybe, children
  (`->children([...])`), in a group of the palette, with an icon, a
  description and a thumbnail. A shared block of a library, say, no longer
  needs a type of its own. The pick inserts a node of that type with a copy
  of the data and meta under a new temporary ref (each child its own); the
  preset is offered only where its type — and its children — may stand by
  the type's rules and `meta.accepts`, and `TreeValidator` checks the node as
  any other. A preset of a type the editor does not have is not sent.
- **`BlockTree::draftSaved(..., nodes: [ref => ['data' => [...], 'meta' => [...]]])`**
  — the draft's answer may give the data and meta of the nodes the server
  normalized (a file's temporary path made permanent, a preset turned into a
  full block), by the renamed ref (or the temporary one). The editor applies
  them, except the fields typed in while the request was out: those keep the
  input (and their `meta.fields` entry) and go with the next draft. The open
  properties form is updated in place — the input keeps its focus.
- **`data-testid` for end-to-end tests.** The shell and the pages are marked
  by names and keys, never by captions: the login and two-factor forms, the
  menu (`menu-{key}` on groups too), the user menu, the toasts
  (`toast-{level}`), a resource's list (`resource-index-{slug}`, the search,
  `filter-{name}` with its popover and buttons, `resource-row-{key}`,
  `cell-{column}`, the row and bulk actions, the pagination), the form
  (`field-{name}`, `form-cancel`), the card (`entry-{name}`, `view-*`), the
  screen (`screen-{slug}`, `screen-commands`), `Layout::modal()` /
  `Layout::drawer()`, the tabs (`tab-{key}`) and the block tree
  (`block-tree-node-{ref}`, the palette's types and presets, the bar). The
  names that were there stay. `testIdOf(...parts)` is exported for the
  host's own components. The list is in `docs/*/testing.md`.

## 1.71.0

### Added

- **`Layout::blockTree()`: inherited fields.** A node may carry
  `meta.fields` — `{name: {inherited, base}}` — for a tree whose blocks
  inherit from shared base blocks. The properties form marks such a field
  *Inherited* (the value is the base's) or *Overridden*, with *Return the
  base value*: it puts `base` into the node's data (the node is changed, as
  after an edit, and the step can be undone) and sets `inherited` back to
  true for the server. An edit of an inherited field turns the mark to
  *Overridden* at once — the value is compared with `base`; what is saved is
  still the server's decision.
- **`Layout::blockTree()`: node rules.** `meta.accepts` — the types allowed
  inside this node instead of its type's (`[]` — none); `meta.locked` — the
  node is read-only: its form, its children (none added, removed or
  reordered), its place and its removal; it can still be selected and
  viewed, and is marked with a lock. The palette, the drag's drop zones, the
  insert, duplicate and delete all follow them. `TreeValidator` checks
  `meta.accepts`, and with the stored tree given —
  `errors($nodes, original: $stored)`, also on `passes()` and `validate()` —
  reads the meta from there (the request cannot widen the rules) and keeps a
  locked node's type, data, parent and children; it may go away only with an
  unlocked ancestor removed as a whole.
- **`BlockTree::draftSaved($refs, $fingerprint, ?$savedAt)`** — the draft's
  answer that does not replace the tree: the new blocks' temporary refs are
  renamed to their ids (`['new-1a2b' => 51]`) — with the selection, the
  folded nodes, the open form and the undo steps — and the value takes the
  new fingerprint. Whatever was typed while the request was out stays and
  goes with the next draft. `BlockTree::saved($value)` works as before.

### Fixed

- **`Layout::blockTree()`: a conflict and errors in the draft's answer.**
  `BlockTree::conflict()` and `BlockTree::invalid()` from the draft method —
  and a `ValidationException` keyed by the tree's path — were ignored or only
  toasted. They are now shown as for the publish: the differences in a
  message (*Draft not saved*), the nodes' errors on the nodes. The autosave
  pauses meanwhile: after errors until the next change, after a conflict
  until *Save over* in the bar (it takes the conflict's fingerprint and saves
  again) or a publish, discard or reload.

## 1.70.1

### Fixed

- **Logging in as a user from the users list.** `BuiltIn\ImpersonateAction`
  was a button whose method nothing called. It is now handled by the SPA
  (`Button::client('impersonate')`): the row's — or the record page's — key
  goes to `auth/startImpersonation`, and the panel reloads as that user; the
  shell's banner leads back. The server keeps its checks (permission,
  `block_higher_powered`, no nesting).

## 1.70.0

### Added

- **Several live lists on one screen.** Every `Layout::resourceIndex()` keeps
  a state of its own — search, filters, page, sort, selection — so lists side
  by side or in `Layout::tabs()` no longer share it. `->queryKey('orders')`
  namespaces a list's URL keys (`?orders.q=…&orders.filter[status]=new`);
  without it a list keeps the plain keys, so a screen with one list works and
  links as before. A list in a closed tab loads nothing until it is opened.
- **Tabs in the URL and in a column.** `Layout::tabs()->persistInQuery('tab')`
  keeps the open tab in the address (`?tab=quotes`), so a link leads to a tab
  and back/forward switch it; `->keys([...])` names the tabs (by default the
  label made URL-safe); `->vertical()` lays the tabs out in a column on the
  left. `defaultTab()` is now honoured by the SPA.
- **Records in a drawer.** `Layout::resourceIndex()->rowOpen('drawer', $size)`
  and `Resource::rowOpen()` (`'page'` by default) open a row in a panel over
  the list — the record page's infolist, form, record actions and delete, under
  the same permissions — instead of on its page. A save or an action reloads
  the list; ‹ › and Alt+↑ / Alt+↓ walk to the neighbouring records across
  pages, "Save and next" saves and opens the next one, and
  `->nextAfterAction()` moves on by itself after every save or action — for
  queues. The open record is kept in the URL (`?record=12`).
- **`Layout::blockTree()`: a page builder in one window.** An editor of a
  tree of blocks with a live preview: the structure (drag and drop within
  the nesting rules, a palette of the types allowed at the place, duplicate,
  delete with undo, folded nodes, marks *new* / *changed* / *not shown* /
  *outside the rules*), the preview (the page's HTML POSTed for the current
  tree into an iframe, reloaded after each change with the scroll kept;
  desktop, tablet and phone widths; a click on a block selects its node, a
  selected node is outlined and scrolled to) and the properties (the
  block's form, drawn by the panel's own fields, with the path to it). The
  tree is one value of the screen's state; the draft (autosave), publish
  and discard are screen methods called through `runMethod` with the whole
  state and guarded by their permissions. The types are
  `BlockTree\BlockType` (root, accepted children, fields, caption source,
  defaults, icon, thumbnail); `BlockTree::saved()`, `::conflict()` (a
  changed fingerprint, with the differences) and `::invalid()` shape the
  answers; `BlockTree\TreeValidator` checks a tree against the types (shape,
  known types, nesting, depth, the fields' rules). The editor is a chunk of
  its own in the prebuilt bundle. See
  [Layouts Reference](docs/en/layouts-reference.md#blocktree-page-builder).
- **Quill and TinyMCE in the prebuilt application.** `Wysiwyg::make(...)
  ->driver('quill' | 'tinymce' | 'default', $options)` switches a field's
  editor, now also in the prebuilt app (`public/`), so a host without a
  frontend build can keep HTML written by Quill or TinyMCE (Orchid's fields,
  say) in the same editor. Both engines are lazy chunks — the main bundle
  stays the size it was.
  - Quill 2.0.3 (BSD-3-Clause, the version Orchid 14 ships) is bundled with
    its snow theme. It stores the editor root's innerHTML, as Orchid does,
    loads a value without a change event, and reads markup Quill 2 has no
    blot for (Quill 1 lists and code blocks) through its clipboard instead
    of dropping the text. Options: `toolbar` (Orchid's group names or a Quill
    toolbar), `modules`, `formats`, `theme`, `output` `'html'` | `'delta'`;
    shortcuts `->output()` and `->modules()`.
  - TinyMCE is not bundled (7.x is GPL-2.0-or-later): the field loads the
    host's self-hosted copy by its script URL — per field (`script`) or
    `admin.wysiwyg.tinymce.script` / `ADMIN_TINYMCE_SCRIPT` — with
    `license_key: 'gpl'` and no API key. Options: `height`, `plugins`,
    `toolbar`, `menubar`, `language`, `init`; shortcut `->plugins()`.
  - The sanitizer widens its whitelist to the engine's markup (Quill's
    `data-list` and `ql-*` classes, TinyMCE's inline styles), keeps `&nbsp;`
    as the entity, and leaves Quill's Delta output alone.
  - `registerWysiwygDriver()` for hosts with their own build;
    `QuillDriver` / `TinymceDriver` from the `/quill` and `/tinymce` subpaths.
- **A screen open with any one of its permissions.** `Screen::permissionMode()`
  returns `'all'` (`Screen::PERMISSION_ALL`, the default — every key of
  `permission()`) or `'any'` (`Screen::PERMISSION_ANY` — one is enough), for a
  section screen open to whoever may reach one of its resources. The rule
  holds everywhere the screen's access is decided: the `state`, `runMethod`
  and `listener` middleware (`AdminAccess:a;b,any` — the middleware takes a
  second parameter, `any`), the SPA route (the manifest and the state carry
  `permission_mode`), the menu — auto-filled and `MenuNode::screen()` — and
  `DashboardScreen` (its endpoints, manifest and menu). `ScreenAccess::allows()`
  checks it in code.
- **Button parameters.** `Button::parameters([...])` (alias `params()`) sends
  the button's own parameters with the state as `params`; the screen method
  gets them as its second argument — `sync(array $state, array $parameters)`.
  A one-argument method is called as before. Among buttons sharing a method,
  the permission of the one whose parameters came is checked.
- **Buttons among a screen's layouts.** A `Button` in `Layout::rows()`, a
  `Layout::columns()` cell or a block is drawn as a button and runs through
  the screen (confirmation, overlay, method with its parameters) — rows with
  a button each, generated by the server.

- **A link to its record.** `{id}` in the address of a resource's `Link`
  becomes the key of the record it is run on — from a row's menu, the
  record's page or drawer (`/screens/builder?owner=page&id={id}`). A link with
  the `header` position is also a button beside the record's edit form, the
  way from the form to the record's other screens; server actions stay off the
  form, where they would ignore its unsaved changes.

### Fixed

- **Panel routes only where they are needed.** A big panel registers about
  fifteen named API routes per resource — on a host application they can be
  the larger half of all its routes, built on every request of the site. An
  HTTP request outside a panel's API prefix now skips them (the generic
  `{version}/{controller}/{action}` route still answers); the console —
  `route:cache`, `route:list`, tests — and requests to the panel build them
  all as before.

- **`hideAuto()` for screens.** `Admin::menu()->hideAuto()` took only
  resources out of the auto-filled menu; it now takes a screen too, by its
  slug or as `screen.{slug}`.
- **A menu item led to a screen the user could not open.** The menu showed a
  screen to a user with any one of its keys while the screen required all of
  them; the screen's own rule now decides, on the server and in the SPA route.

- **A tab given one node was blank.** `Layout::tabs(['Orders' =>
  Layout::resourceIndex(...)])` — a live list, nested tabs or a block as the
  tab's content — showed an empty tab: the node was replaced by its (empty)
  list of children. Only the Rows wrapper built from a list is unwrapped now.
- **The API under laravel-api 6.2.2.** 6.2.2 stopped putting the module
  group on the named action routes. `AdminApiModule` puts its group —
  request-independent, `CaptureApiRequest` + `RunVersionMiddleware` — back on
  every named route: the panel routes had run with no session (no AdminAuth,
  no locale), and in a long-lived process (Octane, a test suite) a host
  version was served with the previous request's action. Nothing runs twice:
  `RunActionMiddleware` skips what the route already carries.
- **The audit journal needs the audit permission.** `audit/list` and
  `audit/timeline` required only a session, so any panel user could read every
  before/after value; they now take `admin.systems.audit.view`.
- **A hidden tab took another tab's label.** A tab whose content the user may
  not see was dropped, but the labels were paired by position, so the tabs
  after it showed the wrong captions. The tab is now left out with its label.

## 1.69.2

### Changed

- **@dskripchenko/ui 1.22.0**: markdown task lists (`- [ ]` / `- [x]`) render
  as checkboxes in markdown fields, layouts, blocks and the docs.
- **@dskripchenko/diagrams 1.3.4**: edge labels and lines no longer cover a
  frame's title (subgraphs, packages, boundaries) in diagram layouts, fields,
  blocks and widgets.

## 1.69.1

### Fixed

- **A `multiple()` options filter now matches several values.** The panel
  sends a list of values as a comma list — in the list's search, its links
  and the kanban and calendar widgets' preset filters — and
  `OptionsFilter` / `SelectFromModelFilter` compared that whole string with
  the column, so nothing matched. A multiple filter now splits it and
  queries `IN (...)`; a single-value filter keeps a comma in its value.

## 1.69.0

### Added

- **`Layout::board()` — a collaborative board**, BoardEditor of
  @dskripchenko/board, edited by several people at once with live cursors.
  The layout only draws; the storage, the order of changes and the endpoints
  come from the `dskripchenko/laravel-admin-board` package, which builds it.
  Props: `endpoint()` (the board's API, relative to the panel's client),
  `user()`, `realtime()`, `pollInterval()`, `readonly()`, `title()`,
  `height()`.
- **The board's transport**, `createAdminBoardProvider()`: over the panel's
  API client (its session, CSRF and layers) — `snapshot`, `batches` (in
  order, retried after a network error; a refused change is dropped with a
  message), `poll`, `presence` (at most 10 times a second). The others'
  changes come on a laravel-realtime channel through its browser client
  (`@dskripchenko/realtime`, loaded when a board has a channel;
  `setBoardRealtime()` hands over a host's own build), otherwise by polling
  every `pollInterval` while the tab is visible; when the board moved past
  the server's log, the editor loads it again.
- **`Widget\BoardWidget`**: the board on a dashboard (not offered in «Add
  widget»: it needs a board the package creates).
- New dependencies `@dskripchenko/board` and `@dskripchenko/realtime` (loaded
  on first use, outside the size budget).

## 1.68.0

### Changed

- **The bundle size budget is raised** to 260 KB per bundle (from 225) and
  18 KB of CSS (from 15): stages 2–5 of the widgets plan (layouts, fields,
  resource views, dashboard widgets) used up the room left in 1.63. The budget
  counts the panel's own code with its lazy chunks; the packages loaded on
  demand stay outside it.

### Added

- **Document widgets on dashboards.** `Widget\DiagramWidget` (a diagram in
  any notation of @dskripchenko/diagrams: `content()`, `syntax()`),
  `Widget\BpmnWidget` (a BPMN or DMN model, read-only: `xml()` or `url()`,
  `dmn()`, `highlight()`, `decision()`, `showDiagram()`),
  `Widget\KanbanWidget` and `Widget\CalendarWidget` — each either over a
  resource (`resource()`: its `Resource::kanban()` / `Resource::calendar()`
  view in the widget, through the resource's own `board` / `calendar`
  endpoints, with preset `filters()` and `search()`, read-only unless
  `editable()` and the user may update) or written as markup (`markup()`,
  the kit's `UidKanban` / `UidEventCalendar`, read-only);
  `CalendarWidget::initialView()`, `views()`, `date()`. A resource widget is
  hidden from a user without the resource's view permission, and when the
  resource is not in the current panel or lacks the view. The content
  scrolls inside the widget, which keeps its `rowSpan()` (3 by default).
- **Users add them too**: diagram, BPMN/DMN, kanban (a resource with a kanban
  view the user may view, or markup) and calendar (likewise, plus the first
  view) in the dashboard's add dialog. `dashboard/save` and `dashboard/get`
  drop a user-added kanban or calendar whose resource the user may not view
  (`Widget\UserWidgets`).
- **Registrable widget config.** The add / configure dialog takes the types'
  labels, icons, default sizes, whether they may be added, and their config
  forms from descriptions: `registerWidget(type, component, description)` or
  `describeWidget(type, description)`, with field descriptors (`text`,
  `textarea`, `code`, `number`, `select` with static or manifest-computed
  options, `switch`, each with `required` and `visible()`) or a form
  component of the host's, plus `read()` / `build()`. The built-in types are
  ported to it with the config shapes they saved before, so saved dashboards
  keep working. Also exported: `getWidgetDescription`, `listAddableWidgets`,
  `builtinWidgetDescriptions`, `WidgetConfigDialog`, `WidgetConfigForm`,
  `WidgetFrame` and the new widget components.

### Changed

- `ResourceKanbanView` and `ResourceCalendarView` take an optional `query`
  (the list parameters) in place of the index page's store, to run outside
  the list page.
- `AddWidgetDialog` is now `WidgetConfigDialog` in its add mode.
- The add dialog offers an aliased type once (`recent_list` / `recent-list`
  still read a saved config), no longer offers `table` (its rows come only
  from a server `TableWidget`), and gives `iframe` a name and an address field
  instead of an empty form. Type names are no longer set in a monospace font.

### Fixed

- The add / configure widget dialog shipped without its frame styles (the
  backdrop, the panel, the type grid): they lived in `AddWidgetDialog`, which
  nothing imported. They are in `WidgetConfigDialog` now.
- A BPMN / DMN viewer kept the package's 360px minimum inside a box set lower
  (`->height()`, a widget's row) and lost its bottom, the zoom controls
  included; the box's height wins now.

## 1.67.0

### Changed

- **The resource kanban and calendar use @dskripchenko/ui 1.21**: the board
  shows a column's real total and its WIP limit itself, «More» moved to the
  column's footer, the assignee and the due date (marked when overdue) are the
  kit's own card fields; the calendar hands a record that `editableForRow()`
  locks to the kit as not editable, so it is neither dragged nor resized, and
  a click on an empty slot opens create in a calendar the user may only
  create in. Requires `@dskripchenko/ui` ^1.21.

## 1.66.0

### Added

- **Kanban and calendar views of a resource.** `Resource::kanban()` returns a
  `Resource\Views\KanbanView`: the records as cards in a column per value of
  a status attribute (`columns()` — a map, a list or an enum; by default the
  options of the field of that name, else the distinct values), with
  `title()`, `description()`, `tags()`, `assignee()` and `due()` (dot paths
  over eager-loaded relations; overdue cards are marked), `lanes()`, `wip()`,
  `limit()` cards per column with a "More" per column, `orderBy()` and
  `readonly()`. `Resource::calendar()` returns a `Resource\Views\CalendarView`:
  events by a start (and end) date or datetime column, `allDay()` (else
  detected from date columns), `title()`, `color()` by a column's value,
  `views()`, `initialView()`, `readonly()`.
- **The endpoints** `POST {slug}/board` (the columns with a page of cards,
  one column from an offset), `{slug}/calendar` (the events whose interval
  meets `{from, to}`), `{slug}/boardMove` `{id, value, lane?, position?}` and
  `{slug}/calendarMove` `{id, start, end?}`, registered only for the views a
  resource declares (the moves not for a read-only view). They take the
  list's filters and search. A move requires the `update` permission and
  `editableForRow()` for every column it writes, checks the value against the
  board's columns and lanes (and the column's inline-edit rules) or the dates
  (end not before start), saves through the model so its events and the audit
  log fire, and answers with the updated card or event. On a reorderable
  resource a drop position inside a column is saved as the list's
  drag-reorder saves it, for a user with the `reorder` permission.
- **A view switcher on the index page** (list | kanban | calendar, or tree |
  … for a hierarchical resource) for the views the resource offers; the view
  is kept in the URL (`?view=`) and in saved views, and search and filters
  apply to every view. `ResourceKanbanView` (UidBoard) and
  `ResourceCalendarView` (UidCalendar) apply a move at once and roll it back
  with the server's reason on a refusal; a click opens the record; a click on
  an empty day opens the create form with the start prefilled. Both are
  read-only for a user without `update`.
- **`Layout::resourceIndex()->initialView('kanban'|'calendar'|'list')`** opens
  the embedded index on that view.
- The resource meta carries `views` and the `kanban` / `calendar`
  descriptions.

### Changed

- `ResourceController::search()` builds its query through the same helper as
  the new views (scope, filters, `q`); the behaviour is unchanged.

## 1.65.0

### Added

- **`Field\Bpmn` and `Field\Dmn`**: the BPMN and DMN editors of
  @dskripchenko/bpmn (`BpmnEditor`, `DmnEditor`) as form fields; the value is
  the file's XML in a text column. `height()`, `maxSize()` (2 MB by default),
  `properties()` and `diagram()` for BPMN, `decision()` for DMN; readonly or
  disabled makes the editor a viewer. The rules exporter adds `string` and the
  new `Rules\BpmnModel` / `Rules\DmnModel`: safe XML (no DOCTYPE, so no
  external entities or entity expansion; no network), the root `definitions`
  in the BPMN model namespace or a DMN 1.1–1.5 model namespace, and the size
  cap; parser errors become the validation message. `Bpmn::rule()` /
  `Dmn::rule()` for validators of your own.
- **`Field\Kanban` and `Field\Calendar`**: markup edited in the form by the
  kit's `UidKanban` / `UidEventCalendar`; each change goes into the form's
  value. No lock — the field's readonly or disabled makes it read-only. The
  calendar takes `initialView()`, `date()` and `views()`, checked as in
  `Layout::calendar()`; both take `height()` and `maxLength()` (65 535 by
  default), exported as `string` and `max:`.
- **`Field\MarkdownEditor`**: @dskripchenko/markdown-editor — visual, source
  and side-by-side modes over a Markdown value, with the panel's block
  renderers inside and the panel's language. `modes()`, `placeholder()`,
  `minHeight()`, `maxHeight()`; exported as `string`. The package is a new
  dependency, external to the library bundle and loaded on first use.
- **Infolist entries** `BpmnEntry`, `DmnEntry`, `KanbanEntry`, `CalendarEntry`
  and `MarkdownEntry` (the last is new on the PHP side; the SPA already drew
  `markdown`). The five new field types are in `Resource::FIELD_VIEW_TYPES`,
  so the default view page draws them read-only: the BPMN/DMN viewers, the
  kit's kanban and calendar without editing, rendered Markdown.
- `Layout\Calendar::checkView()`, `checkViews()` and `checkDate()` are public,
  shared by the calendar layout, field and entry.

## 1.64.0

### Added

- **Document layouts**: `Layout::diagram()` (Mermaid, PlantUML, DOT, D2, DBML,
  Structurizr, Wardley; `syntax()` or detected from the source),
  `Layout::bpmn()` and `Layout::dmn()` (read-only BpmnView / DmnView of
  @dskripchenko/bpmn with pan and zoom, `highlight()`, `showDiagram()`,
  `decision()`), `Layout::drawio()` (SVG of @dskripchenko/drawio, `page()`) and
  `Layout::asyncapi()` (the AsyncAPI reference of @dskripchenko/openapi). The
  source is a key of the screen's state, the content itself, or `url()` — an
  address of the same site fetched by the browser with the user's session;
  `title()` and `height()` for all. Each package is loaded on first use, the
  markdown blocks and the layouts share the loaders.
- **`Layout::kanban()` and `Layout::calendar()`**: the kit's `UidKanban` and
  `UidEventCalendar` over markup, with the same sources. `editable($method,
  $permission)` sends the new markup to a screen method after each change (a
  refusal rolls it back with a toast), `lockable($method, $permission)` the
  lock button's state, `locked()` a flag or a state key; the calendar takes
  `initialView()`, `date()` and `views()`. The methods are declared for
  runMethod's check, and a user without the permission gets a read-only board.

## 1.63.0

### Added

- **More block languages in Markdown and the WYSIWYG editor**: ` ```plantuml `
  (`puml`), ` ```dot ` (`graphviz`), ` ```d2 `, ` ```dbml `, ` ```structurizr `
  and ` ```wardley ` diagrams; ` ```bpmn ` and ` ```dmn ` models (a DMN block
  with each decision's table) by @dskripchenko/bpmn; ` ```drawio ` documents by
  @dskripchenko/drawio; ` ```asyncapi ` references by @dskripchenko/openapi;
  ` ```kanban ` and ` ```calendar ` — the kit's `UidKanban` and
  `UidEventCalendar`, read-only in rendered markdown and edited in place in
  the WYSIWYG editor. Every package is loaded on first use.
- **Slash commands** for «Process» (`/flow`), «Kanban», «Calendar» and
  «AsyncAPI», each with a starting example.
- **A bundle size budget in CI** (`size-limit`): the panel's own code, without
  the packages it loads on demand, at 225 KB per bundle and 15 KB of CSS.

### Fixed

- **The sanitizer dropped a code block's language**: WYSIWYG content is stored
  as `<pre><code class="language-…">`, and `code` had no allowed attributes, so
  every diagram, API and media block became plain code once the form was
  saved. A `language-…` class is kept now (nothing else of `class`), and a
  table cell keeps its `text-align` (nothing else of `style`).

### Changed

- Requires `@dskripchenko/ui` ^1.20 and `@dskripchenko/wysiwyg` ^0.6;
  `@dskripchenko/diagrams` ^1.3.3, `@dskripchenko/flow` ^1.2,
  `@dskripchenko/openapi` ^1.2; new dependencies `@dskripchenko/bpmn` and
  `@dskripchenko/drawio`.

## 1.62.0

### Added

- **`registerIcon()` / `resolveIcon()` / `iconNames()` are exported**: a host
  project adds its own icons by name next to the built-in Lucide set and uses
  them in menus, resources and screens like any other.
- **A resource list keeps its state in the URL**: `?q=…&filter[name]=…&sort=-column&page=2`.
  A linked list opens filtered in one request, and every change of the search,
  a filter, the order or the page is written back (`replace`, so the history
  is not a list of keystrokes). The store gained `toQuery()` / `fromQuery()`.
- **XLSX export without openspout**: `Export\NativeXlsxExporter` writes one
  sheet of inline strings and numbers with PHP's zip extension; it is
  registered when openspout is not installed, so the format is always there.
- **`Screen::translatesName()`**: a screen named by its data (a page title, a
  record's name) returns `false` and its name is shown as written, even when
  it matches a translation key. The method is reserved, not callable through
  the API.

### Changed

- **A list export shows what the table shows.** It held raw values — ids
  where the table shows names, codes where it shows labels; it now runs the
  columns' formatters, as the table does, and translates the headers. A
  resource whose export is read by a program can return `false` from the new
  `Resource::exportsFormatted()` to keep the raw values.

### Fixed

- **A section that failed while the manifest was built broke the rest of the
  request on PostgreSQL** when the host runs each request in a transaction
  (a multi-tenant host switching the schema with `SET LOCAL`, for instance).
  The section was logged and left out as designed, but its failed query had
  aborted the transaction, so every later query failed too — the panel shell
  answered 500. A section is now described inside a savepoint when a
  transaction is open, so its failure rolls back only itself.
- **Laravel's `AuthorizationException` and `AuthenticationException` from a
  screen method or an API action answered 500.** They answer 403 (`errorKey:
  forbidden`) and 401 (`unauthenticated`) now: the panel requires
  `dskripchenko/laravel-api` ^6.2.1, which maps them.
- **`Columns::ratios()` had no effect in the SPA**: the columns always split
  evenly. The ratios are honoured now — numbers as shares, strings as CSS
  track sizes — and the columns stack on narrow screens.
- **A picker's upload that the server refused said only "Could not upload the
  file"**; the toast now carries the server's reason (an antivirus verdict, a
  MIME type that is not allowed).
- **The breadcrumb trail folded into "…" with room to spare**: it was sized by
  its own content, so a trail that folded once measured its folded self as
  the room it had and never unfolded. The trail now spans the free room of
  the top bar.

## 1.61.1

### Fixed

- **An operation's PDF on iPhone and iPad** printed the whole reference over
  dozens of sheets; it prints the operation now, and the print margins hold
  when a print dialog drops the page's own (`@dskripchenko/openapi` 1.1.2).

### Changed

- Requires `@dskripchenko/openapi` `^1.1.2`, `@dskripchenko/flow` `^1.1.1` and
  `@dskripchenko/wysiwyg` `^0.5.3`, which bundle their icons.

## 1.61.0

### Changed

- **Process flows get statechart building blocks** (`@dskripchenko/flow`
  `^1.1.0`, required now): `Layout::flow()` and `Field\Flow` draw the
  `parallel` node type (concurrent regions as compartments, region lanes when
  entered, the `join` rule), the `timer`, `wait` and `any` ("any state") node
  types, edge triggers (`trigger: 'timer' | 'event'`) and the `unknown` /
  `compensated` statuses — no `statusTones` needed for them. Graphs from
  before draw as they did.

## 1.60.2

### Fixed

- **Typing after a slash item or a block change in the editor.** Choosing a
  heading, quote or list from the WYSIWYG slash menu with Enter (or from the
  toolbar) left the caret in the replaced block: the text went to the previous
  paragraph (Chromium) or outside any block (WebKit). Fixed in
  `@dskripchenko/wysiwyg` 0.5.2, which the panel now requires.

### Changed

- Requires `@dskripchenko/wysiwyg` `^0.5.2`.

## 1.60.1

### Fixed

- **A flow toggle called the screen method twice.** `Layout::flow()->onToggle()`
  passed its persist function as FlowView's `onToggle` prop, which collides
  with the view's `toggle` event: Vue called it once for the prop and once for
  the event — two POSTs per switch. The layout now uses flow 1.0.2's
  `persistToggle`, called exactly once.

### Changed

- Requires `@dskripchenko/flow` `^1.0.2`, `@dskripchenko/ui` `^1.16`,
  `@dskripchenko/wysiwyg` `^0.5.1` (the editor's toolbar follows the panel
  language) and `@dskripchenko/openapi` `^1.1.1` (the reference lays out by its
  own width).

## 1.60.0

### Added

- **Media players** of the UI kit (`UidVideo`, `UidAudio`, @dskripchenko/ui 1.15) in the panel:
  - `Layout::video()` — sources and a quality menu, HLS (`.m3u8` or `hls()`;
    fMP4/MPEG-TS, AES-128, alternate audio renditions through the kit's
    lazily loaded adapter, `hlsOptions()`), a poster, WebVTT subtitles,
    captions and chapters, sprite thumbnails over the scrub bar, autoplay
    (muted), loop, controls, `resume()` of the position, `aspectRatio()`,
    `maxWidth()`.
  - `Layout::audio()` — one track or a playlist (title, artist, duration,
    peaks), the waveform decoded in the browser or from `peaks()`, `mini()`
    and `compact()` variants, audio-only HLS.
  - The source of either is a URL, a storage path resolved through `disk()`
    (`Storage::url()` for a disk with a public URL, the panel's
    `uploads/serve` for a local one), or a key of the screen's state or the
    record (`fromState()`): a URL, a path, an uploaded file or a list.
    `Support\MediaUrl` does the resolving; `MediaUrl::base()` describes a
    disk to the browser for the values only known there.
  - `Infolist\VideoEntry` and `Infolist\AudioEntry` (the mini player by
    default; `full()`, `waveform()`, `posterFrom()`, `peaksFrom()`).
  - `TableColumn::asAudio()` — a mini player per row, one playing at a time,
    a click on it does not open the row; `TableColumn::asVideo()` — the
    poster or a tile, the player in a modal on click.
  - The file field shows a player under an uploaded audio or video file (and
    the picture of an image); the view page shows a file field the same way
    through the new `file` entry, with the file's link.
  - ```video and ```audio blocks in every markdown of the panel and in the
    WYSIWYG editor (a URL, JSON or a little YAML); the slash menu inserts
    them with `/video` and `/audio`.
  - The players speak the panel's language, the live blocks included:
    `provideKitLocale()` gives the kit's locale to widgets mounted outside the
    shell.

### Changed

- `uploads/serve` answers Range requests for files on a local disk (a
  `BinaryFileResponse`): video previews seek, and Safari plays them at all.
- The view page draws a `FileUpload` field with the `file` entry instead of
  printing its value as text.

## 1.59.0

### Added

- **Processes and state machines** through [@dskripchenko/flow](https://github.com/dskripchenko/flow),
  loaded only on pages that have one:
  - `Layout::flow()` — a read-only process view with live monitoring. The
    model comes from a state key or inline (an array or JSON, checked when
    the layout is built). `poll($method, $seconds)` polls a screen method for
    the monitoring snapshot (`{path, ref, instance}` in, snapshot out);
    `onToggle($method, $permission)` persists the switches on steps and
    transitions, a refusal flips the switch back with its message;
    `subgraphs($method)` loads referenced sub-processes for the drill-down;
    `instance()` / `instanceFrom($key)` set the instance in focus;
    `actions([...])` puts buttons into the details drawer. The methods go
    through the screen's `runMethod` and are declared to the server: the
    layout's `canSee()` and the toggle's and buttons' permissions are
    enforced there, not only by hiding.
  - `Field\Flow` — the visual editor as a form field: palette, locked types,
    height, read-only, Mermaid import. The value is the model, submitted with
    the form and checked by the new `FlowModel` rule (shape, and node types
    when a palette is set); `Flow::rule()` for validators of your own.
  - `Infolist\FlowEntry` — a stored model, read-only; the view page shows a
    `Flow` field this way by itself.
  - ` ```flow ` blocks in every markdown — a JSON model or Mermaid
    `stateDiagram-v2` / `flowchart` source becomes a read-only process view.
- `ScreenContext.call(method, parameters)` — a layout's own call to a screen
  method that returns the raw answer and leaves the page's state alone.

### Changed

- Requires `@dskripchenko/flow` `^1.0`.

### Documentation

- The README in all four languages links the live demo,
  https://laravel-admin.dskripchenko.space: shop, blog, the showcase with
  sources and these docs inside the panel.

## 1.58.0

### Added

- **Six more diagram types** in every markdown and in the WYSIWYG editor:
  `erDiagram`, `classDiagram`, C4 (`C4Context`, `C4Container`, `C4Component`,
  `C4Dynamic`, `C4Deployment`), `timeline`, `xychart-beta` and `mindmap`
  (@dskripchenko/diagrams 1.1). ER entities and class compartments take the
  panel's surface tokens; C4 keeps its own blues and greys, with a variant
  for the dark theme.
- **Fullscreen in the WYSIWYG editor** — a toolbar button spreads the editor
  over the window, Escape leaves it (@dskripchenko/wysiwyg 0.5).

### Changed

- Requires `@dskripchenko/diagrams` `^1.1` and `@dskripchenko/wysiwyg` `^0.5`.

## 1.57.0

### Added

- **API blocks.** A fenced ` ```openapi ` block — a request described in YAML
  or JSON (`method`, `url`, `params`, `auth`, `body`, `responses`, or
  `requests: [...]`), or a whole OpenAPI document — renders as a live widget of
  @dskripchenko/openapi: the operation with try-it, code samples, TypeScript
  types and a PDF. It works in every markdown the panel shows (the Markdown
  layout, the field preview, the widget, the infolist entry) and in the
  WYSIWYG editor, where the block is edited in place: a preview, the YAML/JSON
  source and a request constructor. The slash menu gets «API-запрос» (`/api`).
  `builtinMarkdownRenderers` now has `openapi` next to `mermaid`; the package
  is loaded only when a page has such a block.

### Changed

- Requires `@dskripchenko/ui` `^1.14` and `@dskripchenko/wysiwyg` `^0.4` (live
  blocks in markdown and in the editor); `@dskripchenko/openapi` is a new
  dependency.

### Fixed

- **One resource no longer takes the API reference down.** The per-resource
  input of the spec is built from `fields()`, which a host may fill from the
  database — options read from a tenant's table, say. The reference page and
  `api/doc/{version}` build the spec outside a request's context, so such a
  query failed there and the whole page answered 500. A failure while
  describing one operation is now logged as a warning, and that operation keeps
  the generic description.

## 1.56.0

### Changed

- **laravel-api 6.** The core requires `dskripchenko/laravel-api` `^6.0`.
- **The panel's API reference (`{api}/admin/doc`) is @dskripchenko/openapi**,
  the page laravel-api 6 serves on `/api/doc`, instead of Scalar. It keeps the
  panel's name, locale and CSP nonce, hands every version over with DocLink's
  slug (so `DocLink::url()` anchors land) and takes try-it, the proxy, stored
  credentials and the sample languages from `laravel-api.documentation`.
- `admin.openapi`: `ui` defaults to `reference` (`scalar` still means the
  same); `scalar_script` / `scalar_theme` (env `ADMIN_SCALAR_SCRIPT`) are
  replaced by `script` (env `ADMIN_OPENAPI_SCRIPT`; laravel-api's
  `documentation.script` when unset), `locale` and `theme`.
- `ScalarDocController` is now `ApiReferenceController`; the old name stays as a
  deprecated alias, and the view is `admin::api-reference`.

## 1.55.1

### Documentation

- Diagrams in the docs, in all four languages: the request and SPA flows and a
  screen action's way in Architecture, how a permission check is decided in
  Permissions, the statuses of an async action's process in Actions. They are
  ```` ```mermaid ```` blocks, so the panel's built-in docs and GitHub both draw
  them.

## 1.55.0

### Added

- **Diagrams in the WYSIWYG editor.** A ```` ```mermaid ```` code block in a
  `Wysiwyg` field shows as its diagram: a click opens the code with a live
  preview, Escape closes it. The slash menu has «Диаграмма» to insert one. The
  field takes the same renderers as the panel's markdown (including a host's
  own, registered with `markdownBlockRenderersKey`); the stored HTML keeps the
  code block. Needs @dskripchenko/wysiwyg 0.3.

## 1.54.2

### Fixed

- Gantt diagrams in the dark theme: a done task's name was white on a light
  grey bar. Done bars now take the kit's border tokens and follow the theme.

## 1.54.1

### Fixed

- Sequence diagrams in markdown: a block's tab ("loop", "alt") is no longer
  cut by an activation bar on the lifeline under it
  (@dskripchenko/diagrams 1.0.2).
- **The impersonation and role-preview banner was hidden under the topbar**:
  the shell's offset and heights looked for `data-admin-impersonating` on the
  shell root, while it is set on `<html>` — only an amber corner over the
  sidebar showed. The selectors now read it from `:root`, and the banner
  stands above the sticky topbar.

## 1.54.0

### Added

- **View the panel as a role.** A Super Admin (`admin.auth.role_preview.permission`,
  `*` by default, checked against the user's own roles) picks «Смотреть как
  роль…» in the user menu: the menu, the screens, the actions and every backend
  check (`hasAccess()`, `getAllPermissions()`, so `AdminAccess`,
  `PermissionCheck` and the host's own calls) answer as if that role were
  their only one. A banner at the top names the role and leads back. Only the
  session that started it is affected — never other users or Bearer
  requests; nobody else's account is entered, and the start and the end go
  into the audit (`role_preview.started` / `role_preview.stopped`). Endpoints
  `auth/previewRoles`, `auth/startRolePreview`, `auth/stopRolePreview`;
  `system/me` and the bootstrap user carry `rolePreview` and
  `canPreviewRoles`. `hasRealAccess()` answers by the user's own roles.
  Switch off with `admin.auth.role_preview.enabled = false`.

### Fixed

- **The impersonation banner never showed on a full page load**: the
  bootstrap user did not carry `impersonator`, only `system/me` did. It does
  now.

## 1.53.0

### Added

- **Diagrams in markdown.** A fenced ```` ```mermaid ```` block in
  `Layout::markdown`, the Markdown field's preview, the markdown widget and
  `MarkdownEntry` becomes a diagram — flowchart (with subgraphs), sequence,
  state, pie and gantt — drawn as SVG by
  [@dskripchenko/diagrams](https://github.com/dskripchenko/diagrams) in the
  panel's colours, in both themes. The package has no dependencies and is
  imported only when a page has a diagram; a block it cannot read shows as
  code with the reason and the line. `builtinMarkdownRenderers` is exported
  for hosts that add renderers of their own through the kit's
  `markdownBlockRenderersKey`.

### Changed

- Markdown is drawn by the kit's `UidMarkdown` (`@dskripchenko/ui` 1.12)
  instead of the panel's own renderer, which moved into the kit; the safety
  rules are the same. Fenced code in the field preview, the widget and
  entries is now highlighted as in the layout. The table of contents carries
  the kit's classes (`uid-markdown__toc…`) rather than
  `admin-markdown-layout__toc…` — a host that styled it needs the new names.
- Requires `@dskripchenko/ui` ^1.12.0; adds the dependency
  `@dskripchenko/diagrams` ^1.0.0.

## 1.52.1

### Fixed

- **An optional Number left empty blocked the form** with «must be an
  integer»: the field arrives as null and `integer`/`numeric` fail on null
  unless it is nullable. Optional Number and Slider fields are now nullable,
  as DatePicker already was — an empty limit can mean «no limit» again.

## 1.52.0

### Added

- **A value an action shows once — `reveal`.** A resource action may answer
  `['message' => ..., 'reveal' => $token]` (or `['value' => ..., 'label' => ...]`):
  the action endpoint passes it on as `payload.reveal` with
  `Cache-Control: no-store`, and the panel shows it in a dialog with a copy
  button that closes only by hand (`AdminRevealDialog`, `revealOnce()`), not
  in a success toast that was gone before a new API token could be copied.

### Changed

- CI and the npm publish run on Node 22: npm 10.8 of Node 20 no longer
  installs the package's dev dependencies without a lock file.

## 1.51.1

### Fixed

- **A sign-out could be undone by a request still running.** The sign-out
  invalidates the session, but a request already in flight with it — the
  shell's manifest, a status poll — saved it back under the old id when it
  finished and returned the old cookie, so the next page load was signed in
  again. Unnoticed while the SPA stayed on its login page after a sign-out;
  visible since 1.51.0, when a sign-out at an identity provider reloads the
  page. A sign-out now remembers the ended session id for the session's
  lifetime (`Auth\EndedSessions`, in the cache), and a request carrying it is
  signed out and gets a fresh session — in the API, the bootstrap and the
  shell alike. A cache that is down only skips the check.

## 1.51.0

### Added

- **`Admin::logoutRedirect()` — where the browser goes after a sign-out**
  (`Auth\LogoutRedirectRegistry`), per panel: an identity provider's own
  sign-out page, so that leaving the panel ends the session the person
  signed in with (RP-initiated logout). The resolver runs before the session
  is cleared; its address — absolute http(s) or a path, anything else is
  ignored — comes back from `auth/logout` as `payload.redirect`, and the SPA
  navigates there instead of opening its own login page. The auth store's
  `logout()` now returns that address or null.

## 1.50.2

### Fixed

- **The audited URL was not masked in hosts with a published
  `config/admin.php`.** Such a config predates `admin.audit.redacted_query`,
  and the code fell back to an empty list, so 1.50.1 masked nothing there.
  The default list is now `AuditLog::DEFAULT_REDACTED_QUERY` and applies when
  the key is missing; set the key to `[]` to switch masking off.

## 1.50.1

### Fixed

- **An audited request could fail on PostgreSQL and MySQL.** The audit log
  cuts the request's URL and User-Agent to `admin.audit.url_max_length`
  (2048) and `user_agent_max_length` (1024), but its columns were
  `varchar(255)`: a longer value — an OAuth callback with its code, a long
  browser string — failed the insert, and the request with it (a sign-in
  through SSO answered 500). A migration turns both columns into `text`.
  SQLite does not check string lengths, which is why the tests never saw it.

### Security

- **Credentials no longer reach the audit log through the URL.** Query
  parameters named in the new `admin.audit.redacted_query` — `code`,
  `state`, `token`, `access_token`, `id_token`, `signature` and the like —
  are masked as `[redacted]` in the audited URL. `AuditLog::requestContext()`
  and `AuditLog::redactUrl()` are there for packages that write audit rows
  of their own.

## 1.50.0

### Added

- **A message on the login page.** `Auth\LoginNotice::put($message, $tone)`
  leaves a reason for the login page — why an external sign-in turned someone
  away — and the next bootstrap takes it (`loginNotice`), so the page shows it
  once above the form, in both bootstrap strategies. Tones: `danger`,
  `warning`, `info`, `success`.

## 1.49.0

### Added

- **External ways in on the login page.** `Admin::externalLogins(callable)`
  registers, for the panel being registered, a resolver of buttons shown under
  the password form — "Sign in with SSO", a partner's identity provider. Each
  is an `Auth\ExternalLogin` (label, URL, optional icon and description); a
  click is a full navigation to the URL, where the package that registered it
  takes over. The core knows no protocol: OpenID Connect lives in
  `dskripchenko/laravel-admin-oidc`. The resolver gets the request and the
  panel's id and runs on every bootstrap (`externalLogins` in the payload); one
  that throws is reported and skipped, so the password form never goes with
  it. Nothing registered — the login page is as before.

## 1.48.0

Requires `@dskripchenko/ui` ^1.11.0.

### Changed

- **Behaviour change: `dskripchenko/laravel-translatable` is no longer a
  dependency.** It moved to `suggest`. Core only touches it through the
  `TranslatableInput` bridge, which already skipped saving when the package was
  absent. A fresh application therefore no longer gets the `languages`,
  `translations`, `pages`, `content_blocks` and `page_content_block` tables.
  If you store model translations through `TranslatableInput`, run
  `composer require dskripchenko/laravel-translatable` before updating, or
  `composer update` removes it. `delayed_processes`
  (`dskripchenko/laravel-delayed-process`) stays, because async actions and
  imports need it. `Testing\PackageTestCase` registers the translatable
  provider only when the package is installed.
- **Leaner Composer dist.** The stray npm tarball
  `dskripchenko-laravel-admin-1.23.0.tgz` (2.5 MB) is gone from the repository,
  and `.gitattributes` now leaves out the development files: tests, examples,
  scripts, Storybook, the Node/Vite/TS configs, `resources/fonts` (npm only)
  and the SPA sources under `resources/ts`. The prebuilt bundle in `public/`
  still ships, and so does the transliteration table `Field\Slug` reads. The
  tar archive went from 9.8 MB / 780 files to 4.2 MB / 423 files.
- **The top-bar breadcrumbs collapse against the whole bar.** The trail uses
  the kit's new `collapse-first` and `container` (@dskripchenko/ui 1.11):
  - it watches the top bar's width, so a collapsed trail expands again when
    the window widens or the sidebar folds;
  - on a very narrow bar the first crumb folds into the "…" too, and the
    current crumb keeps the room.

  The CSS workaround that stretched the trail across the bar
  (`flex: 1 1 auto` on `.admin-topbar__breadcrumbs` and its
  `.uid-breadcrumb`) is gone. The search field still shrinks to its icon below
  1100px.
- **The status pill in the top bar stays on one line.** It no longer shrinks
  and wraps onto two lines. Below 1100px (previously 720px) it shows just its
  icon and colour, and the tooltip still names it, leaving the breadcrumbs room.

### Added

- **`admin.auth.api_tokens.default_expiry` works.** A token created without
  `expires_in_days` (the profile page sends none) now expires after this many
  days; `null`, the default, keeps such tokens without an expiry. An explicit
  `expires_in_days: null` still asks for a token that never expires.

### Removed

- **Config keys that nothing read.** These were removed from
  `config/admin.php`; a published config that still has them keeps working,
  and they are simply ignored as before:
  - `auth.api_tokens.rate_limit`: the admin API's limit is `api.throttle`;
  - `middleware.public`;
  - `notifications.table` and `notifications.use_host_table`;
  - `audit.table` and `audit.retention_days`;
  - `exports.pdf.fallback`: when the configured driver is missing, the other
    installed one is used, as before;
  - `exports.xlsx.driver` and `exports.xlsx.options`;
  - `manifest.cache_store`.

  A test now fails when a key of `config/admin.php` is not read anywhere.

### Fixed

- **A date range includes its last day.** `DateRangeFilter` compared a
  date-only `to` bound with `<= 'Y-m-d'`, which on a datetime column stops at
  midnight and dropped every record of the last day. A date-only `to` is now
  applied as `< next day`; a `to` carrying a time is still compared with `<=`.
  The audit log's `to` filter had the same bug and is fixed the same way.
  *Behaviour change:* lists filtered up to a date now show that day's records.
- **No 401 in the console on the login page.** The top bar's status
  indicators polled `/system/status` as soon as the shell mounted — before the
  router had sent a guest to the login page. Polling now follows the session:
  it starts once a user is signed in and stops (and clears) on logout.
- **One tone vocabulary for stats, badges, charts, gauges and heatmaps.**
  Stat cards ignored `amber`, `gray` and `grey`, infolist badges accepted only
  variant names, and a heatmap took `amber` for an invalid colour. Every
  renderer now reads the same names: `primary`, `success`, `warning`,
  `danger`, `info`, `neutral` and the colour words (`green`, `amber`,
  `yellow`, `orange`, `red`, `blue`, `gray`/`grey`, `default` and a few
  more), case-insensitively. A neutral/gray stat card gets a grey icon.
  *Behaviour change:* an explicit `tone: 'neutral'` on a stat or gauge widget
  mounted from code is now grey; the default (no tone) stays primary.
- **More Lucide icon names resolve.** Added `edit` (and `edit-2`, `edit-3`,
  `square-pen`, `pen`), `trash`, `x`, `chevron-*`, `arrow-*`, `eye-off`,
  `unlock`, `log-in`, `external-link`, `more-horizontal`, `more-vertical`,
  `alert-triangle`, `menu`, `save`, `share`, `printer` and others. Names
  written as `ShoppingCart`, `shopping_cart` or `lucide-shopping-cart` resolve
  to `shopping-cart`.
- **Russian dates take the genitive for `M` too.** A short month next to a day
  number read "8 май 2026"; it now reads "8 мая 2026", as Carbon's
  `translatedFormat()` does (`F` already did).
- **The resource view page formats dates like the rest of the panel.** The
  default infolist gives a date field its own `displayFormat()`, else the
  format of the list column of the same name (`asDate`, `asDateTime`, and
  also `asMoney` and other presets), else the panel's default date format —
  instead of the raw value. The "Metrics" card shows created/updated in the
  column's format or `d.m.Y H:i`, no longer in the browser's US style.
- **`admin:make-section` / `admin:make-resource` generate code that runs.**
  The generated resource used to call methods that do not exist
  (`TableColumn::sortable()`, `searchable()`, `preset()`, `view()`) and a
  `BaseDateFilter` class that does not exist, so registering it took the whole
  panel down. The generator now emits only the real API (`sort()`,
  `asDateTime()`, `asBadge()`, `asMoney()`, `DateRangeFilter`,
  `OptionsFilter`, `SwitcherFilter`, `SelectFromModelFilter`,
  `RelationSelect::relation(Model::class, 'column')`, `Select::fromEnum()`),
  imports exactly the classes it uses, and reads enum values from SQLite and
  PostgreSQL `CHECK … IN` constraints and from backed-enum casts. A new
  contract test generates resources for users, posts with foreign keys, enums,
  JSON, dates and a bare table, loads them, and checks the manifest, the list
  and the create endpoints.
- **Secrets stay out of generated resources.** `password`, `remember_token`,
  `*_token`, `*_secret`, `*_password`, `two_factor_*`, `hashed` casts and the
  model's `$hidden` are no longer offered for the form, the list, the filters
  or `searchableFields()`. The model written for a bare table hides them and
  casts booleans, JSON and dates.
- **One broken resource no longer takes the panel down.** A resource, screen,
  settings page or dashboard that throws while the manifest or the API routes
  are built is logged and left out, and the menu and the global search skip
  it too. With `app.debug` on, the manifest lists it under `diagnostics` and
  the panel shows a warning to the administrator.
- **The wizards register their plugin.** `admin:make-section`,
  `admin:make-resource` and `admin:make-screen` add the generated
  `App\Admin\AdminPlugin` to `plugins` in `config/admin.php` when it is not
  loaded yet, or print the line to add when the config is not published.
- **Inserts keep the file's formatting.** Adding a class to
  `$admin->resources([...])`, `$admin->screen([...])` or the `plugins` list
  now keeps one-line lists on one line, puts a multi-line list's new item on
  its own line with the items' indentation, and leaves comments alone.
- **Class names and slugs are derived word by word.** "Contact us" gives
  `ContactUsScreen` and `contact-us` (it used to give `ContactUScreen` and
  `contact-u`); "Blog post" gives `BlogPostResource` and `blog-posts`.
- **No more `npm run build` in the wizards' next steps.** The panel reads a
  new resource from the manifest; no frontend rebuild is needed.
  `admin:make-resource` no longer asks about the menu or a role.

- **`pest --parallel` is reliably green.** Every test runs on Testbench's
  skeleton app, and some write into it:
  - `admin:install` publishes `config/admin.php` and the migrations;
  - `admin:publish` fills `public/vendor/admin`;
  - the shared-strategy install adds a migration.

  Parallel workers shared that one directory, so one worker loaded another's
  published config or migrated a file that was deleted mid-listing. Random
  failures followed, in `PanelsTest`, `DashboardAccessTest`, `ImportApiTest`,
  `SoftDeleteTest` and others. Each parallel worker now runs on its own copy
  of the skeleton, and the install tests remove the migrations they publish.

## 1.47.0

### Fixed

- **The heatmap widget draws the matrix it is given.** `HeatmapWidget` now
  renders with the kit's `UidHeatmapMatrix` (@dskripchenko/ui 1.10): every
  column is labelled (rotated and thinned when the labels do not fit) instead
  of every third one, `colorScale()` is applied instead of always the accent,
  a cell shows "row × column: value" on hover and keyboard focus, a legend runs
  from min to max, and the grid has row/column headers and arrow-key
  navigation for screen readers. A zero is a coloured cell; previously it was
  invisible, as if there were no data.

### Added

- **`HeatmapWidget`: no-data cells, a colour domain and value formats.** A
  `null` (or missing) matrix cell is "no data" — an empty outlined cell —
  and the matrix is sized to the axes. `colorScale()` takes `default`,
  `viridis`, `magma`, `plasma`, `inferno`, `blues`, `greens`, `reds`, one CSS
  colour or a list of custom stops; `range($min, $max)` fixes the domain;
  `money('USD')` and `precision(2)` format the tooltip and the legend like a
  chart.

### Changed

- **`HeatmapWidget`'s default colour scale is `default`** — the panel's
  accent, which is what the widget always drew — rather than the `viridis` it
  declared but never applied.

## 1.46.2

### Changed

- **A lone stat with its own label sits under the widget title.** A stats
  widget with one stat whose label differs from the widget's title (e.g.
  title "This month", stat "Customers") is drawn like a set of cards — the
  title above, the card with its own label below — so it lines up with the
  stat widgets next to it instead of a taller card whose label was replaced
  by the title. A stat labelled like the widget, or one without a label, is
  still a single card.

## 1.46.1

### Changed

- **Confirmation dialogs say what they do.** A delete question is titled
  "Delete" and answered with "Delete" (a permanent one with "Delete
  forever") instead of the generic "Confirmation" / "Confirm" — on the
  list, record, form, tree and embedded tables. An action's confirmation is
  titled and answered with the action's name unless it sets its own wording,
  and the dashboard reset, token revoke, 2FA turn-off and unsaved-changes
  questions get their own title and button too.

## 1.46.0

### Added

- **`Resource::singularLabel()`** — the name of one record, as it reads
  mid-sentence (`'author'`), sent in the manifest as `singular_label` and
  translated per request. The panel uses it where the plural label read
  wrong: the create and edit page titles ("Create author", "Edit author: Ivan
  Petrov"), the record crumb and view title without a record title ("Author
  #12"), the Create button's tooltip, delete confirmations ("Delete this
  author?"), toasts ("Author created.", "Author deleted.") and empty states
  ("No authors yet. Create the first author."). By default an English label
  is singularized with `Str::singular()`; a label in another script gets
  `null`, and the panel then uses wording that needs no singular ("Новая
  запись: Авторы", "Редактирование: <record title>"). A singular left
  untranslated while the label is translated is dropped as well.
- **Formatted `RecentListWidget` columns.** `column()` takes a `TableColumn`
  (and `columns()` a list of them), so a dashboard list formats like a
  resource list: `format()`, `asMoney()`, `asDate()`/`asDateTime()`,
  `asBadge()`, `asLink()`, `align()`. The SPA draws the cells with the shared
  cell renderer in the panel's locale; a plain name and label still work.
- **`ChartWidget::money()` and `precision()`** — chart tooltips, the data
  table and the axis show money in the panel's locale (`$1,591,285`,
  `1 591 285 $`) or fixed decimals.

### Changed

- The edit page's title is the record's title ("Редактирование: Иван Петров")
  instead of the plural label with the record id, and the English resource
  toasts and confirmations name the record's kind.

## 1.45.1

### Fixed

- **Native input attributes reach the input.** The allowed-keys list of a
  KeyValue field (`list`) and the length limit of the 2FA code (`maxlength`)
  now work: `@dskripchenko/ui` ^1.9.0 forwards native attributes from its
  field components to the control instead of the wrapper.

## 1.45.0

### Fixed

- **A refused action shows the server's reason.** The record page's header
  actions answered every refusal with "Could not run the action", whatever
  the server said. Now the record page, the list's row, bulk and toolbar
  actions, screen methods, the start of an async action and the quick-add,
  delete and inline edits of an embedded resource table all show the reason:
  the message of an `ActionFailedException` (422 `action_failed`), of a 403,
  or the first message of a validation error. The generic text remains only
  for a response that carries no message. A modal action keeps its field
  errors in the form; a refusal with no field errors leaves the form open and
  shows the reason. A screen method refused with `action_failed` shows its
  reason in the page alert, also when it runs from a wizard's submit. The
  shared helper is exported as `apiErrorMessage(err, fallback)`, with
  `actionErrorMessage(action, err)` for action runners.
- **Embedded resource tables select and delete rows again.** The table of
  `ResourceTable` (the `admin.resource-table` layout) still spoke UidTable's
  old API: it listened for `select-row`/`select-all` and filled an `#actions`
  slot, none of which UidTable has, so a row checkbox selected nothing, the
  bulk delete button never appeared and the per-row delete button was not
  rendered. It now uses UidTable's selection model (`selection` +
  `update:selection`) and a trailing actions column filled through the
  column slot, as the list page does. Bulk delete goes one `/delete` per id,
  keeps the rows that failed selected and shows the server's reason; a reload
  drops the ids of rows that are gone. The quick-add form is built from kit
  controls (UidInput, UidSelect, UidSwitch, UidTextarea) and a column given as
  `key` or `name` is accepted.
- **Headings of the "unknown component" alerts.** UnknownField, UnknownEntry,
  UnknownWidget and ViewLayout's missing-component alert passed their heading
  through a `#title` slot UidAlert does not have, so it was never shown; it
  now goes through the `title` prop.
- **Import progress bar.** The import wizard bound `model-value` to
  UidProgress, which takes `value`, so the bar stayed empty.

### Added

- **A contract test between core templates and @dskripchenko/ui.**
  `resources/ts/kitContract.test.ts` reads every core `.vue` template and fails
  when a kit component gets an event, a slot or a prop the installed kit does
  not declare (runtime `emits`/`props`, slots from the kit's `.vue.d.ts`).
  Native DOM events and fallthrough attributes are allowed; known kit gaps are
  listed with their reason.

## 1.44.1

### Fixed

- **KPI cards in a row are uniform.** A stat's trend now always sits under its
  value, so the card with the longest value no longer wraps its trend while the
  others keep it inline; a lone stat card fills its dashboard cell, level with
  the cards next to it. Gauges with zones lost the faint dots at both ends of
  the arc. Requires `@dskripchenko/ui` ^1.8.0.

## 1.44.0

### Added

- **A "Make a copy" row button for replicable resources.** `replicate` had an
  endpoint and no control in the panel. The button shows when
  `replicable()` is on and the user holds the `replicate` permission; the copy
  opens for editing.
- **`Layout::resourceIndex(Resource::class)`** embeds the live list page of a
  resource into a screen: the table with its search, filters, sorting, row
  and bulk actions, inline edits, reordering and trash, or the tree of a
  hierarchical resource. It is hidden from a user without the resource's view
  permission. One per screen.
- **`StatsOverviewWidget::money()`, `precision()`, `prefix()`, `suffix()`**
  describe the card added last. Pass raw numbers to `stat()`: `money('USD')`
  formats the value as money in the panel's locale (`$1,591,285` in English,
  `1 591 285 $` in Russian).

### Changed

- **Requires `@dskripchenko/ui` ^1.7.0.** The kit release brings floating
  layers that open inside modals, a shared z-index scale, numbers and captions
  in the panel's locale, consistent control heights and the tokens the panel
  styles read. Clearing a date range field, which the kit's picker now
  reports as `null`, empties the field.

### Fixed

- **Labels made from a column name were English in every language.** A
  column, filter, field or entry declared without a label got its name made
  readable ("Created at"), which no dictionary translated, so a Russian panel
  showed English headers. The common names (`id`, `created_at`, `updated_at`,
  `deleted_at`, `published_at`, `title`, `description`, `status`, `type`,
  `locale`, `is_active`, `password`, `phone`, `position`, `ip`, `user_agent`)
  now get a caption of the source language that is translated like any other
  ("Создано" / "Created"); other names are made readable as before.
- **Captions that skipped the translation.** A modal action's `modalTitle()`
  and `submitLabel()` (any attribute ending in `title`, `label` or
  `description`), builder block labels, slider `marks()`, a `Label` field's
  static `->value()` text and a gauge's `unit()` are now translated into the
  panel's language like the other captions.
- **Hardcoded English captions in the panel.** The profile page's title and
  its section navigation's accessible name, the list toolbar's "Filter" chip,
  the widget dialog's "Resource slug" and "Limit" and the sidebar's "Docs"
  link are source strings translated per locale now; a test guards the
  component templates against English text typed straight into them.
- **Dead parent items in the menu.** A parent with no url of its own whose
  children were all hidden by permissions stayed in the sidebar as an item
  that neither opened nor expanded (an editor saw "System › Jobs" with the
  jobs resources filtered out). The menu now drops, recursively, every node
  with neither a url nor a route and no visible children, and a group left
  empty disappears with it. This applies both in the SPA and in
  `GET /system/menu`, which now also leaves out the nodes whose permissions
  the user holds none of — the rule the SPA already applied — instead of
  describing sections the user cannot open. A menu node meant to be shown
  needs a url, a route or a visible child.
- **Group items in the sidebar looked muted.** The group button reset its
  font with `font: inherit`, overriding the kit's item size and weight: groups
  rendered at 16px/400 next to 14px/500 leaves. Only the family and the line
  height are inherited now.
- **Dragging a row to reorder it failed with a 422.** The list page posted
  `{ids}` to `POST /{slug}/reorder`, while the endpoint accepted only
  `{items: [{id, position}]}`. The endpoint now takes both: `ids` — the rows in
  their new order — trade the positions they already hold, smallest first, so
  a page of a paginated or filtered list reorders within its own slots (or are
  numbered from `offset` when those positions are missing or repeat); `items`
  is written as given. The answer carries the new `positions`, and the list
  shows them. Positions are written through the resource's `modelQuery()`, so
  its scopes apply. The panel sends `{ids, offset}`, and a shared fixture ties
  the SPA's test and the endpoint's test to the same body.
- **Drag-reordering under a foreign sort.** The handle is disabled unless the
  list is in its manual order (no sort, or the reorder column ascending): a
  drop on a list sorted by another column scrambled the stored order.
- **The export ignored the list's sort.** It now receives the same `q`,
  `filters` and `order` as the search, and the server applies the order, so
  the file holds the rows in the order the table shows them. Before, the
  panel also sent the search text as `search`, which the endpoint never read,
  and filters in a shape the search does not use.
- **A click on an editable cell opened the record instead of editing it.**
  Inline editing started on a double click, and the first click of it
  reached the row, which navigates to the view page. An editable cell now
  starts its editor on a single click (or Enter) and keeps the click from the
  row; a read-only cell still opens the record. Clicks on links, buttons,
  checkboxes, switches, form controls and other interactive elements inside a
  row, and a text selection, no longer open the record either.
- **An empty cell had nothing to click.** A cell with no value renders a
  quiet dash instead of nothing, so it reads as empty rather than broken, and
  an empty editable cell still has a target for its editor.
- **The resource list's empty and error states fell out of the card.** With a
  search that matched nothing, the toolbar ended in mid-air and the empty
  state was drawn on the bare page. The loading, error and empty states now
  sit in the list's card, joined to the toolbar.
- **Empty-state copy.** A search or filter that matches nothing says
  "Nothing found", quotes the query and offers "Reset search and filters"; a
  truly empty resource says "Nothing here yet" and offers creating the first
  record only to who may create (the button never showed before: it read the
  `createRouteName` prop rather than the resolved route).
- **The toolbar's Reset** is a proper button next to the search and the
  filters it clears, at the toolbar's height, instead of plain text floating
  between the spacers.
- **The tree page and the embedded resource table** passed props their
  empty and error states do not have (`hint`, `message`, `@retry`): the hint
  and the error message never showed and there was no retry button. Both use
  the states' `description` and an actions slot now, and the tree page offers
  resetting a search that matched nothing.
- **Repeater and Builder items did not move.** The "move up/down" buttons
  rewrote the state while every item's sub-form kept showing its old values,
  and removing the first item showed the removed one's values in its place.
  Items are keyed stably now, and a nested sub-form follows a value replaced
  from outside.
- **Stacked layouts on a screen touched each other.** A dashboard grid or a
  rows layout followed by a block had no gap above the block; the screen's
  layouts now stack with one rhythm, and a trailing block no longer adds a
  margin at the bottom.
- **Dashboard widgets overlapped or were cut off.** A widget whose content
  outgrew its rows (a stats group wrapping onto two lines, a long table)
  spilled over the widget below and the page clipped the last row. A
  dashboard row is now a 140px minimum that grows with its content.
- **The shell ran past the bottom of the screen under an installation
  banner.** The notice and the stale-assets banners pushed the full-height
  shell down, hiding the footer and the bottom of every page (the
  pagination). The shell now takes the height the banners leave.
- **Numbers, money and dates follow the panel's locale everywhere.** Money
  columns (`asMoney()`), chart axes and tooltips, donut percentages, the
  view page's timestamps, API tokens, notifications and the audit trail used
  the browser's locale or hardcoded Russian; the UI kit gets the panel's
  locale for its own formatting too. Money columns show the currency's sign
  for an ISO code (`$12,579.83`).
- **"1681 record" in English.** The record count of a list used Russian
  plural rules in every language; it uses the panel language's rules now.
- **The sidebar footer drew two lines.** The pattern's own padding and border
  stacked on top of the admin footer's line.
- **The view page showed raw data.** The default infolist labelled fields
  without a title by their column name (`PAYMENT_METHOD`), showed a select's
  stored key, a relation's id and tags as JSON, and a resource without
  fields got an empty card. Labels are the form's readable labels now;
  select, combobox, tags and relation selects show their option labels; a
  checkbox shows Yes/No; relation tables and repeaters are tables of their
  columns instead of a JSON dump, key-value fields a key-value list; a
  resource without fields is described by its columns, with their
  formatting. `TextEntry::preset()` applies a table cell preset to an entry.
- **A read-only resource had a create page.** `/r/{slug}/create` (and edit)
  opened an empty form with a Create button for a resource that is neither
  creatable nor editable; those addresses now lead back to the list and to
  the record.
- **Page titles mixed languages.** The browser title of a create or edit
  page was "Orders: создать" in every language; the action is translated on
  its own now.
- **Narrow layouts:** a donut's legend wraps under the ring instead of being
  cut off; a key-value row keeps its remove button inside a narrow column.
- **Light patches in the dark theme.** Styles read UI-kit tokens the kit
  does not define (`--uid-color-surface-2`, `--uid-surface-muted`,
  `--uid-color-surface-1`, the warning/danger `-fg`/`-bg` pair and others),
  so their light fallbacks showed: the notifications page's active tab was
  white text on light grey, as were the embedded table's header, file and
  cropper backgrounds and the status indicators. They use the kit's tokens
  now, and a test fails on any undefined token.
- **A generated field's button ran past a narrow card**; it wraps under the
  input now. The bulk toolbar wraps its actions too, and "Selected 1" no
  longer breaks over two lines.
- **Profile:** the language and theme selects had no visible labels.
- **The tree page** used other padding and title size than the list pages.
- **Russian search placeholder** read "Поиск по заказы"; it is "Поиск: заказы".
- **An embedded page widget looked cut off.** `IframeWidget` draws a frame
  around the embedded page, so it reads as a viewport that scrolls.

## 1.43.0

### Changed

- **New brand mark.** The LAdmin mark is now the "Rounded block": two rounded
  corners of a selection frame and a teal block in the middle, drawn on a
  24×24 grid like the Lucide icons of the interface. It replaces the animated
  ">_" terminal mark in the sidebar and on the sign-in, forgot and reset pages,
  follows the light/dark theme and is static. `BrandLogo` gains a `glyph`
  variant (no tile); `variant="color"` still works as the default tile, and the
  `animated` prop is accepted and ignored.
- **A default favicon.** When `admin.brand.favicon` is not set, the shell
  serves the mark as an inline SVG favicon.

## 1.42.1

### Fixed

- **Side-by-side columns touched each other.** Grids on their default gap
  (`Layout::columns()`, dashboards) rendered with no gap in the browser: the
  UI kit's `UidGrid` cleared the `gap` shorthand while writing the unset
  row/column gaps. Requires `@dskripchenko/ui` ^1.6.2, which writes the gaps
  as longhands.
- **Raw node keys no longer leak onto layout elements.** The backend's
  `children` and `props` keys of a layout node are passed only to a layout
  that declares them; before, they fell through to the root element as a
  `props=""` attribute and an attempt to set the read-only DOM `children`.

## 1.42.0

### Added

- **Notifications are translated when they are read.** The notification
  endpoints (`list`, `unread`) pass the stored `title`, `body` (and a host
  notification's `subject`, `description`, `message`, `text`) through
  `Localize`, the same JSON dictionaries as every other caption, into the
  reader's locale. A notification stored in the source language now follows
  the panel's language; text with no translation comes back unchanged, so
  existing rows read as before.
- `AdminNotification` takes `params`: the `:name` placeholders of the title
  and the body, stored next to them so the stored text stays a translation
  key (`'Imported: :count'` + `['count' => 1234]`). A host notification may
  store `params` too, or `{key}_params` (`title_params`…) for one key.
  `Localize::string()` accepts the replacements as an optional second
  argument.

### Changed

- **Requires `@dskripchenko/ui` ^1.6.1.** `UidStat` formats its numbers in the
  panel's locale (`2.9%` in English, `2,9%` in Russian) instead of always in
  ru-RU.
- **The sidebar and the breadcrumbs resolve the current menu item by one
  rule** (`findMenuTrail()`, now in `shell/menuTrail.ts`). When several items
  lead to the same page, both pick the most specific match; on a tie, the
  canonical item (the one pointing at the page by its route name, as
  `MenuNode::resource()` does) over a copied url, then the shallowest, then
  the first declared. The sidebar highlights that one item and opens only
  its branch. Before, it lit every copy and could open a branch the
  breadcrumbs did not name.

### Fixed

- `delayed/run` answers 422 instead of 500 when `params` has a key named
  `entity` or `method` (it would overwrite the factory's own argument) or
  mixes integer and string keys (PHP cannot spread them).
- The async action docs describe how `params` reach the handler: by name
  when every key is a parameter of the handler, otherwise as one array.
  Binding by name needs a `dskripchenko/laravel-delayed-process` release
  with named-parameter binding; until then `handle(string $model)` fails
  with a `TypeError`.
- The notifications page had no padding and touched the sidebar and the top
  bar; it now has the page padding of the other pages. Each item shows the
  notification's icon on a tone-coloured disc, like the drawer, and an
  `info` notification is no longer grey.
- A screen's `message_link` with the panel prefix (`/admin/screens/x`) led to
  `/admin/admin/screens/x`. It is normalized like `redirect_url`, through the
  shared `toRouterPath()`; a `redirect_url` that is not a panel route now
  loads as a page instead of hitting the panel's 404.
- The async action dialog said the result "will arrive as a notification"; it
  arrives as a toast on the page, and the hint now says so.

## 1.41.0

### Changed

- **Requires `@dskripchenko/ui` ^1.6.0.** More of what the panel did by hand
  is now the kit's:
  - `UidSelect` emits a type that depends on its mode (`SelectValue | null`
    without `multiple`, `SelectValue[]` with it), so `Select`, `MorphSwitcher`
    and the import wizard handle the value they actually get. The
    `singleSelectValue()` stopgap is gone;
  - the top bar breadcrumbs are `<UidBreadcrumb collapse>`. The trail stays on
    one line with ellipsized crumbs, and when it overflows, the middle crumbs
    fold into a "…" that opens a menu of them. This replaces the panel's CSS
    for a one-line trail and its "… › current" fallback below 1100px. The
    crumb width cap is now `--uid-breadcrumb-item-max-width`;
  - the trail grows into the free room of the top bar, so a collapsed trail
    expands again when the window widens;
  - below 1100px the top bar search field shrinks to its icon so the trail
    has room for its first, "…" and current crumbs. ⌘K and a click still
    open the search;
  - the selection column of a resource list is pinned left (`selectionFixed`)
    with or without a drag-handle column, like the row actions column on the
    right, so the checkboxes stay in view on a wide table.

## 1.40.0

### Changed

- **Requires `@dskripchenko/ui` ^1.5.1.** The stopgaps the panel carried for
  what the kit lacked give way to the kit's own components:
  - row and header action menus pass the action icon to `UidMenuItem`'s `icon`
    instead of drawing it inside the label;
  - `Select::multiple()` is a `UidSelect` in its multiple mode (removable
    chips) instead of a `UidTreeSelect` over flat nodes;
  - `Checkbox` with `options()` is a `UidCheckboxGroup` (`inline()` lays it
    out horizontally) instead of a hand-made group;
  - the row actions column of a resource list is a right-fixed `UidTable`
    column, and the drag-handle column of a reorderable resource a left-fixed
    one with the selection column pinned along; the sticky-column CSS override
    is gone;
  - breadcrumbs link through `UidBreadcrumbItem`'s `to` (the app's
    `RouterLink`), and a crumb without a link (a menu group) is plain text
    without a style override; the one-line, ellipsized trail and its
    collapse to "… › current" on a narrow top bar stay in the panel;
  - the monospace font override is removed: the kit's
    `--uid-font-family-mono` now lists the system faces itself.

### Fixed

- **A `Slider` handle has an accessible name again** — the field label, given
  through `UidSlider`'s `ariaLabel` — now that the visible caption is drawn
  once.
- **A breadcrumb whose route is not registered yet** (the resource routes are
  added once the manifest is in) is a plain caption instead of a link that
  throws while the panel boots.

### Documentation

- Full German (`docs/de/`) and Chinese (`docs/zh/`) translations of the
  English documentation tree: getting started, integration, architecture,
  demo mode, all concept pages, the fields, layouts and API references,
  frontend extension, testing, the migration guide and the glossary. The
  pages mirror `docs/en/` file for file; the earlier stubs are replaced, and
  the German and Chinese indexes now link to their own pages instead of the
  English ones.

## 1.39.0

### Added

- `Layout::drawer()` takes `->dismissable()` and `->footer([...])`, as
  `Layout::modal()` does; the panel already drew both.
- `message_link` of a screen method accepts, besides `['url' => …, 'label' =>
  …]`, `['href' => …, 'text' => …]`, a positional `[$url, $label]` and a bare
  URL string. A link without a label gets the default «Open» caption instead
  of being dropped; one without a URL is still dropped. The label is
  translated.
- The resource `read` payload carries `title` — `Resource::recordTitle()` of
  the record — and the edit and view pages use it as their heading.
- `ImportRunner` reports its progress to the delayed process after every
  `ImportRunner::PROGRESS_BATCH` (100) rows, so an import run through
  delayed-process fills the progress bar. Requires
  `dskripchenko/laravel-delayed-process` ^2.1.2; its progress reporting
  (`ProcessProgressInterface::setProgress()`) is documented in the async
  action docs.
- **Breadcrumbs in the top bar.** The shell derives the trail from the menu
  (group, parent items, the active item), then the resource, the record
  (`Resource::recordTitle()`, else its title, name or label, else `#id`) and
  the "Creating"/"Editing" step; a page outside the menu is named by its
  title. Crumbs navigate through the router; the trail is also passed to a
  custom `topbar` slot.
- `GaugeWidget::precision(int)` sets the decimals shown. Unset, a whole value
  shows none and a fractional one up to two (82.6 is no longer rounded to 83).
- `Select::multiple()` is a multi-choice dropdown with removable tags, its
  value a list. `Checkbox` with `options()` is a group of checkboxes (a row
  with `inline()`), its value the list of checked values.
- `Block::icon()` is drawn before the block title, in forms and infolists.
- Table cells share one renderer across resource lists, embedded resource
  tables, `RelationTable` fields and `TableWidget`: `TableColumn::asImage()`
  draws a thumbnail (`meta.width`/`meta.height`), badges and links work in
  every one of them, editable cells included.
- PHP date format strings in columns support every `date()` token; month and
  day names (`M`, `F`, `D`, `l`) follow the panel language, with the Russian
  genitive month inside a date ("1 октября").

### Fixed

- **A caption named like a translation group no longer breaks the page.** A
  label such as "Auth" or "Validation" resolved to the group's array and
  failed with "Array to string conversion"; only a string translation is
  accepted now. Menu labels and groups go through the same check.
- **Built-in widget captions are translated.** Stat labels, chart axis labels
  and dataset labels, `RecentListWidget` column labels and heatmap axes follow
  the request's locale, like the widget title.
- **`RecentListWidget` shows accessor and relation columns.** It selected only
  the listed columns, so an accessor came out empty (and failed outright on
  MySQL/Postgres); it now loads the rows and reads each listed column from the
  model, `author.name` included.
- **`editableForRow()` is enforced on save.** `inlineUpdate` accepted an edit
  of a cell the resource forbids for that row; it now answers 403.
- **The trashed filter caption is translated** per request instead of being
  fixed in Russian.
- **`redirect_url` of a screen method is followed.** The panel ignored it; an
  in-panel path now goes through the router (the panel base prefix is
  stripped), anything else is a full page load, and the refresh is skipped.
- **`ActionFailedException` from a screen method** answers 422 with
  `errorKey: action_failed` and its message, as a resource action does,
  instead of 500.
- **More captions are translated:** block and step descriptions, accordion
  section titles and text menu badges.
- **An optional `DatePicker` (and date range and time) left empty passes
  validation** — the implied `date`/`date_format` rule is now `nullable` when
  the field is not required.
- **`->rules()` after `->confirmed()` or `->required()` keeps the implied
  rule** instead of replacing it.
- **Infolist entries:** an entry nested in a `RepeatableEntry` keeps its money
  and date settings (`asMoney()` and friends now also send `meta`), and an
  entry without `label()` gets a caption from its name, like a field
  (`unit_price` → "Unit Price"). An explicit `label('')` still hides it.
- **Gauge and chart colours follow the theme.** A zone or dataset colour given
  as a tone (`success`, `warning`, `danger`, `info`, `primary`, `neutral`) or
  a colour word (`green`, `amber`, `red`…) maps to the UI kit tokens, dark
  mode included; any other CSS colour passes through.
- **A `pie` chart is a full disc;** only `doughnut` has a hole.
- **`IframeWidget` no longer triggers the browser sandbox warning.** The
  default sandbox is `allow-scripts allow-forms allow-popups`
  (`IframeWidget::DEFAULT_SANDBOX`); `allow-same-origin` together with
  `allow-scripts` let the frame lift its own sandbox. A page that needs its
  origin asks for it through `sandbox()`.
- **`TableColumn::defaultHidden()` is respected:** such a column starts
  hidden in the column switcher and stays hidden in embedded tables;
  `cantHide()` locks the switch.
- **Row action icons are shown in the row menu.**
- **Markdown renders nested lists** — ordered in unordered and back, several
  levels deep, with continuation paragraphs and code inside an item; an
  ordered list keeps its starting number.
- **The notifications drawer shows an `AdminNotification` body**, its level
  (`error` included) as the colour and its `icon`.
- **`Slider` and `RepeatableEntry` show their label once**, not twice.
- **A date field with a value that is no date stays empty** instead of showing
  "NaN.NaN.NaN".
- **A long command bar no longer squeezes the page title:** it wraps under the
  title instead. Code blocks use a monospace stack with Cyrillic on every
  platform instead of falling back to a serif face. The row actions column
  stays in view on wide tables.
- **A switch in the generated view page reads "Yes"/"No"** instead of the raw
  `admin.common.yes`/`admin.common.no` keys.

## 1.38.0

### Added

- **Badge labels.** `TableColumn::asBadge()` takes a label next to the tone:
  `asBadge(['draft' => ['label' => 'Draft', 'tone' => 'warning']])`, or the
  labels apart as a second argument, `asBadge(['draft' => 'warning'],
  ['draft' => 'Draft'])`. The labels are translated and sent as
  `meta.labels`; a plain `value => tone` map serializes as before. The
  resource list, `TableWidget` and `RelationTable` draw badge columns as a
  `UidBadge` with the label and the tone (`TableWidget` and `RelationTable`
  used to show plain text).
- `Widget::withSlug()` gives a widget instance a slug of its own, and
  `Widget::instanceSlug()` reads it.

### Fixed

- **A screen sees its query string.** `ScreenPage` now sends the page's query
  string with the `state` request, so `Screen::query()` receives
  `/admin/screens/reports?tab=billing` as it always did over the API; a change
  of the query string reloads the snapshot, and a refresh after a command
  method keeps it.
- **`TableColumn::format()` is applied.** The formatter was stored and never
  called; it now runs over the rows of a resource's list and tree and of a
  `TableWidget`, as `fn ($value, array $row)` with the raw row.
- **Two widgets of one class on a dashboard stay two.** A dashboard
  deduplicated its widgets by the class slug, so a second `ChartWidget` was
  silently dropped. The second and the next instance now get `-2`, `-3`
  appended (or a slug of their own through `withSlug()`); the first keeps the
  plain slug, so saved layouts keep pointing at it. A plugin widget is still
  dropped when the screen places that class itself. `Layout::dashboard()`
  keeps twins apart the same way.

### Docs

- The `Markdown::linkBase()` example pointed at `/admin/screens/docs/en/`,
  an address no screen has: screen slugs are flat. The example and the
  explanation now say how to link pages of a multi-page document.
- `Screen::query()` receives the query string positionally, not as named
  arguments as the docs said; the screens page now explains how to read it.

## 1.37.0

### Security

- **`Action::permission()` is enforced on the server.** It used to be sent to
  the panel and nothing more: a user who could open a resource could run any
  of its actions, whatever permission they declared. Now an action the user
  lacks the permission for — or whose `canSee()` is false — is left out of the
  resource's `actions` in the meta and the manifest, of a screen's command bar
  and layout, and of a `DropDown`'s items; running it anyway is answered with
  `403` and `errorKey: action_forbidden`. This covers the resource `action`
  endpoint (row, bulk, header, standalone and modal actions, and the items of
  a dropdown whose own permission the user lacks), a screen's `runMethod` for
  a method that a `Button` or `ModalAction` in its command bar or layout calls,
  and `delayed/run` for a handler started by such an `AsyncAction`.
  `AllowlistRegistrar::allow()` takes an optional permission for handlers
  started from elsewhere. `Action::isVisible()` now includes the permission;
  `passesVisibility()` gives `canSee()` alone.

### Added

- **`Slug` fills itself.** The SPA registers a `SlugField`: it follows its
  `from()` field until the slug is edited by hand (clearing it hands it back),
  uses the field's `separator()`, keeps a saved slug that no longer matches its
  source, and with `reactive(false)` fills only an empty slug.
- **`DatePicker::withTime()`** shows a time picker next to the date and stores
  the value in the field's `format()` (`Y-m-d H:i:s` by default).
- **`Switcher::labels($on, $off)`** captions the switch by its state;
  `Switcher` is drawn as a toggle switch rather than a checkbox.
- `SlugField`, `SwitchField` and `slugify()` are exported for host code.

- **`Layout::markdown($text)`** — a block of markdown drawn by the panel's safe
  renderer: headings with anchor ids, an optional table of contents
  (`->toc(depth: 3)`, `->tocLabel()`), fenced code highlighted and copyable by
  `UidCode` with the language from the fence, tables with column alignment,
  callouts (`> **Note**`, `> **Warning**`, GitHub's `> [!NOTE]`), images.
  `->linkBase('/admin/screens/docs/')` resolves relative links the way a browser
  resolves them against `<base href>` (dropping `.md`), `->imageBase()` does the
  same for images, `->card()` frames it. Anchors scroll in place, links inside
  the panel navigate without a reload. The source may be a callable, resolved
  at serialization.
- **`Layout::code($code, 'php')`** — a highlighted, copyable code block with
  `->title()`, `->lineNumbers()`, `->maxHeight()` and `->wrap()`.
- The built-in markdown renderer (fields, entries, the markdown widget) now
  also draws tables and callouts.
- **Demo mode** (`admin.demo`, `ADMIN_DEMO`), off by default.
  `accounts` puts "Sign in as …" buttons on the login page, signing in through
  the ordinary login endpoint. `readonly` refuses, with 403
  `errorKey: demo_readonly` and a translated message the SPA shows as a toast,
  the API actions listed in `blocked` (`controller.action` patterns: the
  profile, the password, 2FA, API tokens, impersonation, import, settings
  writes by default), writes to the resources of `protected_models` (the
  panel's user model and Role by default) and uploads over `max_upload_kb`.
  See docs/en/demo-mode.md.
- **`admin.auth.two_factor.enabled` and `enforce_for` work.** The keys were in
  the config and read by nothing. `enabled => false` hides the 2FA setup in the
  profile and refuses to enable it (403 `two_factor_disabled`); users who
  enrolled earlier still pass the challenge and may switch it off.
  `enforce_for` lists role slugs (`'*'` for everyone) whose holders must enable
  2FA first: until they do, every API request other than the profile, the
  session and the shell answers 403 `two_factor_setup_required`, and the SPA
  keeps them on the profile's security section. The user payload gains
  `twoFactorRequired`, the bootstrap `config.twoFactor.enabled`.
- The resource action endpoint answers with the message the resource method
  returned: a string, or `['message' => ..., 'affected' => ...]`. "Action `x`
  applied" remains the fallback.
- Icons: `dollar-sign`, `book`, `book-open`, `chart-bar`, `newspaper`,
  `user-cog`, `folder-tree`, `building-2`, `credit-card`, `cube` and about fifty
  other common lucide names resolve in the menu.
- `/profile?section=security` opens a profile section directly.

### Changed

- **`Slug::generate()` has its own transliteration**, shared with the SPA
  through one table and one set of fixtures, instead of `Str::slug()`. Russian
  follows the common web transliteration (`щ` → `shch`, `х` → `kh`,
  `ц` → `ts`, `ю` → `yu`, `ё` → `yo`), and Ukrainian, Belarusian, Serbian,
  Kazakh, Greek and Latin letters with diacritics are covered. Slugs generated
  on the server for Cyrillic text may differ from those of earlier versions.
- `Slug::reactive()` is serialized as the `follow` attribute, so it no longer
  overwrites the `reactive` map of `visibleWhen()`.

- The documentation ships in the Composer dist: `docs/{en,de,ru,zh}` can be
  read from `vendor/dskripchenko/laravel-admin/docs`; only `docs/internal`
  stays out.
- `ActsAsAdmin` follows the auth strategy: it creates a user of the panel's
  model (`admin.auth.model`) on the panel's guard, and in the shared strategy
  always assigns a role. `actingAsAdmin()` and `actingAsSuperAdmin()` are
  typed `Model&Authenticatable` instead of `AdminUser`.

### Removed

- The unused `admin.session` config (`cookie` / `ADMIN_SESSION_COOKIE`,
  `driver`): nothing read it. The panel uses the application's session; set
  `session.cookie` there.

### Fixed

- **Server messages come in the language of the screen.** The SPA sends
  `X-Admin-Locale` with the locale it renders on every request — from the
  bootstrap on, after a switch and after a logout (which used to drop the
  header, so the login form's errors and demo-mode toasts followed the
  browser's `Accept-Language` instead). A user's saved locale still takes over
  at login. On the server `AdminLocale` now runs before `AdminAuth` in
  `admin.middleware.api`, so the refusals of the session, the account, 2FA and
  demo mode are translated too; a published `config/admin.php` keeps its old
  order — move `AdminLocale` right after `'web'` there. The resolver's order
  (query > header > user > cookie > Accept-Language > default) is unchanged.
- Choosing a language or a theme no longer fails on a users table without
  `locale` or `theme` columns (the shared strategy with a host's own table):
  the choice is kept in the cookie, and the column is written only when it
  exists. The column list is read once per request.

### Docs

- Full Russian documentation: the concept pages (actions, i18n, permissions,
  tenancy), the fields, layouts and API references, frontend extension,
  testing and the migration guide are translated; code examples in both
  languages were checked against the current API and corrected where they
  had drifted.
- `docs/ru/api/*` describes the API the package really has, against
  `AdminApi::getMethods()` and the controllers: the OpenAPI document is
  `/api/doc/admin`, Scalar UI is `/api/admin/doc`, and the registry of
  response templates is generated from `getOpenApiTemplates()`.
- The embedded `ResourceTable` layout is documented in the layouts reference.
- The `AllowlistRegistrar` docblock pointed at an `Admin::allowAsync()` that
  never existed; it shows the real `allow()` call.

## 1.36.0

### Added

- **The OpenAPI document describes every resource's input.** One
  `ResourceController` serves every resource, so the fields of `create` and
  `update` were known only at runtime and the spec showed those operations with
  no body at all. They now declare `@input [operationSchema]`, which
  laravel-api 5.11 calls once per route with the resource slug and panel in an
  `OperationContext`; the schema is built from `Resource::fields()` and
  `validationRules()` — types, formats, `required`, `nullable`, enums from
  options and `in:`/`Rule::in`/`Rule::enum`, min/max/between/size as the bound
  that fits the type, a flagless `regex:` as `pattern`, `confirmed` twins,
  translatable values per locale, the `{disk, path}` shape of file fields.
  The same mechanism documents the resource-specific parts of `search`,
  `summary`, `tree` and `export` (filters by field, sortable columns,
  exportable columns, registered formats, `group_by`), `action` (`key` as an
  enum of dispatchable actions, `ids`), `reorder`, `inlineUpdate` (editable
  columns) and the `values` of a settings group's `update`.

- `Dskripchenko\LaravelAdmin\Http\OpenApi\RulesSchema` — validation rules plus
  fields to an OpenAPI object schema; `ResourceOperationSchema` — the
  per-resource operation schemas.

- **`ResourcePicker` field: pick records of another resource in a dialog.**
  `ResourcePicker::make('cover_id')->resource('media-library')` (a slug or a
  Resource class) opens a dialog over the target resource's own search
  endpoint: its search, filters (the resource index toolbar), pagination and
  `admin.{slug}.view` permission. `multiple()` stores an ordered list of keys
  (reorder and remove in the form), `maxItems()`, `filters([...])` fixes filter
  values (hidden from the toolbar), `perPage()`, `layout('grid'|'list')`,
  `dialogSize('lg'|'xl'|'full')`, and `uploadTo($url, ...)` adds an upload
  button that selects the record it creates (shown to holders of the target's
  create permission, or the one given). The value is validated on save: every
  key must name a record of the target's `indexQuery()`, and a single picker
  rejects lists. The view page shows the picked records with their previews
  and links (`resource_picker` is now one of the default `FieldEntry` types).
- `Resource::pickerPreview(Model $row)` (an image URL, `null` by default) and
  `Resource::pickerItem(Model $row)` — `{id, title, subtitle, preview}` built
  from `recordTitle()`, `recordSubtitle()` and `pickerPreview()`.
- Resource search takes `ids[]` (only those keys) and `picker: true` (adds
  `_picker` with the picker item to every row). Both are in the OpenAPI search
  schema, and a picker field's input is described as a key or a list of keys.

### Changed

- Requires `dskripchenko/laravel-api` `^5.11`.

### Fixed

- `system/search` documents its `q` parameter and a `GlobalSearchResponse`
  template instead of the generic `SuccessResponse`.

- `dashboard/reset` had no docblock at all: it now documents `key`, its
  security scheme and a `DashboardLayoutResetResponse`.

- `profile/tokenCreate` documents `abilities` as a list of strings and
  `dashboard/save` marks the required `widgets[].slug` (both through
  laravel-api 5.11's nested notation).

- `action` documents `payload` as an object, not an array.

## 1.35.0

### Security

- **Shared strategy: every site user could open the admin.** With
  `strategy=shared` any account of the host's guard logged in, and a user
  already signed in to the site was signed in to the admin API too. Now a
  user needs at least one admin role (or `canAccessAdmin()`): the login
  answers 403 `forbidden`, the API answers 403 to such a site session without
  logging it out, and the shell treats the user as a guest.

### Added

- **The shared strategy works out of the box.** `admin:install --shared`
  points `config/admin.php` at the application's default guard, its provider,
  user model and password broker, and publishes a migration
  (`admin-shared-migrations` tag) that adds the admin's columns — `locale`,
  `theme`, `is_active`, `last_login_*`, `two_factor_*` — to that users table,
  skipping the ones it already has. New `HasAdminTwoFactor` trait gives a host
  model the 2FA casts and `hasTwoFactorEnabled()` (`AdminUser` now uses it).

- `admin:user alice@example.com --super` grants Super Admin to an existing
  user instead of failing on the taken email.

- A model may define `canAccessAdmin(string $panelId): bool` to decide who
  enters a panel.

- Docs: [Adding the admin to an existing application](docs/en/integration.md)
  (en, ru) — installer footprint and undo, dedicated vs shared, path/domain/API
  prefix, sessions, CSRF, proxies, panels, a host laravel-api module, roles,
  frontend, upgrading and troubleshooting.

### Fixed

- **`admin:user` failed on a users table without the admin's columns**
  (`is_active`, `locale`, `theme`) — the shared strategy's case. It now fills
  only the columns the table has, and speaks English.

- **The SPA ignored a moved laravel-api prefix.** The admin API is served at
  `/{laravel-api.prefix}/admin`, but the SPA was given a fixed `api/admin`, so
  a host with `'prefix' => 'api/v1'` got a 404 on every call.
  `admin.api_path` (`ADMIN_API_PATH`) now defaults to that prefix, and panels'
  API paths follow it too.

- **An admin mounted at the root of its domain swallowed its own API**
  (`ADMIN_PATH=` with `ADMIN_DOMAIN`): the shell's catch-all answered
  `/api/admin/*` with HTML. A root panel now always excludes the API prefix.

- README: the testing helpers, the locale resolver steps and the bundle size
  were out of date; getting started named a non-existent `admin:make-resource`
  argument and old table names. `hasAccess()` takes a single permission in the
  permissions docs (`hasAnyAccess`/`hasAllAccess` for lists).

## 1.34.0

### Security

- **Dashboard and widget permissions were not enforced.** Any logged-in user
  received every dashboard in the manifest, with the computed data of every
  widget, and could call the `/api/admin/dashboard/*` endpoints for any of
  them — `DashboardScreen::permission()`, `Widget::permission()` and
  `Widget::canSee()` were ignored everywhere except the unused `layout()`
  path. Now a dashboard the user may not open is left out of the manifest and
  the menu, and `dashboard/get`, `save`, `savePeriod`, `reset` and `widgets`
  answer `403` for it (`404` for a dashboard of another panel). A widget the
  user may not see is dropped before its `data()` is called, so its queries
  never run, and a saved per-user layout can no longer bring it back. Every
  permission listed is required, as in `AdminAccess`; a user model without
  `hasAccess()` holds none. Work a dashboard does in `widgets()` itself,
  outside a widget's `data()`, still runs for everyone who may open it.

### Added

- **Listener layouts: reactive forms.** `Layout::listener($children)->listen([...])`
  re-renders part of a form on the server whenever the watched fields change.
  Children are a list or `fn (array $state): array`; an optional
  `->handler('method')` (a public method of the Screen or Resource) or closure
  receives `(array $state, Request $request)` and returns a state patch. New
  endpoints `POST /api/admin/{screen}/listener` (behind the screen's
  permission) and `POST /api/admin/{resource}/listener` (`view` plus
  `create`/`update` by form context; registered only for forms with
  listeners) take `{listener, state}` and answer `{listener, state, layouts}`.
  Only listeners declared in the screen's `layout()` / the resource's
  `formLayout()` can be reached; reserved screen methods are refused. The SPA
  `listener` layout debounces changes (300 ms, `->debounce()`), cancels stale
  requests, swaps its children in place, merges the patch without overwriting
  fields edited meanwhile, and reports errors as toasts or field errors.
  Screens render listeners against their initial state.
- `Layout::childRenderables()` for walking a layout tree on the server.
- **Row actions get a per-row menu.** Actions placed in `row` now show a ⋮ menu next to the view/edit/delete icons on every row of the resource index and run for that row alone (they stay in the bulk bar too).
- **Standalone actions.** `Action::standalone()` and `Action::requiresSelection()`: a command bar or header action now runs without a selection (no `ids`, the method gets `[]`); a row or bulk action still needs at least one id, and a `BulkAction` always does. The SPA and the `/{slug}/action` validation follow the same rule.
- **`useConfirm()` / `confirmDialog()`** — a panel-wide confirmation dialog (mounted by `AdminApp`); the remaining `window.confirm` calls (dashboard reset, token revoke, 2FA disable, embedded table, tree and form deletes, the screen context fallback) use it.
- **The stats widget shows every stat** of a `StatsOverviewWidget` as a responsive row of cards, each with its own label, value, trend, color and icon.
- **The dashboard period reaches the widgets.** A widget reads the selected
  period through `$this->dashboardContext()` — a `DashboardContext` with
  `period`, `days()`, `from()`, `to()` and `constrain($query, $column)` — in
  `data()`. `RecentListWidget` and `TableWidget` get `withinPeriod($column)`.
  `DashboardScreen::periods()` and `defaultPeriod()` choose the periods; by
  default the switcher is shown only when a widget depends on the period
  (`periodAware()`, `withinPeriod()` or reading the context) or the screen
  reads `period()`/`periodDays()` in `widgets()`. Periods are `all` or a number
  of days (`14d`). The manifest entry of a dashboard now carries `permission`,
  `periods` and `period`.

### Changed

- Requires `@dskripchenko/ui` ^1.4.0. Modal layouts and `ModalAction::modalSize('full')` use the kit's full size; a `top` drawer slides from the top; a non-dismissable modal or drawer turns off the kit's Escape and overlay close instead of ignoring close requests; wizard steps are selectable stepper buttons (keyboard included); a DropDown nested in a menu is a submenu; action buttons use `UidButton`'s `icon`.
- The markdown widget renders its content with the built-in safe markdown renderer; the markdown typography moved to the shared stylesheet.
- Menu items with equal `order` keep the order they were added in (the sidebar no longer re-sorts them alphabetically); auto-filled items come sorted from the server.
- Console commands (`admin:user`, `admin:make-*`) speak English.

### Fixed

- A listener given as the whole content of a tab keeps its node instead of
  being flattened into the tab's items.
- A screen method that returns no `message` no longer shows an "OK" banner; the `admin:make-screen` stub returns a single message.
- Screen alerts accept `level`/`variant` as aliases of `type`, so a `success` alert is a success toast.
- Widgets registered by plugins through `$admin->widgets([...])` reach the
  SPA: the manifest and `dashboard/widgets` built dashboards from `widgets()`
  alone, so the registry was only read by `layout()`, which the SPA never
  calls.
- The period switcher changed nothing on most dashboards: the period was sent
  to the server, but only a screen reading `periodDays()` in `widgets()` could
  use it — widgets had no way to read it. Switching to another dashboard no longer keeps the
  previous dashboard's refreshed widgets on screen, and a saved period the
  dashboard no longer offers is ignored.

## 1.33.0

### Added

- **Dashboard charts draw every type and every dataset.** `ChartWidget` line
  and area charts were drawn as bars, radar fell through to the unknown-widget
  placeholder, and only the first dataset was shown. New dependency-free SVG
  renderers: line, area (overlaid, or stacked with `stacked()`), bar (grouped,
  or stacked) and radar, all multi-series, with axes and gridlines, a hover
  crosshair/tooltip, a legend for two series and more, a screen-reader data
  table, and a colour-blind-checked series palette (overridable through
  `--admin-chart-series-1..6`). They size to the dashboard cell and follow the
  dark theme. The `bar-chart` widget now renders through the same component.
- **Screen method `alerts` are shown as toasts.** The `alerts` a screen method
  returns were part of the contract but never displayed. Each now becomes a
  toast (`success`/`info`/`warning`/`danger`, with `error`/`warn` aliases,
  optional `title` and `duration_ms`); an alert that only repeats the inline
  `message` is skipped. Alert texts are translated in the request locale.
- Success toasts after creating, saving and deleting a record from the
  resource form, view and tree pages.

- **Every backend layout now renders for real in the SPA.** `accordion`
  (collapsible sections, `multi`, `defaultOpen`), `wizard` (a stepper with
  Back/Next, per-step validation from the fields' rules and `Step::rules()`,
  `submit()` calling the screen method, `freeForm()` jumps, progress kept in
  localStorage under `persistKey()`), `modal` and `drawer` (size, position,
  `dismissable()`, footer actions), `view` (a host component registered with
  `registerLayout()`), `wrapper` (`tag()` and the new `className()`),
  `infolist` on any screen, and `audit_trail` (the record's audit timeline,
  `limit()`, `withPermission()`). Accordion, step and wizard were drawn as a
  plain card; the rest showed the unknown-type placeholder.
- `Action::opens($layoutId)` — a button that opens a Modal or Drawer layout of
  the screen (give the layout a stable id with `withId()`).
- The screen context (`provideScreenContext`/`useScreenContext`), through which
  layouts open overlays and call screen methods.
- **Every backend field type has a real SPA component.** `markdown` (editor
  with a formatting toolbar and write/preview/split modes, rendered by a
  built-in, HTML-escaping markdown renderer), `code` (monospaced editor with
  line numbers and Tab/Shift+Tab indentation; read-only via `UidCode`),
  `color` (`UidColorPicker`, stores hex/rgb/hsl per `format()`, palette,
  alpha), `slider` (with marks), `rating`, `radio`, `time`, `date_range`
  (with `presets()`), `tree_select`, `cascader`, `morph_switcher` (type +
  record selects), `label` (static text), `hidden` (invisible, value kept in
  the state) and the field-level `group` (nested object state, prefixed
  validation errors, rows/columns/inline layout, collapsible). The stand-ins
  — textareas, number inputs and plain selects — are gone.
- **Every infolist entry type is drawn.** `color` (swatch + value), `image`
  (thumbnails, click to zoom), `map` (coordinates and an OpenStreetMap link,
  no tile dependency) and `relation` (links to the related record's view page
  with `linkTo()`).
- `Infolist\FieldEntry` — the read-only view of a form field. The default
  `Resource::infolist()` now uses it for markdown, code, rating, radio,
  tree_select, cascader, date_range, morph_switcher and group fields, shows
  `color` fields as a `ColorEntry`, and leaves `hidden` fields out.
- `TreeSelect::fromModel()` builds the tree from the model when the field is
  serialized; `MorphSwitcher` serializes each type's records as `options`
  (up to 100, like `RelationSelect`).

- **The SPA runs every action type the backend declares.** One
  `useActionRunner` composable drives resource bulk/row actions, the view
  page's actions and the screen command bar: `ModalAction` opens a dialog
  with its fields (rendered by the regular field components, `modalSize`
  honoured) and sends their values as `payload`, with 422 errors shown next
  to the fields; `AsyncAction` starts a delayed process and polls
  `delayed/status` with a progress bar; `Link` navigates (router, full page,
  `target`, download); `DropDown` renders a menu of its nested actions.
  `requiresAtLeast` / `requiresAtMost` disable a bulk action outside its range.
  On screens the screen context hands every non-overlay action to the runner
  (new `run` option of `createScreenContext`), so actions in modal/drawer
  footers and wizards get the same handling; its `confirm` option may now be
  async and receives `{message, title}`.
- `ResourceController::action` resolves actions nested in a `DropDown` and
  validates a `ModalAction`'s payload against its fields' rules.

- **The admin works without Node or a build step.** The package now ships
  the SPA prebuilt in `public/` (`npm run build:app`); `admin:install` and the
  new `admin:publish` copy it to `public/vendor/admin`, and the shell loads it
  whenever `config('admin.assets')` names no build of the host's own. A
  published copy older than the installed package shows a warning bar, and
  `admin:install` offers to add `admin:publish` to composer's
  `post-update-cmd`. CI checks that the committed bundle was rebuilt after its
  sources changed (`npm run check:app`).
- `admin:install --custom-build`: generates `resources/js/admin.js`, adds it to
  the `laravel-vite-plugin` inputs and points `config('admin.assets')` at the
  Vite manifest — for hosts that register their own Vue components.

### Changed

- `admin:install` publishes the frontend, creates the first administrator as
  a super admin, runs non-interactively with flags, and speaks English.
- `admin:link` symlinks `public/vendor/admin` to the package's prebuilt
  bundle (for working on the package itself).
- With no frontend at all the shell explains what to run instead of
  rendering a blank page.
- The default admin locale follows `config('app.locale')` unless
  `ADMIN_LOCALE` / `admin.ui.default_locale` is set (it was hard-coded to
  Russian), and `admin:user` no longer stores that default as the new
  administrator's own choice, so the browser's language applies until they
  pick one.

### Fixed

- **Form fields had no labels unless `title()` was set** — a form read as a
  column of unlabeled inputs, while the view page already named every field.
  A field without a title is now labeled from its name (`opens_at` → "Opens
  At"); `title('')` still opts out.
- `TableColumn::asBadge()` cells render as badges in the resource table,
  coloured by the column's map (tone names or colours: green, red, …).
- English translations for the "Tools" menu group and the shell's "Learn
  more" link; a test now requires an English entry for every Russian `__()`
  string in the PHP and Blade code.

- **Permission labels followed the boot locale.** Plugins register their
  permission groups once at boot, so under Octane a per-request locale never
  reached the role matrix. `ItemPermission::toArray()` (and so
  `/system/permissions`) now translates group names and labels in the current
  locale; already-translated strings are returned unchanged.

- `Wrapper::className()` was documented but did not exist.

- Action confirmations never showed on resource pages: the backend sends
  `confirm` as `{title, message}` and the SPA expected a string. Confirmations
  are now a dialog (title + message) instead of `window.confirm`.
- The view page posted its actions to a non-existent `/{slug}/action/{key}`.
- A `ValidationException` thrown by a resource action method is a 422 again,
  not a 500.
- The default confirmation title is translated on English panels.

## 1.32.2

### Fixed

- **Getting started could not be followed to a working admin.** It named a
  command that does not exist (`admin:make-user`, now `admin:user --super`),
  table-column methods that do not exist (`sortable()`, `searchable()`,
  `preset()` — the API is `sort()`, `search()`, `asBadge()`, `asDateTime()`
  and the other `as*()` formatters), the wrong view URL, and left out the
  Vite/`admin.assets` setup without which the shell renders a blank page.
  Rewritten in English and Russian around `admin:install`; the same column
  examples are fixed in the Resources concept page.
- README (all languages): the PHP/Laravel requirements match composer
  (PHP ^8.2, Laravel 11–13), the archived sister-packs are gone from the
  list, and the starter is described as what it ships.
- The npm package no longer depends on itself.

### Added

- A backend ↔ SPA parity check. `composer types:export` writes every field,
  layout, widget, infolist-entry and chart type the PHP side can send to
  `resources/ts/__fixtures__/backend-types.json` (a PHP test keeps it
  current); a frontend test looks each one up in the SPA registries. Types
  the SPA does not draw yet, or draws with a stand-in, are listed in the test
  and the list may only shrink.

## 1.32.1

### Fixed

- **Signing in did not hold on current Laravel 12 and 13.** Recent releases
  store an HMAC of the password hash in the session at login
  (`SessionGuard::hashPasswordForCookie()`) instead of the hash itself.
  `AdminAuth` compared the session value with the raw hash, saw a mismatch,
  and answered the first request after a successful login with 401
  `session_expired`. The fingerprint is now written in the guard's own
  format everywhere (login check, own password change, impersonation) and
  verified against both formats, as Laravel's `AuthenticateSession` does, so
  sessions opened before the upgrade stay valid. Laravel 11 was not
  affected.

## 1.32.0

### Fixed

- **The admin middleware stack was attached to every API version of the host
  application.** The module is declared open for extension: the host merges
  `parent::getApiVersionList()` and puts its own versions next to the panels.
  But `getApiMiddleware()` returned `admin.middleware.api` unconditionally, and
  laravel-api registers it as a single group on every route of the module — so
  a public `api/v1/*` with a bearer token got a 401 from `AdminAuth` before its
  own middleware ever ran, and CSRF from `web` cut off its POSTs. Found by an
  integration test in a host project on Sanctum.

  Picking the stack by the URL version at route registration would have been a
  fix under FPM and silence under Octane: the worker boots once, and the group
  would stay whatever the first request chose for every request after it. So
  the group no longer depends on the request — `CaptureApiRequest` and
  `RunVersionMiddleware` — and the choice is made per request: panels
  (`admin`, `admin.panels.*`) get the stack from `admin.middleware.api`, other
  versions get the laravel-api contract, the middleware of their own `BaseApi`
  class via `RunActionMiddleware`, and nothing from the admin. A route's
  `exclude-middleware` also applies inside the nested stack, so `auth/login`
  still bypasses `AdminAuth`.

  For host versions this is a behaviour change: `AdminLocale` and the session
  no longer come to them on their own; whoever relied on them declares them in
  the version's `getMethods()`. Reproduced with a host-module fixture
  (`tests/Host`): without the fix four of the five checks are red.

## 1.31.3

### Fixed

- **Status indicators queried the server on every mount.** For an open tab
  that is once a minute, as intended; but every full page reload added another
  request, and a session that moves by URL — a panel crawl, an e2e run, a
  person following links through a list of records — paid one request per
  navigation.

  Measured on the staging stand: 110 `/system/status` requests in two minutes,
  almost a quarter of all panel traffic. That was enough for a run to hit the
  API rate limit (240 requests per minute) and turn red screens that have
  nothing to do with system status.

  The response now lives in the tab: if it is younger than a minute it is used
  as is, and the next request is scheduled for when that minute expires rather
  than a minute after the reload. The freshness promise is no weaker — only its
  repetition is gone. A failed request is not cached: an endpoint failure is
  not news about the system.

## 1.31.2

### Fixed
- **A docblock had drifted one method up.** The one describing `reorder()` sat
  above `action()`, and `reorder()` had none at all. Everything followed from
  that: the bulk-action endpoint documented `items` while requiring `ids`, said
  nothing about the required `key` or the optional `payload`, and declared the
  neighbour's `ResourceReorderedResponse` — `{count, message}` — while returning
  `{affected, message}`.

  A client written from that specification would send `items` and be told the
  required `ids` was missing. Both methods now describe themselves, and the
  response points at `AffectedResponse`, which was already declared and unused.

- **Fields that were validated and undocumented.** `dashboard.save` accepted six
  `widgets.*` keys — the whole shape of a layout entry — and described none of
  them; `profile.tokenCreate` said nothing about the type of an `abilities`
  element.

  Found by comparing `$request->validate([...])` against the `@input` tags. It
  is a different failure from the dangling references of 1.31.0: here the markup
  is valid and wrong, and nothing but a comparison can see it — the rules and
  the docblock are each impeccable on their own.

  An element of a scalar array (`ids.*`, `abilities.*`) is said in prose: it has
  no form of its own in this markup, and a tag the generator drops silently is
  worse than a sentence that is read.

## 1.31.1

### Fixed
- **`any` and `null` are not types this markup has** — the tail of 1.31.0's
  cleanup. Five tags named them and became `string` in the spec without a word:
  the inline-update value is documented as the string it arrives as, and the
  four actions that answer with an empty envelope now say that instead.

  With this, `api:lint` over the installation the audit started from reports no
  errors and no warnings, down from 1204 and 63.

## 1.31.0

### Fixed
- **The published spec referenced schemes and templates it never defined.**
  Found by `api:lint`, shipped with laravel-api 5.7.0, on its first run over a
  real installation: 1204 dangling references from a couple of dozen causes,
  multiplied by every resource and every panel.

  Nothing was broken in the panel, and that is the point — an unresolved `$ref`
  is not a syntax error, so `GET /api/doc` kept returning a document that
  validates. It broke for whoever generated a client from it, or opened it in
  Swagger UI and tried to authenticate.

  - **88 `@security` tags pointed at nothing.** `AdminSession` and `AdminBearer`
    were used from the first release and declared nowhere:
    `getOpenApiSecurityDefinitions()` was never overridden, so
    `components.securitySchemes` was empty. Both are declared now — a session
    cookie (its name read from the application, so a renamed cookie does not
    make the spec lie) and a bearer token from the profile.
  - **`@security Public` is gone.** OpenAPI says "no authentication" by an
    operation having no security, not by a scheme with that name; nine tags
    named a scheme that could never exist.
  - **33 response templates were named and not declared.** All of them are now
    written from what the controllers actually return, rather than guessed.
    Export points at the already-declared `FileDownloadResponse`: its
    `@output file` never parsed — the generator wants a variable — and was
    dropped in silence, leaving the operation with no response schema at all.
  - **`object|null` and `array|null`** are not types this markup has; both
    silently became `string`. Written as `?$variable`, which is how it says
    optional.
  - **Login declared two 200 responses**, and the second replaced the first, so
    the spec described the 2FA case and lost the ordinary login.

## 1.30.0

### Added
- **Status indicators in the top bar.** A pack now has somewhere to say that
  something is wrong: `$admin->statusIndicators([...])` plus the
  `Status\StatusIndicator` interface, exposed through `system.status` and drawn
  by the panel itself. A pack does not have to ship a Vue build of its own to
  put a dot in the header. Nothing is drawn while everything is `ok` — a green
  dot per plugin is decoration nobody reads — and an indicator that throws is
  dropped from the response rather than taking the header down.

  A separate endpoint rather than a field of the manifest: the manifest is
  cached by ETag and meant to survive being stale, and a health check that needs
  a hard refresh to be trusted is worse than none.

### Fixed
- **Widgets registered by plugins never appeared anywhere.** `$admin->widgets()`
  had been there since the widget subsystem landed and nothing ever read it, so
  a pack could register a widget and see nothing. Any `DashboardScreen` of the
  panel now appends them after its own, resolved through the container (a widget
  may take its data source as a constructor dependency), deduplicated by slug so
  a host that placed one itself does not get a second copy.

## 1.29.0

### Fixed
- **After creating a record the panel stayed on `/create`.** The redirect to the
  new record's edit page had been written in `ResourceFormPage` from the start
  and never fired: `save()` switches the store to 'edit' itself, so the check
  right after it was always false. The record was created, the address still
  said "create", and pressing "Save" again created a second one.

- **`Combobox` was drawn as an ordinary select.** The field type was mapped to
  `SelectField`, so its suggestions worked and typing a value of one's own did
  not — while the class had shipped `creatable()` all along, changing nothing.
  There is a component of its own now, over `UidCombobox`: the list is a hint,
  anything typed in is kept, and a saved value outside the list is shown rather
  than silently dropped from the input.

## 1.28.0

### Added
- **A screen's message can carry a link.** A screen that starts background work
  had only a sentence to answer with: "the job is queued, the result will
  appear over there". Where "over there" is, the reader had to work out for
  themselves — and a failure was never mentioned at all.

  `runMethod` now accepts `message_link: {url, label}` next to `message`. An
  in-panel address goes through the router, an external one opens in a new tab.
  A half-filled link — a url without a label, or the other way round — is
  dropped rather than rendered: a control with no name looks broken, which is
  worse than no control.

## 1.27.1

### Fixed
- **A non-string in a role's permissions took the panel down.** The column is a
  JSON list of strings by convention, and nothing enforces it: a seed, an
  import or a hand-written row can put anything in there. Such an entry reached
  `str_contains()` and raised a TypeError — a 500 on every request of every
  user holding that role, out of a check that should merely have answered "no".

  Such entries are now skipped rather than interpreted. A map of the
  `['admin.users.view' => 1]` shape looks like an obvious intent to grant, and
  guessing at it would hand out access off a format that is neither documented
  nor validated; in a permission check the safe direction is "no".

  The property's PHPDoc said `list<string>` — an assumption about the database
  rather than a fact about it. It now states what actually arrives.

## 1.27.0

### Changed
- **A profile tab a host does not fill is no longer shown.** `ProfilePage`
  listed "API tokens" and "Sessions" unconditionally, and clicking a tab whose
  slot nobody had filled produced a developer's note in the face of the end
  user: "the library does not implement this section — the project wires it in
  through a slot". A host that keeps its credentials elsewhere had no way to
  drop the tab.

  The two host tabs now appear only when the corresponding slot is provided.
  The library's own sections — "General" and "Security" — are unaffected.

- **An address naming an absent section opens "General".** A link to
  `?section=tokens` kept in someone's bookmarks used to land on that same
  developer's note once the host stopped providing the slot.

## 1.26.0

### Added
- **The library's own components speak the panel's language.** 94 strings in 32
  files went straight to the screen untranslated, so an English panel mixed
  «Delete» with «Развернуть» — worse than awkward: it reads as unfinished
  precisely where everything else is done.

  All of them now go through the translator, with 70 new entries in the shipped
  dictionary. Strings that carry numbers or names use named placeholders rather
  than string concatenation: a glued-together sentence cannot be translated at
  all — the translator receives a fragment with no beginning and no end.

  Three guards hold the rule from the three sides it can be broken from: a
  string left unwrapped; a string wrapped but not translated; and a `tt()` key
  missing from the dictionaries — that last one hands out the Russian fallback
  and therefore looks like a working translation until someone opens the panel
  in another language. Four such keys were found on the first sweep.

### Fixed
- **`tRaw()` threw without an active Pinia.** Unlike its neighbour `trSafe()` it
  had no fallback, so a component rendering before the store was ready took the
  whole page down. It now interpolates the source string instead: an
  untranslated line beats a blank screen.

## 1.25.2

### Fixed
- **The drawer link of 1.25.1 went into a component nobody renders.** There
  were two `NotificationsDrawer.vue` in the tree: the live one under `shell/`,
  which `AdminApp` mounts, and a twin under `notifications/` — exported
  publicly, covered by tests, and rendered nowhere. The edit landed in the
  twin, its test stayed green, and the panel did not change.

  The twin is gone, the public export now points at the live component, and its
  test moved with it — the live drawer had never had one, which is exactly how
  a dead duplicate survives.

## 1.25.1

### Added
- **The drawer links to the notifications page.** Without it the page existed
  and stayed unreachable — the same hole in a new shape: the drawer shows the
  latest ones and closes on click, and the address had to be known by heart.

## 1.25.0

### Added
- **A notifications page, and the `/notifications` route that finally exists.**
  The route was registered only when a host passed a component for it, and no
  host ever did: the address answered 404 in every panel. Nothing linked there,
  so the hole stayed invisible — but there was also nowhere to look through the
  history: the topbar drawer shows the latest ones and closes on click.

  The page is now the default, so the address works everywhere. It carries what
  a drawer should not: filters (all / unread / read), pagination, per-item and
  bulk "mark as read", and absolute timestamps — «3 days ago» on page two does
  not answer the question the reader has.

## 1.24.2

### Fixed
- **The 401 redirect of 1.24.0, third attempt — the one that works.** Going
  through the router failed twice: the refusal arrives while the menu and the
  manifest are still loading, so the router may not exist yet, and when it does
  it is busy with the initial navigation and swallows the replace. On a stand
  the visitor stayed on the old address looking at a 404. Now the browser
  navigates outright, which is also the more honest answer: the session is
  dead, and whatever is in memory belongs to the tab's previous owner.

## 1.24.1

### Fixed
- An attempt to cover the case where the router does not exist yet. Superseded
  by 1.24.2 — see there for why the router was the wrong tool entirely.

## 1.24.0

### Fixed
- **An expired session left the visitor inside a live shell with an empty
  menu.** The panel's HTTP client has had an `onUnauthenticated` option since
  the beginning, and nothing ever passed it: a 401 was simply dropped. The
  shell was already in the browser, the menu and the manifest came back
  refused, and the panel quietly rendered the home placeholder. Nothing said
  "sign in again" — a second reload happened to fix it, which no one can be
  expected to guess.

  A 401 from any panel request now navigates to the login page outright,
  carrying the current path as `redirect`. Not through the router: the refusal
  arrives while the menu and the manifest are still loading, so the router may
  not exist yet — and when it does, it is busy with the initial navigation and
  swallows the replace. Verified on a stand: with the router, the visitor
  stayed on the old address looking at a 404.

  A full reload is also the more honest answer here: the session is dead, and
  whatever is in memory belongs to the tab's previous owner. `replace`, not `push`: the
  empty page must not stay in history, or "back" after signing in would return
  straight to it. Requests made while already on an auth route are left alone —
  a 401 is normal there.

## 1.23.2

### Fixed
- **The status label fix of 1.23.1 did not actually work.** It looked for the
  labels in the node's top-level `options`, which the serialiser does emit —
  always empty, because it reads a property no field fills. The labels live in
  `attributes.options`, where the `HasOptions` trait keeps them. So the header
  kept printing `active` while the fix looked done.

  The unit test agreed with the wrong assumption, since its fixtures were built
  from it. What caught this was the manifest of a running stand.

## 1.23.1

### Fixed
- **The status badge in a form header printed the machine value.** `active`
  stood next to a fully translated form while the select two lines below said
  "Активен" — the header took the value from the form state and rendered it
  as-is, never looking at the field's own labels. Those labels arrive in the
  manifest already translated, so nothing needed translating: it only needed
  reading.

  Both option shapes are supported — the map `value => label` and the list
  `[{value, label}]` — otherwise half the resources would have kept the machine
  value. When the field declares no matching option, the raw value is shown:
  a machine word beats an empty header, since it still says what state the
  record is in.

  The rule lives in `statusLabel.ts` rather than inside the SFC, so it can be
  tested as itself.

## 1.23.0

### Added
- **`formLayout($context)` finally means something on create.** The parameter
  was declared from the start, but the core always called the method with
  `'update'` — so the create form got the edit layout with all of its tabs,
  including the ones that have nothing to show until the record exists. An
  empty tab reads as breakage even when there is simply nothing to put in it.

  The manifest now carries `create_fields` alongside `fields`, and only when
  the two layouts actually differ: the manifest travels with every bootstrap,
  and a second copy of the field tree for resources that do not need it is
  weight on every panel load. The comparison ignores the generated `id`s —
  they are per-instance, so two serialisations of the same tree are never
  equal literally.

### Fixed
- **Fields inside a tab touched each other.** The panel rendered its children
  straight into the DOM with no stack, so the gap was zero: the label of the
  next field sat on the hint of the previous one and the form read as one
  undivided ribbon. The same fields inside `Rows` had always been spaced.

  Tab panels now lay out as a column one step wider than the row rhythm
  (`--uid-space-lg`): a tab is a set of sets, and the distance between them
  should be more visible than the distance inside a single field.

## 1.22.1

### Fixed
- **The record page title stayed Russian on an English panel** — `Templates:
  запись #2`. The label came from the resource manifest and was translated; the
  word next to it was written into the component and never went through the
  translator. Both the view and the form page carried the same line.

## 1.22.0

### Added
- **The translator is now part of the public API: `trSafe`, `useI18nStore`,
  `tRaw`.** Without them a host could not translate its own components — and
  had no way of knowing why. The dictionary was always delivered
  (`BootstrapBuilder` merges the host's `lang/{locale}.json` into the bootstrap
  bag) and the store was there; only the reader never reached the public entry.

  So a host could fill its JSON translations carefully and still watch every
  string in its own components stay in the language it was typed in.

      import { trSafe as tr } from '@dskripchenko/laravel-admin'
      tr('Ключ обязателен')   // key = the source string, as on the server

## 1.21.4

### Fixed
- **The upload icon in a drop zone sat pinned to the left while its label was
  centred.** Centring was done with `text-align: center` alone, which has no
  effect on a block-level element — and the icon renders as a block svg. On a
  wide field the two were 449px apart, measured on a stand.

  Both drop zones are now centred columns: the file field and the image
  cropper, which carried the same rule and the same defect. Label spacing is
  untouched.

## 1.21.3

### Fixed
- **Reloading any screen showed a full-page 404 first and the real page a
  moment later.** Dynamic routes exist only once the manifest has been fetched,
  so during boot every deep link resolves to the catch-all. A gate for exactly
  this flash already existed — but it lived inside the shell branch, and the
  shell was dropped precisely for `admin.notFound`, so the one route the gate
  was written for went down the ungated path and rendered `NotFoundPage` at
  once.

  A catch-all match now counts as a 404 only after the app is ready; before
  that the visitor sees the ordinary boot skeleton, exactly as on any other
  deep link. The rule moved out of the SFC into `useShellVisibility()` so it
  can be tested as itself — inline it was untestable, which is how it shipped.

## 1.21.2

### Fixed
- **The unread-notifications badge was an oval, and the digit inside it read as
  off-centre.** Under `box-sizing: border-box` a single digit measured 6.09px
  plus 8px of padding plus 2px of border — 16.09px against a height of 14px, so
  `min-width: 14px` never applied and the badge came out 16×14 where the eye
  expects a circle. The inherited 13.5px line-height inside a 12px content box
  added another half-pixel of vertical drift.

  Horizontal padding is now 2px, which keeps a single digit under `min-width`
  (a true 14×14 circle) while `12` and `99+` still grow into a pill, and the
  line-height is pinned to 1.

## 1.21.1

### Fixed
- **Registering one screen into a second panel silently removed it from the
  first.** `ScreenRegistry` kept a single panel id per slug, so the last
  registration won: a screen wanted in both the service and the client panel
  ended up in whichever plugin booted last, and disappeared from the other one
  without an error, a warning or a log line.

  The registry now keeps a list of panels per slug. `panelOf()` still answers
  with the first one for callers that predate this; `panelsOf()` returns them
  all. Re-registering into the same panel does not duplicate the entry.

## 1.21.0

### Added
- **`Layout\Dashboard` now renders on an ordinary screen.** The class is public
  API and could always be returned from `layout()`, but the only thing able to
  draw it was the dashboard route, which has its own page component and never
  consults the layout registry. Put it on a regular screen and the page came out
  empty: heading present, body gone, nothing in any log.

  A missing layout type is the worst kind of failure — it looks exactly like a
  backend that returned no data, so the search starts on the wrong side. The new
  `DashboardLayout` component fills the gap: a plain 12-column grid rendering
  each child through the widget registry, with spans clamped to the grid.

  Drag, resize and per-user persistence deliberately stay with `DashboardPage`
  — they only mean something where a dashboard can be customised and saved.

## 1.20.1

### Fixed
- **A user with no saved locale got the panel in the default language after
  logging in, and the browser's language back after a refresh.** The two
  serialisers of the same user shape disagreed: `BootstrapBuilder` returned the
  stored value as-is, while `AuthController::serializeUser` substituted
  `admin.ui.default_locale` when the column was null — even though its own
  docblock promises "the summary shape the SPA receives in bootstrap/me/login".

  So a full page load told the SPA "this user has no preference" and the
  browser-resolved locale stood; logging in told it "this user chose English"
  and the SPA adopted it, exactly as it should. Nothing in the client was
  wrong — it was being lied to.

  Both fields are now returned raw. `theme` had the identical substitution: the
  SPA does not adopt theme on login today, so it was harmless — and loaded for
  the day somebody adds that.

  Reachable by every account that has never switched language: an empty locale
  is the default state of any freshly created user.

## 1.20.0

### Added
- **Installation notice above the panel.** A short banner with optional
  countdown, driven by `admin.notice` — text, link, and a moment to count down
  to. Empty text renders nothing at all.

  Rendered by the shell rather than by the SPA, and deliberately so. A notice
  of this kind — "this is a demo stand", "data is wiped hourly", "migration in
  progress" — is a property of the *installation*, not of a screen, and it has
  to stay visible when the SPA fails to boot: that is exactly the moment
  somebody most needs to know where they have landed. Its styles are inline for
  the same reason; a banner waiting on the SPA stylesheet is invisible during
  the seconds it matters most.

  The countdown runs in the browser from a server-supplied instant, not from
  the visitor's clock — those drift, and "40 minutes left" measured against a
  wrong clock means nothing. It stops at zero rather than going negative: the
  moment has arrived, and what happens next is not this page's business.

  `countdown_to` is left null in config on purpose. The value is dynamic, and a
  cached config would freeze it forever; the host application sets it mid-request,
  from middleware.

## 1.19.5

Three follow-ups to the locale defects fixed in 1.19.4. None of them was
misbehaving on its own; each was a loaded gun aimed at a change someone
would reasonably make later.

### Fixed
- **The manifest cache outlived the request it was built for.** `Manifest`
  memoises assembled payloads so that the bootstrap and `/manifest` don't
  build the same thing twice, and the memo was written for FPM, where a
  singleton *is* one request — the code said so in as many words. Under
  Octane the instance lives as long as the worker, and the deduplication
  quietly becomes a cross-request cache. Nothing leaks today: the content
  depends only on locale and panel, and both are in the key. But `Manifest`
  itself records that permission filtering is still to come, and on that
  day the key would stop describing the content while the cache went on
  spanning requests. Both `Manifest` and `BootstrapBuilder` are now
  `scoped()` — the latter because it holds the former in its constructor,
  and a singleton would have pinned the first request's instance forever.
- **Locale-dependent responses did not say so.** The shell carries an
  inline bootstrap full of translated strings and the manifest carries
  resource and menu labels, but neither declared `Vary`. Any reverse proxy
  or CDN in front of the panel would serve one visitor's language to
  another — the same mistake as caching the manifest under a key that
  doesn't match its contents, one layer up. Responses now vary on
  `Accept-Language`, `X-Admin-Locale` and `Cookie`; the last is not
  belt-and-braces, since two of the five locale sources are cookies. The
  header is emitted as a single line and merges with any `Vary` the host
  already set.
- **Signing out left the previous person's language pinned.** The
  `X-Admin-Locale` header sits above the saved account preference in the
  resolution chain, so while a tab keeps sending it, it wins. After a sign
  out that value belongs to someone else: the next person to sign in on
  the same tab would have inherited it unless they had a saved preference
  of their own. The header is now released on logout, and the server
  resolves the locale afresh.

## 1.19.4

### Fixed
- **The manifest was memoised under a key that did not match the language of
  its own contents.** The cache key came from the `X-Admin-Locale` header
  alone, while the strings inside are translated through `app()->getLocale()`,
  which the locale middleware resolves from a longer chain. With no header and
  a locale taken from the user's saved preference, an English manifest was
  stored under the `ru` key — and because the `Manifest` instance outlives a
  request under Octane, the next Russian-speaking user was served that English
  manifest, ETag included. The key is now the locale the content was actually
  built with.
- **The panel kept the guest language after signing in.** Signing in is an XHR
  with no page reload, and the locale store is hydrated once — from the guest
  bootstrap, i.e. from the browser's `Accept-Language`. The login response
  carries the user's own locale, but only `user` and `permissions` were read
  from it, so the panel spoke the browser's language until the next full
  reload and then switched to the account's. The locale is now adopted from
  the login response, before the manifest request goes out.
- **Signed-out visitors following a direct link to a section were told the page
  does not exist.** Resource routes come from the manifest, which is not
  fetched for guests, so `/r/<slug>` matched nothing and fell through to the
  catch-all — which carried no `requiresAuth` and was therefore waved past the
  auth guard. A guest now lands on the sign-in form with a redirect back;
  authenticated users still get a genuine 404.
- **The "recent records" dashboard widget printed raw ISO timestamps.** It
  passed rows straight to the table, unlike its sibling table widget, so a
  date rendered as `2026-08-05T03:03:44.000000Z` where a resource list shows
  `05.08.2026 03:03:44`. Cells now go through the same formatter.
- **Authentication and permission messages were hardcoded in Russian.** An
  English sign-in form answered a wrong password with a Russian error. These
  messages now go through the translator, with English wording supplied for
  every one of them.

## 1.19.3

### Fixed
- **The loading bar had no accessible name.** A `role="progressbar"` without a
  label is announced as "progressbar" and says nothing about what is
  happening. Found by running axe-core over the sign-in screen.

### Added
- **Storybook** — `npm run storybook`. A screen can be viewed at any width
  with no backend and no data, which is how layout defects surface; the
  viewport presets match what the consuming app checks in CI.

## 1.19.2

### Fixed
- **The sign-in form sat off-centre on a phone, with the page scrolling
  sideways.** The card was a fixed 400px wide and its `max-width: 100%`
  resolved against a grid area that was itself wider than the screen. Width is
  now capped rather than fixed, and the page padding shrinks below 480px.
- **The profile showed only the left half of its form on a phone.** Its two
  columns never collapsed: the content column simply ran off the edge, out of
  reach — the page did not even scroll to it. Below 720px the layout is a
  single column and the section list becomes a row of tabs that scrolls
  horizontally on its own.

## [1.19.1] — 2026-08-04

### Fixed
- **On a phone the panel opened with the menu covering the whole screen.** The
  `collapsed` flag means "narrow sidebar" on the desktop and "drawer is open"
  on a narrow screen — different things sharing a single default. At 390px the
  panel greeted the user with a 240px menu over the content, and the collapse
  button sat underneath the drawer itself and could not be pressed: the only
  way to close the menu was tapping the dimmed area, which nobody knows about.
  Below the drawer threshold (768px, as in `UidSidebarLayout`) it now starts
  closed, closes after a menu navigation and expands again on returning to a
  wide screen.
- **The top bar did not fit a phone.** At 390px "Change locale" ended at pixel
  409 and the user menu at 465: switching the language and signing out from a
  phone were impossible, and because of the flex overflow the icons shrank to
  12px and stopped being buttons. Below 768px the search field (⌘K is
  unreachable there anyway) and the breadcrumbs, duplicated by the page title,
  are dropped; the buttons no longer shrink.
- **The page header and the dashboard were clipped with no way to scroll.** The
  action row (period, "Export", "Edit") was wider than the screen while the
  page host hides overflow — the buttons became unreachable. On a narrow screen
  the header and the action row now wrap, and dashboard widgets go into a
  single column with content-driven height: twelve columns at 390px turned them
  into strips, half of which ran off the edge.

  Found by walking three viewports on a live stand (printable,
  `tests/e2e/tools/viewports.mjs`).

## [1.19.0] — 2026-08-04

### Added
- **`Resource\ActionFailedException` — a legitimate action failure answers 422
  instead of 500.** A resource action that threw an exception always became a
  500: a connection check that could not reach a foreign database looked
  exactly like a crashed panel in monitoring, and a user's typo in a port
  number woke the on-call engineer. An action now has a way to say "it did not
  work, and here is why": a thrown `ActionFailedException` reaches the user as
  its message with status 422, while any other exception is still a 500 —
  existing hosts see no change in behaviour. Found by sweeping panel actions in
  printable.

## [1.18.3] — 2026-08-04

### Added
- **A model can close the door itself — `isDisabledForLogin()`.** Access is
  closed not only by the account's own switch but by the state of whoever owns
  it: a suspended account, an expired subscription, a terminated contract. The
  panel does not know those rules, so `Auth\AccountState` asks the model: if
  the method exists and returned `true`, sign-in is closed — identically at
  login and on every request. Previously such checks lived only in application
  middleware, so the user got a session and a "you are signed in" response,
  with the refusal arriving on the next request.

## [1.18.2] — 2026-08-04

### Fixed
- **A disabled panel user could sign in.** Login checked only `is_active` (an
  `AdminUser` column), while panel user models are disabled through an
  `enabled` column — such a user received a session and a "you are signed in"
  response with a list of permissions, and only the next request threw them out
  through `AdminAuth`. For an account disabled for a dismissed employee that is
  wrong in principle. The disabled check moved into `Auth\AccountState` — the
  same answer at login and on every request; the strict comparison against
  `false` was dropped along the way, since it made a `0` coming from databases
  without a boolean type count as enabled. Found by an onboarding scenario test
  in printable.

## [1.18.1] — 2026-08-04

### Fixed
- **A screen button answered 500 when the request carried no `payload`.** A
  screen method declares a parameter (usually `array $state`), the controller
  called it with no arguments, and an `ArgumentCountError` escaped — on every
  button of every screen. The panel always sends `payload`, so the UI never
  showed it, but any other client (an integrator, curl, a typo in code) got a
  bare 500. An empty request is now equivalent to "the button was pressed on an
  empty form": the method receives empty state and answers with its own
  validation, and if more than one argument is required a 422 arrives listing
  what is missing. Found by walking the screen contract in printable.

## [1.18.0] — 2026-08-03

### Changed
- **The panel shell is assembled in one beat instead of two.** Measured on a
  live stand: at 236 ms the top bar and an empty sidebar were painted, and the
  content area showed a page that does not exist in this installation (the
  HomePage stub saying "register a DashboardScreen"); the real dashboard and
  the menu items appeared only at 510 ms. For a quarter of a second the user
  looked at someone else's screen, and then everything jumped into place.

  The readiness gate is now shared (`useAppReady`): until the manifest and the
  menu arrive, the page is replaced by a skeleton of its geometry and the menu
  items by their silhouette, and the real content appears as a soft fade with
  no shift (the slide is kept for transitions between screens). A hung menu
  request does not hold the page: the gate opens on a 1.5 s safety timeout.
  The same gate used to cover only the 404 flash — it now covers the whole
  class of "we showed the wrong thing while loading".

## [1.17.1] — 2026-08-03

### Fixed
- **Creating a record with a file field failed validation.** The SPA is
  upload-first: the file goes through `/uploads/upload` and the create/update
  form carries `{disk, path}` — yet the server-side rule exporter added
  `file`/`mimes:*` to file fields, rejecting exactly the value shape the panel
  sends. No resource with a `FileUpload` could create a record through the
  panel. The contract is now upload-first: `array` plus string `disk`/`path`;
  file size and type are checked during the upload itself. Found by
  printable's `OptionsIntegrityTest` on font files.

## [1.17.0] — 2026-08-03

### Changed
- **Saved list views are enabled by a resource flag** — `Resource::savedViews()`,
  `false` by default like the other capabilities (`replicable`, `reorderable`,
  `importable`). Four `{slug}_views/*` routes used to be registered for every
  resource without exception, including those with nothing to save. The flag
  travels in the manifest (`features.savedViews`), and the panel uses the same
  flag to decide whether to request the list: before that every list sent a
  request which on most resources would answer 404.

  Hosts that use saved views need to return `true` in the resources
  concerned.

## [1.16.0] — 2026-08-02

### Removed
- **The `exportCsv` resource action.** It duplicated `export(format=csv)` —
  the same code by two paths and an extra operation in the spec of every
  resource. The panel only ever called `export`. The call now answers 404; the
  replacement is `export?format=csv`.

## [1.15.3] — 2026-08-02

### Fixed
- **The form stayed silent on validation errors.** The user pressed "Save"
  with an empty required field and got nothing: no highlight, no text.
  `ValidationError` read the field map only from `payload.messages`, while it
  arrived in `payload.errors` — that is where laravel-api's default
  `ValidationException` handler puts it. The admin panel's own registration
  (`AdminServiceProvider::registerExceptionHandlers`) never reached the
  application: `api_error_handler` was bound with `bind`, so the added handlers
  went to a discarded instance (fixed in laravel-api 5.6.1). The frontend now
  reads both shapes — regardless of the backend version.

## [1.15.2] - 2026-07-30

### Fixed
- A type error in 1.15.1: the TextField wrapper did not pass `vue-tsc`. The
  1.15.1 tag stays as it is — published tags are never rewritten; install
  1.15.2 instead.

## [1.15.1] - 2026-07-30

### Fixed
- **`Password::make()` rendered as an ordinary text field** — the secret was
  visible in clear text while typing. The `password`/`email`/`url`/`tel` fields
  all mapped to one TextField, which defaults to `type="text"`; the type is now
  taken from the registry key (an explicit `inputType` in the field attributes
  still wins). The mobile keyboard adapts to email and telephone input as
  well.

## [1.15.0] - 2026-07-29

### Changed
- **Resource actions are registered according to the resource's
  capabilities.** `tree`/`treeScreen` are registered only for hierarchical
  resources, `restore`/`forceDelete` only under SoftDeletes, `replicate` and
  `reorder` by their respective flags. All 21 actions used to be registered
  indiscriminately: on an ordinary resource more than half could only answer
  with an error, and the API map bloated (116 dead endpoints out of 843 in a
  pilot project). Calling an unsupported action is now a 404 rather than a
  409/422.
- Public descriptions: references to the SPA's internals and `{@see …}` were
  removed from the docblocks of actions that end up in OpenAPI.

## [1.14.0] - 2026-07-29

### Added
- i18n: string literals inside components are translated — ternary
  interpolations (`{{ x ? 'Sign in' : 'Signing in…' }}`), toasts, `confirm()`,
  prop defaults and route titles. 110 strings across 36 files; the
  `resources/lang/en.json` dictionary went from 178 to 292 keys.
- `createTitleGuard` translates `meta.title` — the single point through which
  the titles of system routes reach `document.title`.

### Changed
- Prop defaults (`emptyText`, `keyLabel`, `searchPlaceholder`, …) stay as raw
  strings and are translated at the point of use: `withDefaults` evaluates them
  when the module loads, before the store exists, so the translation would
  freeze at the language of the first load.

## [1.13.4] - 2026-07-29

### Fixed
- i18n: the impersonation banner ("You are signed in as … · impersonation
  mode") was hard-coded in Russian — the one place a manifest sweep does not
  see, because it renders only during impersonation.

## [1.13.3] - 2026-07-29

### Fixed
- i18n: `Layout::toArray` returns props TWICE (spread onto the top level for
  `v-bind` and under a `props` key) — only the second copy was localized, so
  tab labels in the manifest stayed in the source language.

## [1.13.2] - 2026-07-29

### Fixed
- i18n: tab labels (`Tabs::toArray`) and any option-dictionary attributes
  (`*Options`, e.g. `typeOptions` of custom host fields) are now localized —
  they stayed in the source language under the `en` locale.

## [1.13.1] - 2026-07-29

### Fixed
- i18n: Localize coverage widened — labels that serialization never reached
  are now translated: any `*Label` attributes (key-value, repeater, builder),
  layout `props` (tab labels), `OptionsFilter` options, and a screen's
  `name`/`description` in its compile step. The symptom: under the `en` locale
  the panel showed tabs, filters and screen titles in the source language even
  though the translations were in the dictionary.

## [1.13.0] - 2026-07-29

### Fixed
- i18n: picked up the strings the previous sweep (BL-11) did not see — text
  standing on its own line inside a tag (multi-line text nodes): the 404/403
  status pages, the sign-in and 2FA forms, the profile and API tokens, the
  import wizard, the filter toolbar, the notifications drawer and the
  key-value/repeater/builder fields. 56 strings across 24 components; the
  package dictionary grew to 176 keys.

## [1.12.6] - 2026-07-28

### Fixed
- **CRITICAL, panels**: the API class's global middleware (panel additions —
  layer activation, throttling) is now applied when the request matched
  laravel-api's generic route `api/{version}/{controller}/{action}` as well.
  That route carried only the base group, so — depending on the order in which
  routes were registered — panel screens and endpoints executed WITHOUT the
  panel layer (a multi-tenant host read from and wrote to the central schema
  instead of the tenant's). `RunActionMiddleware` now includes
  `methods['middleware']` in the pipeline; duplicates on specific routes are
  filtered out by inspecting the route stack.

## [1.12.5] - 2026-07-28

### Fixed
- Screen store: a `download_url` in a runMethod result now actually downloads
  the file (through a programmatic anchor) — the field was in the contract but
  never handled, so screen buttons like "Download…" (printable's translation
  file and the like) silently did nothing.

## [1.12.4] - 2026-07-28

### Fixed
- Screen store: the success banner (`lastMessage`) survived navigation to
  another screen — `load()` now clears it when the slug changes (reloading the
  same screen after a runMethod keeps the message).

## [1.12.3] - 2026-07-28

### Fixed
- i18n (BL-11, tail): AdminApp passes the panel locale into
  @dskripchenko/ui's `provideLocale()` — the primitives' built-in strings
  ("Select…", "Nothing found", the calendar and so on) are translated together
  with the interface. The ui-kit locale mechanism had existed since 1.1.x —
  admin simply never called it.

## [1.12.2] - 2026-07-28

### Fixed
- i18n: the remaining frontend strings are covered — the title and buttons of
  ResourceFormPage, the `createLabel` and record-count plurals of
  ResourceIndexPage, AuditTimeline (events, "System", relative time) and
  ResourceViewPage; the package dictionary holds 124 keys. An English walk
  through the panels is clean (what is left is the "Select…" placeholder in
  @dskripchenko/ui).

## [1.12.1] - 2026-07-28

### Fixed
- A re-release of 1.12.0 (the tag had been rewritten, and composer and the
  registry cache the reference): no changes relative to the final content.

## [1.12.0] - 2026-07-28

### Added
- i18n (BL-11, continuing 1.11.2): hard-coded frontend strings in components
  are translated through `tr()` (the key is the source string);
  `useI18nStore().tr()` plus a standalone `trSafe`. BootstrapBuilder mixes the
  locale's JSON translations into the bag (the package's
  `resources/lang/en.json`, ~95 strings, plus the host's
  `lang/{locale}.json`, where the host overrides the package). ~133 strings
  across 37 components.

## [1.11.2] - 2026-07-28

### Fixed
- i18n (BL-11): user-facing manifest strings are translated during
  serialization through JSON translations (`I18n\Localize`) — field
  label/help/placeholder/options, column, filter and action labels (plus
  confirm), infolist entries, screen and dashboard names and descriptions,
  widget titles, and a resource's label and group. The host no longer has to
  wrap strings in `__()`.
- The names of generated screens ("Create:" / "Edit:") and the "Create" button
  come from the lang bag (`admin::admin.*`) instead of being hard-coded.

## [1.11.1] - 2026-07-28

### Fixed
- Dashboard (BL-18): hidden (hidden-override) widgets can be brought back —
  the "Add widget" dialog gained a "Hidden widgets" section (restore); with an
  empty list it says "Nothing to add". Store: `restoreWidget()`.
- Removing a manifest widget that had already reached the draft performed a
  full remove — the render merge brought the widget back; a manifest widget is
  now always a hidden override (full removal applies to user-added widgets
  only).
- `ensureDraftReflectsRendered` rebuilt the draft from the visible widgets and
  silently lost hidden entries (hidden widgets "resurrected" after a resize or
  a config change).

## [1.11.0] - 2026-07-28

### Added
- Branding (BL-12): `brand.logo` is now an image everywhere — the sidebar
  renders an `<img>` (the URL used to be printed as text), and the
  Forgot/Reset pages take the brand from `bootstrap.brand`; LoginPage reads
  `useBrand()` as a fallback to its props. A new `brand.mark` key
  (`ADMIN_BRAND_MARK`) provides a short textual mark as a fallback when there
  is no image. CSS: the container plate is dropped from an auth logo that
  carries an `<img>`.

## [1.10.19] - 2026-07-24

### Added
- `asLink` cells in the table: the grid renders a real `<a>`, with row-level placeholders in the URL.

## [1.10.18] - 2026-07-24

### Added
- `transformRecord()` hook — the read-side counterpart of `fillModel()`.

## [1.10.17] - 2026-07-24

### Fixed
- The notification badge moved into the corner of its button and no longer covers the bell.

## [1.10.16] - 2026-07-24

### Fixed
- Dropped the bottom border of the sidebar header in the admin shell.

## [1.10.15] - 2026-07-23

### Fixed
- Two-factor `disable()` sends the password, so the button no longer answers 422 every time.

## [1.10.14] - 2026-07-23

### Fixed
- `config('admin.auth.login_throttle')` is wired into the routes instead of being ignored.

## [1.10.13] - 2026-07-23

### Added
- The admin API throttle is configuration-driven and defaults to 240 requests per minute.

## [1.10.12] - 2026-07-23

### Added
- A `data-testid` contract across the shell, which is what makes end-to-end selectors stable.

## [1.10.11] - 2026-07-23

### Fixed
- Autogeneration survives the create-form seeding race.

## [1.10.10] - 2026-07-23

### Added
- `Field\Generated` plus `GeneratedField.vue` (`generated-field`) — a string
  with cryptographically random generation (tokens and secrets):
  `crypto.getRandomValues` only, rejection sampling with no modulo bias;
  length/charset/autogenerate. Ported from printable's host implementation
  (BL-34/35).
- Lang bag: the `admin.search.*` and `admin.fields.generate` sections (ru/en).

### Changed
- `AdminNotification` is now `ShouldQueue` — the domain fan-out of
  notifications no longer blocks the request path.
- `Manifest::build()` is memoized per instance (locale|panel): bootstrap no
  longer builds the manifest twice per request (`version()` reuses the memo);
  a `flush()` was added.
- `Resource::$group` and the menu group are translated during serialization
  through `__()` (group i18n, idempotent for untranslated strings).
- The ⌘K palette: the input receives focus immediately on open (`autofocus`
  plus @dskripchenko/ui 1.1.3, whose focus trap prefers `[autofocus]`); the
  palette strings come from the lang bag.

## [1.10.9] - 2026-07-23

### Changed
- Switching the locale reloads the shell, which completes the panel translation work.

## [1.10.8] - 2026-07-23

### Changed
- `MenuNode` labels are translated per request rather than once at build time.

## [1.10.7] - 2026-07-23

### Added
- Branding taken from `config('admin.brand')` in the shell: logo, favicon and copyright line.

## [1.10.6] - 2026-07-23

### Added
- The dashboard remembers the selected period, exports to JSON, and shows an
  empty state that offers to add a widget.

## [1.10.5] - 2026-07-23

### Added
- Global ⌘K search across resources: `GET /system/search` and `GlobalSearch.vue`.

## [1.10.4] - 2026-07-23

### Added
- Audit `type_labels` and `resolveTypeLabel()`, so events read as words instead of raw types.

## [1.10.3] - 2026-07-23

### Fixed
- The profile page wires up the two-factor wizard that actually works.

## [1.10.2] - 2026-07-23

### Changed
- Version bump carrying the backlog train forward; no separate feature of its own.

## [1.10.0] - 2026-07-23

The printable backlog train (BL-1…36).

### Added
- A CSRF interceptor that refreshes a stale `X-CSRF-TOKEN`.
- A not-found screen for edit forms.
- A bulk toolbar whose actions are gated rather than silently inert.
- `TrashedFilter` injected into search automatically.
- Per-resource `importable()` and `exportable()`.
- `BadgeEntry` colours and labels.
- Inline checkboxes, and a `RecentListWidget` whose rows are clickable through `linkTo`.

### Fixed
- `manifest.refresh()` no longer nulls the manifest, which is what made forms appear to collapse.
- Shell and timeline alignment.
- The ⌘K palette focuses its input on open (`autofocus`, with @dskripchenko/ui 1.1.3
  preferring `[autofocus]` in its focus trap); palette strings come from the lang bag.

## [npm 1.9.3] - 2026-07-22

### Fixed
- SPA permission matching now mirrors backend `Role::hasPermission`
  (fnmatch): mid-pattern globs (`printable.*.view`) work in route guards
  and menu filtering — previously only trailing `.*` masks matched, so
  glob roles locked users out of allowed sections.

## [npm 1.9.2] - 2026-07-22

### Fixed
- DB-driven select options (model-backed `options()` serialized into the
  manifest) went stale within an SPA session: creating a group didn't add it
  to the "Parent" selects until a full page reload. The resource form store now
  invalidates the cached manifest after successful save/delete; the next
  page mount refetches it.

## [npm 1.9.1] - 2026-07-22

### Fixed
- Builtin registration no longer clobbers host components: `registerField`/
  `registerWidget` calls made before `createAdminApp()` keep priority
  (builtins register only absent types). Previously the built-in bundle
  silently overwrote host overrides (e.g. a host `repeater` or a rich
  `markdown` dashboard widget).

## [npm 1.9.0] - 2026-07-22

### Added — complex field components (roadmap backlog closed)
- `KeyValueField` (`key_value`) — object editor with key/value rows,
  addable/removable, `allowedKeys` datalist.
- `RepeaterField` (`repeater`) — list of sub-field groups with add/remove/
  reorder, `minItems`/`maxItems`/`defaultItem`; each item edits in a nested
  form state (`NestedFieldsGroup`).
- `BuilderField` (`builder`) — typed content blocks from `Builder::block()`
  definitions: add-from-catalog, remove, reorder, per-block nested sub-form.
- `RelationTableField` (`relation_table`) — read-only related-records table
  with resource-format columns and `formatCell` presets.

## [1.9.2] - 2026-07-22

### Added
- `admin:user --super` actually assigns the system Super Admin role
  (idempotent by `super-admin` slug, permissions `['*']`, `is_system`).
- Session hardening: `AdminAuth` re-validates a session-stored password hash
  on every request — changing a user's password elsewhere invalidates their
  other sessions (own session survives a profile password change;
  impersonation refreshes the hash on start/stop). Deactivated accounts
  (`is_active`/`enabled` = false) are cut on the next request, not only at
  login.

### Fixed
- `ValidationRulesExporter` silently dropped object rules (`Rule::unique()`
  et al.) — they never reached the validator. Objects now pass through to
  validation; the manifest keeps serializing string rules only.

## [npm 1.8.1] - 2026-07-22

### Fixed — F10 Dashboard polish (staging E2E findings)
- First-ever layout save no longer 422s: entering edit mode seeds the draft
  with the merged manifest layout, so `/dashboard/save` always receives the
  full widget list (empty `widgets` failed `required` validation).
- A "Reset" button was added to the edit toolbar — the store's
  `resetToDefault()` (POST /dashboard/reset) had no UI.
- Toolbar labels went through i18n (`admin.dashboard.*`): the "Add widget" and
  "Export" hardcodes were replaced; the ru/en lang files were extended with
  `reset_layout` / `reset_confirm`.

## [npm 1.8.0] - 2026-07-22

### Added — F10 Dashboard complete
- `TableWidget` — full resource-format table on dashboards (backend
  `TableWidget` columns via `TableColumn::toArray()`; cells rendered with the
  same `formatCell` presets as the resource list: date/money/boolean/…).
- `IframeWidget` — sandboxed embed (`{src, height, sandbox}` from backend
  `IframeWidget::data()`).
- The builtin widget bundle now covers every backend `Widget::widgetType()`
  string — `table` and `iframe` previously rendered the UnknownWidget
  placeholder. New types automatically appear in AddWidgetDialog.

## [1.9.0] - 2026-07-22

Stable cut of the 1.8.x series: Panels are production-proven on the pilot
project (printable — two independent surfaces, full E2E scenario run of both
panels on staging). No code changes on top of 1.8.9 — this release pins the
stable pairing of composer v1.9.0 + npm `@dskripchenko/laravel-admin` 1.7.0.

## [1.8.9] - 2026-07-22

### Fixed
- Panel user models implementing only the `hasAccess()` contract received an
  empty permissions list in the SPA (login payload / bootstrap) — frontend
  route guards redirected them to /forbidden while the backend authorized the
  same requests. The shared `Permission\UserPermissions` resolver now hands
  such models a `['*']` wildcard (authorization stays server-side); models
  with `getAllPermissions()` are unchanged.

## [1.8.8] - 2026-07-22

### Fixed
- Per-action middleware executed twice (route registration + a second
  Pipeline pass in `RunActionMiddleware`) — every login burned 2+ throttle
  hits, so 429 arrived on the 3rd attempt instead of the 6th.
- Auth throttle buckets are per-panel now (`auth-{panelId}`): failed logins
  into one panel no longer lock the other for the whole IP.
- `Field::default()` now prefills create forms (npm 1.6.3): manifest defaults
  are seeded into state+initial (no false isDirty; query-prefill wins) — a
  required select with a default no longer fails validation out of the box.
- A throttled login shows a human message instead of the raw axios error.

## [1.8.7] - 2026-07-21

### Added
- Form-mode field visibility: `FieldRenderer` hides fields with
  `visibility[mode]=false` — `Field::onCreate(false)/onUpdate(false)` now
  affects rendering, not just validation (enables the create-password /
  rotate-password split pattern).
- `unique` rules on update automatically ignore the current record (string
  rules and `Rule::unique` objects).

### Fixed
- `dbExceptionToValidation()` put field messages under `errors`, but the SPA
  reads `payload.messages` — DB-level violations (unique/not-null/FK) never
  highlighted the offending fields.

## [1.8.6] - 2026-07-21

### Fixed
- The builtin frontend bundle registered only dash-cased component keys while
  `Field::fieldType()` emits snake_case — `relation_select`,
  `morph_switcher`, `tree_select`, `date_range`, `color` all rendered the
  UnknownField placeholder. Snake_case keys are registered now (npm 1.6.2);
  dash variants remain as aliases.
- `RelationSelect::toArray()` auto-eager-loads options from the related model
  when the host didn't set them — the SPA select has no async search, so an
  option-less relation select was unusable.

## [1.8.5] - 2026-07-21

### Fixed
- `SessionGuard` fires `Login`/`Logout` itself; the auth controller
  dispatched the same events again (completeLogin, logout, password-reset
  auto-login) — listeners such as the audit log received every auth event
  twice.

## [1.8.4] - 2026-07-21

### Fixed
- Unnamed `ThrottleRequests` middleware share one per-IP counter: the global
  `:60,1` api throttle burned the `:5,1` login limit — a handful of ordinary
  API requests produced 429 on login. Auth endpoints now pass explicit
  throttle prefixes.

## [1.8.3] - 2026-07-21

### Fixed
- Panel-aware auth: `AuthController`/`SystemController`/
  `ImpersonationManager` resolved the user provider from
  `config('admin.auth.provider')` regardless of the current panel — logins
  into secondary panels always failed with invalid_credentials. Added
  `Panel::authProvider()/passwordBroker()/authModel()` +
  `Panels::current*()`; last_login columns are written only when the panel's
  user table has them.

## [1.8.2] - 2026-07-21

### Fixed
- `Input`: missing `@method $this type(string $type)` annotation (the HTML
  type override was documented in prose but invisible to static analysis).

## [1.8.1] - 2026-07-21

### Changed
- `AdminApiModule` is no longer `final`: host modules that stitch the admin
  API together with their own laravel-api versions now extend it and merge
  `parent::getApiVersionList()` — panel versions arrive automatically instead
  of being re-declared by hand.

## [1.8.0] - 2026-07-21

### Added — Panels

Multiple independent admin surfaces on one core (Filament-Panels parity):

- **`Panel` / `PanelRegistry`** — each panel is a full vertical: its own mount
  path (including `''` — the site root), auth guard (+provider/model/password
  broker, registered at runtime like the default one), laravel-api version
  (`/api/{panel}/{controller}/{action}`), shell middleware stack and plugin
  set. Top-level config keys form the implicit default `admin` panel —
  single-panel hosts change nothing.
- **Registry scoping** — resources, screens, settings, widgets, menu trees and
  permission groups registered from a panel's plugins are tagged with the
  panel id; manifests, menus, auto-fill and the permissions endpoint are built
  per panel. Cross-panel resource access via another panel's API returns 404.
- **`Panel\PanelApi`** — base Api class for extra panels: inherits the whole
  system surface (bootstrap/auth/profile/uploads/notifications/resources),
  compiles only its panel's resources and does not inherit the parent
  version's method merge. Panel `middleware.api` entries are additions to the
  shared base stack (which is panel-aware via `Panels::currentGuard()`).
- **Root mount** — a panel with `path: ''` registers a catch-all that skips
  configured `exclude_prefixes` (`api`, `admin`, host routes) via a negative
  lookahead, and panels register from the most specific prefix down.
- **`Panels::currentGuard()`** — all core guard reads (24 call sites) now
  resolve through the current panel; bootstrap payload carries `panel`,
  per-panel `baseUrl`/`apiUrl` (frontend already derives its router base from
  them — the same SPA bundle serves every panel).

### Fixed
- `RunActionMiddleware` read per-action middleware from a hardcoded
  `AdminApi` — now resolves the current request's Api version, so per-action
  guards apply to panel APIs as well.

### Dependencies
- `dskripchenko/laravel-api` ^5.1.1 (protected `getNormalizedMethods`).

## [1.7.2] - 2026-07-21

### Fixed

- `BootstrapBuilder` no longer computes `manifestVersion` for guests: the login
  page does not need the resource manifest, while building it executes host
  resource code (DB-driven field options) before authentication — with
  auth/tenancy-scoped data sources that crashed the shell (HTTP 500) for
  unauthenticated visitors. The bootstrap contract already types
  `manifestVersion` as `string | null`.

## [1.7.1] - 2026-07-20

### Fixed

- Frontend lint/type errors: drop unused `catch` bindings, split `v-if`/`v-for`
  on the loading skeleton into a `<template>` wrapper, and extract a typed
  `inlineRowId()` helper (removing a template type-cast that ESLint mis-read as
  a deprecated Vue filter).

## [1.7.0] - 2026-07-20

### Changed

- **The support matrix is widened:** PHP 8.2–8.5 (previously 8.5 only) and
  Laravel 11/12/13 (previously 12 only). The `dskripchenko/laravel-api`
  dependency was raised to `^5.0`. CI runs the whole matrix (with a carve-out
  for the EOL Laravel 11).

### Fixed

- `SchemaIntrospector::relationType()` reported `MorphTo`/`MorphToMany` as
  `BelongsTo`/`BelongsToMany` (the subclass was checked after the parent) —
  the order was fixed.
- The PHPDoc shape of `$col` in `FieldTypeInferrer::inferColumnCode()` was
  completed (`enum_values`).

## [1.6.0] - 2026-06-16

### Added

- **A tree view for hierarchical resources.** A resource with a
  self-referencing `parent()`/`children()` relation (or an explicit
  `hierarchyParentKey()`) compiles into a `GeneratedTreeScreen` instead of a
  list table. New endpoints: `{resource}.treeScreen` (GET) and
  `{resource}.tree` (POST, returning a collapsed tree with filters and `?q=`
  applied). Hooks: `treeNodeActions()` (a per-node toolbar),
  `treeAdditionalRowIds()` and `treeExtraLeaves()` (cross-resource leaves —
  templates under their own group, for instance) and `parentSlug()` (a back
  link to another resource's index). The frontend is `ResourceTreePage.vue`
  (search/expand/collapse/select/navigate). `make:section --tree` detects the
  hierarchy automatically and generates `hierarchyParentKey()`.
- **Embedded resource table** — the `Layout\ResourceTable` layout (type
  `admin.resource-table`) embeds a child resource's table into the parent's
  form by foreign key. Supports `hideColumns()`, `parentField()` and the
  create/delete/bulkDelete features. The frontend is
  `EmbeddedResourceTable.vue` (inline edit, quick add, per-row and bulk
  delete).
- **Per-row inline edit** — `Resource::editableForRow($row, $column)` gives
  precise control over whether a particular row's cell is editable;
  ResourceController returns an `_editable` map in the row data.
  `TableColumn::editable()` accepts `$as`
  (`text|number|select|date|textarea|switcher`) and `$options` for a select.
- **File and image fields** — `FileField.vue` (a drop zone with an image
  mode) and `ImageCropperField.vue` (a canvas cropper with an aspect lock). A
  new `uploads.serve` endpoint (GET) streams files from whitelisted disks
  (`config admin.uploads.servable_disks`) — previews for private disks without
  `storage:link`.
- **WysiwygField** — uploading and resizing images (with an aspect lock) and
  reordering them by drag and drop right inside the editor.
- **ResourceFormPage** — form fields are pre-filled from URL query parameters
  (`defaultsFromQuery`) when creating a record.
- **MenuRegistry::hideAuto($slug)** — excludes a resource or screen from the
  auto-filled sidebar (for resources embedded into a parent).

## [1.5.6] - 2026-05-25

### Fixed

- **AuditTimeline** — diff rows no longer show a struck-through `∅` as the
  "before" value on `created`/`restored` events or as the "after" value on
  `deleted`/`destroyed`: the meaningless column is hidden. The field-name and
  value columns are now aligned through a single `display: grid` with
  `display: contents` on the row — the layout is identical across the whole
  diff regardless of field-name length.
- **AuditTimeline** — the vertical timeline line no longer runs below the icon
  of the last event. It was redrawn as a per-item `::after` connector
  (`:not(:last-child)`) that inherits `padding-left` from the element — the
  2px offset from the icon's centre is gone.
- **TagsField** — the suggestion dropdown is no longer clipped by ancestors
  with `overflow`. The dropdown moved into `<Teleport to="body">` and its
  position is computed through `usePopover` (the same behaviour as
  `UidSelect`). The dropdown width is synchronized with the chip input, and
  the position is recalculated on scroll and resize.
- **AdminAuth** — the exclude middleware (public endpoints such as
  `auth/login`) is now read from the API version that actually handles the
  current request, through `ApiModule::getApi()` with a fallback to
  `AdminApi`. It used to be taken from a fixed `AdminApi`, so a host that
  stitched the admin API together with other versions (external-v1) inside one
  laravel-api module broke the detection of public routes.

### Changed

- **`Resource::infolist()` default** — `switch` fields (Switcher) now render
  automatically as an `IconEntry` with localized Yes/No
  (`admin.common.yes`/`admin.common.no`, the `check-circle-2`/`x-circle`
  icons) instead of a raw `TextEntry`. A view page without an override used to
  show boolean flags as "true"/"false"; the presentation now matches what an
  explicit IconEntry gives in a custom infolist. An override in a subclass
  still takes precedence.

## [1.4.0] - 2026-05-08

### Added

- **Custom Screens API** (`Admin::screen([...])`) — generic non-CRUD screens.
  - `Screen::compile()` returns `{state, layout, command_bar, permissions, etag}`.
  - Backend `ScreenCompiler` plus `ScreenController` (state GET, runMethod POST).
  - Frontend `useScreenStore` plus `ScreenPage.vue` (a double provide of
    FormState and Record — a screen works both as a form and as an infolist).
- **Hierarchical menu** (`Admin::menu()`) — a fluent API of arbitrary depth.
  - `MenuNode::make/resource/screen/dashboard`, `->children([...])`,
    `MenuRegistry::under(parent, [...])`.
  - The frontend `AdminSidebarNode` is recursive: indent for depths 0..2, and
    stripe mode beyond that (a left border with alpha fading by depth).
- **Widget polling** — `Widget::refresh(int $sec)` starts an auto-refetch on
  the dashboard (a single interval taken from the smallest refresh among the
  visible widgets).
- **Widget vertical resize** — `Widget::rowSpan(int 1..6)` plus a dual-axis
  resize handle on the dashboard (dragging along X sets the column span, along
  Y the row span).
- **A drag drop-indicator** on the dashboard — an accent outline on the target
  cell and opacity 0.45 on the source (with no sortablejs dependency).
- **An end-to-end full-flow smoke test** (`demo/e2e-full-flow.mjs`) — ten
  steps: login → menu → resources → dashboard edit → custom screen →
  notifications → profile → logout.

### Fixed

- **DashboardPage** — the slug is read from `route.meta` (the router builds
  /dashboard/{slug} as a static path without props); `manifest.load()` and
  `dashboardStore.openDashboard()` are called in `onMounted`.
- **`MenuNode::dashboard()`** — auto-detects a DashboardScreen →
  /dashboard/{slug}, custom screens → /screens/{slug}.
- **WidgetRenderer** — filters dashboard meta fields
  (`size`/`span`/`rowSpan`/`kind`/`refresh`/`permission`/`slug`) out of
  widgetProps. The backend's `Widget.size` is a grid column span while
  `UidGauge.size` is pixels: the two used to collide.
- **HeatmapWidget** — rewritten from UidHeatmap (a calendar) onto a CSS grid
  for the matrix rows×cols format (matching the backend HeatmapWidget).
- **ChartWidget** — reads `data.chartType` (backend) with a fallback to
  `type`.
- **RecentTableWidget** — normalizes the backend's `column={column,label}` into
  UidTable's `{key,label}`.
- **GaugeWidget** — accepts `thresholds` (backend) as an alias for UidGauge's
  `ranges`; `unit → suffix`; flex centring inside the cell.
- **StatWidget** — reads the backend's `stats[]` array (it used to expect a
  scalar `value` and displayed 0 against a populated database).
- **Bar/Donut empty state** — "No data for the period" instead of an empty
  SVG.
- **DashboardPage rendering** — a hidden override now removes the manifest
  widget correctly (the hidden item was not deleted from the `bySlug` map
  before the skip-continue).
- **Drag** — the pointerdown listener stores `dragInitiated` (`e.target` in
  dragstart is the cell rather than the handle, so `closest` was always null).
- **NotificationController** — guarded by `Schema::hasTable('notifications')`;
  if the default Laravel migration has not been run it returns an empty result
  instead of a 500.
- **SelectField** — `readonly` maps to `disabled` for UidSelect (visually
  consistent with TextField/NumberField).
- **WidgetConfigDialog UX** — required fields are marked with `*` plus a
  footer hint "Fill in the * fields" when saving is disabled.

### Changed

- `grid-auto-rows: 140px` on the dashboard grid (autoflow before).
- The default rowSpan by widget type: stat=1, chart/heatmap/markdown=2..3.
- Sister packs (starter/health/jobs/media/pulse/search/quill/tinymce) are
  unchanged — the auto-fill of the old flat menu is preserved and integration
  with the MenuNode/Screen API is optional.

## [1.3.0] - 2026-05-08

### Added

- Custom Screens (P21+P22) and the hierarchical menu (M1+M2) — the initial
  drop (see v1.4.0 for the consolidated changes).

## [1.2.4] - 2026-05-02

### Changed

- **`@dskripchenko/wysiwyg` 0.2.0** — the peer-dependency range was widened to
  `^0.2.0`. The default WYSIWYG field now offers markdown shortcuts (`# `,
  `- `, `1. `, `> `, ` ``` `), a slash-command popup (`/h1`, `/list`, …),
  tables (insert/addRow/addColumn/remove*), code syntax highlighting
  (js/ts/php/html/css/json) and an HTML→Markdown helper. The wysiwyg bundle
  grew from 7 KB to 12 KB gzipped; peer dependencies are unchanged.

## [1.2.3] - 2026-05-07

### Added

- **`@dskripchenko/wysiwyg` as the default WYSIWYG** — our own zero-dependency
  editor (~7 KB gzipped). It replaced the TextAreaField fallback in the
  `wysiwyg` field registry. `WysiwygField.vue` is a thin wrapper over
  `DskWysiwyg`. A host can override it through `registerField('wysiwyg', …)`
  (the Quill/Tinymce subpaths remain for compatibility).

## [1.2.2] - 2026-05-07

### Added

- **G1: full i18n migration** — `resources/lang/{ru,en}/admin.php` for the core, `BootstrapBuilder.loadTranslations()` flattening into `bootstrap.translations`, `loadTranslationsFrom` in AdminServiceProvider. Frontend `tt(key, fallback)` wrappers in `ResourceIndexPage`. A host publishes its overrides through `vendor:publish`.
- **G2: built-in QR encoder** — `lean-qr` (~3 KB, MIT, no peer dependency) renders the QR code directly in TwoFactorSetup. The `qr-code` slot remains for overrides.
- **G3: a drop indicator during reorder** — `dragOverRowIdx` and `dragOverSide` drive a horizontal line before or after the row. The source row gets a ghost style (opacity 0.4).
- **G4: backend tests** — four new tests for the `/{slug}/action` endpoint (success / 404 / 422 / second action). 783 in total (+4).

### Notes

- **G5**: the sister-pack repositories are not cloned locally — the host has to tag `v1.2.0` manually on each of the eight packages (starter/jobs/health/media/pulse/search/quill/tinymce). Core 1.2.x introduces no breaking changes for them.

## [1.2.1] - 2026-05-07

### Added

- **F1: reorder-row UI** — a drag-handle column for resources with
  `reorderable=true`, HTML5 drag and persistence through
  `POST /{slug}/reorder`.
- **F2: bootstrap translations** — `BootstrapBuilder` puts the lang bag from
  the `admin::*` namespace into the payload (key/translation pairs) and the
  frontend `useI18nStore` hydrates from it.
- **F4: a QR slot** in TwoFactorSetup — a host plugs in any QR generator
  through `<template #qr-code>`. Demo: `qrcode-svg`.
- **F5: a JSON exporter** — dependency-free, with a `lines` mode (NDJSON).
  `Export CSV/JSON/XLSX/PDF` entries in the more-menu.
- **F3: i18n migration scaffolding** — `t(key, fallback)` wrappers on
  DashboardPage with a graceful fallback. The remaining components come in the
  next sprint.

## [1.2.0] - 2026-05-07

### Added

**Frontend**:
- A dashboard widget edit mode (drag/resize/add/configure) with per-user
  layout persistence.
- WidgetConfigDialog: a per-type config editor
  (markdown/stat/gauge/chart/recent) that replaced `window.prompt`.
- A toast service: `useToast()` mounted globally, an `adminToast.*` helper;
  `window.alert`/`confirm` are being phased out.
- Drag-handle isolation in DashboardPage (dragging only by `[☰]`).
- The date-range filter is passed to widgets through
  `GET /dashboard/widgets?period=`.
- Inline-edit cells: double click → input → Enter
  (`POST /{slug}/inlineUpdate`).
- Soft-delete UI: per-row Restore/Force delete plus an automatic Trashed
  filter.
- A 2FA setup wizard (`TwoFactorSetup.vue`).
- An API token manager (`ApiTokensManager.vue`).
- An impersonation banner (auto-detect plus exit).
- Forgot/reset password pages.
- Basic i18n: `useI18nStore` plus a `t()` helper.
- TranslatableField — an input with per-locale tabs.

**Backend**:
- `Resource::meta().subject_type` — the model's morph class for
  AuditTimeline.
- Auto-injection of TrashedFilter into `meta()` under SoftDeletes.
- `ResourceController::action()` — a generic dispatcher for
  `POST /{slug}/action`.
- `DashboardController::widgets()` — `GET /dashboard/widgets?key=&period=`.
- `DashboardScreen::withPeriod()` / `periodDays()` — period propagation.
- `Manifest::build()` serializes dashboards from the ScreenRegistry.
- `Role::hasPermission()` through `fnmatch()` — middle-segment wildcards.

### Changed

- `final` was dropped from the built-in Widget classes (extends-friendly).
- `FieldRenderer` spreads `attributes` from the manifest onto the top level of
  the props.

### Demo

- `ContentDashboardScreen` (ten widgets following the reference design).
- A DemoSeeder with baseline roles (`super-admin` / `editor` / `viewer`).
- Quill through `defineAsyncComponent` — lazy loaded (~200 KB off the initial
  bundle).

## [Unreleased]

### Added
- Initial scaffold (composer/package skeleton, AdminServiceProvider, base config).
- Architecture document at `docs/ARCHITECTURE.md`.
- Sister-pack specifications at `docs/sister-packs/`.
