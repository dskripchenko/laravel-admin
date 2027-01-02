<?php

declare(strict_types=1);

use Dskripchenko\LaravelAdmin\Launcher\AppLauncher;
use Dskripchenko\LaravelAdmin\Launcher\LauncherApp;
use Dskripchenko\LaravelAdmin\Launcher\LauncherState;
use Dskripchenko\LaravelAdmin\Models\AdminUser;
use Dskripchenko\LaravelAdmin\Permission\Models\Role;

beforeEach(function (): void {
    app(AppLauncher::class)->clear();
});

/**
 * @param  list<string>  $permissions
 */
function launcherActingAs(array $permissions = ['*'], string $slug = ''): AdminUser
{
    $admin = AdminUser::create(['name' => 'A', 'email' => 'a-'.uniqid().'@example.com', 'password' => 'secret']);
    $role = Role::create(['name' => 'S', 'slug' => $slug !== '' ? $slug : 's-'.uniqid(), 'permissions' => $permissions]);
    $admin->assignRole($role);
    test()->actingAs($admin->refresh(), 'admin');

    return $admin;
}

/**
 * @return list<string>
 */
function launcherKeys(array $apps): array
{
    return array_map(static fn (array $app): string => $app['key'], $apps);
}

function launcherRegisterFour(): void
{
    app(AppLauncher::class)
        ->add(LauncherApp::make('tasks', 'Tasks')->href('https://tasks.example.com')->required()->order(10))
        ->add(LauncherApp::make('docs', 'Docs')->href('https://docs.example.com')->order(20))
        ->add(LauncherApp::make('chat', 'Chat')->href('/chat')->order(30))
        ->add(LauncherApp::make('repo', 'Repository')->href('https://git.example.com')->optional()->order(40));
}

// 1. The shortcut itself

it('refuses an address that is not http(s) or a path on this host', function (string $href): void {
    expect(fn () => LauncherApp::make('x', 'X')->href($href))->toThrow(InvalidArgumentException::class);
})->with([
    'script' => 'javascript:alert(1)',
    'data' => 'data:text/html,<b>x</b>',
    'protocol-relative' => '//evil.example.com/x',
    'no host' => 'https://',
    'space' => '/tasks now',
    'backslash' => '/\\evil.example.com',
    'empty' => '',
    'ftp' => 'ftp://files.example.com',
]);

it('accepts an absolute http(s) address and a path', function (): void {
    expect(LauncherApp::isSafeHref('https://docs.example.com/a?b=1'))->toBeTrue()
        ->and(LauncherApp::isSafeHref('http://localhost:8080'))->toBeTrue()
        ->and(LauncherApp::isSafeHref('/screens/queue?tab=new'))->toBeTrue();
});

it('refuses an unsafe counter address, a bad key and a shortcut without an address', function (): void {
    expect(fn () => LauncherApp::make('x', 'X')->badge('javascript:1'))->toThrow(InvalidArgumentException::class)
        ->and(fn () => LauncherApp::make('Bad Key', 'X'))->toThrow(InvalidArgumentException::class)
        ->and(fn () => LauncherApp::make('x', ' '))->toThrow(InvalidArgumentException::class)
        ->and(fn () => app(AppLauncher::class)->add(LauncherApp::make('x', 'X')))->toThrow(InvalidArgumentException::class);
});

// 2. What a person gets

it('puts the required first, then the default ones, and leaves the optional for "available"', function (): void {
    launcherRegisterFour();
    launcherActingAs();

    $payload = $this->getJson('/api/admin/launcher/state')->assertOk()->json('payload');

    expect(launcherKeys($payload['pinned']))->toBe(['tasks', 'docs', 'chat'])
        ->and(launcherKeys($payload['available']))->toBe(['repo'])
        ->and($payload['pinned'][0])->toMatchArray(['key' => 'tasks', 'label' => 'Tasks', 'mode' => 'required', 'target' => 'same', 'source' => 'registry']);
});

it('answers an empty launcher when nothing is registered', function (): void {
    launcherActingAs();

    expect($this->getJson('/api/admin/launcher/state')->assertOk()->json('payload'))->toBe(['pinned' => [], 'available' => []]);
});

it('hides what the permissions and the roles do not show, from the answer and from the layout', function (): void {
    app(AppLauncher::class)
        ->add(LauncherApp::make('open', 'Open')->href('/open'))
        ->add(LauncherApp::make('secret', 'Secret')->href('/secret')->can('admin.secret.view'))
        ->add(LauncherApp::make('boss', 'Boss')->href('/boss')->roles('boss'));
    launcherActingAs(['admin.other.view'], 'staff');

    $state = $this->getJson('/api/admin/launcher/state')->json('payload');
    expect(launcherKeys($state['pinned']))->toBe(['open']);

    $saved = $this->postJson('/api/admin/launcher/layout', ['pinned' => ['secret', 'boss', 'open']])->assertOk()->json('payload');
    expect(launcherKeys($saved['pinned']))->toBe(['open'])
        ->and(launcherKeys($saved['available']))->toBe([]);
});

it('shows a shortcut to a person who holds the permission or the role', function (): void {
    app(AppLauncher::class)
        ->add(LauncherApp::make('secret', 'Secret')->href('/secret')->can(['admin.nope', 'admin.secret.view']))
        ->add(LauncherApp::make('boss', 'Boss')->href('/boss')->roles(['boss', 'owner']));
    launcherActingAs(['admin.secret.view'], 'boss');

    expect(launcherKeys($this->getJson('/api/admin/launcher/state')->json('payload.pinned')))->toBe(['secret', 'boss']);
});

it('needs both the permission and the role when both are set', function (): void {
    app(AppLauncher::class)->add(LauncherApp::make('both', 'Both')->href('/both')->can('admin.a')->roles('boss'));
    launcherActingAs(['admin.a'], 'staff');

    expect($this->getJson('/api/admin/launcher/state')->json('payload.pinned'))->toBe([]);
});

it('sorts by order, and by registration among equal orders', function (): void {
    app(AppLauncher::class)
        ->add(LauncherApp::make('c', 'C')->href('/c')->order(5))
        ->add(LauncherApp::make('a', 'A')->href('/a')->order(1))
        ->add(LauncherApp::make('b', 'B')->href('/b')->order(5));
    launcherActingAs();

    expect(launcherKeys($this->getJson('/api/admin/launcher/state')->json('payload.pinned')))->toBe(['a', 'c', 'b']);
});

it('replaces a shortcut registered again under the same key', function (): void {
    app(AppLauncher::class)
        ->add(LauncherApp::make('docs', 'Old')->href('https://old.example.com'))
        ->add(LauncherApp::make('docs', 'New')->href('https://new.example.com'));
    launcherActingAs();

    $pinned = $this->getJson('/api/admin/launcher/state')->json('payload.pinned');
    expect($pinned)->toHaveCount(1)->and($pinned[0]['label'])->toBe('New');
});

// 3. The person's own layout

it('saves the order and what was added, and gives it back after a reload', function (): void {
    launcherRegisterFour();
    launcherActingAs();

    $saved = $this->postJson('/api/admin/launcher/layout', ['pinned' => ['repo', 'chat', 'docs']])->assertOk()->json('payload');
    expect(launcherKeys($saved['pinned']))->toBe(['tasks', 'repo', 'chat', 'docs']);

    $again = $this->getJson('/api/admin/launcher/state')->json('payload');
    expect(launcherKeys($again['pinned']))->toBe(['tasks', 'repo', 'chat', 'docs'])
        ->and($again['available'])->toBe([]);
});

it('never lets a required shortcut out, whatever the client sends', function (): void {
    launcherRegisterFour();
    launcherActingAs();

    $saved = $this->postJson('/api/admin/launcher/layout', ['pinned' => ['docs']])->assertOk()->json('payload');

    expect(launcherKeys($saved['pinned']))->toBe(['tasks', 'docs'])
        ->and(launcherKeys($saved['available']))->toBe(['chat', 'repo']);
});

it('drops an unknown key and a repeated one', function (): void {
    launcherRegisterFour();
    launcherActingAs();

    $saved = $this->postJson('/api/admin/launcher/layout', ['pinned' => ['nope', 'docs', 'docs', 'repo']])->assertOk()->json('payload');

    expect(launcherKeys($saved['pinned']))->toBe(['tasks', 'docs', 'repo']);
});

it('validates the layout request', function (): void {
    launcherRegisterFour();
    launcherActingAs();

    $this->postJson('/api/admin/launcher/layout', [])->assertStatus(422);
    $this->postJson('/api/admin/launcher/layout', ['pinned' => 'docs'])->assertStatus(422);
    $this->postJson('/api/admin/launcher/layout', ['pinned' => [['docs']]])->assertStatus(422);
});

it('puts a default shortcut shipped after the layout was saved at the end, unless it was removed', function (): void {
    launcherRegisterFour();
    launcherActingAs();
    $this->postJson('/api/admin/launcher/layout', ['pinned' => ['chat', 'docs']])->assertOk();

    app(AppLauncher::class)
        ->add(LauncherApp::make('news', 'News')->href('/news')->order(50))
        ->add(LauncherApp::make('wiki', 'Wiki')->href('/wiki')->order(60)->optional());

    $state = $this->getJson('/api/admin/launcher/state')->json('payload');
    expect(launcherKeys($state['pinned']))->toBe(['tasks', 'chat', 'docs', 'news'])
        ->and(launcherKeys($state['available']))->toBe(['repo', 'wiki']);

    $this->postJson('/api/admin/launcher/layout', ['pinned' => ['chat', 'docs']])->assertOk();
    $after = $this->getJson('/api/admin/launcher/state')->json('payload');
    expect(launcherKeys($after['pinned']))->toBe(['tasks', 'chat', 'docs'])
        ->and(launcherKeys($after['available']))->toContain('news');
});

it('brings the layout back to the defaults', function (): void {
    launcherRegisterFour();
    $admin = launcherActingAs();
    $this->postJson('/api/admin/launcher/layout', ['pinned' => ['repo']])->assertOk();
    expect(LauncherState::query()->count())->toBe(1);

    $reset = $this->postJson('/api/admin/launcher/reset')->assertOk()->json('payload');

    expect(launcherKeys($reset['pinned']))->toBe(['tasks', 'docs', 'chat'])
        ->and(launcherKeys($reset['available']))->toBe(['repo'])
        ->and(LauncherState::query()->where('owner_id', (string) $admin->getKey())->count())->toBe(0);
});

it('keeps a pinned shortcut the person cannot see now, and brings it back with the permission', function (): void {
    app(AppLauncher::class)
        ->add(LauncherApp::make('open', 'Open')->href('/open'))
        ->add(LauncherApp::make('secret', 'Secret')->href('/secret')->optional()->can('admin.secret.view'));
    $admin = launcherActingAs(['*']);
    $this->postJson('/api/admin/launcher/layout', ['pinned' => ['secret', 'open']])->assertOk();

    $admin->roles()->first()->update(['permissions' => ['admin.other.view']]);
    test()->actingAs($admin->refresh(), 'admin');
    $now = $this->postJson('/api/admin/launcher/layout', ['pinned' => ['open']])->assertOk()->json('payload');
    expect(launcherKeys($now['pinned']))->toBe(['open']);

    $admin->roles()->first()->update(['permissions' => ['*']]);
    test()->actingAs($admin->refresh(), 'admin');
    $back = $this->getJson('/api/admin/launcher/state')->json('payload');
    expect(launcherKeys($back['pinned']))->toBe(['open', 'secret']);
});

it('keeps each person\'s layout to themselves', function (): void {
    launcherRegisterFour();
    $launcher = app(AppLauncher::class);
    $ann = AdminUser::create(['name' => 'Ann', 'email' => 'ann@example.com', 'password' => 'secret']);
    $bob = AdminUser::create(['name' => 'Bob', 'email' => 'bob@example.com', 'password' => 'secret']);
    foreach ([$ann, $bob] as $person) {
        $person->assignRole(Role::create(['name' => 'S', 'slug' => 's-'.uniqid(), 'permissions' => ['*']]));
    }

    $launcher->save($ann->refresh(), 'admin', ['repo']);

    expect(launcherKeys($launcher->payload($ann, 'admin')['pinned']))->toBe(['tasks', 'repo'])
        ->and(launcherKeys($launcher->payload($bob->refresh(), 'admin')['pinned']))->toBe(['tasks', 'docs', 'chat']);
});

it('keeps a layout to its own panel', function (): void {
    $launcher = app(AppLauncher::class);
    $launcher->add(LauncherApp::make('a', 'A')->href('/a'), 'admin')->add(LauncherApp::make('b', 'B')->href('/b'), 'other');
    $admin = launcherActingAs();

    $launcher->save($admin, 'admin', []);

    expect(launcherKeys($launcher->payload($admin, 'admin')['pinned']))->toBe([])
        ->and(launcherKeys($launcher->payload($admin, 'other')['pinned']))->toBe(['b']);
});

it('sends a guest away', function (): void {
    launcherRegisterFour();

    $this->getJson('/api/admin/launcher/state')->assertUnauthorized();
    $this->postJson('/api/admin/launcher/layout', ['pinned' => []])->assertUnauthorized();
    $this->postJson('/api/admin/launcher/reset')->assertUnauthorized();
});

// 4. The bootstrap

it('carries the launcher in the bootstrap, and only when the person sees a shortcut', function (): void {
    launcherActingAs();
    expect($this->getJson('/api/admin/system/bootstrap')->assertOk()->json('payload'))->not->toHaveKey('launcher');

    launcherRegisterFour();
    $launcher = $this->getJson('/api/admin/system/bootstrap')->assertOk()->json('payload.launcher');
    expect(launcherKeys($launcher['pinned']))->toBe(['tasks', 'docs', 'chat'])
        ->and(launcherKeys($launcher['available']))->toBe(['repo']);
});

it('registers through the Admin manager, into the panel being registered', function (): void {
    $admin = app(Dskripchenko\LaravelAdmin\Admin::class);
    $admin->launcherApps(LauncherApp::make('one', 'One')->href('/one'))
        ->launcherApps([LauncherApp::make('two', 'Two')->href('/two')]);
    launcherActingAs();

    expect(launcherKeys($this->getJson('/api/admin/launcher/state')->json('payload.pinned')))->toBe(['one', 'two']);
});
