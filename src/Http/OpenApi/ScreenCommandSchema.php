<?php

declare(strict_types=1);

namespace Dskripchenko\LaravelAdmin\Http\OpenApi;

use Dskripchenko\LaravelAdmin\Screen\Screen;
use Dskripchenko\LaravelApi\Operations\Doc\DocLine;
use Dskripchenko\LaravelApi\Operations\Doc\OperationDocParser;
use Dskripchenko\LaravelApi\Operations\Schema\FieldSchemas;
use ReflectionClass;
use ReflectionException;
use ReflectionMethod;

/**
 * The request schema of `runMethod` for one screen: its commands, one by one.
 *
 * One ScreenController serves every screen, so its docblock can only say that
 * `method` is a string. laravel-api asks `@input [operationSchema]` once per
 * route with the screen's slug in the context; this class answers for one
 * screen from the docblocks of its command methods. A command's docblock
 * carries its summary and its `@input` lines, for example
 * `@input string $body The text, 1 to 2000 characters` and
 * `@input integer ?$parent_id The comment it answers`.
 *
 * `@input` names the keys of `payload`, the state the method receives as its
 * first argument. A key of the button's own parameters, the second argument,
 * carries the prefix `params.`: `@input string $params.ref`.
 */
final class ScreenCommandSchema
{
    /**
     * The public, non-static methods of the screen that `runMethod` may call,
     * by name, without the ones the framework's own base classes declare.
     *
     * `runMethod` accepts any public method that is not reserved, so
     * `saveMethod`, and `period` or `widgets` of a dashboard, answer as well. They
     * are the screen's machinery, not its commands, and the reference leaves them
     * out, the ones a screen implements or overrides included. A method the
     * screen adds itself stays.
     *
     * @param  class-string<Screen>  $class
     * @return array<string, ReflectionMethod>
     */
    public static function commands(string $class): array
    {
        $reserved = Screen::reservedMethods();
        $commands = [];

        foreach ((new ReflectionClass($class))->getMethods(ReflectionMethod::IS_PUBLIC) as $method) {
            $name = $method->getName();
            if ($method->isStatic() || $method->isAbstract() || str_starts_with($name, '__') || in_array($name, $reserved, true) || self::isFrameworkMachinery($method)) {
                continue;
            }
            $commands[$name] = $method;
        }

        ksort($commands);

        return $commands;
    }

    /**
     * Whether the method comes from an abstract class of this package (`Screen`,
     * `DashboardScreen`) and a screen merely inherits or implements it: it is
     * the method that first declares it, at the root of its prototypes, that counts.
     */
    private static function isFrameworkMachinery(ReflectionMethod $method): bool
    {
        $root = $method;
        while (true) {
            try {
                $root = $root->getPrototype();
            } catch (ReflectionException) {
                break;
            }
        }
        $origin = $root->getDeclaringClass();

        return ($origin->isAbstract() || $origin->isInterface()) && str_starts_with($origin->getName(), 'Dskripchenko\\LaravelAdmin\\');
    }

    /**
     * The commands whose docblock says nothing about them: no summary and no
     * `@input`. A test of a package's screens asks for an empty list.
     *
     * @param  class-string<Screen>  $class
     * @return list<string>
     */
    public static function undeclared(string $class): array
    {
        $names = [];
        foreach (self::commands($class) as $name => $method) {
            $doc = OperationDocParser::parse($method->getDocComment());
            if ($doc->summary === '' && $doc->inputs() === []) {
                $names[] = $name;
            }
        }

        return $names;
    }

    /**
     * The `runMethod` body of a screen: the commands it has and what each one reads.
     *
     * @param  class-string<Screen>  $class
     * @return array<string, mixed>
     */
    public static function forRunMethod(string $class): array
    {
        $commands = self::commands($class);
        if ($commands === []) {
            return [];
        }

        $branches = [];
        foreach ($commands as $name => $method) {
            $branches[] = self::branch($name, $method);
        }

        return [
            'type' => 'object',
            'properties' => [
                'method' => [
                    'type' => 'string',
                    'description' => 'The command to call',
                    'enum' => array_keys($commands),
                ],
            ],
            'required' => ['method'],
            'oneOf' => $branches,
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private static function branch(string $name, ReflectionMethod $method): array
    {
        $doc = OperationDocParser::parse($method->getDocComment());

        $payload = [];
        $params = [];
        foreach ($doc->inputs() as $line) {
            if ($line->kind() !== DocLine::FIELD) {
                continue;
            }
            $parts = $line->parts();
            $variable = (string) ($parts['variable'] ?? '');
            if (str_starts_with($variable, 'params.')) {
                $parts['variable'] = substr($variable, strlen('params.'));
                $params[] = $parts;
            } else {
                $payload[] = $parts;
            }
        }

        $branch = [
            'title' => $name,
            'type' => 'object',
            'properties' => ['method' => ['type' => 'string', 'enum' => [$name]]],
            'required' => ['method'],
        ];
        $description = trim($doc->summary."\n\n".$doc->description);
        if ($description !== '') {
            $branch['description'] = $description;
        }

        foreach (['payload' => $payload, 'params' => $params] as $key => $lines) {
            if ($lines === []) {
                continue;
            }
            $schema = FieldSchemas::objectSchema($lines);
            $branch['properties'][$key] = $schema;
            if (($schema['required'] ?? []) !== []) {
                $branch['required'][] = $key;
            }
        }

        return $branch;
    }
}
