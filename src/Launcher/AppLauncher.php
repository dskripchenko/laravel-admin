<?php

declare(strict_types=1);

namespace Dskripchenko\LaravelAdmin\Launcher;

use Illuminate\Database\Eloquent\Model;
use InvalidArgumentException;

/**
 * The registry of the app launcher's shortcuts, and the one place that turns
 * it into what a person sees. A singleton, bound in the container as
 * Launcher\AppLauncher; the host registers through `Admin::launcherApps()`.
 *
 * What a person gets, in this order:
 *
 *  1. the shortcuts their permissions and roles show (the server is the source
 *     of truth: a hidden shortcut is in neither the page nor the API);
 *  2. the required ones first, always;
 *  3. then their own pinned ones, in the order they set;
 *  4. then the default ones they have not removed (a default shortcut shipped
 *     after they saved their layout appears here, at the end);
 *  5. everything else waits in "available".
 *
 * A person who never changed the layout gets the required and the default
 * shortcuts by their `order`.
 */
final class AppLauncher
{
    private const PINNED_MAX = 200;

    /** @var array<string, array<string, LauncherApp>> panel id => key => shortcut */
    private array $apps = [];

    /**
     * Adds a shortcut to a panel; one with the same key replaces the earlier,
     * so a host can override what a plugin registered.
     */
    public function add(LauncherApp $app, string $panel = 'admin'): self
    {
        if (! $app->hasAddress()) {
            throw new InvalidArgumentException("The launcher app [{$app->key()}] has no address: call href().");
        }
        $this->apps[$panel][$app->key()] = $app;

        return $this;
    }

    public function clear(): self
    {
        $this->apps = [];

        return $this;
    }

    /**
     * Every shortcut of the panel, by `order` (registration order among equals).
     *
     * @return list<LauncherApp>
     */
    public function all(string $panel): array
    {
        $apps = array_values($this->apps[$panel] ?? []);
        usort($apps, static fn (LauncherApp $a, LauncherApp $b): int => $a->orderValue() <=> $b->orderValue());

        return $apps;
    }

    /**
     * @return list<LauncherApp>
     */
    public function accessible(?object $user, string $panel): array
    {
        return array_values(array_filter(
            $this->all($panel),
            static fn (LauncherApp $app): bool => $app->allowedFor($user),
        ));
    }

    /**
     * @return array{pinned: list<LauncherApp>, available: list<LauncherApp>}
     */
    public function resolve(?Model $user, string $panel): array
    {
        $apps = $this->accessible($user, $panel);
        $byKey = [];
        foreach ($apps as $app) {
            $byKey[$app->key()] = $app;
        }
        $required = array_values(array_filter($apps, static fn (LauncherApp $app): bool => $app->mode() === LauncherApp::REQUIRED));
        $defaults = array_values(array_filter($apps, static fn (LauncherApp $app): bool => $app->mode() === LauncherApp::DEFAULT));

        $layout = LauncherState::layoutOf($user, $panel);
        if ($layout === null) {
            $pinned = [...$required, ...$defaults];
        } else {
            $chosen = [];
            foreach ($layout['pinned'] as $key) {
                $app = $byKey[$key] ?? null;
                if ($app !== null && $app->mode() !== LauncherApp::REQUIRED) {
                    $chosen[$key] = $app;
                }
            }
            $fresh = array_values(array_filter(
                $defaults,
                static fn (LauncherApp $app): bool => ! isset($chosen[$app->key()]) && ! in_array($app->key(), $layout['removed'], true),
            ));
            $pinned = [...$required, ...array_values($chosen), ...$fresh];
        }

        $pinnedKeys = array_map(static fn (LauncherApp $app): string => $app->key(), $pinned);
        $available = array_values(array_filter(
            $apps,
            static fn (LauncherApp $app): bool => ! in_array($app->key(), $pinnedKeys, true),
        ));

        return ['pinned' => $pinned, 'available' => $available];
    }

    /**
     * Saves the person's layout: the keys of the shortcuts they pinned, in
     * order. Unknown keys and the ones they may not see are dropped, the
     * required ones are always there and need no mention. What they took out of
     * the default ones is worked out here, not taken from the client.
     *
     * A shortcut they cannot see right now but had pinned stays saved, and comes
     * back with the permission.
     *
     * @param  list<string>  $keys
     * @return array{pinned: list<LauncherApp>, available: list<LauncherApp>}
     */
    public function save(Model $user, string $panel, array $keys): array
    {
        $visible = [];
        foreach ($this->accessible($user, $panel) as $app) {
            $visible[$app->key()] = $app;
        }
        $known = [];
        foreach ($this->all($panel) as $app) {
            $known[$app->key()] = $app;
        }
        $before = LauncherState::layoutOf($user, $panel) ?? ['pinned' => [], 'removed' => []];

        $pinned = [];
        foreach (array_slice($keys, 0, self::PINNED_MAX) as $key) {
            $app = $visible[$key] ?? null;
            if ($app !== null && $app->mode() !== LauncherApp::REQUIRED && ! in_array($key, $pinned, true)) {
                $pinned[] = $key;
            }
        }
        $removed = [];
        foreach ($visible as $key => $app) {
            if ($app->mode() === LauncherApp::DEFAULT && ! in_array($key, $pinned, true)) {
                $removed[] = $key;
            }
        }
        foreach ($before['pinned'] as $key) {
            if (isset($known[$key]) && ! isset($visible[$key]) && ! in_array($key, $pinned, true)) {
                $pinned[] = $key;
            }
        }
        foreach ($before['removed'] as $key) {
            if (isset($known[$key]) && ! isset($visible[$key]) && ! in_array($key, $removed, true)) {
                $removed[] = $key;
            }
        }

        $row = LauncherState::for($user, $panel);
        $row->pinned = $pinned;
        $row->removed = $removed;
        $row->save();

        return $this->resolve($user, $panel);
    }

    /**
     * Back to the defaults: the saved layout is deleted.
     *
     * @return array{pinned: list<LauncherApp>, available: list<LauncherApp>}
     */
    public function reset(Model $user, string $panel): array
    {
        LauncherState::query()
            ->where('owner_type', $user->getMorphClass())
            ->where('owner_id', (string) $user->getKey())
            ->where('panel', $panel)
            ->delete();

        return $this->resolve($user, $panel);
    }

    /**
     * What the API and the bootstrap carry; null when the person sees no
     * shortcut at all, so a panel without any keeps its payload as it was.
     *
     * @return array{pinned: list<array<string, mixed>>, available: list<array<string, mixed>>}|null
     */
    public function payload(?Model $user, string $panel): ?array
    {
        if ($user === null || ! isset($this->apps[$panel])) {
            return null;
        }
        $resolved = $this->resolve($user, $panel);
        if ($resolved['pinned'] === [] && $resolved['available'] === []) {
            return null;
        }

        return $this->serialize($resolved);
    }

    /**
     * @param  array{pinned: list<LauncherApp>, available: list<LauncherApp>}  $resolved
     * @return array{pinned: list<array<string, mixed>>, available: list<array<string, mixed>>}
     */
    public function serialize(array $resolved): array
    {
        return [
            'pinned' => array_map(static fn (LauncherApp $app): array => $app->toArray(), $resolved['pinned']),
            'available' => array_map(static fn (LauncherApp $app): array => $app->toArray(), $resolved['available']),
        ];
    }
}
