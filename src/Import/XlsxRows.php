<?php

declare(strict_types=1);

namespace Dskripchenko\LaravelAdmin\Import;

use DateTimeInterface;
use Dskripchenko\PhpExcel\Value\Formula;
use Dskripchenko\PhpExcel\Xlsx\Reader;
use RuntimeException;

/**
 * The rows of the first sheet of an XLSX file, through php-excel
 * (dskripchenko/php-excel). The first row holds the headers.
 *
 * A date comes as text (`Y-m-d`, with the time when it is not midnight), a
 * formula as its cached value, so a caller deals with scalars alone.
 */
final class XlsxRows
{
    public static function available(): bool
    {
        return class_exists(Reader::class);
    }

    /**
     * @return \Generator<int, list<mixed>>
     */
    public static function read(string $path): \Generator
    {
        if (! self::available()) {
            throw new RuntimeException(
                'XLSX import requires dskripchenko/php-excel — composer require dskripchenko/php-excel',
            );
        }

        $reader = Reader::open($path);
        $line = 0;
        foreach ($reader->rows() as $cells) {
            yield ++$line => array_map(self::scalar(...), $cells);
        }
    }

    private static function scalar(mixed $value): mixed
    {
        if ($value instanceof DateTimeInterface) {
            return $value->format($value->format('His') === '000000' ? 'Y-m-d' : 'Y-m-d H:i:s');
        }
        if ($value instanceof Formula) {
            return $value->cached;
        }

        return $value;
    }
}
