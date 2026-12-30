<?php

declare(strict_types=1);

return [

    /*
    |--------------------------------------------------------------------------
    | The URL and the domain
    |--------------------------------------------------------------------------
    */

    // The SPA shell lives under `path`, /admin/* for instance.
    'path' => env('ADMIN_PATH', 'admin'),
    'domain' => env('ADMIN_DOMAIN'),
    // The API lives SEPARATELY from the SPA, at /api/admin/*; it does not nest under path.
    // laravel-api serves it at /{laravel-api.prefix}/admin/*, and that is the
    // default here too (null). Set it only when a proxy rewrites the path
    // the browser sees; to move the API itself, change laravel-api.prefix.
    'api_path' => env('ADMIN_API_PATH'),

    'api' => [
        // The admin API's global per-user rate limit: 'requests,minutes'.
        'throttle' => env('ADMIN_API_THROTTLE', '240,1'),
    ],

    /*
    |--------------------------------------------------------------------------
    | Auth — multi-guard
    |--------------------------------------------------------------------------
    | strategy: 'dedicated' — an 'admin' guard of our own plus the AdminUser
    |                        model
    |           'shared'    — we reuse the host project's existing guard
    */

    'auth' => [
        'strategy' => env('ADMIN_AUTH_STRATEGY', 'dedicated'),

        'guard' => env('ADMIN_GUARD', 'admin'),
        'provider' => env('ADMIN_PROVIDER', 'admin_users'),
        'model' => Dskripchenko\LaravelAdmin\Models\AdminUser::class,
        'table' => 'admin_users',
        'password_broker' => 'admin_users',

        'login_throttle' => env('ADMIN_LOGIN_THROTTLE', '5,1'),

        'two_factor' => [
            // false hides two-factor setup in the profile and refuses to
            // enable it. Users who enrolled earlier still pass the challenge
            // at login and may still switch it off.
            'enabled' => true,
            // The role slugs whose holders must enable 2FA before they can use
            // the panel; '*' means everyone. Until they do, every request
            // other than the profile, the session and the shell answers 403
            // `two_factor_setup_required`, and the SPA opens the profile.
            'enforce_for' => [],
            'recovery_codes' => 8,
            'window' => 1,
        ],

        'impersonation' => [
            'enabled' => true,
            'permission' => 'admin.impersonate',
            'block_higher_powered' => true,
        ],

        // Viewing the panel as a role: the menu, screens and checks answer as
        // if the chosen role were the user's only one, until they come back.
        // `permission` is checked against the user's own roles; `*` — Super Admin.
        'role_preview' => [
            'enabled' => true,
            'permission' => '*',
        ],

        'api_tokens' => [
            'enabled' => true,
            // The lifetime in days of a token created without `expires_in_days`
            // (the profile page sends none); null — such tokens never expire.
            'default_expiry' => null,
        ],
    ],

    /*
    |--------------------------------------------------------------------------
    | Middleware
    |--------------------------------------------------------------------------
    */

    'middleware' => [
        'shell' => [
            'web',
            Dskripchenko\LaravelAdmin\Http\Middleware\AdminLocale::class,
            Dskripchenko\LaravelAdmin\Http\Middleware\AdminCspNonce::class,
        ],
        'api' => [
            // The stack of the PANELS — `admin` and admin.panels.* — run per
            // request by RunVersionMiddleware. A version a host module adds
            // next to the panels does not get it: it keeps the middleware its
            // own BaseApi class declares.
            //
            // The admin API is session-based rather than stateless, so it
            // uses the `web` middleware group for StartSession,
            // EncryptCookies and CSRF. Headless bearer tokens through Sanctum
            // are optional and come later.
            'web',
            // The locale comes first, so that every refusal below — the
            // session, the account, 2FA, demo mode — speaks the panel's
            // language rather than the application's default.
            Dskripchenko\LaravelAdmin\Http\Middleware\AdminLocale::class,
            Dskripchenko\LaravelAdmin\Http\Middleware\CaptureApiRequest::class,
            Dskripchenko\LaravelAdmin\Http\Middleware\AdminAuth::class,
            Dskripchenko\LaravelAdmin\Http\Middleware\RunActionMiddleware::class,
        ],
    ],

    /*
    |--------------------------------------------------------------------------
    | The SPA bootstrap strategy
    |--------------------------------------------------------------------------
    */

    'bootstrap' => [
        'strategy' => env('ADMIN_BOOTSTRAP_STRATEGY', 'inline'),
    ],

    /*
    |--------------------------------------------------------------------------
    | Branding and the UI
    |--------------------------------------------------------------------------
    */

    'brand' => [
        'name' => env('ADMIN_BRAND_NAME', 'Admin'),
        // The logo image's URL, used by the sidebar and the login, forgot and reset pages.
        'logo' => env('ADMIN_BRAND_LOGO'),
        // A short textual mark of one or two characters, used when there is no logo.
        'mark' => env('ADMIN_BRAND_MARK'),
        'favicon' => env('ADMIN_BRAND_FAVICON'),
        // The copyright line in the panel's footer; null leaves the footer empty.
        'copyright' => env('ADMIN_BRAND_COPYRIGHT'),
        'footer' => null,
    ],

    /*
    | The installation banner: a short announcement above the panel.
    |
    | It is drawn by the shell rather than by the application, and that is
    | deliberate. An announcement of this kind is a property of the
    | INSTALLATION, not of a screen: "this is a demo stand", "the data is
    | wiped", "a migration is under way". It must be visible even when the SPA
    | has failed to come up — those are exactly the moments when a person most
    | needs to understand where they have landed.
    |
    | When `text` is empty there is no banner at all and no markup is printed.
    |
    | `countdown_to` is the moment in time (ISO-8601) the countdown runs to. The
    | value is dynamic, so it cannot be put into the config directly: a cached
    | config would freeze it forever. The host application sets it in the middle
    | of a request — through a middleware, for instance.
    */
    'notice' => [
        'text' => env('ADMIN_NOTICE'),
        'href' => env('ADMIN_NOTICE_HREF'),
        'countdown_to' => null,
        // The caption next to the countdown: "until the reset", "until it ends" and the like.
        'countdown_label' => env('ADMIN_NOTICE_COUNTDOWN_LABEL'),
    ],

    /*
    | Demo mode: for a public demonstration stand. Off by default.
    |
    | `accounts` puts "Sign in as …" buttons on the login page; a click logs in
    | through the ordinary login endpoint. Their passwords are sent to every
    | visitor of the login page, so list demo accounts only — never a real one.
    |
    | `readonly` refuses the operations that would let one visitor lock out or
    | spoil the stand for the next: a 403 with errorKey `demo_readonly`, which
    | the SPA shows as a toast. What is refused:
    |   - `blocked`: API actions as `controller.action` patterns (`*` matches
    |     anything), e.g. 'profile.changePassword', 'settings_*.update';
    |   - `protected_models`: writes to the resources of these models — null
    |     means the panel's user model and Role; `protected_actions` lists
    |     which resource actions count as writes;
    |   - uploaded files over `max_upload_kb` (0 switches the limit off).
    |
    | An announcement such as "the data resets every hour" goes into `notice`.
    */
    'demo' => [
        'enabled' => (bool) env('ADMIN_DEMO', false),
        // [['label' => 'Administrator', 'email' => 'admin@demo.test', 'password' => 'demo', 'description' => 'Full access']]
        'accounts' => [],
        'readonly' => (bool) env('ADMIN_DEMO_READONLY', true),
        'blocked' => [
            'profile.update',
            'profile.changePassword',
            'profile.twoFactorEnable',
            'profile.twoFactorConfirm',
            'profile.twoFactorDisable',
            'profile.twoFactorRegenerateCodes',
            'profile.tokenCreate',
            'profile.tokenRevoke',
            'auth.startImpersonation',
            'import.*',
            'settings_*.update',
        ],
        'protected_models' => null,
        'protected_actions' => [
            'create', 'update', 'inlineUpdate', 'replicate', 'reorder',
            'delete', 'restore', 'forceDelete', 'action',
        ],
        'max_upload_kb' => 2048,
    ],

    'ui' => [
        'default_theme' => 'light',
        // null — follow config('app.locale'). The browser's Accept-Language and
        // the user's own choice still come first; see LocaleResolver.
        'default_locale' => env('ADMIN_LOCALE'),
        'available_locales' => ['ru', 'en'],
    ],

    /*
    |--------------------------------------------------------------------------
    | Navigation
    |--------------------------------------------------------------------------
    | The sidebar, the favourites, the recent pages and the breadcrumbs.
    |   poll_interval    — seconds between the polls of the menu's counters
    |                      (MenuNode::badge(fn …)) and of the bell's unread
    |                      count; also on a return to the browser tab. 0 — off.
    |   groups_expanded  — the menu groups start unfolded (MenuNode::collapsed()
    |                      wins; the user's own folding is remembered).
    |   sum_badges       — a folded group shows its children's counters summed
    |                      (MenuNode::sumBadges() wins).
    |   favorites_limit, recent_limit — the star's and the recent list's sizes.
    |   breadcrumbs      — 'full': every menu level; 'compact': the area, the
    |                      screen, the tab and the record, without the groups.
    */
    'navigation' => [
        'poll_interval' => (int) env('ADMIN_MENU_POLL_INTERVAL', 60),
        'groups_expanded' => false,
        'sum_badges' => false,
        'favorites_limit' => 7,
        'recent_limit' => 10,
        'breadcrumbs' => 'full',
    ],

    /*
    |--------------------------------------------------------------------------
    | OpenAPI reference
    |--------------------------------------------------------------------------
    | The panel's API reference on {api}/admin/doc — @dskripchenko/openapi's
    | page, the one laravel-api serves on /api/doc. `ui`: 'reference' serves it,
    | null/'none' leaves the route out. `script` overrides laravel-api's
    | `documentation.script` (e.g. a self-hosted copy from
    | `php artisan api:doc-assets`). The page's other settings — try-it, proxy,
    | stored credentials, sample languages — come from laravel-api.documentation.
    */
    'openapi' => [
        'ui' => env('ADMIN_OPENAPI_UI', 'reference'),
        'script' => env('ADMIN_OPENAPI_SCRIPT'),
        // 'en' / 'ru' / 'auto'; the panel's locale when null.
        'locale' => null,
        // 'light' / 'dark' / 'system'; laravel-api.documentation.theme when null.
        'theme' => null,
    ],

    // Who may read the panels' API documentation: the reference page above,
    // its spec files, and a panel's version on laravel-api's /{prefix}/doc.
    // `enabled`: null — on everywhere but production; true / false. The
    // reader must be signed in to the panel and hold `permission` (null or ''
    // — signed in is enough). laravel-api's doc routes see the session only
    // when laravel-api.doc_middleware includes one (e.g. ['web']).
    'api_docs' => [
        'enabled' => env('ADMIN_API_DOCS_ENABLED'),
        'permission' => env('ADMIN_API_DOCS_PERMISSION', 'admin.systems.api-docs'),
        // Where the specs are cached on the default disk, outside public storage.
        'cache_path' => 'admin/openapi',
    ],

    // Async actions (delayed/run, delayed/status). The status of a process
    // goes to the user who started it, to holders of the permissions its
    // handler was allowlisted with, and to holders of `status_permission`.
    'delayed' => [
        'status_permission' => null,
        // How long the starter of a process is remembered, in seconds.
        'owner_ttl' => 86400,
    ],

    /*
    |--------------------------------------------------------------------------
    | Audit
    |--------------------------------------------------------------------------
    */

    'audit' => [
        'enabled' => true,
        'log_auth_events' => true,
        // Attributes whose changes are stripped from the diff snapshot.
        // Default: credentials/secrets + bookkeeping timestamps that fire on
        // every save and would clutter the timeline ("Changed: updated_at
        // 12:00:01 → 12:00:02"). Hosts can override this list via env or
        // per-model by overriding getAuditExcluded(): array.
        'excluded_attributes' => [
            // Secrets / tokens.
            'password', 'remember_token', 'two_factor_secret', 'two_factor_recovery_codes',
            // Auto-managed timestamps.
            'created_at', 'updated_at', 'deleted_at',
            // Auth bookkeeping written by login / impersonation flows.
            'last_login_at', 'last_seen_at', 'current_team_id',
        ],
        // When an update event survives `excluded_attributes` with nothing
        // left to record, skip writing the audit row entirely instead of
        // leaving an empty "Changed" entry in the timeline.
        'skip_empty_updates' => true,
        'user_agent_max_length' => 1024,
        'url_max_length' => 2048,
        // Query parameters masked in the audited URL: they carry credentials
        // (OAuth codes and tokens, signed links' signatures) that the audit
        // log must not keep.
        'redacted_query' => Dskripchenko\LaravelAdmin\Audit\AuditLog::DEFAULT_REDACTED_QUERY,
        // Human-readable labels for actor_type and subject_type: FQCN → label.
        // An FQCN means nothing to an operator, so the host writes
        // "Administrator" and the like here. A class outside the map falls back
        // to the reverse morph-map alias, and then to class_basename.
        //   App\Models\ClientUser::class => 'Client user',
        'type_labels' => [],
    ],

    /*
    |--------------------------------------------------------------------------
    | Roles resource (system-roles)
    |--------------------------------------------------------------------------
    */

    'roles' => [
        // The slug prefixes of the roles that are NOT shown and NOT editable
        // in the service list of system roles — neither in the list nor
        // through a direct edit URL. Useful so that roles of another domain
        // (the client-side `client-*` ones, say) do not mix with the admin
        // roles. Nothing is hidden by default. Read by the RoleResource of
        // dskripchenko/laravel-admin-starter.
        'hidden_slug_prefixes' => [],
    ],

    /*
    |--------------------------------------------------------------------------
    | Pagination and uploads (the defaults)
    |--------------------------------------------------------------------------
    */

    'pagination' => [
        'default_per_page' => 25,
        'max_per_page' => 100,
        'notifications_per_page' => 20,
    ],

    'uploads' => [
        'disk' => env('ADMIN_UPLOADS_DISK', 'local'),
        'directory' => 'uploads',
        'max_kilobytes' => 51200,
        'max_kilobytes_image' => 10240,
        // What /api/admin/uploads/serve may stream — it solves previewing
        // files on private disks, where there is no storage:link. A disk
        // listed by name serves only the panel's upload folder (`directory`
        // above); a disk given as a key names its folders, and '*' opens the
        // whole disk:
        //     'servable_disks' => ['local', 'recordings' => ['calls'], 'media' => '*'],
        // Paths with `..`, `.`, backslashes or a leading slash are refused.
        'servable_disks' => [env('ADMIN_UPLOADS_DISK', 'local'), 'public'],
    ],

    // The import wizard (import/*). The file goes to `disk`, into a folder of
    // the uploading user's own under `directory`; preview and start read only
    // from there. A request cannot name another disk.
    'imports' => [
        'disk' => env('ADMIN_IMPORTS_DISK', 'local'),
        'directory' => 'imports',
    ],

    /*
    |--------------------------------------------------------------------------
    | WYSIWYG engines
    |--------------------------------------------------------------------------
    |
    | Wysiwyg::make(...)->driver('tinymce') runs a self-hosted TinyMCE: the
    | admin does not bundle it (TinyMCE 7 is GPL-2.0-or-later), so the host
    | serves its own copy — tinymce.min.js with skins, icons, models, themes
    | and plugins beside it — and names the script here (or per field, in
    | ->driver('tinymce', ['script' => …])). Example:
    | '/js/platform/tinymce/tinymce/tinymce.min.js'.
    */
    'wysiwyg' => [
        'tinymce' => [
            'script' => env('ADMIN_TINYMCE_SCRIPT'),
        ],
    ],

    /*
    |--------------------------------------------------------------------------
    | Export
    |--------------------------------------------------------------------------
    */

    'exports' => [
        // The PDF export needs dskripchenko/php-pdf; Cyrillic needs
        // dskripchenko/php-pdf-fonts-liberation next to it.
        'pdf' => [
            'options' => [
                // font_size — the base size in points; local_files — whether
                // <img src> may name a file of the server.
                'php-pdf' => ['font_size' => 12.0, 'local_files' => false],
            ],
        ],
        'csv' => [
            'delimiter' => ';',
            'enclosure' => '"',
            'bom' => true,
        ],
    ],

    /*
    |--------------------------------------------------------------------------
    | The manifest cache
    |--------------------------------------------------------------------------
    */

    'manifest' => [
        'etag' => true,
    ],

    /*
    |--------------------------------------------------------------------------
    | SPA frontend assets
    |--------------------------------------------------------------------------
    |
    | Leave everything empty to use the prebuilt admin application the package
    | ships: `php artisan admin:install` / `admin:publish` copies it to
    | public/vendor/admin and the shell loads it — no Node, no build step.
    |
    | To build the admin with your own Vite (custom fields, widgets, pages —
    | `php artisan admin:install --custom-build` sets this up), point the shell
    | at your build in one of two ways:
    |
    | 1. A Vite manifest:
    |     'vite_manifest' => public_path('build/manifest.json'),
    |     'vite_entry'    => 'resources/js/admin.js',
    |     'vite_base_url' => '/build/',
    |
    | 2. Explicit URL lists (applied after the manifest's files):
    |     'css' => ['/build/admin.css'],
    |     'js'  => ['/build/admin.js'],
    */

    'assets' => [
        'css' => [],
        'js' => [],
        'vite_manifest' => null,
        'vite_entry' => null,
        'vite_base_url' => '/build/',
    ],

    /*
    |--------------------------------------------------------------------------
    | Plugins
    |--------------------------------------------------------------------------
    */

    /*
    |--------------------------------------------------------------------------
    | Panels (v1.8) — the additional panels
    |--------------------------------------------------------------------------
    | Every panel is an independent surface: its own mount path ('' meaning
    | the site's root), its own guard and provider, its own laravel-api version
    | (/api/{id}/...), its own middleware stacks and its own set of plugins. The
    | top-level keys of this config form the implicit default panel `admin`.
    |
    | 'panels' => [
    |     'client' => [
    |         'path' => '',                       // the mount prefix ('' = the root)
    |         'exclude_prefixes' => ['api', 'admin'], // do not swallow other paths
    |         'auth' => [
    |             'strategy' => 'dedicated',
    |             'guard' => 'client',
    |             'provider' => 'client_users',
    |             'model' => App\Models\ClientUser::class,
    |             'table' => 'client_users',
    |             'password_broker' => 'client_users',
    |         ],
    |         'api' => App\Admin\ClientApi::class, // extends Panel\PanelApi
    |         'middleware' => [
    |             'shell' => ['web', AdminLocale::class, AdminCspNonce::class],
    |             // api — ADDITIONS to the shared base stack
    |             // admin.middleware.api (which is panel-aware: the guard is
    |             // resolved from the request's panel)
    |             'api' => [SomePanelMiddleware::class],
    |         ],
    |         'plugins' => [App\Admin\ClientPanelPlugin::class],
    |     ],
    | ],
    */
    'panels' => [],

    'plugins' => [
        // \Dskripchenko\LaravelAdminStarter\AdminStarterPlugin::class,
        // \Dskripchenko\LaravelAdminMedia\AdminMediaPlugin::class,
    ],

];
