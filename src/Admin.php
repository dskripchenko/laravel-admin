<?php

declare(strict_types=1);

namespace Dskripchenko\LaravelAdmin;

use Dskripchenko\LaravelAdmin\Menu\MenuRegistry;
use Dskripchenko\LaravelAdmin\Permission\ItemPermission;
use Dskripchenko\LaravelAdmin\Permission\PermissionRegistry;
use Dskripchenko\LaravelAdmin\Resource\Resource as ResourceBase;
use Dskripchenko\LaravelAdmin\Resource\ResourceRegistry;
use Dskripchenko\LaravelAdmin\Screen\Screen;
use Dskripchenko\LaravelAdmin\Screen\ScreenRegistry;
use Illuminate\Contracts\Foundation\Application;

/**
 * The manager — the entry point of every public API of the package.
 *
 * It is reached through the Admin:: facade or app(Admin::class).
 *
 * For example:
 *   Admin::resources([UserResource::class]);
 *   Admin::screen('dashboard', DashboardScreen::class);
 *   Admin::permissions([...]);
 *   Admin::menu([...]);
 *   Admin::plugin(MyPlugin::class);
 *   Admin::widgets([...]);
 *   Admin::healthChecks([...]);
 */
final class Admin
{
    /** @var array<string, class-string[]> panel id => widget classes */
    private array $widgets = [];

    /**
     * The status indicators of the top bar, per panel.
     *
     * @var array<string, class-string[]>
     */
    private array $statusIndicators = [];

    /** @var class-string[] */
    private array $plugins = [];

    /** @var array<string, list<Support\SearchProvider>> panel id => the palette's own searches */
    private array $searchProviders = [];

    /**
     * The panel the registration methods write into. PluginRegistry sets it
     * before booting each panel's plugins; for a single-panel host it is always
     * 'admin'.
     */
    private string $registrationPanel = 'admin';

    public function __construct(
        private readonly Application $app,
        private readonly ScreenRegistry $screens,
        private readonly ResourceRegistry $resourceRegistry,
        private readonly PermissionRegistry $permissions,
    ) {}

    /**
     * Registers groups of permissions.
     *
     * @param  ItemPermission|list<ItemPermission>  $items
     */
    public function permissions(ItemPermission|array $items): self
    {
        if ($items instanceof ItemPermission) {
            $this->permissions->add($items, $this->registrationPanel);
        } else {
            $this->permissions->addMany($items, $this->registrationPanel);
        }

        return $this;
    }

    /**
     * Sets the panel context of the registration. Every registration call
     * that follows — resources, screen, menu, widgets, permissions — is tagged
     * with this panel.
     */
    public function setRegistrationPanel(string $panel): self
    {
        $this->registrationPanel = $panel;
        $this->app->make(MenuRegistry::class)->setActivePanel($panel);

        return $this;
    }

    public function registrationPanel(): string
    {
        return $this->registrationPanel;
    }

    public function getPermissionRegistry(): PermissionRegistry
    {
        return $this->permissions;
    }

    /**
     * Registers a screen class, or an array of them.
     *
     * @param  class-string<Screen>|list<class-string<Screen>>  $class
     */
    public function screen(string|array $class): self
    {
        if (is_array($class)) {
            $this->screens->addMany($class, $this->registrationPanel);
        } else {
            $this->screens->add($class, $this->registrationPanel);
        }

        return $this;
    }

    /**
     * @return array<string, class-string<Screen>>
     */
    public function getScreens(): array
    {
        return $this->screens->all();
    }

    /**
     * Resolves a screen instance by slug, through the container.
     */
    public function resolveScreen(string $slug): ?Screen
    {
        $class = $this->screens->get($slug);
        if ($class === null) {
            return null;
        }

        /** @var Screen $instance */
        $instance = $this->app->make($class);

        return $instance;
    }

    /**
     * Registers a list of resource classes.
     *
     * @param  list<class-string<ResourceBase>>  $classes
     */
    public function resources(array $classes): self
    {
        $this->resourceRegistry->addMany($classes, $this->registrationPanel);

        return $this;
    }

    /**
     * @return array<string, class-string<ResourceBase>>
     */
    public function getResources(): array
    {
        return $this->resourceRegistry->all();
    }

    /**
     * Resolves a resource instance by slug, through the container.
     */
    public function resolveResource(string $slug): ?ResourceBase
    {
        return $this->resourceRegistry->resolve($slug);
    }

    /**
     * Registers an AdminPlugin.
     *
     * @param  class-string  $class
     */
    public function plugin(string $class): self
    {
        $this->plugins[] = $class;

        return $this;
    }

    /**
     * @return class-string[]
     */
    public function getPlugins(): array
    {
        return $this->plugins;
    }

    /**
     * Registers widget classes.
     *
     * @param  class-string[]  $classes
     */
    public function widgets(array $classes): self
    {
        $panel = $this->registrationPanel;
        $this->widgets[$panel] = array_unique([...($this->widgets[$panel] ?? []), ...$classes]);

        return $this;
    }

    /**
     * Registers the classes of the top bar's status indicators.
     *
     * The panel draws them, the plugin answers what to draw — see
     * {@see Status\StatusIndicator}. Registered,
     * not placed: whether an installation wants a dot in its header is the
     * host's call, and it turns them off by not registering the plugin.
     *
     * @param  class-string[]  $classes
     */
    public function statusIndicators(array $classes): self
    {
        $panel = $this->registrationPanel;
        $this->statusIndicators[$panel] = array_unique([
            ...($this->statusIndicators[$panel] ?? []),
            ...$classes,
        ]);

        return $this;
    }

    /**
     * Registers the host's own searches of the ⌘K palette — see
     * {@see Support\SearchProvider}: a policy by its number, a client by
     * phone, each with a recognizer of the input and a priority.
     *
     * @param  list<Support\SearchProvider>  $providers
     */
    public function searchProviders(array $providers): self
    {
        $panel = $this->registrationPanel;
        foreach ($providers as $provider) {
            $this->searchProviders[$panel][] = $provider;
        }

        return $this;
    }

    /**
     * @return list<Support\SearchProvider>
     */
    public function getSearchProviders(string $panel = 'admin'): array
    {
        return $this->searchProviders[$panel] ?? [];
    }

    /**
     * Without an argument: the indicators of every panel; with one: only that
     * panel's.
     *
     * @return class-string[]
     */
    public function getStatusIndicators(?string $panel = null): array
    {
        if ($panel !== null) {
            return $this->statusIndicators[$panel] ?? [];
        }

        return array_values(array_unique(array_merge(...array_values($this->statusIndicators) ?: [[]])));
    }

    /**
     * Without an argument: the widgets of every panel; with one: only that panel's.
     *
     * @return class-string[]
     */
    public function getWidgets(?string $panel = null): array
    {
        if ($panel !== null) {
            return $this->widgets[$panel] ?? [];
        }

        return array_values(array_unique(array_merge(...array_values($this->widgets) ?: [[]])));
    }

    /**
     * Registers a resolver of the login page's external ways in — "Sign in
     * with SSO" buttons under the password form — for the panel being
     * registered (see {@see Auth\ExternalLoginRegistry}).
     *
     *   $admin->externalLogins(fn (Request $request, string $panel) => [
     *       new ExternalLogin('Sign in with SSO', url('/admin/sso/redirect'), 'key-round'),
     *   ]);
     *
     * @param  callable(\Illuminate\Http\Request, string): iterable<Auth\ExternalLogin|array<string, mixed>>  $resolver
     */
    public function externalLogins(callable $resolver): self
    {
        $this->app->make(Auth\ExternalLoginRegistry::class)->add($this->registrationPanel, $resolver);

        return $this;
    }

    /**
     * Registers a resolver of where the browser goes after a sign-out from the
     * panel being registered — an identity provider's own sign-out page, for
     * one (see {@see Auth\LogoutRedirectRegistry}).
     *
     *   $admin->logoutRedirect(fn (Request $request, string $panel, ?Authenticatable $user) =>
     *       $request->session()->has('sso.id_token') ? 'https://sso.example/logout?...' : null);
     *
     * @param  callable(\Illuminate\Http\Request, string, \Illuminate\Contracts\Auth\Authenticatable|null): (string|null)  $resolver
     */
    public function logoutRedirect(callable $resolver): self
    {
        $this->app->make(Auth\LogoutRedirectRegistry::class)->add($this->registrationPanel, $resolver);

        return $this;
    }

    public function version(): string
    {
        return '0.1.0-dev';
    }

    /**
     * Registers shortcuts of the app launcher (the grid in the top bar's side
     * panel) for the panel being registered; see {@see Launcher\LauncherApp}.
     * Without any the button is not drawn.
     *
     *   $admin->launcherApps([
     *       LauncherApp::make('docs', 'Documentation')->icon('book-open')->href('https://docs.example.com')->blank(),
     *   ]);
     *
     * @param  Launcher\LauncherApp|list<Launcher\LauncherApp>  $apps
     */
    public function launcherApps(Launcher\LauncherApp|array $apps): self
    {
        $launcher = $this->app->make(Launcher\AppLauncher::class);
        foreach (is_array($apps) ? $apps : [$apps] as $app) {
            $launcher->add($app, $this->registrationPanel);
        }

        return $this;
    }

    /**
     * Access to MenuRegistry — the fluent API for building a hierarchical menu.
     *
     *   $admin->menu()->add(MenuNode::make('shop', 'Shop')->children([...]));
     *   $admin->menu()->under('shop', [MenuNode::resource('products')]);
     */
    public function menu(): MenuRegistry
    {
        return $this->app->make(MenuRegistry::class);
    }
}
