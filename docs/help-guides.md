# Bebilderte Anleitungen im Hilfebereich

Die Hilfe (`/admin?view=help`, unten in der Navigation, am Handy unter „Mehr“) zeigt Schritt-für-Schritt-Anleitungen mit
echten Bildschirmfotos der Verwaltung. Über jedem Foto liegt eine Hervorhebung: Der Rest ist abgedunkelt, das Element
steht frei in einem hellen Rahmen, ein Mauszeiger zeigt auf die nächste Aktion. Texte, Hervorhebung und Zeiger zeichnet
der Browser; in den Bildern ist nichts davon eingebrannt. Daneben stehen Schritt-Titel und ein bis zwei Sätze, „Weiter“
und „Zurück“; blättern lässt es sich auch mit den Pfeiltasten, Esc schließt. „Im CMS zeigen“ öffnet den Bereich der
Anleitung und startet, wo es passt, den Rundgang an der passenden Stelle. Die Suche der Hilfe findet Anleitungen und
kurze Texte, bei eingeschaltetem Assistenten lässt sich die Frage dort weitergeben.

Ein Erklärvideo gehört nicht dazu.

## Welche Anleitungen es gibt

| Anleitung | Bereich | Für wen |
| --- | --- | --- |
| Erste Schritte in der Verwaltung | Heute | Inhaber |
| Text auf einer Seite ändern | Website (Rundgang ab `pages`) | Inhaber, Redaktion |
| Ein Bild austauschen | Editor (Rundgang ab `tap`) | Inhaber, Redaktion |
| Abschnitte hinzufügen, verschieben, ausblenden | Editor (Rundgang ab `tap`) | Inhaber, Redaktion |
| Änderungen prüfen und veröffentlichen | Editor (Rundgang ab `publish`) | Inhaber |
| Einen Beitrag schreiben | Beiträge | Inhaber, Redaktion |
| Bilder hochladen und beschreiben | Medien | Inhaber, Redaktion |
| Anfragen bearbeiten | Anfragen | Inhaber |
| Passwort, Darstellung und Sprache | Einstellungen → Zugang | Inhaber |
| Passwort, Darstellung und Sprache | Mein Zugang | Redaktion, Shop-Team |
| Termine freigeben | Termine | Inhaber, nur mit Modul `consultations` |
| Produkte im Shop pflegen | Shop | Inhaber und Shop-Team, nur mit Shop |
| Speisen und Getränke pflegen | Speisen & Getränke | Inhaber, Redaktion, nur mit Modul `restaurantMenu` |
| Tischreservierungen annehmen | Reservierungen | Inhaber, nur mit Modul `reservations` |
| Ihren Verein verwalten | Vereinsverwaltung | Inhaber, nur mit Modul `clubManagement` |
| Einen Newsletter schreiben | Newsletter | Inhaber |
| Design gestalten | Design Studio | Inhaber, Redaktion, nur mit Modul `flyerStudio` |
| Präsentation erstellen und teilen | Präsentationen | Inhaber, Redaktion, nur mit Modul `presentationStudio` |

Eine Anleitung erscheint nur, wenn ihr Bereich in der Navigation der angemeldeten Person steht: dieselbe Regel wie im
Menü (`workspaceViewVisible` in `src/lib/team/permissions.ts`, Rolle und aktive Module). Anleitungen mit
`audience: "owner"` brauchen Inhaberrechte (Veröffentlichen, eigenes Passwort in den Einstellungen), `audience: "staff"`
gilt für persönliche Teamzugänge. Die Hilfe selbst darf jede Rolle öffnen; die kurzen Texte und das Sichern der Inhalte
bleiben auf die Bereiche der Rolle beschränkt.

Technische Themen (Design, E-Mail-Versand, Google und Teilen, Cookies und Statistik, frühere Fassungen, Sicherung) bleiben
kurze Texte unter „Kurz erklärt“ (`src/components/admin/help-panel.tsx`).

## Sprache und Aussehen

Alle Texte stehen deutsch in `src/lib/help-guides.ts`, die englischen in `src/lib/admin-i18n/help-guides.en.ts` (was
`core.en.ts` oder `modules.en.ts` schon übersetzt, wird dort nicht wiederholt). Die Bilder gibt es je CMS-Sprache:
`public/admin-help/guides/de/…` und `…/en/…`. Fehlt eine Sprache, zeigt die Hilfe die deutschen Bilder.

Die Ansicht (`src/components/admin/help-guide-viewer.tsx`, `help-guides.module.css`) nutzt nur die Tokens aus
`src/styles/cms-glass.css`: hell und dunkel, Akzent aus der Markenfarbe, kräftigere Linien bei höherem Kontrast,
Systemfarben im Modus „Erzwungene Farben“. Auf dem Handy (bis 640 px) wird das Fenster zum Vollbild-Blatt; das Bild zoomt
dort automatisch auf den hervorgehobenen Teil (`focusZoom`), damit Schaltflächen lesbar bleiben. Nur das Bild des offenen
Schritts lädt sofort, das nächste wird vorgeladen.

## Bausteine

| Datei | Inhalt |
| --- | --- |
| `src/lib/help-guides.ts` | Anleitungen, `visibleGuides()` (Rechte), `manifestProblems()` (Prüfung des Manifests) |
| `src/lib/admin-i18n/help-guides.en.ts` | Englische Texte |
| `src/data/help-guides.json` | Manifest, vom Skript erzeugt: je Sprache und Schritt Bild, Hervorhebung, Zeiger, Vergrößerung, Größe |
| `public/admin-help/guides/<sprache>/<id>/` | `1.webp` … je Schritt (gleiche Ansichten teilen sich eine Datei), `cover.webp` für die Karte |
| `scripts/help-guides/capture.mjs` | Erzeugt Bilder und Manifest |
| `scripts/help-guides/recipes.mjs` | Was vor jedem Foto passiert und was hervorgehoben wird |
| `scripts/help-guides/examples.mjs` | Erfundene Beiträge, Produkte, Termine, Anfragen und Karten, damit kein Bild eine leere Fläche zeigt |
| `scripts/help-guides/english-site.mjs` | Die mitgelieferte Beispielwebsite auf Englisch, für die Bilder der englischen Anleitungen |
| `scripts/help-guides/sandbox.mjs` | Wegwerf-Kopie der Inhalte mit erfundenen Konten und eigenem Server |
| `tests/help-guides.test.ts` | Texte, Übersetzungen, Bilder, Größe, Rechte, Rezepte |

Koordinaten im Manifest sind CSS-Pixel des aufgenommenen Fensters (1440 × 900), Ursprung oben links. Aufgenommen wird
mit doppelter Pixeldichte, gespeichert mit 1520 px Breite als WebP (Qualität 56, Titelbilder 640 px); die Hervorhebung
rechnet in Prozent und skaliert mit. Schritte mit derselben Ansicht teilen sich eine Datei. Die mitgelieferten Bilder (18 Anleitungen,
Deutsch und Englisch) sind 182 Dateien mit zusammen rund 5,5 MB; der Test erlaubt höchstens 8 MB.

## Pro Website neu fotografieren

Die mitgelieferten Bilder zeigen den neutralen Seed des Starters („Musterstudio“). Jede Website hat eigene Inhalte und
Farben, deshalb gehört vor die Abnahme und nach jedem Starter-Update, das die Oberfläche ändert (zuletzt 1.61.1):

```bash
npm run build                                    # Production-Build, den das Skript startet
npm run help:capture                             # alle Anleitungen, Deutsch und Englisch
npm run build                                    # neue Bilder und Manifest in den Build übernehmen
npm test                                         # prüft Manifest, Bilder, Größe und Rechte
```

Weitere Möglichkeiten:

```bash
npm run help:capture -- --only=medien,anfragen   # einzelne Anleitungen; die übrigen bleiben unverändert
npm run help:capture -- --lang=de                # nur eine CMS-Sprache
npm run help:capture -- --content=inhalte.json   # Inhalte der Live-Website („Alle Inhalte als Datei sichern“ in der Hilfe)
npm run help:capture -- --data=../kopie/.data    # anderer lokaler Datenordner
npm run help:capture -- --port=3911              # anderer Port (Standard 3491)
```

Auf einer gemeinsam genutzten Maschine Build und Aufnahme mit `flock <lockdatei> …` ausführen.

Was das Skript tut:

1. Es kopiert den Build (`.next` ohne Cache) in einen temporären Ordner. Der eigene Build des Projekts bleibt
   unverändert, und die Kopie beginnt mit leeren Caches.
2. Je Anleitung und Sprache legt es eine Wegwerf-Kopie der Inhalte an: aus `.data/cms.json` (oder `--data`,
   `--content`, sonst dem Seed aus `src/data`), dazu die Mediendateien aus `.data/media`. Übernommen werden nur Entwurf,
   veröffentlichte Fassung, Mediathek und Website-Einstellungen. Anfragen, Buchungen, Bestellungen,
   Newsletter-Empfänger, Mitglieder, Statistik, Sitzungen, Push-Geräte, Teamzugänge und verbundene Dienste bleiben
   draußen; der E-Mail-Versand ist aus. Es gibt zwei erfundene Konten mit Zufallspasswort: den Inhaber und
   „Alex Beispiel“ (Redaktion, Anmeldename `redaktion.beispiel`).
3. Es startet `next start` auf `127.0.0.1` mit dieser Kopie (`WS_LOCAL_DATA_DIR`). `.env.local` wird nicht gelesen;
   Datenbank, Blob-Store, Zahlungen, KI und Queues sind leer gesetzt, damit nichts die Dienste der Website erreicht.
   Module, die eine Anleitung braucht (Termine, Shop, Speisekarte, Reservierungen, Verein), schaltet das Rezept nur in der
   Kopie ein; Beispielinhalte dafür stehen in `examples.mjs`.
4. Es meldet sich über die API an, setzt die CMS-Sprache und führt die Schritte aus `recipes.mjs` in Chromium aus
   (Browsersprache passend, reduzierte Bewegung, helle Darstellung). Erfundene Anfragen und Buchungen laufen über die
   öffentlichen Formulare der Kopie (`example.com`-Adressen).
5. Für jeden Schritt misst es das Element (`getBoundingClientRect`), den Zeiger und speichert das Foto. Danach werden
   Server, Kopien und der temporäre Build entfernt und die Gesamtgröße gemeldet. Schlägt ein Schritt fehl, bleiben
   die bisherigen Bilder der Anleitung erhalten und ein Bildschirmfoto liegt in `.checks/help-guides/`.

Playwright kommt aus dem Projekt, aus `PLAYWRIGHT_MODULES`, `NODE_PATH` oder `/opt/node22/lib/node_modules`.

### Stabile Selektoren

Die Rezepte suchen Elemente ausschließlich über Datenattribute: `data-help="…"` an den Bereichen und Dialogen
(`Modal` und `Field` nehmen dafür `help` an), `data-action`, `data-tab`, `data-area`, `data-device`, `data-filter` und
vorhandene Attribute wie `data-admin-view` oder `data-page-overview-home`. Keine sichtbaren Texte, keine
CSS-Modul-Klassen. Wer eine Komponente umbaut, behält diese Attribute; `tests/help-guides.test.ts` prüft, dass jedes
`data-help` der Rezepte im CMS vorkommt.

### Eine Anleitung ändern oder hinzufügen

1. In `src/lib/help-guides.ts` die Anleitung mit 3–7 Schritten anlegen (je ein bis zwei Sätze, Alternativtext).
   `view` ist der Bereich, `audience` optional die Rolle, `target` das Ziel für „Im CMS zeigen“ mit optionalem
   Einstellungsthema und Schritt des Rundgangs (`pages`, `tap`, `change`, `publish`).
2. Die englischen Texte in `src/lib/admin-i18n/help-guides.en.ts` ergänzen.
3. In `scripts/help-guides/recipes.mjs` unter derselben `id` je Schritt eine Funktion ergänzen, die die Oberfläche in
   den gewünschten Zustand bringt und `{ highlight, cursor, pad, zoom }` zurückgibt; fehlende `data-help`-Attribute in
   der Komponente ergänzen. Der Zeiger liegt im hervorgehobenen Bereich. `setup(store, { language, t })` bereitet die
   Kopie vor: Modul einschalten, Beispielinhalte aus `examples.mjs` eintragen.
4. `npm run build`, `npm run help:capture -- --only=<id>`, `npm run build` und das Ergebnis in der Hilfe ansehen.

Die Tests verlangen 3–7 Schritte, höchstens zwei Sätze je Schritt in beiden Sprachen, Alternativtexte, keine
Admin-Themen, Bilder für beide Sprachen, WebP, Größen wie im Manifest, Rechtecke und Zeiger im Bild, alle Bilder
zusammen unter 8 MB und die Sichtbarkeit je Rolle und Modul.
