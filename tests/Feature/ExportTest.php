<?php

declare(strict_types=1);

use Dskripchenko\LaravelAdmin\Export\CsvExporter;
use Dskripchenko\LaravelAdmin\Export\Exporter;
use Dskripchenko\LaravelAdmin\Export\ExporterRegistry;
use Dskripchenko\LaravelAdmin\Export\XlsxExporter;
use Dskripchenko\LaravelAdmin\Http\AdminApi;
use Dskripchenko\LaravelAdmin\Models\AdminUser;
use Dskripchenko\LaravelAdmin\Permission\Models\Role;
use Dskripchenko\LaravelAdmin\Resource\ResourceRegistry;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

beforeEach(function (): void {
    /** @var ResourceRegistry $rr */
    $rr = app(ResourceRegistry::class);
    $rr->clear();
    $rr->add(TestUserResource::class);
    AdminApi::clearCache();

    Schema::create('users', function (Blueprint $t): void {
        $t->id();
        $t->string('name');
        $t->string('email')->unique();
        $t->string('password');
        $t->timestamps();
    });

    $admin = AdminUser::create([
        'name' => 'A',
        'email' => 'a-'.uniqid().'@example.com',
        'password' => 'secret',
    ]);
    $role = Role::create(['name' => 'S', 'slug' => 's-'.uniqid(), 'permissions' => ['*']]);
    $admin->assignRole($role);
    $this->actingAs($admin->refresh(), 'admin');
});

it('ExporterRegistry has built-in csv exporter', function (): void {
    $registry = app(ExporterRegistry::class);
    expect($registry->has('csv'))->toBeTrue();
    expect($registry->get('csv'))->toBeInstanceOf(CsvExporter::class);
});

it('ExporterRegistry registers xlsx when php-excel installed', function (): void {
    expect(class_exists(Dskripchenko\PhpExcel\Xlsx\Writer::class))->toBeTrue();
    expect(app(ExporterRegistry::class)->has('xlsx'))->toBeTrue();
});

it('XlsxExporter writes a workbook with a bold header, escaped text, numbers and JSON for arrays', function (): void {
    $response = (new XlsxExporter)->export(
        [['n' => 42, 'name' => 'Tom & "Jerry" <cat>', 'tags' => ['a', 'б']], ['n' => 1.5, 'name' => "bell\x07 ring", 'tags' => null]],
        ['n' => 'Number', 'name' => 'Имя', 'tags' => 'Tags'],
        'report',
    );
    ob_start();
    $response->sendContent();
    $bytes = (string) ob_get_clean();

    $path = tempnam(sys_get_temp_dir(), 'xlsx');
    file_put_contents($path, $bytes);
    $rows = iterator_to_array(Dskripchenko\PhpExcel\Xlsx\Reader::open($path)->rows());
    @unlink($path);

    expect($response->headers->get('Content-Disposition'))->toContain('report.xlsx')
        ->and($rows[1])->toBe(['Number', 'Имя', 'Tags'])
        ->and($rows[2])->toBe([42, 'Tom & "Jerry" <cat>', '["a","б"]'])
        ->and($rows[3][0])->toBe(1.5)
        ->and($rows[3][1])->toContain('bell')->toContain('ring');
});

it('ExporterRegistry::get throws on unknown format', function (): void {
    expect(fn () => app(ExporterRegistry::class)->get('unknown'))
        ->toThrow(InvalidArgumentException::class);
});

it('ExporterRegistry::add stores custom exporter by format', function (): void {
    $registry = new ExporterRegistry;
    $registry->add(new CsvExporter);

    $custom = new class implements Exporter
    {
        public function format(): string
        {
            return 'json';
        }

        public function mimeType(): string
        {
            return 'application/json';
        }

        public function extension(): string
        {
            return 'json';
        }

        public function export(iterable $rows, array $columns, string $filenameWithoutExt): Symfony\Component\HttpFoundation\StreamedResponse
        {
            return new Symfony\Component\HttpFoundation\StreamedResponse;
        }
    };
    $registry->add($custom);

    expect($registry->has('json'))->toBeTrue();
});

it('CsvExporter writes BOM + header + rows', function (): void {
    $exporter = new CsvExporter;
    $rows = [
        ['name' => 'Alice', 'email' => 'alice@example.com'],
        ['name' => 'Bob', 'email' => 'bob@example.com'],
    ];
    $columns = ['name' => 'Name', 'email' => 'Email'];

    $response = $exporter->export($rows, $columns, 'export-2026');
    expect($response->headers->get('Content-Type'))->toContain('text/csv');
    expect($response->headers->get('Content-Disposition'))->toContain('export-2026.csv');

    ob_start();
    $response->sendContent();
    $body = ob_get_clean();

    expect($body)->toStartWith("\xEF\xBB\xBF");
    expect($body)->toContain('Name');
    expect($body)->toContain('Alice');
    expect($body)->toContain('bob@example.com');
});

it('XlsxExporter generates XLSX with correct mime', function (): void {
    $exporter = new XlsxExporter;
    expect($exporter->mimeType())->toContain('spreadsheetml');
    expect($exporter->extension())->toBe('xlsx');

    $response = $exporter->export(
        [['name' => 'X', 'email' => 'x@example.com']],
        ['name' => 'Name', 'email' => 'Email'],
        'test',
    );

    ob_start();
    $response->sendContent();
    $body = ob_get_clean();

    // An XLSX starts with PK (the zip header).
    expect(substr($body, 0, 2))->toBe('PK');
});

it('export action with format=csv uses CsvExporter', function (): void {
    TestResourceUserModel::create(['name' => 'Alice', 'email' => 'a@example.com', 'password' => 'p']);

    $response = $this->get('/api/admin/test-users/export?format=csv');
    $response->assertOk();
    expect($response->headers->get('Content-Type'))->toContain('text/csv');
    expect($response->streamedContent())->toContain('Alice');
});

it('export action with format=xlsx returns XLSX', function (): void {
    TestResourceUserModel::create(['name' => 'B', 'email' => 'b@example.com', 'password' => 'p']);

    $response = $this->get('/api/admin/test-users/export?format=xlsx');
    $response->assertOk();
    expect($response->headers->get('Content-Type'))->toContain('spreadsheetml');
    expect(substr($response->streamedContent(), 0, 2))->toBe('PK');
});

it('export action returns 422 for unknown format', function (): void {
    $response = $this->get('/api/admin/test-users/export?format=unknown');
    $response->assertStatus(422);
    expect($response->json('payload.errorKey'))->toBe('unsupported_format');
});

it('exportCsv больше не регистрируется — остался один export', function (): void {
    // The alias duplicated export(format=csv) on every resource: a superfluous
    // operation in the spec and a second path to the same code. The panel called
    // only export.
    $response = $this->get('/api/admin/test-users/exportCsv');

    $response->assertNotFound();
});

it('exports the rows the list shows: the q and order the panel sends', function (): void {
    foreach (['Alice', 'Bob', 'Alina'] as $name) {
        TestResourceUserModel::create(['name' => $name, 'email' => strtolower($name).'@example.com', 'password' => 'x']);
    }

    // The body of ResourceIndexPage's export: the format plus the search's own q, filters and order.
    $response = $this->post('/api/admin/test-users/export', [
        'format' => 'csv',
        'q' => 'Ali',
        'order' => [['column' => 'name', 'direction' => 'desc']],
    ]);

    $response->assertOk();
    $csv = $response->streamedContent();
    expect($csv)->not->toContain('Bob');
    expect(strpos($csv, 'Alina'))->toBeLessThan(strpos($csv, 'Alice') ?: 0);
});
