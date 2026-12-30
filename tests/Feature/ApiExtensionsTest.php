<?php

declare(strict_types=1);

use Dskripchenko\LaravelAdmin\Http\AdminApi;
use Dskripchenko\LaravelAdmin\Models\AdminUser;
use Dskripchenko\LaravelAdmin\Plugin\PluginRegistry;
use Dskripchenko\LaravelAdmin\Resource\ResourceRegistry;
use Dskripchenko\LaravelAdmin\Screen\ScreenRegistry;
use Dskripchenko\LaravelAdmin\Settings\SettingsRegistry;
use Dskripchenko\LaravelApi\Services\Linter\LintIssue;
use Dskripchenko\LaravelApi\Services\Linter\OpenApiLinter;

/**
 * @param  list<class-string<Dskripchenko\LaravelAdmin\Plugin\AdminPlugin>>  $classes
 */
function useApiPlugins(array $classes, string $panel = 'admin'): void
{
    $registry = app(PluginRegistry::class);
    $registry->clear();
    $registry->addMany($classes, $panel);
    $registry->registerAll();
    AdminApi::clearCache();
}

/**
 * @return list<string>
 */
function adminControllerKeys(): array
{
    return array_keys((array) AdminApi::getMethods()['controllers']);
}

beforeEach(function (): void {
    TestApiClaimingPlugin::$claim = [];
    AdminApi::clearCache();
});

afterEach(function (): void {
    // The prepared methods are static: the next test must not inherit the plugin.
    TestApiClaimingPlugin::$claim = [];
    AdminApi::clearCache();
});

// -- The routes -------------------------------------------------------------

it('serves a plugin controller under the panel\'s API prefix', function (): void {
    useApiPlugins([TestApiFixturePlugin::class]);
    $admin = AdminUser::create(['name' => 'Ada', 'email' => 'ada@example.com', 'password' => 'secret']);
    $this->actingAs($admin, 'admin');

    $this->getJson('/api/admin/fixture/ping')
        ->assertOk()
        ->assertJsonPath('payload.greeting', 'Hello, Ada');
    $this->postJson('/api/admin/fixture/echo', ['text' => 'ab', 'times' => 2])
        ->assertOk()
        ->assertJsonPath('payload.text', 'abab');
});

it('puts the plugin\'s actions behind the panel\'s authentication', function (): void {
    useApiPlugins([TestApiFixturePlugin::class]);

    $this->getJson('/api/admin/fixture/ping')->assertStatus(401);
});

it('lets an action opt out of the sign-in, and only that action', function (): void {
    useApiPlugins([TestApiFixturePlugin::class]);

    $this->getJson('/api/admin/fixture/open')->assertOk()->assertJsonPath('payload.status', 'open');
    $this->getJson('/api/admin/fixture/ping')->assertStatus(401);
});

it('subjects the plugin\'s actions to demo mode\'s read-only guard', function (): void {
    config()->set('admin.demo', ['enabled' => true, 'readonly' => true, 'blocked' => ['fixture.echo']]);
    useApiPlugins([TestApiFixturePlugin::class]);
    $this->actingAs(AdminUser::create(['name' => 'Ada', 'email' => 'ada@example.com', 'password' => 'secret']), 'admin');

    $this->getJson('/api/admin/fixture/ping')->assertOk();
    $this->postJson('/api/admin/fixture/echo', ['text' => 'x'])
        ->assertStatus(403)
        ->assertJsonPath('payload.errorKey', 'demo_readonly');
});

it('asks only the plugins of the panel being compiled', function (): void {
    useApiPlugins([TestApiFixturePlugin::class], 'other');
    $this->actingAs(AdminUser::create(['name' => 'Ada', 'email' => 'ada@example.com', 'password' => 'secret']), 'admin');

    expect(adminControllerKeys())->not->toContain('fixture');
    $this->getJson('/api/admin/fixture/ping')->assertStatus(404);
});

it('leaves the panel\'s own controllers as they were', function (): void {
    $before = adminControllerKeys();

    useApiPlugins([TestApiFixturePlugin::class]);

    expect(adminControllerKeys())->toBe([...$before, 'fixture']);
});

// -- The document -----------------------------------------------------------

it('documents the plugin\'s actions in the panel\'s OpenAPI document', function (): void {
    useApiPlugins([TestApiFixturePlugin::class]);

    $spec = json_decode(json_encode(AdminApi::getOpenApiConfig('admin'), JSON_THROW_ON_ERROR), true, 512, JSON_THROW_ON_ERROR);

    expect($spec['paths'])->toHaveKeys(['/admin/fixture/ping', '/admin/fixture/echo']);
    expect($spec['paths']['/admin/fixture/ping'])->toHaveKey('get');

    $body = array_values($spec['paths']['/admin/fixture/echo']['post']['requestBody']['content'])[0]['schema'];
    expect(array_keys($body['properties']))->toBe(['text', 'times'])
        ->and($body['required'])->toBe(['text']);
    expect($spec['paths']['/admin/fixture/echo']['post']['security'])->toBe([['AdminSession' => []]]);
});

it('lints clean with a plugin controller in the panel', function (): void {
    useApiPlugins([TestApiFixturePlugin::class]);

    $issues = (new OpenApiLinter)->lintVersionList(['admin' => AdminApi::class]);

    expect(array_map(
        static fn (LintIssue $i): string => "{$i->severity} {$i->rule} {$i->where}: {$i->message}",
        $issues,
    ))->toBe([]);
});

// -- What stops the start ---------------------------------------------------

it('refuses a key a built-in controller already has', function (): void {
    TestApiClaimingPlugin::$claim = ['system' => [
        'controller' => TestApiFixtureController::class,
        'actions' => ['ping' => ['method' => ['get']]],
    ]];
    useApiPlugins([TestApiClaimingPlugin::class]);

    expect(fn () => AdminApi::getMethods())->toThrow(
        RuntimeException::class,
        'Plugin `api-claiming` declares the API controller `system`, which the panel already serves',
    );
});

it('refuses a key a resource, a settings page or a screen already has', function (string $key, callable $register): void {
    $register();
    TestApiClaimingPlugin::$claim = [$key => [
        'controller' => TestApiFixtureController::class,
        'actions' => ['ping' => ['method' => ['get']]],
    ]];
    useApiPlugins([TestApiClaimingPlugin::class]);

    expect(fn () => AdminApi::getMethods())->toThrow(RuntimeException::class, "API controller `{$key}`");
})->with([
    'a resource' => [fn (): string => TestUserResource::slug(), fn () => app(ResourceRegistry::class)->add(TestUserResource::class)],
    'a settings page' => ['settings_'.'test-brand', fn () => app(SettingsRegistry::class)->add(TestBrandSettings::class)],
    'a screen' => [fn (): string => app(TestContactScreen::class)::slug(), fn () => app(ScreenRegistry::class)->add(TestContactScreen::class)],
]);

it('refuses a key two plugins both declare', function (): void {
    TestApiClaimingPlugin::$claim = ['fixture' => [
        'controller' => TestApiFixtureController::class,
        'actions' => ['ping' => ['method' => ['get']]],
    ]];
    useApiPlugins([TestApiFixturePlugin::class, TestApiClaimingPlugin::class]);

    expect(fn () => AdminApi::getMethods())->toThrow(
        RuntimeException::class,
        'Plugins `api-fixture` and `api-claiming` both declare the API controller `fixture`',
    );
});

it('refuses a declaration that cannot be routed', function (mixed $claim, string $message): void {
    TestApiClaimingPlugin::$claim = $claim;
    useApiPlugins([TestApiClaimingPlugin::class]);

    expect(fn () => AdminApi::getMethods())->toThrow(InvalidArgumentException::class, $message);
})->with([
    'a key with a dot' => [['my.api' => ['controller' => TestApiFixtureController::class, 'actions' => ['ping' => []]]], 'the key is a URL segment'],
    'an upper-case key' => [['Mascot' => ['controller' => TestApiFixtureController::class, 'actions' => ['ping' => []]]], 'the key is a URL segment'],
    'a numeric key' => [[0 => ['controller' => TestApiFixtureController::class, 'actions' => ['ping' => []]]], 'the key is a URL segment'],
    'no controller class' => [['ghost' => ['controller' => 'App\\Nope', 'actions' => ['ping' => []]]], '`controller` must be the name of an existing class'],
    'no controller entry' => [['ghost' => ['actions' => ['ping' => []]]], '`controller` must be the name of an existing class'],
    'no actions' => [['ghost' => ['controller' => TestApiFixtureController::class, 'actions' => []]], '`actions` must list at least one action'],
]);

it('skips a plugin whose apiControllers() throws and keeps the rest', function (): void {
    useApiPlugins([TestApiBrokenPlugin::class, TestApiFixturePlugin::class]);

    expect(adminControllerKeys())->toContain('fixture');
});
