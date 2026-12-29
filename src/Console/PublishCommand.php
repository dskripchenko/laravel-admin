<?php

declare(strict_types=1);

namespace Dskripchenko\LaravelAdmin\Console;

use Dskripchenko\LaravelAdmin\Plugin\ProvidesFrontend;
use Dskripchenko\LaravelAdmin\Support\PrebuiltAssets;
use Illuminate\Console\Command;
use Illuminate\Support\ServiceProvider;

/**
 * Republishes the prebuilt admin frontend to public/vendor/admin, and the
 * assets of the frontend plugins next to it.
 *
 * Run it after every package update — `admin:install` offers to add it to
 * composer.json's post-update-cmd — so the SPA matches the API it talks to.
 * A plugin's assets ride on the same run: a plugin that registers them under
 * ProvidesFrontend::PUBLISH_TAG needs no step of its own in the host's deploy.
 */
final class PublishCommand extends Command
{
    /**
     * @var string
     */
    protected $signature = 'admin:publish';

    /**
     * @var string
     */
    protected $description = 'Publish the prebuilt admin frontend and the frontend plugins\' assets';

    public function handle(): int
    {
        if (is_link(PrebuiltAssets::publishedPath())) {
            $this->components->info('public/vendor/admin is a symlink (admin:link) — nothing to publish.');
        } else {
            $code = $this->callSilent('vendor:publish', [
                '--tag' => 'admin-assets',
                '--force' => true,
            ]);

            if ($code !== self::SUCCESS || ! PrebuiltAssets::isPublished()) {
                $this->components->error('The admin frontend could not be published.');

                return self::FAILURE;
            }

            $this->components->info('The admin frontend is published to public/vendor/admin.');
        }

        return $this->publishPluginAssets();
    }

    /**
     * Plugin assets are independent of the panel's own: they go out even when
     * public/vendor/admin is a symlink to the package.
     */
    private function publishPluginAssets(): int
    {
        // Not pathsToPublish(): for a tag nobody registered it falls back to
        // every path of every provider.
        if (! in_array(ProvidesFrontend::PUBLISH_TAG, ServiceProvider::publishableGroups(), true)) {
            return self::SUCCESS;
        }

        $code = $this->callSilent('vendor:publish', [
            '--tag' => ProvidesFrontend::PUBLISH_TAG,
            '--force' => true,
        ]);

        if ($code !== self::SUCCESS) {
            $this->components->error('The frontend plugins\' assets could not be published.');

            return self::FAILURE;
        }

        $this->components->info('The frontend plugins\' assets are published.');

        return self::SUCCESS;
    }
}
