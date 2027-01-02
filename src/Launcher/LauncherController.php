<?php

declare(strict_types=1);

namespace Dskripchenko\LaravelAdmin\Launcher;

use Dskripchenko\LaravelAdmin\Panel\Panels;
use Dskripchenko\LaravelApi\Controllers\ApiController;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Symfony\Component\HttpFoundation\Response;

/**
 * The app launcher: the shortcuts a person sees in the top bar's side panel
 * and their own layout of them (the pinned ones in order, the defaults they
 * removed), kept on the server in `admin_launcher_states`.
 *
 * What is handed back has passed the person's permissions and roles first: a
 * shortcut they may not see is in no answer, and cannot be pinned.
 */
final class LauncherController extends ApiController
{
    public function __construct(private readonly AppLauncher $launcher) {}

    /**
     * The shortcuts in the person's panel and the ones they can add.
     *
     * @output object $payload
     * @output array  $payload.pinned
     * @output array  $payload.available
     *
     * @security AdminSession
     *
     * @response 200 {LauncherStateResponse}
     */
    public function state(Request $request): JsonResponse
    {
        $user = $this->user();
        if ($user === null) {
            return $this->unauthenticated();
        }

        return $this->success($this->launcher->payload($user, Panels::current()->id) ?? ['pinned' => [], 'available' => []]);
    }

    /**
     * Saves the layout: the keys of the pinned shortcuts in the order they
     * are to follow. The required ones need no mention; an unknown key or one
     * the person may not see is dropped. The answer is the layout as saved.
     *
     * @input array $pinned
     *
     * @output object $payload
     *
     * @security AdminSession
     *
     * @response 200 {LauncherStateResponse}
     * @response 422 {ValidationErrorResponse}
     */
    public function layout(Request $request): JsonResponse
    {
        $data = $request->validate([
            'pinned' => ['present', 'array', 'max:200'],
            'pinned.*' => ['string', 'max:64'],
        ]);
        $user = $this->user();
        if ($user === null) {
            return $this->unauthenticated();
        }
        $resolved = $this->launcher->save($user, Panels::current()->id, array_values($data['pinned']));

        return $this->success($this->launcher->serialize($resolved));
    }

    /**
     * Back to the defaults.
     *
     * @output object $payload
     *
     * @security AdminSession
     *
     * @response 200 {LauncherStateResponse}
     */
    public function reset(Request $request): JsonResponse
    {
        $user = $this->user();
        if ($user === null) {
            return $this->unauthenticated();
        }
        $resolved = $this->launcher->reset($user, Panels::current()->id);

        return $this->success($this->launcher->serialize($resolved));
    }

    private function user(): ?Model
    {
        $user = Auth::guard(Panels::currentGuard())->user();

        return $user instanceof Model ? $user : null;
    }

    private function unauthenticated(): JsonResponse
    {
        return $this->error([
            'errorKey' => 'unauthenticated',
            'message' => 'Unauthenticated',
        ], Response::HTTP_UNAUTHORIZED);
    }
}
