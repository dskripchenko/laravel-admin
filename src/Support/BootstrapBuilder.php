<?php

declare(strict_types=1);

namespace Dskripchenko\LaravelAdmin\Support;

use Dskripchenko\LaravelAdmin\Admin;
use Dskripchenko\LaravelAdmin\Theme\LocaleResolver;
use Dskripchenko\LaravelAdmin\Theme\ThemeManager;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;
use Illuminate\Notifications\DatabaseNotification;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Schema;

/**
 * Assembles the SPA's bootstrap payload.
 *
 * One source of truth for both strategies:
 *   - inline, the default, where ShellController injects the payload through a
 *     `<script>` with a CSP nonce.
 *   - xhr, where the SPA fetches /api/admin/system/bootstrap.
 *
 * The payload holds: csrf, baseUrl, apiUrl, the current locale,
 * availableLocales, the current theme, availableThemes, brand, user (or null),
 * permissions[], manifestVersion, plugins[], unread_notifications_count,
 * config — the manifest etag and the bootstrap strategy — and the login
 * page's externalLogins.
 */
final class BootstrapBuilder
{
    public function __construct(
        private readonly Manifest $manifest,
        private readonly Admin $admin,
        private readonly ThemeManager $theme,
        private readonly LocaleResolver $locales,
    ) {}

    /**
     * @return array<string, mixed>
     */
    public function build(?Request $request = null): array
    {
        $request ??= request();

        $panel = \Dskripchenko\LaravelAdmin\Panel\Panels::current();
        // The shell's inline bootstrap does not pass AdminAuth.
        \Dskripchenko\LaravelAdmin\Auth\EndedSessions::clearIfEnded($request, $panel->guard);
        $locale = $this->locales->resolve($request);
        $user = $this->serializeUser();

        $payload = [
            'csrf' => csrf_token(),
            'panel' => $panel->id,
            'baseUrl' => url($panel->path),
            'apiUrl' => url($panel->apiPath),
            'locale' => $locale,
            'availableLocales' => $this->locales->available(),
            'theme' => $this->theme->current($request),
            'availableThemes' => $this->theme->available(),
            'brand' => \Dskripchenko\LaravelAdmin\I18n\Localize::brand(),
            'user' => $user,
            'permissions' => $this->userPermissions(),
            // No manifest is computed for a guest: the login page does not
            // need it, and building it runs the host's resource code — the
            // options queries against data that may be unavailable, or in the
            // wrong context, before authentication.
            'manifestVersion' => $user === null ? null : $this->manifest->version($locale, $panel->id),
            'plugins' => $this->admin->getPlugins(),
            'unread_notifications_count' => $this->unreadNotificationsCount(),
            'translations' => $this->loadTranslations($locale),
            'config' => [
                'manifest' => ['etag' => (bool) config('admin.manifest.etag', true)],
                'bootstrap' => ['strategy' => (string) config('admin.bootstrap.strategy', 'inline')],
                'twoFactor' => ['enabled' => \Dskripchenko\LaravelAdmin\Auth\TwoFactor\TwoFactorPolicy::enabled()],
                'navigation' => [
                    'pollInterval' => max(0, (int) config('admin.navigation.poll_interval', 60)),
                    'groupsExpanded' => (bool) config('admin.navigation.groups_expanded', false),
                    'sumBadges' => (bool) config('admin.navigation.sum_badges', false),
                    'favoritesLimit' => max(1, (int) config('admin.navigation.favorites_limit', 7)),
                    'breadcrumbs' => config('admin.navigation.breadcrumbs', 'full') === 'compact' ? 'compact' : 'full',
                ],
            ],
            // Demo mode (admin.demo): the login page's demo accounts and the
            // read-only flag; null when it is off.
            'demo' => \Dskripchenko\LaravelAdmin\Demo\DemoMode::bootstrap(),
            // The login page's external ways in ("Sign in with SSO"). Sent to a
            // signed-in user as well: a logout leaves the SPA on the login page
            // without a new bootstrap, and the buttons must be there.
            'externalLogins' => app(\Dskripchenko\LaravelAdmin\Auth\ExternalLoginRegistry::class)->for($request, $panel->id),
            // A message for the login page (Auth\LoginNotice), taken once.
            'loginNotice' => $user === null ? \Dskripchenko\LaravelAdmin\Auth\LoginNotice::take() : null,
        ];

        // What the plugins' frontend scripts read (ProvidesFrontend); the key is
        // absent when no plugin has anything to say, so the payload of a panel
        // without such plugins stays as it was.
        $extensions = app(\Dskripchenko\LaravelAdmin\Plugin\FrontendExtensions::class)->config($panel->id, $request);
        if ($extensions !== []) {
            $payload['extensions'] = $extensions;
        }

        // The app launcher's shortcuts, so that its button does not blink in
        // after the page loads; absent when the person sees none.
        $launcher = app(\Dskripchenko\LaravelAdmin\Launcher\AppLauncher::class)->payload($this->adminUser(), $panel->id);
        if ($launcher !== null) {
            $payload['launcher'] = $launcher;
        }

        return $payload;
    }

    /**
     * The SPA's lang bag: a flat `{key: translation}` object from the admin
     * namespace, which the frontend's useI18nStore reaches through
     * `t('admin.dashboard.add_widget')`.
     *
     * It loads `resources/lang/{locale}/admin.php` — the `admin` namespace is
     * registered by `loadTranslationsFrom` in AdminServiceProvider — and
     * flattens the nested arrays into dot notation. A host can publish an
     * override with `php artisan vendor:publish --tag=admin-lang`.
     *
     * @return array<string, string>
     */
    private function loadTranslations(string $locale): array
    {
        $namespaces = (array) config('admin.translations.namespaces', ['admin']);
        $result = [];

        foreach ($namespaces as $ns) {
            if (! is_string($ns) || $ns === '') {
                continue;
            }
            // trans('admin::*') gives either an array of keys or the
            // fallback, so we use Lang::get('admin::admin.dashboard.title') and
            // the like.
            try {
                $bag = trans($ns.'::admin', [], $locale);
            } catch (\Throwable) {
                continue;
            }
            if (! is_array($bag)) {
                continue;
            }
            foreach (\Illuminate\Support\Arr::dot($bag) as $key => $value) {
                if (is_string($value)) {
                    // The namespace prefix plus 'admin.' gives keys like
                    // 'admin.dashboard.title', which is what the frontend's
                    // t() calls use.
                    $result["{$ns}.{$key}"] = $value;
                }
            }
        }

        // The host's JSON translations (lang/{locale}.json), keyed by the
        // source string. The frontend's tr() translates the components'
        // hard-coded strings through them; for the development locale there is
        // usually no such file, and the bag does not grow.
        try {
            $json = (array) app('translator')->getLoader()->load($locale, '*', '*');
            foreach ($json as $key => $value) {
                if (is_string($key) && is_string($value)) {
                    $result[$key] = $value;
                }
            }
        } catch (\Throwable) {
            // No JSON file for this locale, which is normal.
        }

        return $result;
    }

    /**
     * @return array<string, mixed>|null
     */
    private function serializeUser(): ?array
    {
        $user = $this->adminUser();
        if (! $user instanceof Model) {
            return null;
        }
        $impersonator = app(\Dskripchenko\LaravelAdmin\Impersonation\ImpersonationManager::class)->describeImpersonator();
        $preview = app(\Dskripchenko\LaravelAdmin\Permission\RolePreview::class);

        return [
            'id' => $user->getKey(),
            'name' => (string) ($user->getAttribute('name') ?? ''),
            'email' => (string) ($user->getAttribute('email') ?? ''),
            'avatar' => $user->getAttribute('avatar'),
            'locale' => $user->getAttribute('locale'),
            'theme' => $user->getAttribute('theme'),
            'twoFactorEnabled' => method_exists($user, 'hasTwoFactorEnabled')
                ? $user->hasTwoFactorEnabled()
                : false,
            // admin.auth.two_factor.enforce_for: the SPA keeps such a user on
            // the profile until 2FA is on.
            'twoFactorRequired' => \Dskripchenko\LaravelAdmin\Auth\TwoFactor\TwoFactorPolicy::requiredFor($user),
            // The shell's banners: whose session this is, and the role the panel is viewed as.
            'impersonator' => $impersonator,
            'rolePreview' => $preview->describe($user),
            'canPreviewRoles' => $preview->allowedFor($user) && $impersonator === null,
        ];
    }

    /**
     * @return list<string>
     */
    private function userPermissions(): array
    {
        $user = $this->adminUser();
        if (! $user instanceof Model) {
            return [];
        }

        return \Dskripchenko\LaravelAdmin\Permission\UserPermissions::resolve($user);
    }

    private function unreadNotificationsCount(): int
    {
        if (! Schema::hasTable('notifications')) {
            return 0;
        }

        $user = $this->adminUser();
        if (! $user instanceof Model) {
            return 0;
        }

        return DatabaseNotification::query()
            ->where('notifiable_type', $user->getMorphClass())
            ->where('notifiable_id', $user->getKey())
            ->whereNull('read_at')
            ->count();
    }

    /**
     * The logged-in user of the panel's guard, or null when there is none or
     * they may not enter the panel — in the shared strategy a plain site user
     * is a guest to the admin, see PanelAccess.
     */
    private function adminUser(): ?Model
    {
        $guard = \Dskripchenko\LaravelAdmin\Panel\Panels::currentGuard();
        $user = Auth::guard($guard)->user();
        if (! $user instanceof Model || ! \Dskripchenko\LaravelAdmin\Auth\PanelAccess::allows($user)) {
            return null;
        }

        return $user;
    }
}
