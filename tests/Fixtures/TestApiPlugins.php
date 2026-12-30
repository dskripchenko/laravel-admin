<?php

declare(strict_types=1);

use Dskripchenko\LaravelAdmin\Admin;
use Dskripchenko\LaravelAdmin\Http\Middleware\AdminAuth;
use Dskripchenko\LaravelAdmin\Panel\Panels;
use Dskripchenko\LaravelAdmin\Plugin\AdminPlugin;
use Dskripchenko\LaravelAdmin\Plugin\ProvidesApi;
use Dskripchenko\LaravelApi\Controllers\ApiController;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

/**
 * The fixtures of ProvidesApi: a plugin that adds a controller to the panel's
 * API, and plugins that answer wrongly.
 *
 * @internal
 */
final class TestApiFixtureController extends ApiController
{
    /**
     * Greets the signed-in user.
     *
     * @output string $greeting
     *
     * @security AdminSession
     */
    public function ping(): JsonResponse
    {
        $user = Auth::guard(Panels::currentGuard())->user();

        return $this->success(['greeting' => 'Hello, '.($user instanceof Model ? $user->getAttribute('name') : '')]);
    }

    /**
     * Answers anybody, signed in or not.
     *
     * @output string $status
     */
    public function open(): JsonResponse
    {
        return $this->success(['status' => 'open']);
    }

    /**
     * Repeats the text.
     *
     * @input string $text
     * @input integer ?$times
     *
     * @output string $text
     *
     * @security AdminSession
     */
    public function echo(Request $request): JsonResponse
    {
        $data = $request->validate(['text' => 'required|string', 'times' => 'nullable|integer|min:1|max:5']);

        return $this->success(['text' => str_repeat((string) $data['text'], (int) ($data['times'] ?? 1))]);
    }
}

/**
 * @internal
 */
abstract class TestApiPluginBase implements AdminPlugin, ProvidesApi
{
    public function version(): string
    {
        return '1.0.0';
    }

    public function register(): void {}

    public function boot(Admin $admin): void {}
}

/**
 * @internal
 */
final class TestApiFixturePlugin extends TestApiPluginBase
{
    public function name(): string
    {
        return 'api-fixture';
    }

    public function apiControllers(): array
    {
        return [
            'fixture' => [
                'controller' => TestApiFixtureController::class,
                'actions' => [
                    'ping' => ['method' => ['get']],
                    'echo' => ['method' => ['post']],
                    'open' => ['method' => ['get'], 'exclude-middleware' => [AdminAuth::class]],
                ],
            ],
        ];
    }
}

/**
 * Declares whatever a test puts in `$claim`.
 *
 * @internal
 */
final class TestApiClaimingPlugin extends TestApiPluginBase
{
    /** @var array<array-key, mixed> */
    public static array $claim = [];

    public function name(): string
    {
        return 'api-claiming';
    }

    public function apiControllers(): array
    {
        return self::$claim;
    }
}

/**
 * @internal
 */
final class TestApiBrokenPlugin extends TestApiPluginBase
{
    public function name(): string
    {
        return 'api-broken';
    }

    public function apiControllers(): array
    {
        throw new RuntimeException('api failed');
    }
}
