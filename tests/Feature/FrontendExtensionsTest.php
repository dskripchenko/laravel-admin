<?php

declare(strict_types=1);

use Dskripchenko\LaravelAdmin\Admin;
use Dskripchenko\LaravelAdmin\Plugin\AdminPlugin;
use Dskripchenko\LaravelAdmin\Plugin\PluginRegistry;
use Dskripchenko\LaravelAdmin\Plugin\ProvidesFrontend;
use Dskripchenko\LaravelAdmin\Support\BootstrapBuilder;
use Illuminate\Http\Request;

/**
 * @internal
 */
final class FrontendFixturePlugin implements AdminPlugin, ProvidesFrontend
{
    public function name(): string
    {
        return 'fixture';
    }

    public function version(): string
    {
        return '1.0.0';
    }

    public function register(): void {}

    public function boot(Admin $admin): void {}

    public function frontendAssets(): array
    {
        return ['js' => ['/vendor/fixture/fixture.js'], 'css' => ['/vendor/fixture/fixture.css']];
    }

    public function frontendConfig(?Request $request = null): array
    {
        return ['mood' => 'calm'];
    }
}

/**
 * @internal
 */
final class FrontendBrokenFixturePlugin implements AdminPlugin, ProvidesFrontend
{
    public function name(): string
    {
        return 'broken';
    }

    public function version(): string
    {
        return '1.0.0';
    }

    public function register(): void {}

    public function boot(Admin $admin): void {}

    public function frontendAssets(): array
    {
        throw new RuntimeException('assets failed');
    }

    public function frontendConfig(?Request $request = null): array
    {
        throw new RuntimeException('config failed');
    }
}

/**
 * @internal
 */
final class FrontendSilentFixturePlugin implements AdminPlugin
{
    public function name(): string
    {
        return 'silent';
    }

    public function version(): string
    {
        return '1.0.0';
    }

    public function register(): void {}

    public function boot(Admin $admin): void {}
}

/**
 * @param  list<class-string<AdminPlugin>>  $classes
 */
function useFrontendPlugins(array $classes, string $panel = 'admin'): void
{
    $registry = app(PluginRegistry::class);
    $registry->clear();
    $registry->addMany($classes, $panel);
    $registry->registerAll();
}

/**
 * @return array<string, mixed>
 */
function shellBootstrap(string $html): array
{
    preg_match('/window\.__ADMIN_BOOTSTRAP__ = (\{.*\});/s', $html, $m);

    return json_decode($m[1] ?? '{}', true, 512, JSON_THROW_ON_ERROR);
}

it('prints a plugin script with the nonce and a plugin stylesheet in the shell', function (): void {
    useFrontendPlugins([FrontendFixturePlugin::class]);

    $html = $this->get('/admin')->assertOk()->getContent();

    expect($html)->toMatch('/<script type="module" src="\/vendor\/fixture\/fixture\.js"\s+nonce="[A-Za-z0-9+\/=]+"\s*><\/script>/');
    expect($html)->toContain('<link rel="stylesheet" href="/vendor/fixture/fixture.css">');
});

it('delivers the plugin config as bootstrap.extensions under the plugin name', function (): void {
    useFrontendPlugins([FrontendFixturePlugin::class]);

    $bootstrap = shellBootstrap($this->get('/admin')->getContent());

    expect($bootstrap['extensions'])->toBe(['fixture' => ['mood' => 'calm']]);
});

it('leaves the shell and the bootstrap as they were when no plugin ships a frontend', function (): void {
    useFrontendPlugins([FrontendSilentFixturePlugin::class]);

    $html = $this->get('/admin')->assertOk()->getContent();

    expect(shellBootstrap($html))->not->toHaveKey('extensions');
    expect($html)->not->toContain('/vendor/fixture/');
    expect(app(BootstrapBuilder::class)->build(Request::create('/')))->not->toHaveKey('extensions');
});

it('puts the plugin script after the panel scripts', function (): void {
    config()->set('admin.assets.js', ['/panel/app.js']);
    useFrontendPlugins([FrontendFixturePlugin::class]);

    $html = $this->get('/admin')->getContent();

    expect(strpos($html, '/panel/app.js'))->toBeInt()
        ->and(strpos($html, '/vendor/fixture/fixture.js'))->toBeGreaterThan(strpos($html, '/panel/app.js'));
});

it('does not take a plugin script for the missing panel frontend', function (): void {
    config()->set('admin.assets.js', []);
    config()->set('admin.assets.vite_manifest', null);
    useFrontendPlugins([FrontendFixturePlugin::class]);

    $html = $this->get('/admin')->getContent();

    $missing = str_contains($html, 'php artisan admin:publish');
    $panelScripts = preg_match_all('/<script type="module" src="(?!\/vendor\/fixture\/)/', $html);

    expect($missing)->toBe($panelScripts === 0);
});

it('skips a plugin whose frontend methods throw and keeps the rest', function (): void {
    useFrontendPlugins([FrontendBrokenFixturePlugin::class, FrontendFixturePlugin::class]);

    $html = $this->get('/admin')->assertOk()->getContent();

    expect(shellBootstrap($html)['extensions'])->toBe(['fixture' => ['mood' => 'calm']]);
    expect($html)->toContain('/vendor/fixture/fixture.js');
});

it('asks only the plugins of the panel being rendered', function (): void {
    useFrontendPlugins([FrontendFixturePlugin::class], 'other');

    $html = $this->get('/admin')->assertOk()->getContent();

    expect(shellBootstrap($html))->not->toHaveKey('extensions');
    expect($html)->not->toContain('/vendor/fixture/');
});
