<?php

declare(strict_types=1);

use Dskripchenko\LaravelAdmin\Http\AdminApi;
use Dskripchenko\LaravelAdmin\Models\AdminUser;
use Dskripchenko\LaravelAdmin\Plugin\PluginRegistry;

it('adds a plugin controller to the API of the plugin\'s own panel only', function (): void {
    $registry = app(PluginRegistry::class);
    $registry->clear();
    $registry->add(TestApiFixturePlugin::class, 'client');
    $registry->registerAll();
    AdminApi::clearCache();
    TestPanelClientApi::clearCache();

    expect(array_keys((array) TestPanelClientApi::getPreparedMethods()['controllers']))->toContain('fixture')
        ->and(array_keys((array) AdminApi::getPreparedMethods()['controllers']))->not->toContain('fixture');

    $client = TestPanelClientUser::create(['name' => 'Cleo', 'email' => 'cleo@example.com', 'password' => bcrypt('secret')]);
    $this->actingAs($client, 'client');
    $this->getJson('/api/client/fixture/ping')->assertOk()->assertJsonPath('payload.greeting', 'Hello, Cleo');

    $this->actingAs(AdminUser::create(['name' => 'Ada', 'email' => 'ada@example.com', 'password' => 'secret']), 'admin');
    $this->getJson('/api/admin/fixture/ping')->assertStatus(404);
});
