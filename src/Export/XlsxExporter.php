<?php

declare(strict_types=1);

namespace Dskripchenko\LaravelAdmin\Export;

use Dskripchenko\PhpExcel\Style\Style;
use Dskripchenko\PhpExcel\Xlsx\Writer;
use RuntimeException;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * The XLSX export, through php-excel (dskripchenko/php-excel, MIT).
 *
 * AdminServiceProvider registers it only when the package is installed;
 * without it this class is never loaded and the format list holds csv and
 * json.
 *
 * php-excel writes into the response as a stream, so it scales to hundreds of
 * thousands of rows without a noticeable memory footprint.
 */
final class XlsxExporter implements Exporter
{
    public function format(): string
    {
        return 'xlsx';
    }

    public function mimeType(): string
    {
        return 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
    }

    public function extension(): string
    {
        return 'xlsx';
    }

    public function export(iterable $rows, array $columns, string $filenameWithoutExt): StreamedResponse
    {
        if (! class_exists(Writer::class)) {
            throw new RuntimeException(
                'XLSX export requires dskripchenko/php-excel — composer require dskripchenko/php-excel',
            );
        }

        $filename = $filenameWithoutExt.'.'.$this->extension();

        return new StreamedResponse(
            function () use ($rows, $columns): void {
                $book = Writer::toOutput();
                $sheet = $book->addSheet('Sheet1');

                $sheet->addRow(array_values($columns), Style::new()->bold());

                foreach ($rows as $row) {
                    $values = [];
                    foreach (array_keys($columns) as $col) {
                        $value = data_get($row, $col);
                        $values[] = is_scalar($value) || $value === null
                            ? $value
                            : json_encode($value, JSON_UNESCAPED_UNICODE);
                    }
                    $sheet->addRow($values);
                }

                $book->close();
            },
            200,
            [
                'Content-Type' => $this->mimeType(),
                'Content-Disposition' => 'attachment; filename="'.$filename.'"',
            ],
        );
    }
}
