<?php

declare(strict_types=1);

namespace Dskripchenko\LaravelAdmin\Infolist;

/**
 * A stored workbook, drawn read-only by SheetView of @dskripchenko/sheet:
 * the grid with its formats, merged cells, conditional formats and charts,
 * and the sheet tabs.
 *
 *     SheetEntry::make('budget')->height(420)->tabs(false)
 *
 * The value is the workbook's JSON. A Field\Sheet on a resource's form is
 * shown this way on its view page by itself.
 */
final class SheetEntry extends DocumentEntry
{
    public function entryType(): string
    {
        return 'sheet';
    }

    /** The sheet tabs under the grid; on by default. */
    public function tabs(bool $on = true): static
    {
        $this->attributes['tabs'] = $on;

        return $this;
    }

    /** The formula bar with the name box; on by default. */
    public function formulaBar(bool $on = true): static
    {
        $this->attributes['formulaBar'] = $on;

        return $this;
    }
}
