<?php

declare(strict_types=1);

namespace Dskripchenko\LaravelAdmin\Launcher;

use Dskripchenko\LaravelAdmin\Permission\PermissionCheck;
use Dskripchenko\LaravelAdmin\Permission\RolePreview;
use InvalidArgumentException;

/**
 * One shortcut of the app launcher (the grid in the top bar's side panel):
 * a link to another application of the family or to any outside page.
 *
 *   LauncherApp::make('docs', 'Documentation')
 *       ->icon('book-open')
 *       ->href('https://docs.example.com')
 *       ->blank()
 *       ->group('Resources')
 *       ->badge('https://docs.example.com/api/v1/badge/count');
 *
 * `mode` decides who controls the shortcut: a required one is always in the
 * panel and cannot be removed, a default one is there until the person removes
 * it, an optional one waits in the "Available" list until they add it.
 *
 * The address is an absolute `http(s)` URL or a path on this host; any other
 * scheme (`javascript:`, `data:`) is refused at once. The label is printed as
 * text and the icon is a name from the panel's icon registry.
 */
final class LauncherApp
{
    public const REQUIRED = 'required';

    public const DEFAULT = 'default';

    public const OPTIONAL = 'optional';

    public const REGISTRY = 'registry';

    public const CUSTOM = 'custom';

    private string $href = '';

    private ?string $icon = null;

    private string $target = 'same';

    private ?string $group = null;

    private string $mode = self::DEFAULT;

    private int $order = 100;

    /** @var list<string> */
    private array $permissions = [];

    /** @var list<string> */
    private array $roles = [];

    private ?string $badge = null;

    private string $source = self::REGISTRY;

    private function __construct(
        private readonly string $key,
        private readonly string $label,
    ) {}

    public static function make(string $key, string $label): self
    {
        if (preg_match('/^[a-z0-9][a-z0-9._-]{0,63}$/', $key) !== 1) {
            throw new InvalidArgumentException("The launcher key [{$key}] must be 1-64 characters of [a-z0-9._-], starting with a letter or a digit.");
        }
        if (trim($label) === '') {
            throw new InvalidArgumentException("The launcher app [{$key}] needs a label.");
        }

        return new self($key, $label);
    }

    /**
     * Whether an address may be opened from the launcher: an absolute
     * `http(s)` URL with a host, or a path on this host (`/tasks`, not the
     * protocol-relative `//host`).
     */
    public static function isSafeHref(string $href): bool
    {
        if ($href === '' || preg_match('/[\s\x00-\x1F\x7F\\\\]/', $href) === 1) {
            return false;
        }
        if ($href[0] === '/') {
            return ! str_starts_with($href, '//');
        }
        if (preg_match('#^https?://#i', $href) !== 1) {
            return false;
        }
        $host = parse_url($href, PHP_URL_HOST);

        return is_string($host) && $host !== '';
    }

    public function href(string $href): self
    {
        if (! self::isSafeHref($href)) {
            throw new InvalidArgumentException("The launcher app [{$this->key}] has an address that is neither http(s) nor a path: [{$href}].");
        }
        $this->href = $href;

        return $this;
    }

    public function icon(?string $icon): self
    {
        $this->icon = $icon;

        return $this;
    }

    public function blank(bool $blank = true): self
    {
        $this->target = $blank ? 'blank' : 'same';

        return $this;
    }

    public function group(?string $group): self
    {
        $this->group = $group;

        return $this;
    }

    /**
     * Always in the panel, first; the person cannot remove or move it.
     */
    public function required(): self
    {
        $this->mode = self::REQUIRED;

        return $this;
    }

    /**
     * In the panel until the person removes it (the default).
     */
    public function pinned(): self
    {
        $this->mode = self::DEFAULT;

        return $this;
    }

    /**
     * Waits in the "Available" list until the person adds it.
     */
    public function optional(): self
    {
        $this->mode = self::OPTIONAL;

        return $this;
    }

    public function order(int $order): self
    {
        $this->order = $order;

        return $this;
    }

    /**
     * The permissions that show the shortcut: one of them is enough, the rule
     * the menu uses for a node.
     *
     * @param  list<string>|string  $permissions
     */
    public function can(array|string $permissions): self
    {
        $this->permissions = array_values(array_filter((array) $permissions));

        return $this;
    }

    /**
     * The role slugs that show the shortcut: one of them is enough. Together
     * with {@see can()} a person needs to satisfy both.
     *
     * @param  list<string>|string  $roles
     */
    public function roles(array|string $roles): self
    {
        $this->roles = array_values(array_filter((array) $roles));

        return $this;
    }

    /**
     * The address that answers `{ success, payload: { count } }`: the number
     * over the shortcut. Without it the shortcut has no counter and the panel
     * asks nothing.
     */
    public function badge(?string $url): self
    {
        if ($url !== null && ! self::isSafeHref($url)) {
            throw new InvalidArgumentException("The launcher app [{$this->key}] has a counter address that is neither http(s) nor a path: [{$url}].");
        }
        $this->badge = $url;

        return $this;
    }

    public function source(string $source): self
    {
        $this->source = $source === self::CUSTOM ? self::CUSTOM : self::REGISTRY;

        return $this;
    }

    public function key(): string
    {
        return $this->key;
    }

    public function mode(): string
    {
        return $this->mode;
    }

    public function orderValue(): int
    {
        return $this->order;
    }

    public function hasAddress(): bool
    {
        return $this->href !== '';
    }

    /**
     * Whether the person may see the shortcut.
     */
    public function allowedFor(?object $user): bool
    {
        if (! PermissionCheck::allowsAny($this->permissions, $user)) {
            return false;
        }
        if ($this->roles === []) {
            return true;
        }
        if ($user === null) {
            return false;
        }
        $held = [];
        $preview = $user instanceof \Illuminate\Database\Eloquent\Model
            ? app(RolePreview::class)->roleFor($user)
            : null;
        if ($preview !== null) {
            $held[] = (string) $preview->slug;
        } elseif (isset($user->roles)) {
            foreach ($user->roles as $role) {
                $held[] = (string) $role->slug;
            }
        }

        return array_intersect($this->roles, $held) !== [];
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(): array
    {
        return [
            'key' => $this->key,
            'label' => __($this->label),
            'icon' => $this->icon,
            'href' => $this->href,
            'target' => $this->target,
            'group' => $this->group === null ? null : __($this->group),
            'mode' => $this->mode,
            'order' => $this->order,
            'badge' => $this->badge,
            'source' => $this->source,
        ];
    }
}
