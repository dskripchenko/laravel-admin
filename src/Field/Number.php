<?php

declare(strict_types=1);

namespace Dskripchenko\LaravelAdmin\Field;

/**
 * A numeric field with min, max and step.
 *
 * The SPA renders it as `<input type="number">`. The validation gains
 * `numeric` or `integer` automatically when ValidationRulesExporter exports
 * it.
 *
 * @method $this min(int|float $min)
 * @method $this max(int|float $max)
 * @method $this step(int|float $step)
 * @method $this precision(int $precision)
 * @method $this prefix(string $prefix)
 * @method $this suffix(string $suffix)
 */
final class Number extends Field
{
    public function fieldType(): string
    {
        return 'number';
    }

    /**
     * The integer mode; floats by default.
     */
    public function integer(bool $integer = true): static
    {
        $this->attributes['integer'] = $integer;

        return $this;
    }

    /**
     * Controls whether a typed value is pulled into min/max when the input
     * loses focus. On by default. Off, the typed value is kept so that the
     * server-side validation can answer it; the stepper buttons and the arrow
     * keys still stay within min/max.
     */
    public function clampOnBlur(bool $clamp = true): static
    {
        $this->attributes['clampOnBlur'] = $clamp;

        return $this;
    }
}
