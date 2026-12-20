<?php

declare(strict_types=1);

namespace Dskripchenko\LaravelAdmin\Field;

use Dskripchenko\LaravelAdmin\Field\Rules\SheetWorkbook;
use InvalidArgumentException;

/**
 * A spreadsheet — SheetEditor of @dskripchenko/sheet — as a form field:
 * formulas, number formats, conditional formats, validation, charts, and
 * import and export of .xlsx and CSV files in the toolbar. The value is the
 * workbook as JSON: store it in a JSON or text column (MEDIUMTEXT or larger
 * for big workbooks). With an `array` cast on the column the value travels
 * as an object, without one as a JSON string; the field keeps whichever it
 * was given. It is submitted with the form like any field and checked by the
 * SheetWorkbook rule (added by the rules exporter).
 *
 *     Sheet::make('budget')
 *         ->title('Budget')
 *         ->height(560)
 *         ->currency('€')
 *         ->maxSize(1024 * 1024)
 *
 * @method $this readonly(bool $readonly = true)
 */
final class Sheet extends Field
{
    public function fieldType(): string
    {
        return 'sheet';
    }

    /** The editor's height: 560 (px) or '70vh'; 480px by default. */
    public function height(int|string $height): static
    {
        $this->attributes['height'] = is_int($height) ? $height.'px' : $height;

        return $this;
    }

    /** The toolbar; on by default. */
    public function toolbar(bool $on = true): static
    {
        $this->attributes['toolbar'] = $on;

        return $this;
    }

    /** The formula bar with the name box; on by default. */
    public function formulaBar(bool $on = true): static
    {
        $this->attributes['formulaBar'] = $on;

        return $this;
    }

    /** The sheet tabs; on by default. */
    public function tabs(bool $on = true): static
    {
        $this->attributes['tabs'] = $on;

        return $this;
    }

    /** The status bar with the sum and average of a selection; on by default. */
    public function statusBar(bool $on = true): static
    {
        $this->attributes['statusBar'] = $on;

        return $this;
    }

    /** The symbol the toolbar's currency button writes. */
    public function currency(string $symbol): static
    {
        $this->attributes['currency'] = $symbol;

        return $this;
    }

    /** The name, without extension, that "Save as .xlsx" and "Save as CSV" give the file. */
    public function fileName(string $name): static
    {
        $this->attributes['fileName'] = $name;

        return $this;
    }

    /**
     * The largest workbook the server accepts, in bytes of its JSON; 5 MB by
     * default. Keep it within the column: a TEXT column holds 64 KB,
     * MEDIUMTEXT 16 MB.
     */
    public function maxSize(int $bytes): static
    {
        if ($bytes <= 0) {
            throw new InvalidArgumentException("sheet->maxSize() must be positive, {$bytes} given");
        }
        $this->attributes['maxSize'] = $bytes;

        return $this;
    }

    /** The rule that checks a submitted workbook. */
    public function modelRule(): SheetWorkbook
    {
        $max = $this->attributes['maxSize'] ?? null;

        return new SheetWorkbook(is_int($max) ? $max : SheetWorkbook::DEFAULT_MAX_BYTES);
    }

    /**
     * The workbook rule for a validator of your own:
     * `'budget' => ['required', Sheet::rule()]`.
     *
     * @param  int  $maxBytes  The largest workbook accepted, in bytes of JSON.
     */
    public static function rule(int $maxBytes = SheetWorkbook::DEFAULT_MAX_BYTES): SheetWorkbook
    {
        return new SheetWorkbook($maxBytes);
    }
}
