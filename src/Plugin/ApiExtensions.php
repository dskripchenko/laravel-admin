<?php

declare(strict_types=1);

namespace Dskripchenko\LaravelAdmin\Plugin;

use InvalidArgumentException;
use RuntimeException;

/**
 * What the registered plugins add to the panel's API.
 *
 * It asks the plugins that implement ProvidesApi, and only those of the panel
 * being compiled. A plugin that throws while answering is reported and skipped,
 * as a resource that throws is: one broken extension must not take the panel
 * down. A plugin that answers wrongly — a bad key, a missing controller, a key
 * somebody else serves — is a bug to fix, and it stops the start with a message
 * that names the plugin.
 */
final class ApiExtensions
{
    public function __construct(private readonly PluginRegistry $plugins) {}

    /**
     * Adds the plugins' controllers to the ones the panel already serves.
     *
     * @param  array<string, array<string, mixed>>  $controllers
     * @return array<string, array<string, mixed>>
     */
    public function merge(array $controllers, string $panel): array
    {
        /** @var array<string, string> $owners controller key => plugin name */
        $owners = [];

        foreach ($this->plugins->instances($panel) as $plugin) {
            if (! $plugin instanceof ProvidesApi) {
                continue;
            }

            try {
                $declared = $plugin->apiControllers();
            } catch (\Throwable $e) {
                report($e);

                continue;
            }

            foreach ($declared as $key => $entry) {
                self::assertValid($plugin, $key, $entry);

                if (isset($controllers[$key])) {
                    throw new RuntimeException(isset($owners[$key])
                        ? "Plugins `{$owners[$key]}` and `{$plugin->name()}` both declare the API controller `{$key}`."
                        : "Plugin `{$plugin->name()}` declares the API controller `{$key}`, which the panel "
                            .'already serves: a built-in controller, or the slug of a resource, a settings page or a screen. '
                            .'Pick another key.');
                }

                $controllers[$key] = $entry;
                $owners[$key] = $plugin->name();
            }
        }

        return $controllers;
    }

    /**
     * @param  array-key  $key
     */
    private static function assertValid(AdminPlugin $plugin, int|string $key, mixed $entry): void
    {
        $where = "Plugin `{$plugin->name()}`, API controller `{$key}`";

        if (! is_string($key) || preg_match('/^[a-z][a-z0-9_-]*$/', $key) !== 1) {
            throw new InvalidArgumentException(
                "{$where}: the key is a URL segment, lowercase letters, digits, `_` and `-`, starting with a letter.",
            );
        }

        if (! is_array($entry)
            || ! is_string($entry['controller'] ?? null)
            || ! class_exists($entry['controller'])) {
            throw new InvalidArgumentException("{$where}: `controller` must be the name of an existing class.");
        }

        if (! is_array($entry['actions'] ?? null) || $entry['actions'] === []) {
            throw new InvalidArgumentException("{$where}: `actions` must list at least one action.");
        }
    }
}
