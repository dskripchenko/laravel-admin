---
title: API Reference
audience: developer
status: stable
locale: en
---

# API Reference

The admin SPA talks to the backend via JSON over `/api/admin/...`. All
responses follow the `{success, payload}` envelope from
`dskripchenko/laravel-api`. The prefix follows `config('laravel-api.prefix')`:
with `api/v1` the admin API moves to `/api/v1/admin/...`.

## Envelope

```json
{
  "success": true,
  "payload": { ... }
}
```

Error:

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

HTTP status codes: 200 / 304 / 401 / 403 / 404 / 422 / 429 / 500.

OpenAPI 3.0 spec is auto-generated and served at `/api/admin/doc`
(rendered by [@dskripchenko/openapi](https://github.com/dskripchenko/openapi), the page laravel-api serves on `/api/doc`) — see [OpenAPI spec](#openapi-spec).

## Endpoints

Base prefix: `/api/admin/`.

### system

| Method | Path | Returns |
|---|---|---|
| GET | `system/bootstrap` | Initial SPA payload (CSRF, locale, theme, brand, user, manifestVersion). Public. |
| GET | `system/manifest` | Full manifest. Auth-gated. ETag cached. |
| GET | `system/me` | Current admin user summary. |
| GET | `system/menu` | Sidebar tree (custom + auto). |
| GET | `system/search` | Global search (the ⌘K palette). |
| GET | `system/locales` | Available locales. Public. |
| POST | `system/setLocale` | Save user locale. Public. |
| GET | `system/permissions` | All registered permission groups. |
| GET | `system/plugins` | Loaded plugins. |
| GET | `system/status` | Status indicators for the top bar (not cached). |
| GET | `system/theme` | Current theme. Public. |
| POST | `system/setTheme` | Save user theme. Public. |

### auth

| Method | Path | |
|---|---|---|
| POST | `auth/login` | Email + password → session. With 2FA on, answers `success: false`, `errorKey: two_factor_required` and a `challenge_token` (valid 5 minutes) instead. |
| POST | `auth/twoFactorChallenge` | `challenge_token` + TOTP code. |
| POST | `auth/twoFactorRecovery` | Recovery code. |
| POST | `auth/logout` | |
| POST | `auth/forgotPassword` | |
| POST | `auth/resetPassword` | |
| POST | `auth/verifyEmail` | |
| POST | `auth/resendEmailVerification` | |
| POST | `auth/startImpersonation` | Admin impersonates another user; written to the audit log as `impersonation.started`. A target who cannot use the panel is refused (422 `target_cannot_sign_in`). |
| POST | `auth/stopImpersonation` | Back to the admin (`impersonation.stopped`); works even if the target has lost the panel meanwhile. |
| GET | `auth/previewRoles` | Roles the panel may be viewed as. |
| POST | `auth/startRolePreview` | View the panel as a role. |
| POST | `auth/stopRolePreview` | Back to one's own roles. |

### profile

| Method | Path | |
|---|---|---|
| GET | `profile/show` | |
| POST | `profile/update` | |
| POST | `profile/changePassword` | |
| GET | `profile/twoFactorStatus` | `enabled`, `confirmed_at`, `recovery_codes_remaining`. |
| POST | `profile/twoFactorEnable` | New `secret`, provisioning `qr_uri` and `recovery_codes`; pending until confirmed. |
| POST | `profile/twoFactorConfirm` | Verify the first code. |
| POST | `profile/twoFactorDisable` | |
| POST | `profile/twoFactorRegenerateCodes` | |
| GET | `profile/tokensList` | (Sanctum) |
| POST | `profile/tokenCreate` | |
| POST | `profile/tokenRevoke` | |

### dashboard

| Method | Path | |
|---|---|---|
| GET | `dashboard/get?key={slug}` | User-saved layout (or null). |
| POST | `dashboard/save` | Save user layout. |
| POST | `dashboard/savePeriod` | Save the user's period filter without touching the layout. |
| POST | `dashboard/reset` | Delete user override (revert to manifest). |
| GET | `dashboard/widgets?key={slug}&period={p}` | Re-fetch widget data (used for polling and period change). |

### resources (per-Resource, dynamic)

For each registered Resource, prefix is `{slug}/`:

| Method | Path | |
|---|---|---|
| GET | `{slug}/meta` | Resource meta (fields, columns, filters, actions, screens). |
| POST | `{slug}/search` | Filtered, sorted, paginated list. Body: `{filters, q, order: [{column, direction}], page, per_page, ids?, group_by?}`. |
| POST | `{slug}/summary` | Aggregations for list (sum/avg/count). |
| GET | `{slug}/read?id={id}` | Single record. |
| POST | `{slug}/create` | |
| POST | `{slug}/update` | |
| POST | `{slug}/inlineUpdate` | Single field patch. |
| POST | `{slug}/delete` | |
| POST | `{slug}/restore` | Only for resources with `SoftDeletes`. |
| POST | `{slug}/forceDelete` | Only for resources with `SoftDeletes`. |
| POST | `{slug}/replicate` | Only when `replicable()`. |
| POST | `{slug}/reorder` | Only when `reorderable()`. |
| POST | `{slug}/board` | Only with `kanban()`. The kanban columns with a page of cards each. Body: the list's `{filters, q}`, plus `column` and `offset` for the next page of one column, `limit`. |
| POST | `{slug}/boardMove` | Only with a kanban that is not `readonly()`. Body: `{id, value, lane?, position?}` plus the list's `{filters, q}` (for `position`, the card's index in the target column). Requires `update`. |
| POST | `{slug}/calendar` | Only with `calendar()`. The events whose interval meets `{from, to}` (`Y-m-d`, inclusive), with the list's `{filters, q}`. |
| POST | `{slug}/calendarMove` | Only with a calendar that is not `readonly()`. Body: `{id, start, end?}` (`Y-m-d` or `Y-m-d H:i`). Requires `update`. |
| GET/POST | `{slug}/export?format=csv` | `format`: `csv` (default), `xlsx`, `pdf` — whichever exporters are installed; `columns[]` narrows the columns. |
| POST | `{slug}/action` | Generic action dispatcher. Body: `{key, ids[], payload}`. |
| GET | `{slug}/listScreen` | Compiled `GeneratedListScreen` snapshot. |
| GET | `{slug}/treeScreen` | Only for hierarchical resources. |
| POST | `{slug}/tree` | Tree nodes (hierarchical resources). |
| GET | `{slug}/createScreen` | |
| GET | `{slug}/editScreen?id={id}` | |
| GET | `{slug}/viewScreen?id={id}` | |
| POST | `{slug}/listener` | Reactive form parts (`Layout::listener`); only when the form has any. |

An action the resource does not support is not registered and answers 404.

Saved-views: `{slug}_views/{list,create,update,delete}` — registered only for resources whose `savedViews()` returns `true`.

### screens (per-Screen, dynamic)

For each registered Custom Screen, prefix is `{slug}/`:

| Method | Path | |
|---|---|---|
| GET | `{slug}/state` | `Screen::compile()` payload. |
| POST | `{slug}/runMethod` | Body: `{method, payload, parameters?}`. |
| POST | `{slug}/listener` | Reactive form parts. |

### settings (per-SettingsResource, dynamic)

Prefix `settings_{slug}/`:

| Method | Path | |
|---|---|---|
| GET | `settings_{slug}/meta` | |
| GET | `settings_{slug}/read` | |
| POST | `settings_{slug}/update` | |

The panel draws a group as a form at `/settings/{slug}` (the `SettingsPage`
component, replaceable through `createAdminApp({ pages: { settings } })`):
the fields come from `meta`, the values from `read`, "Save" posts them to
`update`, and the validation errors of a `422` land on the fields. A person
with `.view` but not `.update` sees the fields disabled and no "Save".

### audit

| Method | Path | |
|---|---|---|
| GET | `audit/list` | All audit log entries (filters: `subject_type`, `subject_id`, `actor_type`, `actor_id`, `event`, `from`, `to`). |
| GET | `audit/timeline?subject_type=&subject_id=` | Per-record timeline. |

### notifications

| Method | Path | |
|---|---|---|
| GET | `notifications/list?type=all|unread|read` | |
| GET | `notifications/unread` | For bell-badge polling. |
| POST | `notifications/markAsRead` | |
| POST | `notifications/markAllAsRead` | |
| POST | `notifications/destroy` | |

### launcher

| Method | Path | |
|---|---|---|
| GET | `launcher/state` | The app launcher's shortcuts in the person's panel and the ones they can add. |
| POST | `launcher/layout` | Saves the person's layout, `{pinned: [keys]}`. |
| POST | `launcher/reset` | Back to the defaults. |

See [App launcher](concepts/launcher.md#6-http-api).

### import

| Method | Path | |
|---|---|---|
| POST | `import/upload` | Stage CSV/XLSX in the user's own folder of `admin.imports.disk`. Every import step needs `importable()` on the resource and `{permission}.create`. |
| POST | `import/preview` | Headers + sample + auto-mapping. |
| POST | `import/start` | Run import: columns map onto the create form's fields only, rows go through validation and `fillModel()`. |
| GET | `import/status?id={id}` | Progress of the import process — to its owner or a holder of `{permission}.create`. |

### uploads

| Method | Path | |
|---|---|---|
| POST | `uploads/upload` | Generic file upload. |
| POST | `uploads/image` | Image-specific (used by Wysiwyg). |
| GET | `uploads/serve?disk=&path=` | Serve a stored file from `admin.uploads.servable_disks`: a disk listed by name serves `admin.uploads.directory` only, a keyed disk the folders it lists (`'*'` — all). |

### delayed (long-running tasks)

| Method | Path | |
|---|---|---|
| POST | `delayed/run` | Start a queued process. Allowlisted handlers only. |
| GET | `delayed/status?uuid={u}` | Poll progress — for the user who started it, holders of the handler's allowlisted permissions or of `admin.delayed.status_permission`. |

## Caching

- **Manifest** — ETag = the manifest `version` (sha256 of the package
  version and the payload, which is built per locale and panel, so it also
  changes with permissions). Use `If-None-Match` to get 304.
- **Bootstrap** — not cached (per-request CSRF).
- **Other endpoints** — no HTTP cache (auth-gated, fast queries).

## Rate limiting

Default `240/min` on all admin endpoints (`config('admin.api.throttle')`,
`'240,1'`), additional throttles on auth:

- `auth/login`, `auth/twoFactorChallenge`, `auth/twoFactorRecovery` — 5/min
  (`config('admin.auth.login_throttle')`, `'5,1'`)
- `auth/forgotPassword` — 3/5min
- `auth/resendEmailVerification` — 3/min

## OpenAPI spec

```
GET /api/admin/doc                    # API reference (interactive)
GET /api/admin/doc/specs/admin.json   # JSON spec the page reads
GET /api/doc/admin                    # JSON spec through laravel-api
```

Only a user signed in to the panel and holding `admin.api_docs.permission`
(`admin.systems.api-docs` by default) may read them, and in `production` they
are off unless `admin.api_docs.enabled` (env `ADMIN_API_DOCS_ENABLED`) says
otherwise. Anyone else gets a 404, and laravel-api's `/api/doc` index hides
the panel versions from them; the host's own versions are not affected.
laravel-api's doc routes carry no session by default — add `'web'` to
`laravel-api.doc_middleware` to read a panel's spec there. The specs are
cached on the default disk under `admin.api_docs.cache_path`
(`admin/openapi`), not in public storage.

The page is on by default; `config('admin.openapi.ui')` (env
`ADMIN_OPENAPI_UI`) set to anything but `reference` (or `scalar`, the value
before 1.56) leaves the route out, and laravel-api's own `/api/doc` stays. It
carries the panel's name, locale and CSP nonce; the script comes from
`admin.openapi.script` (env `ADMIN_OPENAPI_SCRIPT`), else from
`laravel-api.documentation.script` — a self-hosted copy is published by
`php artisan api:doc-assets`. Try-it, the proxy, stored credentials and the
sample languages follow `laravel-api.documentation`. Every version goes to the
page with DocLink's slug, so `DocLink::url()` anchors open their operation.

Resource operations are documented per resource. `create` and `update` list
the resource's own fields — built from `fields()` and `validationRules()`, with
types, formats, required, enums from options, and bounds — and `search`,
`export`, `action`, `reorder`, `inlineUpdate` and a settings group's `update`
document the parts that depend on the resource (filters, sortable and
exportable columns, action keys, editable columns, settings values). A
controller that serves many routes can do the same: declare
`@input [method]` and type-hint `Dskripchenko\LaravelApi\Services\OpenApi\OperationContext`
in that method — it is told the controller key and action of the route being
described.

`php artisan api:lint --strict` checks the markup, including actions that
validate input without declaring any (`input.undeclared`).

## See also

- [Architecture](architecture.md) — manifest + envelope shape
- [Frontend extension](frontend-extension.md) — adding custom endpoints
