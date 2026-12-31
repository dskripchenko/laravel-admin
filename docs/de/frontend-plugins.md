---
title: Frontend-Plugins
audience: developer
status: stable
locale: de
translated_from: en/frontend-plugins.md
translated_at: 2026-12-29
---

# Frontend-Plugins

Ein Plugin-Paket kann ein Skript und ein Stylesheet mitliefern, die innerhalb
des Panels laufen: ein schwebender Helfer, ein Feedback-Widget, ein
Analyse-Tag. Das Panel lädt sie nach seinem eigenen Bundle, gibt ihnen einen
schmalen Kontext und einen typisierten Event-Bus und hält alles andere
(Stores, Vue, das UI-Kit) außer Reichweite.

Das ist nicht dasselbe wie die [Frontend-Erweiterung](frontend-extension.md).
Jene Seite ist für ein Host-Projekt, das das Panel zusammen mit eigenen
Vue-Komponenten baut. Ein Frontend-Plugin braucht im Host keinen Build-Schritt:
Es ist ein fertiges Skript, das ein Paket veröffentlicht.

## 1. Die PHP-Seite

Ein `AdminPlugin`, das zusätzlich `ProvidesFrontend` implementiert, sagt dem
Panel, was es laden und was es übergeben soll:

```php
use Dskripchenko\LaravelAdmin\Admin;
use Dskripchenko\LaravelAdmin\Plugin\AdminPlugin;
use Dskripchenko\LaravelAdmin\Plugin\ProvidesFrontend;
use Illuminate\Http\Request;

final class HelperPlugin implements AdminPlugin, ProvidesFrontend
{
    public function name(): string { return 'helper'; }
    public function version(): string { return '1.0.0'; }
    public function register(): void {}
    public function boot(Admin $admin): void {}

    public function frontendAssets(): array
    {
        return [
            'js' => ['/vendor/helper/helper.js'],
            'css' => ['/vendor/helper/helper.css'],
        ];
    }

    public function frontendConfig(?Request $request = null): array
    {
        return ['greeting' => 'Hallo'];
    }
}
```

- Die Shell gibt die Skripte als `<script type="module">` mit dem CSP-Nonce aus
  und die Stylesheets als `<link>`, nach den eigenen Assets des Panels. Das
  Bundle des Panels läuft also zuerst. Gefragt werden nur die Plugins des
  Panels, das gerade gerendert wird (siehe
  [Mehrere Panels](integration.md#4-mehrere-panels)).
- `frontendConfig()` kommt auf der Seite als `bootstrap.extensions[name]` an und
  im Skript als `ctx.config`. Sie muss sich als JSON serialisieren lassen und
  darf keine Geheimnisse enthalten: Der Quelltext der Seite zeigt sie jedem,
  der das Panel öffnen darf. Ein leeres Array wird als `[]` übertragen, lesen
  Sie es daher defensiv.
- Liefert kein Plugin ein Frontend, fehlt `bootstrap.extensions`, und die Seite
  wird genau wie vorher gerendert.
- Ein Plugin, dessen Methoden eine Exception werfen, wird gemeldet
  (`report()`) und übersprungen. Eine kaputte Erweiterung reißt das Panel nicht
  mit.

## 2. Die Assets veröffentlichen

Registrieren Sie die gebauten Dateien im Service-Provider des Plugin-Pakets
unter dem Tag `ProvidesFrontend::PUBLISH_TAG` (die Zeichenkette
`admin-plugin-assets`):

```php
public function boot(): void
{
    $this->publishes(
        [__DIR__.'/../public' => public_path('vendor/helper')],
        [ProvidesFrontend::PUBLISH_TAG, 'helper-assets'],
    );
}
```

`php artisan admin:publish` kopiert sie zusammen mit dem Bundle des Panels, und
`admin:install` ruft denselben Befehl auf. Ein Host mit dem Composer-Hook
(`post-update-cmd`) erneuert die Dateien des Plugins daher bei jedem Update und
braucht für das Plugin keinen eigenen Schritt. Die Dateien des Plugins werden
auch dann veröffentlicht, wenn `public/vendor/admin` ein von `admin:link`
angelegter Symlink ist.

Veröffentlichen müssen Sie nicht: `frontendAssets()` liefert gewöhnliche URLs,
eine CDN-Adresse oder das Ergebnis des eigenen Vite-Builds des Hosts geht also
ebenso.

## 3. Die Browser-Seite

Das Skript wird nach dem Bundle des Panels als Modul geladen und installiert
sich, indem es sich an eine Warteschlange anhängt:

```js
// helper.js
;(window.__ADMIN_PLUGINS__ ??= []).push({
  name: 'helper',
  api: 1,
  install(ctx) {
    const stop = ctx.events.on('toast', ({ level }) => {
      if (level === 'success') console.log(ctx.config?.greeting)
    })

    // Optional: alles rückgängig machen, damit sich das Plugin ohne Reload
    // abschalten lässt.
    return () => stop()
  },
})
```

- Die Ladereihenfolge spielt keine Rolle. Das Panel installiert beim Start, was
  schon in der Warteschlange steht, und ersetzt das Array durch ein Objekt,
  dessen `push` sofort installiert. In beiden Fällen wird ein Plugin genau
  einmal installiert.
- `api` ist die Hauptversion der Frontend-API, für die das Plugin geschrieben
  wurde. Dieses Panel spricht `1`. Ein Plugin für eine andere Hauptversion wird
  nicht installiert, die Konsole weist darauf hin.
- Ein Plugin braucht einen `name` und eine Funktion `install()`. Ein zweites
  Plugin mit demselben Namen wird ignoriert. Ein `install()`, das eine
  Exception wirft, wird protokolliert und hält die anderen Plugins nicht auf.
- Die Typen werden vom Einstiegspunkt des Pakets exportiert:
  `AdminFrontendPlugin`, `AdminPluginContext`, `adminEvents` und
  `ADMIN_FRONTEND_API`.

## 4. Der Kontext

`install()` erhält `ctx`. Die Eigenschaften, die sich ändern können, werden im
Moment des Zugriffs gelesen und zeigen daher immer den aktuellen Stand.

| Mitglied | Was es enthält |
| --- | --- |
| `api` | Die Hauptversion der Frontend-API, die das Panel spricht. |
| `config` | `bootstrap.extensions[name]` von der PHP-Seite, `null`, wenn es keine gibt. |
| `events` | Der Event-Bus, siehe unten. |
| `user` | `{ name, locale }` der angemeldeten Person, `null` auf der Anmeldeseite. |
| `session` | `{ authenticated, impersonating, rolePreview }`, für ein Plugin, das erst nach der Anmeldung startet. |
| `theme` | `'light'` oder `'dark'`. |
| `locale` | Die aktuelle Locale des Panels. |
| `page` | Die Art der gezeigten Seite: `resource`, `screen`, `dashboard`, `settings`, `profile`, `login`, `forbidden`, `notFound` oder `other`. `null`, bis die erste Navigation endet. |
| `base` | Der Mount-Pfad des Panels, zum Beispiel `/admin`. |
| `panel` | Die ID des Panels oder `null`. |
| `t(key, fallback?)` | Der Übersetzer des Panels. Ein Schlüssel ohne Übersetzung ergibt `fallback`, wenn einer übergeben wurde. |
| `search.open()` | Öffnet die ⌘K-Palette wie die Tastenkombination. Tut nichts, wo es keine Palette gibt (Anmeldeseite). Nimmt keinen Text entgegen: Ein Plugin kann die Suchanfrage nicht vorgeben. |
| `warn(message)` | Eine Konsolenwarnung mit dem Namen des Plugins als Präfix. |

### `ctx.config` folgt der Person

Eine Seite, die auf dem Anmeldeformular geöffnet wurde, trägt die Konfiguration
eines Gastes. Die Person kann sich ohne Reload anmelden, und dann ist
`bootstrap.extensions` der Seite veraltet: Die PHP-Seite darf für einen
angemeldeten Benutzer anders antworten. Deshalb liest das Panel nach jeder
Anmeldung `GET /system/bootstrap` im Hintergrund (eine Anfrage, die
`request:start` mit `background: true` kennzeichnet), tauscht aus, was
`ctx.config` liefert, und sendet `config:change`. Lesen Sie `ctx.config` in
diesem Handler erneut.

- Eine Abmeldung ändert für sich nichts. Hören Sie auf `auth:change`, um zu
  entfernen, was Sie der gegangenen Person gezeigt haben.
- Schlägt das Lesen fehl, bleibt die frühere Konfiguration, und die Konsole
  erhält eine Warnung.
- Eine Antwort, die nach einer neueren Anfrage, einer Abmeldung oder dem Abbau
  der Plugins eintrifft, wird verworfen.
- Ist kein Plugin installiert, fragt das Panel nicht. Das erste Plugin, das
  nach einer Anmeldung installiert wird, liest die Konfiguration dann.

## 5. Events

`ctx.events.on(name, handler)` abonniert ein Event und gibt die Funktion zurück,
die das Abonnement beendet. `ctx.events.onAny((name, payload) => ...)` abonniert
alle, etwa für einen Logger.

| Event | Nutzdaten | Wann |
| --- | --- | --- |
| `navigation:start` | keine | Eine Navigation beginnt. |
| `navigation:end` | keine | Eine Navigation endet. |
| `page:enter` | `{ kind }` | Eine Seite dieser Art wird gezeigt (die Werte von `ctx.page`). |
| `request:start` | `{ id, background }` | Eine Anfrage an die API des Panels beginnt. `background` kennzeichnet das eigene Polling des Panels: die Statusanzeigen, die automatische Aktualisierung des Dashboards, die Zahl der ungelesenen Meldungen an der Glocke, die Menüzähler und das Lesen von bootstrap. |
| `request:end` | `{ id, ms, ok, error?, timing? }` | Sie endet. `error` ist `network`, `unauthenticated`, `forbidden`, `notFound`, `validation` oder `server`. `timing` ist die eigene Zeit des Servers, siehe unten. |
| `toast` | `{ level }` | Ein Toast erscheint: `success`, `error`, `warning` oder `info`. |
| `download:start` | keine | Das Panel beginnt, eine Datei vom Server abzuholen, um sie zu speichern (der Export einer Ressourcenliste). |
| `download:end` | `{ ok }` | Die Datei ist gespeichert, oder der Versuch ist gescheitert. |
| `confirm:open` | `{ destructive, origin }` | Eine Bestätigung öffnet sich. `origin` ist `dialog` oder `action` (eine Ressourcen-Aktion). |
| `confirm:close` | `{ accepted }` | Sie schließt sich. |
| `reveal:open` | keine | Der Dialog, der einen Wert nur einmal zeigt (ein neues Token, ein Passwort), öffnet sich. |
| `reveal:close` | keine | Er schließt sich. |
| `search:open` | keine | Die globale Suche öffnet sich. |
| `search:close` | keine | Sie schließt sich. |
| `search:results` | `{ count, empty }` | Eine Suche hat geantwortet. |
| `field:focus` | `{ sensitive, kind }` | Ein Bedienelement erhält den Fokus. `kind` ist `text`, `password` oder `other`. |
| `field:blur` | keine | Es verliert den Fokus. |
| `auth:change` | `{ authenticated, impersonating, rolePreview }` | Eine Anmeldung, eine Abmeldung oder eine Änderung der Flags der Sitzung. |
| `theme:change` | `{ theme }` | Das Theme wechselt. |
| `locale:change` | `{ locale }` | Die Locale wechselt. |
| `config:change` | keine | `ctx.config` wurde nach einer Anmeldung erneut gelesen. |
| `notifications:change` | `{ unread, added, level }` | Die Zahl der ungelesenen Meldungen an der Glocke wurde erneut gelesen und hat sich geändert. `added` ist der Zuwachs seit der letzten Zahl (0, wenn sie gefallen ist), `level` die schwerste Stufe (`info`, `success`, `warning`, `error`) unter den neuen Meldungen, `null`, wenn keine neue dazukam. Die Zahl, mit der die Seite ankommt, ist kein Event. |
| `status:change` | `{ key, status }` | Eine Anzeige der oberen Leiste hat ihren Status gewechselt (`ok`, `warning`, `error`, `unknown`). `key` ist die Kennung, die ihr Paket ihr gegeben hat. Der erste Status, der nicht `ok` ist, ist ebenfalls ein Event. |
| `import:progress` | `{ state }` | Der eigene Import einer Datei durch das Panel: `running` zu Beginn, danach `done` oder `failed`. |

Die Download-Events betreffen eine Datei, die das Panel beim Server anfordert.
Eine Datei, die der Browser über einen Link holt (eine Aktion mit `download`),
und ein auf der Seite gebauter Schnappschuss (der JSON-Export des Dashboards)
werden nicht gemeldet. Die Events tragen nie Dateinamen, URL oder Größe.

Die Signal-Events tragen nur Zahlen und Stufen. `notifications:change` trägt nie
Titel, Text oder Adresse einer Meldung, `status:change` nie Beschriftung, Details
oder Adresse einer Anzeige: Sie bleiben beim Panel. Die Glocke wird bei sichtbarem
Tab alle `admin.navigation.poll_interval` Sekunden abgefragt (standardmäßig 60,
0 schaltet die Abfrage ab); `notifications:change` folgt daher dem, was eintrifft,
während eine Person arbeitet. `import:progress` betrifft den eigenen Import des
Panels: Ein Host, der `@import` abfängt und einen eigenen Assistenten führt,
sendet diese Events nicht.

`timing` bei `request:end` wird aus dem Header `Server-Timing` der Antwort gelesen
(das Paket `laravel-telemetry` schreibt ihn). Es ist `{ total, db?, dbCount?, http? }`
in Millisekunden auf eine Zehntel genau: `total` ist die Zeit der Anwendung (die
Metrik `app`), `db` die Datenbankzeit, `dbCount` die Zahl ihrer Abfragen, `http`
die Zeit der HTTP-Aufrufe, die der Server gemacht hat. Ist `timing` da, ist auch
`total` da; der Rest nur, wenn der Server ihn gesendet hat, und ein Gast oder ein
Server im Modus `total` bekommt nur `total`. Eine Antwort ohne den Header oder
ohne die Metrik `app` hat kein `timing`. Jede andere Metrik und jeder
Beschreibungstext wird verworfen, das Feld trägt also nur Zahlen. Ein Header über
2000 Zeichen wird nicht gelesen. Auch eine fehlgeschlagene Antwort trägt `timing`,
wenn sie den Header hat.

Der Bus ist mit Absicht schmal:

- **Die Nutzdaten tragen nur Typen und technische Zahlen.** Nie eingegebenen
  Text, eine Suchanfrage, einen Datensatz oder den Text eines Toasts. Ein
  Plugin kann nicht lesen, was eine Person schreibt, und ein Test bewacht das.
- **Die Zustellung ist synchron.** Ein Handler, der eine Exception wirft, wird
  in der Konsole protokolliert und hält weder das Panel noch die anderen
  Handler auf.
- **Ein neues Event oder Feld ändert die API-Version nicht.** Das Entfernen
  oder eine geänderte Bedeutung tut es.

### Sensible Felder

`field:focus` sagt einem Plugin, dass eine Person gleich etwas Privates
eintippt, damit ein Helfer wegschauen oder schweigen kann. Ein Passwortfeld ist
immer `sensitive`. Jedes andere Feld markieren Sie mit `Field::sensitive()`:

```php
Input::make('passport_number')->sensitive();
Textarea::make('recovery_codes')->sensitive();
```

Die Markierung reist im Manifest des Feldes als `attributes.sensitive` und
erreicht die Seite als `data-sensitive="true"` am Wrapper des Feldes. Sonst
ändert sie nichts am Feld: Validierung, Speicherung und Darstellung bleiben
wie sie waren. Das Plugin sieht das Flag und die Art des Bedienelements, nie
dessen Wert.

### Den Toasts aus dem Weg gehen

Ein schwebendes Plugin teilt sich die untere Ecke mit den Toasts des Panels.
Die Toasts liegen in einem Element mit der Klasse `uid-toast-list`, das zum
nächsten Tick nach dem Event `toast` im Dokument steht. Das Panel hat einen
Test, der diese Klasse festhält, ein Update des UI-Kits kann sie also nicht
unbemerkt umbenennen. Suchen Sie sie, wenn ein Toast erscheint, und weichen
Sie aus.
