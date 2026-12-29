<?php

declare(strict_types=1);

namespace Dskripchenko\LaravelAdmin\Plugin;

use Illuminate\Http\Request;

/**
 * An AdminPlugin that ships a script for the panel's frontend.
 *
 * The panel loads the plugin's assets in the shell, after its own bundle, and
 * hands the config to the plugin's script as `bootstrap.extensions[name]`. The
 * script installs itself through the frontend API (`window.__ADMIN_PLUGINS__`),
 * which gives it a narrow context and a typed event bus, not the panel's
 * stores or components.
 *
 * Only the plugins of the panel being rendered are asked.
 */
interface ProvidesFrontend
{
    /**
     * The publish tag `admin:publish` copies along with the panel's own files.
     * A plugin's service provider registers its built assets under it:
     *
     *     $this->publishes([__DIR__.'/../public' => public_path('vendor/my-plugin')],
     *         ProvidesFrontend::PUBLISH_TAG);
     */
    public const PUBLISH_TAG = 'admin-plugin-assets';

    /**
     * The URLs of the plugin's assets, as the shell should print them. They
     * come after the panel's own assets, so the panel's bundle runs first.
     *
     * @return array{js?: list<string>, css?: list<string>}
     */
    public function frontendAssets(): array;

    /**
     * What the plugin's script reads as `ctx.config`. It travels in the
     * bootstrap, so it must be JSON-serializable and must not hold secrets:
     * the page's source shows it to everyone who may open the panel.
     *
     * @return array<string, mixed>
     */
    public function frontendConfig(?Request $request = null): array;
}
