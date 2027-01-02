<?php

declare(strict_types=1);

namespace Dskripchenko\LaravelAdmin\Launcher;

use Illuminate\Database\Eloquent\Model;

/**
 * A person's own layout of the app launcher in one panel: the shortcuts they
 * pinned, in order, and the default ones they removed. See AppLauncher.
 *
 * @property int $id
 * @property string $owner_type
 * @property string $owner_id
 * @property string $panel
 * @property list<string>|null $pinned
 * @property list<string>|null $removed
 */
final class LauncherState extends Model
{
    protected $table = 'admin_launcher_states';

    protected $fillable = [
        'owner_type',
        'owner_id',
        'panel',
        'pinned',
        'removed',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'pinned' => 'array',
            'removed' => 'array',
        ];
    }

    /**
     * The person's row in the panel, new and unsaved when there is none yet.
     */
    public static function for(Model $user, string $panel): self
    {
        /** @var self $row */
        $row = self::query()->firstOrNew([
            'owner_type' => $user->getMorphClass(),
            'owner_id' => (string) $user->getKey(),
            'panel' => $panel,
        ]);

        return $row;
    }

    /**
     * The saved layout, without reading a row that is not there; null for a
     * person who never changed it.
     *
     * @return array{pinned: list<string>, removed: list<string>}|null
     */
    public static function layoutOf(?Model $user, string $panel): ?array
    {
        if ($user === null) {
            return null;
        }
        try {
            $row = self::query()
                ->where('owner_type', $user->getMorphClass())
                ->where('owner_id', (string) $user->getKey())
                ->where('panel', $panel)
                ->first();
        } catch (\Throwable) {
            // The package's migration has not been run yet: no saved layout.
            return null;
        }
        if ($row === null) {
            return null;
        }

        return [
            'pinned' => self::keys($row->pinned),
            'removed' => self::keys($row->removed),
        ];
    }

    /**
     * @return list<string>
     */
    private static function keys(mixed $value): array
    {
        return is_array($value) ? array_values(array_filter($value, 'is_string')) : [];
    }
}
