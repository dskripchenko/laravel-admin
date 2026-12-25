<?php

declare(strict_types=1);

namespace Dskripchenko\LaravelAdmin\Export\Pdf;

use Dskripchenko\PhpPdf\Build\DocumentBuilder;
use Dskripchenko\PhpPdf\Document;
use Dskripchenko\PhpPdf\Layout\Engine;
use Dskripchenko\PhpPdf\Pdf\PdfFont;
use Dskripchenko\PhpPdfFontsLiberation\LiberationFontProvider;
use RuntimeException;

/**
 * The php-pdf adapter (dskripchenko/php-pdf, MIT).
 *
 * The base-14 fonts php-pdf falls back to have no Cyrillic, so with
 * dskripchenko/php-pdf-fonts-liberation installed the text is set in
 * Liberation Sans. The default options come from
 * config('admin.exports.pdf.options.php-pdf'); `local_files` is off unless
 * asked for, so an `<img src>` cannot read a file of the server.
 */
final class PhpPdfRenderer implements PdfRenderer
{
    public function render(string $html, array $options = []): string
    {
        if (! class_exists(Document::class)) {
            throw new RuntimeException(
                'PDF rendering requires dskripchenko/php-pdf — composer require dskripchenko/php-pdf',
            );
        }

        $merged = array_merge((array) config('admin.exports.pdf.options.php-pdf', []), $options);

        $document = Document::fromHtml(
            $html,
            baseFontSizePt: (float) ($merged['font_size'] ?? 12.0),
            localFiles: (bool) ($merged['local_files'] ?? false),
        );

        return $document->toBytes(self::engine());
    }

    private static function engine(): ?Engine
    {
        if (! class_exists(LiberationFontProvider::class) || ! class_exists(DocumentBuilder::class)) {
            return null;
        }

        $fonts = new LiberationFontProvider;

        return new Engine(
            defaultFont: new PdfFont($fonts->resolve('LiberationSans')),
            boldFont: new PdfFont($fonts->resolve('LiberationSans-Bold')),
            italicFont: new PdfFont($fonts->resolve('LiberationSans-Italic')),
            boldItalicFont: new PdfFont($fonts->resolve('LiberationSans-BoldItalic')),
            fontProvider: $fonts,
        );
    }
}
