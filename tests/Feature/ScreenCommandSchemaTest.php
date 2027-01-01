<?php

declare(strict_types=1);

use Dskripchenko\LaravelAdmin\Http\AdminApi;
use Dskripchenko\LaravelAdmin\Http\OpenApi\ScreenCommandSchema;
use Dskripchenko\LaravelAdmin\Screen\ScreenRegistry;
use Illuminate\Support\Facades\Log;

/**
 * `runMethod` takes the command's name and the command's own input. One
 * controller serves every screen, so the document gets the commands of each
 * screen from the docblocks of its methods.
 */
beforeEach(function (): void {
    $screens = app(ScreenRegistry::class);
    $screens->clear();
    $screens->add(TestContactScreen::class);

    AdminApi::clearCache();
});

/**
 * @return array<string, mixed>
 */
function runMethodBody(): array
{
    $spec = json_decode(json_encode(AdminApi::getOpenApiConfig('admin'), JSON_THROW_ON_ERROR), true, 512, JSON_THROW_ON_ERROR);
    $content = $spec['paths']['/admin/'.TestContactScreen::slug().'/runMethod']['post']['requestBody']['content'] ?? [];

    return (array) (reset($content)['schema'] ?? []);
}

/**
 * @param  array<string, mixed>  $body
 * @return array<string, mixed>
 */
function commandBranch(array $body, string $name): array
{
    foreach ($body['oneOf'] as $branch) {
        if ($branch['title'] === $name) {
            return $branch;
        }
    }

    return [];
}

it('lists the commands of a screen as the values of `method`', function (): void {
    $body = runMethodBody();

    expect($body['properties']['method']['enum'])->toBe(array_keys(ScreenCommandSchema::commands(TestContactScreen::class)))
        ->and($body['properties']['method']['enum'])->toContain('send', 'sendWithLink', 'refuse')
        ->and($body['properties']['method']['enum'])->not->toContain('layout', 'query', 'commandBar', 'permission')
        ->and($body['required'])->toContain('method');
});

it('describes what a command reads from the payload and from the button parameters', function (): void {
    $send = commandBranch(runMethodBody(), 'send');

    expect($send['description'])->toBe('Sends the message.')
        ->and($send['properties']['method']['enum'])->toBe(['send'])
        ->and(array_keys($send['properties']['payload']['properties']))->toBe(['email', 'message', 'topic'])
        ->and($send['properties']['payload']['required'])->toBe(['email', 'message'])
        ->and($send['properties']['payload']['properties']['topic']['enum'])->toBe(['general', 'billing'])
        ->and($send['properties']['params']['properties']['ticket']['type'])->toBe('integer')
        ->and($send['required'])->toBe(['method', 'payload']);
});

it('keeps a command that declares no input in the list, without a payload', function (): void {
    $refuse = commandBranch(runMethodBody(), 'refuse');

    expect($refuse)->not->toBe([])
        ->and($refuse['properties'])->not->toHaveKey('payload')
        ->and($refuse['required'])->toBe(['method']);
});

it('names the commands that say nothing about themselves', function (): void {
    $undeclared = ScreenCommandSchema::undeclared(TestContactScreen::class);

    expect($undeclared)->toContain('sendWithLink')
        ->and($undeclared)->not->toContain('send', 'refuse');
});

it('leaves out the methods that are not commands', function (): void {
    $names = array_keys(ScreenCommandSchema::commands(TestContactScreen::class));

    expect($names)->not->toContain('__construct', 'layout', 'query', 'slug', 'reservedMethods', 'isCallableMethod');
});

it('leaves out what the framework\'s base classes declare', function (): void {
    $contact = array_keys(ScreenCommandSchema::commands(TestContactScreen::class));
    $dashboard = array_keys(ScreenCommandSchema::commands(TestDashboard::class));

    expect($contact)->not->toContain('saveMethod')
        ->and($dashboard)->toBe([])
        ->and(ScreenCommandSchema::undeclared(TestDashboard::class))->toBe([])
        ->and((new TestDashboard)->isCallableMethod('period'))->toBeTrue();
});

it('describes only runMethod per screen', function (): void {
    $spec = json_decode(json_encode(AdminApi::getOpenApiConfig('admin'), JSON_THROW_ON_ERROR), true, 512, JSON_THROW_ON_ERROR);
    $slug = TestContactScreen::slug();

    expect($spec['paths']['/admin/'.$slug.'/state']['get'])->not->toHaveKey('requestBody');
});

it('keeps the generic input when a screen cannot be read', function (): void {
    Log::spy();
    app(ScreenRegistry::class)->add(TestContactScreen::class, 'admin');
    $controller = app(Dskripchenko\LaravelAdmin\Screen\ScreenController::class);
    $operation = new Dskripchenko\LaravelApi\Services\OpenApi\OperationContext(
        'admin', AdminApi::class, 'not-a-screen', 'runMethod', Dskripchenko\LaravelAdmin\Screen\ScreenController::class, 'runMethod', 'post',
    );

    expect($controller->operationSchema($operation))->toBe([]);
});
