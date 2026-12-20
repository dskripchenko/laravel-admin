<?php

declare(strict_types=1);

namespace Dskripchenko\LaravelAdmin\Field\Rules;

use Closure;
use Illuminate\Contracts\Validation\ValidationRule;
use JsonException;

/**
 * The value is a workbook of @dskripchenko/sheet: a JSON object (an array
 * once decoded, or a JSON string) with `"version": 1` and a list of sheets,
 * each with a unique name, and no larger than the cap (5 MB of JSON by
 * default).
 *
 * This is the shape, not the whole model: the editor's own parser refuses
 * what is wrong inside a cell, a chart or a style when it opens the workbook.
 *
 * An empty value passes: whether the field is required is up to `required`.
 *
 *     'budget' => ['required', new SheetWorkbook],
 *     'budget' => [new SheetWorkbook(maxBytes: 1024 * 1024)],
 */
final class SheetWorkbook implements ValidationRule
{
    /** The default size cap: 5 MB. */
    public const DEFAULT_MAX_BYTES = 5 * 1024 * 1024;

    /** The workbook format version this rule knows. */
    public const VERSION = 1;

    /** The most sheets a workbook may have. */
    public const MAX_SHEETS = 256;

    /**
     * @param  int  $maxBytes  The largest workbook accepted, in bytes of JSON.
     */
    public function __construct(private readonly int $maxBytes = self::DEFAULT_MAX_BYTES) {}

    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        if ($value === null || $value === '' || $value === []) {
            return;
        }

        if (! is_string($value) && ! is_array($value)) {
            $fail((string) __('Книга должна быть JSON-строкой или объектом.'));

            return;
        }

        try {
            $json = is_string($value) ? $value : json_encode($value, JSON_THROW_ON_ERROR);
            if (strlen($json) > $this->maxBytes) {
                $fail((string) __('Книга слишком большая: не более :max КБ.', ['max' => (string) max(1, intdiv($this->maxBytes, 1024))]));

                return;
            }
            $workbook = is_string($value) ? json_decode($value, true, 512, JSON_THROW_ON_ERROR) : $value;
        } catch (JsonException $e) {
            $fail((string) __('Книга не читается как JSON: :error', ['error' => $e->getMessage()]));

            return;
        }

        if (! is_array($workbook) || array_is_list($workbook)) {
            $fail((string) __('Книга должна быть JSON-объектом.'));

            return;
        }

        if (($workbook['version'] ?? null) !== self::VERSION) {
            $fail((string) __('Неизвестная версия книги: нужна :version.', ['version' => (string) self::VERSION]));

            return;
        }

        $sheets = $workbook['sheets'] ?? null;
        if (! is_array($sheets) || ! array_is_list($sheets) || $sheets === [] || count($sheets) > self::MAX_SHEETS) {
            $fail((string) __('В книге должно быть от 1 до :max листов.', ['max' => (string) self::MAX_SHEETS]));

            return;
        }

        $seen = [];
        foreach ($sheets as $sheet) {
            $name = is_array($sheet) ? ($sheet['name'] ?? null) : null;
            if (! is_string($name) || trim($name) === '') {
                $fail((string) __('У каждого листа должно быть имя.'));

                return;
            }
            $key = mb_strtolower($name);
            if (isset($seen[$key])) {
                $fail((string) __('Имя листа повторяется: :name.', ['name' => $name]));

                return;
            }
            $seen[$key] = true;
            if (isset($sheet['cells']) && ! is_array($sheet['cells'])) {
                $fail((string) __('Ячейки листа :name должны быть объектом.', ['name' => $name]));

                return;
            }
        }
    }
}
