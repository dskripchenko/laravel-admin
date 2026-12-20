<?php

declare(strict_types=1);

use Dskripchenko\LaravelAdmin\Field\Rules\SheetWorkbook;
use Dskripchenko\LaravelAdmin\Field\Sheet;
use Dskripchenko\LaravelAdmin\Field\ValidationRulesExporter;
use Dskripchenko\LaravelAdmin\Infolist\SheetEntry;
use Illuminate\Support\Facades\Validator;

/** @return array<string, mixed> */
function sheetBook(): array
{
    return [
        'version' => 1,
        'sheets' => [
            ['name' => 'Budget', 'cells' => ['A1' => ['v' => 'Total'], 'B1' => ['f' => 'SUM(B2:B3)', 'v' => 7]]],
            ['name' => 'Notes'],
        ],
    ];
}

/** The first validation message for $value under $rule, or null when it passes. */
function sheetRuleError(mixed $value, object $rule): ?string
{
    $validator = Validator::make(['v' => $value], ['v' => [$rule]]);

    return $validator->fails() ? $validator->errors()->first('v') : null;
}

it('serializes the sheet field with its options', function (): void {
    $array = Sheet::make('budget')
        ->title('Budget')
        ->height(560)
        ->toolbar(false)
        ->formulaBar(false)
        ->tabs(false)
        ->statusBar(false)
        ->currency('€')
        ->fileName('budget-2026')
        ->maxSize(1024)
        ->readonly()
        ->toArray();

    expect($array['type'])->toBe('sheet')
        ->and($array['label'])->toBe('Budget')
        ->and($array['attributes'])->toMatchArray([
            'height' => '560px',
            'toolbar' => false,
            'formulaBar' => false,
            'tabs' => false,
            'statusBar' => false,
            'currency' => '€',
            'fileName' => 'budget-2026',
            'maxSize' => 1024,
            'readonly' => true,
        ])
        ->and(fn () => Sheet::make('b')->maxSize(0))->toThrow(InvalidArgumentException::class, 'sheet->maxSize()');
});

it('accepts a workbook as an object, as a JSON string, and an empty value', function (): void {
    $rule = new SheetWorkbook;

    expect(sheetRuleError(sheetBook(), $rule))->toBeNull()
        ->and(sheetRuleError(json_encode(sheetBook()), $rule))->toBeNull()
        ->and(sheetRuleError(null, $rule))->toBeNull()
        ->and(sheetRuleError('', $rule))->toBeNull()
        ->and(sheetRuleError([], $rule))->toBeNull();
});

it('rejects what is not a workbook', function (mixed $value, string $message): void {
    expect(sheetRuleError($value, new SheetWorkbook))->toContain($message);
})->with([
    'a number' => [42, 'JSON string or an object'],
    'broken JSON' => ['{ nope', 'not readable JSON'],
    'a list' => ['[1, 2]', 'must be a JSON object'],
    'no version' => [['sheets' => [['name' => 'A']]], 'Unknown workbook version'],
    'another version' => [['version' => 7, 'sheets' => [['name' => 'A']]], 'Unknown workbook version'],
    'no sheets' => [['version' => 1, 'sheets' => []], 'from 1 to 256 sheets'],
    'sheets not a list' => [['version' => 1, 'sheets' => ['a' => ['name' => 'A']]], 'from 1 to 256 sheets'],
    'a sheet without a name' => [['version' => 1, 'sheets' => [['cells' => []]]], 'must have a name'],
    'a blank name' => [['version' => 1, 'sheets' => [['name' => '  ']]], 'must have a name'],
    'a repeated name, whatever the case' => [['version' => 1, 'sheets' => [['name' => 'Data'], ['name' => 'DATA']]], 'repeated: DATA'],
    'cells that are not an object' => [['version' => 1, 'sheets' => [['name' => 'A', 'cells' => 'x']]], 'must be an object'],
]);

it('rejects a workbook over the size cap, as an object or as text', function (): void {
    $json = (string) json_encode(sheetBook());

    expect(sheetRuleError($json, new SheetWorkbook(100)))->toContain('too large')
        ->and(sheetRuleError(sheetBook(), new SheetWorkbook(100)))->toContain('too large')
        ->and(sheetRuleError($json, new SheetWorkbook(strlen($json))))->toBeNull()
        ->and(sheetRuleError($json, Sheet::rule(100)))->toContain('too large')
        ->and(sheetRuleError($json, Sheet::rule()))->toBeNull();
});

it('exports the workbook rule, with the field\'s own cap', function (): void {
    $rules = ValidationRulesExporter::export([
        Sheet::make('budget')->required()->maxSize(100),
        Sheet::make('plain'),
    ]);

    $rule = collect($rules['budget'])->first(fn ($r) => $r instanceof SheetWorkbook);
    expect($rules['budget'])->toContain('required')
        ->and($rule)->toBeInstanceOf(SheetWorkbook::class)
        ->and($rules['plain'])->toContain('nullable')
        ->and(Validator::make(['budget' => sheetBook()], $rules)->fails())->toBeTrue()
        ->and(Validator::make(['plain' => sheetBook()], ['plain' => $rules['plain']])->passes())->toBeTrue();
});

it('serializes the sheet entry', function (): void {
    $entry = SheetEntry::make('budget')->height(420)->tabs(false)->formulaBar(false)->toArray();

    expect($entry['type'])->toBe('sheet')
        ->and($entry['attributes'])->toMatchArray(['height' => '420px', 'tabs' => false, 'formulaBar' => false]);
});
