<?php

declare(strict_types=1);

namespace Dskripchenko\LaravelAdmin\Plugin;

use Illuminate\Http\Request;

/**
 * What the registered plugins add to the panel's frontend.
 *
 * It asks the plugins that implement ProvidesFrontend, and only those of the
 * panel being rendered. A plugin that fails is reported and skipped: a broken
 * extension must not take the panel down with it.
 */
final class FrontendExtensions
{
    public function __construct(private readonly PluginRegistry $plugins) {}

    /**
     * @return array{css: list<string>, js: list<string>}
     */
    public function assets(string $panel): array
    {
        $css = [];
        $js = [];

        foreach ($this->providers($panel) as $plugin) {
            try {
                $assets = $plugin->frontendAssets();
            } catch (\Throwable $e) {
                report($e);

                continue;
            }

            $css = [...$css, ...($assets['css'] ?? [])];
            $js = [...$js, ...($assets['js'] ?? [])];
        }

        $nonEmpty = static fn (string $url): bool => $url !== '';

        return [
            'css' => array_values(array_unique(array_filter($css, $nonEmpty))),
            'js' => array_values(array_unique(array_filter($js, $nonEmpty))),
        ];
    }

    /**
     * The bootstrap's `extensions`: the plugin's name mapped to its config.
     *
     * @return array<string, array<string, mixed>>
     */
    public function config(string $panel, ?Request $request = null): array
    {
        $out = [];

        foreach ($this->providers($panel) as $plugin) {
            try {
                $out[$plugin->name()] = $plugin->frontendConfig($request);
            } catch (\Throwable $e) {
                report($e);
            }
        }

        return $out;
    }

    /**
     * @return list<AdminPlugin&ProvidesFrontend>
     */
    private function providers(string $panel): array
    {
        $out = [];
        foreach ($this->plugins->instances($panel) as $plugin) {
            if ($plugin instanceof ProvidesFrontend) {
                $out[] = $plugin;
            }
        }

        return $out;
    }
}
