---
title: Plugin-API
audience: developer
status: stable
locale: de
translated_from: en/plugin-api.md
translated_at: 2026-12-30
---

# Plugin-API

Ein Plugin-Paket kann der API des Panels eigene Endpunkte hinzufügen:
Controller, die wie die des Panels arbeiten, hinter derselben Anmeldung stehen
und im OpenAPI-Dokument des Panels beschrieben sind. Dafür braucht ein Paket
keine eigenen Routen mehr.

Das ist die Serverseite eines Plugins. Das Skript, das im Browser läuft, steht
unter [Frontend-Plugins](frontend-plugins.md). Beides ist unabhängig
voneinander, ein Plugin kann eines davon haben oder beide.

## 1. Die Controller deklarieren

Ein `AdminPlugin`, das zusätzlich `ProvidesApi` implementiert, liefert seine
Controller im Format von `AdminApi::getMethods()`:

```php
use Dskripchenko\LaravelAdmin\Admin;
use Dskripchenko\LaravelAdmin\Permission\Middleware\AdminAccess;
use Dskripchenko\LaravelAdmin\Plugin\AdminPlugin;
use Dskripchenko\LaravelAdmin\Plugin\ProvidesApi;

final class ReportsPlugin implements AdminPlugin, ProvidesApi
{
    public function name(): string { return 'reports'; }
    public function version(): string { return '1.0.0'; }
    public function register(): void {}
    public function boot(Admin $admin): void {}

    public function apiControllers(): array
    {
        return [
            'reports' => [
                'controller' => ReportsController::class,
                'actions' => [
                    'summary' => ['method' => ['get']],
                    'export' => [
                        'method' => ['post'],
                        'middleware' => [AdminAccess::class.':admin.reports.export'],
                    ],
                ],
            ],
        ];
    }
}
```

Der Schlüssel ist das URL-Segment: Die Aktionen oben antworten unter
`/api/admin/reports/summary` und `/api/admin/reports/export`. Ein Schlüssel
besteht aus Kleinbuchstaben, Ziffern, `_` und `-` und beginnt mit einem
Buchstaben.

- **Gefragt werden nur die Plugins des jeweiligen Panels.** Ein Plugin, das für
  das Panel `client` registriert ist, fügt seine Controller der API dieses
  Panels hinzu und keiner anderen (siehe
  [Mehrere Panels](integration.md#4-mehrere-panels)).
- **Ein vergebener Schlüssel ist ein Fehler.** Ihn hält bereits ein
  eingebauter Controller (`system`, `auth`, `profile`, `notifications` und
  weitere), der Slug einer Resource, einer Einstellungsseite
  (`settings_{slug}`), eines Screens oder der Controller eines anderen Plugins.
  Der Start bricht mit einer Meldung ab, die Plugin und Schlüssel nennt. Nichts
  wird stillschweigend ersetzt.
- **Auch eine falsche Deklaration stoppt den Start:** ein Schlüssel, der kein
  URL-Segment ist, ein `controller`, der keine existierende Klasse ist, ein
  leeres `actions`.
- **Ein Plugin, dessen `apiControllers()` eine Exception wirft,** wird mit
  `report()` gemeldet und übersprungen, so wie eine Resource, die eine
  Exception wirft. Das Panel läuft weiter.
- `apiControllers()` läuft, während die Routen gebaut werden. Es darf weder den
  Request noch die Datenbank brauchen.

## 2. Was die Aktionen bekommen

- **Anmeldung und Middleware des Panels.** Ein anonymer Aufruf erhält `401`,
  wie bei einer eingebauten Aktion. Auch die API-Middleware des Panels greift.
- **Berechtigungen fordern Sie selbst an.** Fügen Sie
  `AdminAccess::class.':berechtigung'` zur `middleware` einer Aktion hinzu,
  wie im Beispiel.
- **Der Verzicht ist ausdrücklich.** `'exclude-middleware' => [AdminAuth::class]`
  öffnet eine Aktion für anonyme Aufrufer, so wie das `login` des Panels offen
  ist. Nutzen Sie das nur für das, was öffentlich sein muss.
- **Demo-Modus.** Die Muster aus `admin.demo.blocked` passen auf die Aktionen
  des Plugins als `controller.action` (`reports.export`) wie auf alle anderen.
- **Die aktuelle Person.** Lesen Sie sie aus dem Guard des Panels, damit der
  Code in jedem Panel funktioniert: `Auth::guard(Panels::currentGuard())->user()`.

Der Controller erweitert `Dskripchenko\LaravelApi\Controllers\ApiController`
und antwortet mit `$this->success([...])`, wie die Controller des Panels.

## 3. Die Aktionen dokumentieren

Die Aktionen des Plugins erscheinen in der Referenz des Panels (`/api/doc`)
und werden von `php artisan api:lint` geprüft. Grundlage sind die Docblocks:

```php
/**
 * The totals for a period.
 *
 * @input string ?$from
 * @input string ?$to
 *
 * @output integer $orders
 * @output string $period
 *
 * @security AdminSession
 */
public function summary(Request $request): JsonResponse
```

- `@security` nennt `AdminSession` (das Cookie des Browsers) oder
  `AdminBearer` (ein persönliches Token). Beide Schemata definiert das Panel.
- Die `@output`-Felder beschreiben die Daten der Antwort `200`. Sobald eine
  Aktion irgendeine `@response`-Zeile trägt, bilden diese Zeilen die ganze
  Liste der Antworten, und `@output` baut die `200` nicht mehr. Nennen Sie die
  `200` dann unter ihnen.
- `@response` kann auf die Templates des Panels verweisen (`SuccessResponse`,
  `ValidationErrorResponse`, `ForbiddenErrorResponse` und die übrigen aus
  `AdminApiCommonSchemas`). Eigene Templates kann ein Plugin noch nicht
  hinzufügen: Für eigene Daten nehmen Sie `@output`-Felder.

## 4. Testen

laravel-api hält die vorbereiteten Methoden in einem statischen Cache. Ein Test,
der ein Plugin nach dem Start der Anwendung registriert, setzt ihn zurück:

```php
$registry = app(PluginRegistry::class);
$registry->clear();
$registry->add(ReportsPlugin::class);
$registry->registerAll();
AdminApi::clearCache();

$this->getJson('/api/admin/reports/summary')->assertOk();
```

Setzen Sie ihn in `afterEach` noch einmal zurück, damit der nächste Test das
Plugin nicht erbt.

## 5. Was draußen bleibt

Eine Aktion antwortet unter `/api/admin/{key}/{action}` mit dem JSON-Umschlag, in der Sitzung des Panels. Drei Arten von Routen passen dazu nicht, und ein Paket bedient sie mit eigenen Routen:

- **Ein Pfad, der einen Wert trägt**, etwa `/boards/{id}/snapshot`. Die API kennt keine Pfadparameter: Der Wert wird stattdessen im Body genannt. `Layout::board()->params(['board' => 42])` tut das für den Board-Client.
- **Eine öffentliche, gecachte Datei**, die keine Sitzung berühren darf, etwa das Pack des Maskottchens (`/api/admin/mascot/pack/{id}/{hash}`).
- **Eine Weiterleitung des Browsers oder ein Aufruf von außen**: eine Anmeldung über einen Identity Provider, ein Webhook.

Eine solche Route steht mit ihrem Grund in der Dokumentation des Pakets, das sie bedient. Alles andere, was ein Paket dem Panel hinzufügt, läuft über `apiControllers()`, damit es in der Referenz und in `api:lint` erscheint.
