<?php

declare(strict_types=1);

namespace Dskripchenko\LaravelAdmin\Http\Schemas;

/**
 * The templates of the system, auth and profile controllers.
 */
trait AdminApiSystemSchemas
{
    /**
     * @return array<string, array<string, string>>
     */
    public static function provideSystemSchemas(): array
    {
        return [

            /* ------------------------------------------------------------------
             * The endpoints whose @response named a template nobody declared.
             *
             * Found by `api:lint` from laravel-api 5.7.0: the docblocks named
             * 33 templates that did not exist, so the published spec carried
             * `$ref`s into nothing — valid OpenAPI that no generated client can
             * follow. The shapes below are read off the controllers, not
             * guessed: each mirrors what the action actually returns.
             * ------------------------------------------------------------------ */

            'LocaleUpdatedResponse' => [
                'success' => 'boolean!',
                'payload' => '@LocaleUpdatedPayload',
            ],
            'LocaleUpdatedPayload' => [
                'locale' => 'string! The locale now in force; also set as a cookie',
            ],

            'ThemeStateResponse' => [
                'success' => 'boolean!',
                'payload' => '@ThemeStatePayload',
            ],
            'ThemeStatePayload' => [
                'current' => 'string!',
                'default' => 'string!',
                'available' => 'array! The theme names this installation offers',
            ],

            'ThemeUpdatedResponse' => [
                'success' => 'boolean!',
                'payload' => '@ThemeUpdatedPayload',
            ],
            'ThemeUpdatedPayload' => [
                'theme' => 'string! The theme now in force; also set as a cookie',
            ],

            'StatusResponse' => [
                'success' => 'boolean!',
                'payload' => '@StatusPayload',
            ],
            'StatusPayload' => [
                'indicators' => '@StatusIndicatorState[] Empty while every indicator reports ok',
            ],
            'StatusIndicatorState' => [
                'key' => 'string! A stable identifier, admin.health and the like',
                'status' => 'string! ok|warning|error|unknown',
                'label' => 'string! A word or two, drawn beside the dot',
                'detail' => 'string The tooltip',
                'url' => 'string Where a click leads, when there is somewhere to go',
            ],

            'SettingsReadResponse' => [
                'success' => 'boolean!',
                'payload' => '@SettingsReadPayload',
            ],
            'SettingsReadPayload' => [
                'values' => 'object! Key to value, as stored',
            ],

            'SettingsUpdatedResponse' => [
                'success' => 'boolean!',
                'payload' => '@SettingsUpdatedPayload',
            ],
            'SettingsUpdatedPayload' => [
                'values' => 'object! Re-read after the write, not echoed back',
                'message' => 'string!',
            ],

            'AuditTimelineResponse' => [
                'success' => 'boolean!',
                'payload' => '@AuditTimelinePayload',
            ],
            'AuditTimelinePayload' => [
                'data' => 'array! Entries grouped into a timeline by AuditTimelineProjector',
            ],

            'DelayedProcessRunResponse' => [
                'success' => 'boolean!',
                'payload' => '@DelayedProcessRunPayload',
            ],
            'DelayedProcessRunPayload' => [
                'uuid' => 'string(uuid)! The handle to ask about later',
                'status' => 'string! new|running|done|failed|cancelled|expired',
            ],

            'DelayedProcessStatusResponse' => [
                'success' => 'boolean!',
                'payload' => '@DelayedProcessStatus',
            ],

            'UploadResponse' => [
                'success' => 'boolean!',
                'payload' => '@UploadPayload',
            ],
            'UploadPayload' => [
                'disk' => 'string The disk it landed on; null when nothing was sent',
                'path' => 'string',
                'url' => 'string',
                'name' => 'string The original file name',
                'size' => 'integer!',
                'mime' => 'string',
            ],

            'ImportStartResponse' => [
                'success' => 'boolean!',
                'payload' => '@ImportProcessPayload',
            ],
            'ImportStatusResponse' => [
                'success' => 'boolean!',
                'payload' => '@ImportProcessPayload',
            ],
            'ImportProcessPayload' => [
                'process' => '@ImportProcess',
            ],
            'ImportProcess' => [
                'id' => 'integer! Passed to import/status as `id`',
                'resource_slug' => 'string!',
                'status' => 'string! pending, running, completed or failed',
                'processed_count' => 'integer!',
                'created_count' => 'integer!',
                'updated_count' => 'integer!',
                'error_count' => 'integer!',
                'errors' => 'array {row, error}; row 0 is an error of the whole import', // object[]
                'started_at' => 'string(date-time)',
                'completed_at' => 'string(date-time)',
            ],

            'NotificationListResponse' => [
                'success' => 'boolean!',
                'payload' => '@NotificationListPayload',
            ],
            'NotificationListPayload' => [
                'data' => '@AdminNotification[]',
                'meta' => '@PaginationMeta',
            ],

            'NotificationUnreadResponse' => [
                'success' => 'boolean!',
                'payload' => '@NotificationUnreadPayload',
            ],
            'NotificationUnreadPayload' => [
                'count' => 'integer!',
                'data' => '@AdminNotification[] The most recent unread ones',
            ],

            'NotificationMarkResponse' => [
                'success' => 'boolean!',
                'payload' => '@NotificationMarkPayload',
            ],
            'NotificationMarkPayload' => [
                'id' => 'string(uuid)!',
                'unread_count' => 'integer! Recounted after the write',
            ],

            'NotificationMarkAllResponse' => [
                'success' => 'boolean!',
                'payload' => '@NotificationMarkAllPayload',
            ],
            'NotificationMarkAllPayload' => [
                'updated' => 'integer! How many were still unread',
                'unread_count' => 'integer!',
            ],

            'SavedViewListResponse' => [
                'success' => 'boolean!',
                'payload' => '@SavedViewListPayload',
            ],
            'SavedViewListPayload' => [
                'data' => '@SavedViewListItem[]',
            ],
            'SavedViewListItem' => [
                'id' => 'integer!',
                'name' => 'string!',
                'state' => 'object! The filters, sorting and columns the view restores',
                'is_default' => 'boolean!',
                'owned' => 'boolean! False for a view shared with everyone',
            ],

            'DashboardLayoutResponse' => [
                'success' => 'boolean!',
                'payload' => '@DashboardLayoutPayload',
            ],
            'DashboardLayoutPayload' => [
                'layout' => 'array The per-user arrangement; null when never customised',
                'period' => 'string 7d|30d|90d|all',
            ],

            'DashboardLayoutSavedResponse' => [
                'success' => 'boolean!',
                'payload' => '@DashboardLayoutSavedPayload',
            ],
            'DashboardLayoutSavedPayload' => [
                'id' => 'integer!',
                'widgets' => '@WidgetLayoutItem[]',
            ],

            'MenuCountersResponse' => [
                'success' => 'boolean!',
                'payload' => '@MenuCountersPayload',
            ],
            'MenuCountersPayload' => [
                'badges' => 'object! The computed badges by the menu node\'s key: {badge, tone}',
            ],
            'MenuTabsResponse' => [
                'success' => 'boolean!',
                'payload' => '@MenuTabsPayload',
            ],
            'MenuTabsPayload' => [
                'items' => '@MenuTabItem[]!',
            ],
            'MenuTabItem' => [
                'key' => 'string!',
                'label' => 'string! The tab\'s label',
                'screen' => 'string! The screen\'s menu label',
                'path' => 'string[]! The menu path down to the tab',
                'url' => 'string! The screen\'s address with the tab in its query',
                'keywords' => 'string[] The tab keys, for the search',
            ],
            'NavigationStateResponse' => [
                'success' => 'boolean!',
                'payload' => '@NavigationStatePayload',
            ],
            'NavigationStatePayload' => [
                'favorites' => '@NavigationLink[]! In the user\'s order; only the pages the user may open now',
                'recent' => '@NavigationLink[]! Newest first; only the pages the user may open now',
                'groups' => 'object! The menu groups the user folded (false) or unfolded (true), by key',
                'favoritesLimit' => 'integer!',
            ],
            'NavigationLink' => [
                'url' => 'string! The page\'s path inside the panel, with its query',
                'label' => 'string!',
                'subtitle' => 'string',
                'icon' => 'string',
                'kind' => 'string screen|record|page — for a recent entry',
            ],
            'LauncherStateResponse' => [
                'success' => 'boolean!',
                'payload' => '@LauncherStatePayload',
            ],
            'LauncherStatePayload' => [
                'pinned' => '@LauncherApp[]! The shortcuts in the person\'s panel, the required ones first',
                'available' => '@LauncherApp[]! The ones they may add',
            ],
            'LauncherApp' => [
                'key' => 'string!',
                'label' => 'string!',
                'icon' => 'string The name in the panel\'s icon registry',
                'href' => 'string! An http(s) address or a path on this host',
                'target' => 'string! same|blank',
                'group' => 'string',
                'mode' => 'string! required|default|optional',
                'order' => 'integer!',
                'badge' => 'string The address that answers { success, payload: { count } }; without it there is no counter',
                'source' => 'string! registry|custom',
            ],
            'RevealResponse' => [
                'success' => 'boolean!',
                'payload' => '@RevealPayload',
            ],
            'RevealPayload' => [
                'value' => 'string The open value; null when the record has none',
            ],

            'GlobalSearchResponse' => [
                'success' => 'boolean!',
                'payload' => '@GlobalSearchPayload',
            ],
            'GlobalSearchPayload' => [
                'query' => 'string! The query as received',
                'groups' => '@GlobalSearchGroup[]!',
            ],
            'GlobalSearchGroup' => [
                'slug' => 'string! The resource, or `provider.{key}` for a host\'s SearchProvider',
                'label' => 'string!',
                'icon' => 'string',
                'items' => '@GlobalSearchItem[]!',
                'hasMore' => 'boolean!',
                'moreUrl' => 'string The full list; null for a provider',
                'recognized' => 'boolean! The provider recognized the query — the group goes on top',
                'priority' => 'integer!',
            ],
            'GlobalSearchItem' => [
                'id' => 'string! The primary key; a number for integer keys',
                'title' => 'string!',
                'subtitle' => 'string',
                'url' => 'string!',
            ],

            'DashboardLayoutResetResponse' => [
                'success' => 'boolean!',
                'payload' => '@DashboardLayoutResetPayload',
            ],
            'DashboardLayoutResetPayload' => [
                'key' => 'string! The dashboard whose layout went back to the default',
            ],

            'DashboardWidgetsResponse' => [
                'success' => 'boolean!',
                'payload' => '@DashboardWidgetsPayload',
            ],
            'DashboardWidgetsPayload' => [
                'widgets' => '@WidgetInstance[]',
                'period' => 'string!',
            ],

            /* ------------------------------------------------------------------
             * system.*
             * ------------------------------------------------------------------ */

            'BootstrapResponse' => [
                'success' => 'boolean!',
                'payload' => '@BootstrapPayload',
            ],
            'BootstrapPayload' => [
                'csrf' => 'string!',
                'baseUrl' => 'string!',
                'apiUrl' => 'string!',
                'locale' => 'string!',
                'availableLocales' => 'array!',                       // string[]
                'theme' => 'string!',
                'brand' => '@BrandConfig',
                'user' => '@AdminUserSummary',
                'permissions' => 'array!',                        // string[]
                'manifestVersion' => 'string',
                'pluginVersions' => 'object!',                       // id => version
                'config' => 'object!',
                'demo' => '@DemoConfig',
            ],
            // Demo mode (admin.demo); null when it is off.
            'DemoConfig' => [
                'readonly' => 'boolean!',
                'accounts' => 'array!',                           // {label, email, password, description}[]
            ],
            'BrandConfig' => [
                'name' => 'string!',
                'logo' => 'string',
                'favicon' => 'string',
            ],

            'ManifestResponse' => [
                'success' => 'boolean!',
                'payload' => '@ManifestPayload',
            ],
            'ManifestPayload' => [
                'version' => 'string!',
                'locale' => 'string!',
                'resources' => 'array!',                            // ResourceManifest[] — описано в schemas.md
                'screens' => 'array!',
                'settings' => 'array!',
                'dashboards' => 'array!',
                'plugins' => '@PluginManifest[]',
                'permissions' => '@PermissionGroup[]',
            ],

            'AdminUserSummaryResponse' => [
                'success' => 'boolean!',
                'payload' => '@AdminUserSummary',
            ],

            'MenuResponse' => [
                'success' => 'boolean!',
                'payload' => '@MenuPayload',
            ],
            'MenuPayload' => [
                'items' => '@MenuItem[]',
                'groups' => 'object The menu groups the user folded (false) or unfolded (true), by key',
                'create' => '@QuickCreateItem[] The top bar\'s «+ Create» menu',
            ],
            'QuickCreateItem' => [
                'key' => 'string!',
                'label' => 'string!',
                'url' => 'string!',
                'icon' => 'string',
            ],

            'LocalesResponse' => [
                'success' => 'boolean!',
                'payload' => '@LocalesPayload',
            ],
            'LocalesPayload' => [
                'available' => 'array!',                              // string[]
                'current' => 'string!',
                'fallback' => 'string!',
            ],

            'PermissionsResponse' => [
                'success' => 'boolean!',
                'payload' => '@PermissionsPayload',
            ],
            'PermissionsPayload' => [
                'groups' => '@PermissionGroup[]',
            ],

            'PluginsResponse' => [
                'success' => 'boolean!',
                'payload' => '@PluginsPayload',
            ],
            'PluginsPayload' => [
                'plugins' => '@PluginManifest[]',
            ],

            'NotificationsListResponse' => [
                'success' => 'boolean!',
                'payload' => '@NotificationsListPayload',
            ],
            'NotificationsListPayload' => [
                'data' => '@AdminNotification[]',
                'meta' => '@PaginationMeta',
                'unread_count' => 'integer!',
            ],
            'AdminNotification' => [
                'id' => 'string(uuid)!',
                'type' => 'string!',
                'data' => '@AdminNotificationData',
                'read_at' => 'string(date-time)',
                'created_at' => 'string(date-time)!',
            ],
            'AdminNotificationData' => [
                'title' => 'string!',
                'message' => 'string!',
                'icon' => 'string',
                'color' => 'string',                            // info|success|warning|danger
                'action_url' => 'string',
                'action_label' => 'string',
            ],
            'NotificationItemResponse' => [
                'success' => 'boolean!',
                'payload' => '@AdminNotification',
            ],

            'AuditListResponse' => [
                'success' => 'boolean!',
                'payload' => '@AuditListPayload',
            ],
            'AuditListPayload' => [
                'data' => '@AuditLogEntry[]',
                'meta' => '@PaginationMeta',
            ],

            /* ------------------------------------------------------------------
             * auth.*
             * ------------------------------------------------------------------ */

            'LoginResponse' => [
                'success' => 'boolean!',
                'payload' => '@LoginPayload',
            ],
            'LoginPayload' => [
                'user' => '@AdminUserSummary',
                'redirect_url' => 'string!',
            ],

            'TwoFactorRequiredResponse' => [
                'success' => 'boolean!',                              // false
                'payload' => '@TwoFactorRequiredPayload',
            ],
            'TwoFactorRequiredPayload' => [
                'errorKey' => 'string!',                       // 'two_factor_required'
                'message' => 'string!',
                'challenge_token' => 'string!',
            ],

            'InvalidCredentialsResponse' => [
                'success' => 'boolean!',
                'payload' => '@SimpleErrorPayload',                   // errorKey=invalid_credentials
            ],
            'AccountInactiveResponse' => [
                'success' => 'boolean!',
                'payload' => '@SimpleErrorPayload',                   // errorKey=account_inactive
            ],
            'InvalidTwoFactorResponse' => [
                'success' => 'boolean!',
                'payload' => '@SimpleErrorPayload',                   // errorKey=invalid_two_factor_code | challenge_expired
            ],
            'InvalidRecoveryCodeResponse' => [
                'success' => 'boolean!',
                'payload' => '@SimpleErrorPayload',
            ],

            'RecoveryLoginResponse' => [
                'success' => 'boolean!',
                'payload' => '@RecoveryLoginPayload',
            ],
            'RecoveryLoginPayload' => [
                'user' => '@AdminUserSummary',
                'redirect_url' => 'string!',
                'recovery_codes_remaining' => 'integer!',
            ],

            'ImpersonationResponse' => [
                'success' => 'boolean!',
                'payload' => '@ImpersonationPayload',
            ],
            'ImpersonationPayload' => [
                'user' => '@AdminUserSummary',
                'impersonator' => '@ImpersonatorRef',
                'redirect_url' => 'string!',
            ],

            'NoActiveImpersonationResponse' => [
                'success' => 'boolean!',
                'payload' => '@SimpleErrorPayload',                   // errorKey=no_active_impersonation
            ],

            'RolePreviewOptionsResponse' => [
                'success' => 'boolean!',
                'payload' => '@RolePreviewOptionsPayload',
            ],
            'RolePreviewOptionsPayload' => [
                'roles' => 'array!',                                  // RoleRef[]
                'current' => '@RoleRef',                              // null when no role is previewed
            ],
            'RolePreviewResponse' => [
                'success' => 'boolean!',
                'payload' => '@RolePreviewPayload',
            ],
            'RolePreviewPayload' => [
                'rolePreview' => '@RoleRef',                          // null after stopRolePreview
                'redirect_url' => 'string!',
            ],
            'NoActiveRolePreviewResponse' => [
                'success' => 'boolean!',
                'payload' => '@SimpleErrorPayload',                   // errorKey=no_active_role_preview
            ],

            /* ------------------------------------------------------------------
             * profile.*
             * ------------------------------------------------------------------ */

            'ProfileResponse' => [
                'success' => 'boolean!',
                'payload' => '@ProfilePayload',
            ],
            'ProfilePayload' => [
                'user' => '@AdminUserSummary',
                'available_locales' => 'array!',                      // string[]
                'available_themes' => 'array!',                      // string[]
                'two_factor' => '@ProfileTwoFactor',
                'api_tokens_enabled' => 'boolean!',
            ],
            'ProfileTwoFactor' => [
                'enabled' => 'boolean!',
                'confirmed_at' => 'string(date-time)',
                'recovery_codes_remaining' => 'integer!',
            ],

            'ProfileUpdateResponse' => [
                'success' => 'boolean!',
                'payload' => '@ProfileUpdatePayload',
            ],
            'ProfileUpdatePayload' => [
                'user' => '@AdminUserSummary',
            ],

            'TwoFactorStatusResponse' => [
                'success' => 'boolean!',
                'payload' => '@TwoFactorStatusPayload',
            ],
            'TwoFactorStatusPayload' => [
                'enabled' => 'boolean!',
                'confirmed_at' => 'string(date-time)',
                'qr_code_svg' => 'string',
                'secret' => 'string',
                'qr_uri' => 'string',
                'recovery_codes' => 'array',                         // string[]
                'recovery_codes_remaining' => 'integer',
                'available' => 'boolean',                            // admin.auth.two_factor.enabled
                'required' => 'boolean',                             // admin.auth.two_factor.enforce_for
            ],

            'TwoFactorSetupResponse' => [
                'success' => 'boolean!',
                'payload' => '@TwoFactorSetupPayload',
            ],
            'TwoFactorSetupPayload' => [
                'qr_code_svg' => 'string',                            // null если QR-encoder не подключён
                'secret' => 'string!',
                'qr_uri' => 'string!',
                'recovery_codes' => 'array!',                         // string[8]
            ],

            'TwoFactorConfirmedResponse' => [
                'success' => 'boolean!',
                'payload' => '@TwoFactorConfirmedPayload',
            ],
            'TwoFactorConfirmedPayload' => [
                'enabled' => 'boolean!',
                'confirmed_at' => 'string(date-time)!',
            ],

            'RecoveryCodesResponse' => [
                'success' => 'boolean!',
                'payload' => '@RecoveryCodesPayload',
            ],
            'RecoveryCodesPayload' => [
                'recovery_codes' => 'array!',                         // string[]
            ],

            'ApiTokenListResponse' => [
                'success' => 'boolean!',
                'payload' => '@ApiTokenListPayload',
            ],
            'ApiTokenListPayload' => [
                'data' => '@ApiToken[]',
            ],
            'ApiToken' => [
                'id' => 'integer!',
                'name' => 'string!',
                'abilities' => 'array!',                           // string[]
                'last_used_at' => 'string(date-time)',
                'created_at' => 'string(date-time)!',
                'expires_at' => 'string(date-time)',
            ],

            'ApiTokenCreatedResponse' => [
                'success' => 'boolean!',
                'payload' => '@ApiTokenCreatedPayload',
            ],
            'ApiTokenCreatedPayload' => [
                'token' => '@ApiToken',
                'plain_text_token' => 'string!',                      // показывается ОДИН раз
            ],
        ];
    }
}
