<?php

declare(strict_types=1);

use Dskripchenko\LaravelAdmin\Plugin\ProvidesFrontend;
use Dskripchenko\LaravelAdmin\Support\PrebuiltAssets;
use Illuminate\Support\Facades\File;
use Illuminate\Support\ServiceProvider;

/**
 * ServiceProvider keeps what it publishes in static arrays that outlive the
 * app, so a fixture plugin's paths would leak into every later test.
 *
 * @return array{publishes: array<string, array<string, string>>, groups: array<string, array<string, string>>}
 */
function publishRegistry(): array
{
    $read = static fn (string $name): array => (new ReflectionProperty(ServiceProvider::class, $name))->getValue();

    return ['publishes' => $read('publishes'), 'groups' => $read('publishGroups')];
}

/**
 * @param  array{publishes: array<string, array<string, string>>, groups: array<string, array<string, string>>}  $state
 */
function restorePublishRegistry(array $state): void
{
    (new ReflectionProperty(ServiceProvider::class, 'publishes'))->setValue(null, $state['publishes']);
    (new ReflectionProperty(ServiceProvider::class, 'publishGroups'))->setValue(null, $state['groups']);
}

/**
 * File::deleteDirectory() follows a symlink and empties its target, so a link
 * is removed as a link.
 */
function clearPath(string $path): void
{
    if (is_link($path)) {
        unlink($path);

        return;
    }

    File::deleteDirectory($path);
}

beforeEach(function (): void {
    $this->registry = publishRegistry();
    $this->pluginSource = sys_get_temp_dir().'/admin-plugin-assets-'.bin2hex(random_bytes(4));
    $this->pluginTarget = public_path('vendor/fixture-plugin');

    File::ensureDirectoryExists($this->pluginSource);
    File::put($this->pluginSource.'/fixture.js', 'window.__fixture = 1');
    clearPath($this->pluginTarget);
    clearPath(PrebuiltAssets::publishedPath());
});

afterEach(function (): void {
    restorePublishRegistry($this->registry);
    File::deleteDirectory($this->pluginSource);
    clearPath($this->pluginTarget);
    clearPath(PrebuiltAssets::publishedPath());
});

/**
 * Registers the way a plugin package's service provider does it.
 */
function registerPluginAssets(string $source, string $target, string ...$tags): void
{
    $provider = new class(app()) extends ServiceProvider
    {
        public function publishAssets(string $source, string $target, array $tags): void
        {
            $this->publishes([$source => $target], $tags);
        }
    };
    $provider->publishAssets($source, $target, $tags);
}

it('names the tag in the contract a plugin package can rely on', function (): void {
    expect(ProvidesFrontend::PUBLISH_TAG)->toBe('admin-plugin-assets');
});

it('publishes a plugin\'s assets together with the panel\'s own', function (): void {
    registerPluginAssets($this->pluginSource, $this->pluginTarget, ProvidesFrontend::PUBLISH_TAG);

    $this->artisan('admin:publish')->assertSuccessful();

    expect(PrebuiltAssets::isPublished())->toBeTrue()
        ->and(file_get_contents($this->pluginTarget.'/fixture.js'))->toBe('window.__fixture = 1');
});

it('overwrites a stale copy of a plugin\'s assets', function (): void {
    registerPluginAssets($this->pluginSource, $this->pluginTarget, ProvidesFrontend::PUBLISH_TAG);
    File::ensureDirectoryExists($this->pluginTarget);
    File::put($this->pluginTarget.'/fixture.js', 'old');

    $this->artisan('admin:publish')->assertSuccessful();

    expect(file_get_contents($this->pluginTarget.'/fixture.js'))->toBe('window.__fixture = 1');
});

it('leaves out assets a plugin registered under another tag', function (): void {
    registerPluginAssets($this->pluginSource, $this->pluginTarget, 'fixture-plugin-assets');

    $this->artisan('admin:publish')->assertSuccessful();

    expect(file_exists($this->pluginTarget.'/fixture.js'))->toBeFalse();
});

it('still succeeds when no plugin ships assets', function (): void {
    $this->artisan('admin:publish')->assertSuccessful();

    expect(PrebuiltAssets::isPublished())->toBeTrue()
        ->and(is_dir($this->pluginTarget))->toBeFalse();
});

it('publishes a plugin\'s assets even when the panel\'s own files are a symlink', function (): void {
    registerPluginAssets($this->pluginSource, $this->pluginTarget, ProvidesFrontend::PUBLISH_TAG);
    File::ensureDirectoryExists(dirname(PrebuiltAssets::publishedPath()));
    // A stand-in for the package's assets: never link the real ones in a test.
    symlink($this->pluginSource, PrebuiltAssets::publishedPath());

    $this->artisan('admin:publish')
        ->expectsOutputToContain('nothing to publish')
        ->assertSuccessful();

    expect(is_link(PrebuiltAssets::publishedPath()))->toBeTrue()
        ->and(file_get_contents($this->pluginTarget.'/fixture.js'))->toBe('window.__fixture = 1');
});
