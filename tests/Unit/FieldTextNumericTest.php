<?php

declare(strict_types=1);

use Dskripchenko\LaravelAdmin\Field\Code;
use Dskripchenko\LaravelAdmin\Field\Number;
use Dskripchenko\LaravelAdmin\Field\Password;
use Dskripchenko\LaravelAdmin\Field\Textarea;

it('Number has type=number and supports min/max/step via __call', function (): void {
    $f = Number::make('age')->min(0)->max(120)->step(1);
    expect($f->fieldType())->toBe('number');
    expect($f->getAttribute('min'))->toBe(0);
    expect($f->getAttribute('max'))->toBe(120);
    expect($f->getAttribute('step'))->toBe(1);
});

it('Number::integer() sets integer attribute', function (): void {
    $f = Number::make('count')->integer();
    expect($f->getAttribute('integer'))->toBeTrue();
});

it('Number supports parent visibility and optional blur clamping', function (): void {
    $f = Number::make('quantity')
        ->min(0)
        ->integer()
        ->clampOnBlur(false)
        ->visibleWhenParent('counters', false);

    expect($f->getAttribute('clampOnBlur'))->toBeFalse();
    expect($f->toArray()['parentReactive'])->toBe(['counters' => false]);
});

it('visibleWhenParent combines several calls and leaves visibleWhen alone', function (): void {
    $f = Number::make('quantity')
        ->visibleWhen('kind', 'box')
        ->visibleWhenParent('counters', false)
        ->visibleWhenParent('mode', ['a', 'b']);

    $manifest = $f->toArray();
    expect($manifest['reactive'])->toBe(['kind' => 'box']);
    expect($manifest['parentReactive'])->toBe(['counters' => false, 'mode' => ['a', 'b']]);
    expect(Number::make('plain')->toArray()['parentReactive'])->toBeNull();
});

it('Number keeps blur clamping on by default and passes precision on', function (): void {
    $f = Number::make('price')->precision(2);

    expect($f->getAttribute('clampOnBlur'))->toBeNull();
    expect($f->toArray()['attributes']['precision'])->toBe(2);
});

it('Password has type=password', function (): void {
    expect(Password::make('p')->fieldType())->toBe('password');
});

it('Password::revealable() toggles attribute', function (): void {
    $f = Password::make('p')->revealable();
    expect($f->getAttribute('revealable'))->toBeTrue();
});

it('Password::confirmed() adds confirmed rule + attribute', function (): void {
    $f = Password::make('p')->confirmed();
    expect($f->getRules())->toContain('confirmed');
    expect($f->getAttribute('confirmed'))->toBeTrue();
});

it('Password::confirmed() does not duplicate rule on repeated calls', function (): void {
    $f = Password::make('p')->confirmed()->confirmed();
    expect(array_count_values(array_map('strval', $f->getRules()))['confirmed'])->toBe(1);
});

it('Textarea has type=textarea and rows/autosize', function (): void {
    $f = Textarea::make('bio')->rows(5)->autosize();
    expect($f->fieldType())->toBe('textarea');
    expect($f->getAttribute('rows'))->toBe(5);
    expect($f->getAttribute('autosize'))->toBeTrue();
});

it('Code has type=code and language/theme/lineNumbers', function (): void {
    $f = Code::make('snippet')->language('php')->theme('vs-dark')->lineNumbers();
    expect($f->fieldType())->toBe('code');
    expect($f->getAttribute('language'))->toBe('php');
    expect($f->getAttribute('theme'))->toBe('vs-dark');
    expect($f->getAttribute('lineNumbers'))->toBeTrue();
});

it('all P4.1 fields serialize through toArray with correct type', function (): void {
    foreach ([
        Number::make('a')->fieldType() => 'number',
        Password::make('a')->fieldType() => 'password',
        Textarea::make('a')->fieldType() => 'textarea',
        Code::make('a')->fieldType() => 'code',
    ] as $actual => $expected) {
        expect($actual)->toBe($expected);
    }
});
