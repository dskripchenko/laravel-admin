<?php

declare(strict_types=1);

namespace Dskripchenko\LaravelAdmin\Plugin;

/**
 * An AdminPlugin that adds controllers to the panel's API.
 *
 * The controllers are served under the panel's API prefix, as the panel's own
 * ones are: `/api/admin/{key}/{action}`. They sit behind the panel's
 * authentication and middleware, they take part in the panel's OpenAPI
 * document (`/api/doc`, `api:lint`) and in demo mode's read-only guard.
 *
 * Only the plugins of the panel being compiled are asked.
 */
interface ProvidesApi
{
    /**
     * The controllers to add, in the format of `AdminApi::getMethods()`:
     *
     *     return [
     *         'mascot' => [
     *             'controller' => MascotController::class,
     *             'actions' => [
     *                 'show' => ['method' => ['get']],
     *                 'update' => ['method' => ['post'], 'middleware' => [...]],
     *             ],
     *         ],
     *     ];
     *
     * The key is the URL segment: lowercase letters, digits, `_` and `-`. A
     * key the panel already serves — a built-in controller, the slug of a
     * resource, a settings page (`settings_{slug}`) or a screen, or another
     * plugin's — is an error at start, not a quiet replacement.
     *
     * The actions' docblocks (`@input`, `@output`, `@security`, `@response`)
     * make the document; the controller should extend
     * `Dskripchenko\LaravelApi\Controllers\ApiController`.
     *
     * It runs while the routes are being built, so it must not need the
     * request or the database.
     *
     * @return array<string, array<string, mixed>>
     */
    public function apiControllers(): array;
}
