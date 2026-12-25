<?php

declare(strict_types=1);

namespace Dskripchenko\LaravelAdmin\Export\Pdf;

/**
 * The contract of a PDF renderer.
 *
 * The built-in implementation is PhpPdfRenderer (dskripchenko/php-pdf).
 * AdminServiceProvider uses it when php-pdf is installed; to use another
 * renderer, register a PdfExporter of your own around it.
 */
interface PdfRenderer
{
    /**
     * Renders an HTML string into a PDF binary.
     *
     * @param  array<string, mixed>  $options  Driver-specific: format, margin and so on.
     */
    public function render(string $html, array $options = []): string;
}
