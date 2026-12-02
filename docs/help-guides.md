# Bebilderte Anleitungen im Hilfebereich

Der Hilfebereich (`/admin?view=help`, das Fragezeichen oben rechts) zeigt unter „Schritt für Schritt“ Anleitungen mit
echten Bildschirmfotos aus dem CMS von co:mondi. Über jedem Foto liegt eine Hervorhebung: der Rest ist abgedunkelt und
leicht entsättigt, das Element steht frei in einem weißen, abgerundeten Rahmen mit weichem Ring in der CMS-Akzentfarbe
(co:mondi-Pink), ein Mauszeiger zeigt auf die nächste Aktion. Texte, Hervorhebung und Zeiger werden im Browser gezeichnet;
in den Bildern ist nichts davon eingebrannt. Ein Video gibt es nicht.

Übernommen aus dem Kundenprojekt Hagn (Viewer, Manifest, Capture-Skript) und an co:mondi angepasst: eigene Anleitungen,
Rollen Inhaber/Redaktion, Sprache, Sandbox mit den co:mondi-Daten.

## Die Anleitungen

| Anleitung | Schritte | Wer sie sieht | „Im CMS zeigen“ |
| --- | --- | --- | --- |
| Erste Schritte in der Verwaltung | 5 | Inhaber | Übersicht |
| Text auf einer Seite ändern | 5 | Inhaber, Redaktion | Seitenübersicht, Einführung ab „Seiten“ |
| Ein Bild austauschen | 6 | Inhaber, Redaktion | Editor, Einführung ab „Antippen“ |
| Abschnitte hinzufügen, verschieben, ausblenden | 6 | Inhaber, Redaktion | Editor, Einführung ab „Antippen“ |
| Neue Seite oder Unterseite anlegen | 5 | Inhaber, Redaktion | Seitenübersicht |
| Änderungen prüfen und veröffentlichen | 6 | Inhaber (Recht zu veröffentlichen) | Editor, Einführung ab „Veröffentlichen“ |
| Bilder hochladen und beschreiben | 6 | Inhaber, Redaktion | Medien |
| Anfragen lesen und bearbeiten | 5 | Inhaber | Anfragen |
| Eigener Zugang: Passwort und Darstellung | 4 | Redaktion („Mein Zugang“) | Mein Zugang |
| Präsentation erstellen und teilen | 6 | Inhaber, Redaktion, nur mit eingeschaltetem Präsentations-Studio | Präsentationen |

Aktive Module bei co:mondi (Stand der lokalen Daten): Kontaktformular mit Anfragen und die eigene Webanalyse. Social-Studio,
Post-Planer und KI-Assistent sind ausgeschaltet; Newsletter, Termine, Shop und Vereins-/Mitgliederverwaltung sind nicht
eingerichtet. Deshalb gibt es eine Anleitung für Anfragen und keine für die übrigen Module. Technische Einstellungen
(E-Mail-Versand, Sicherheit, Team & Zugänge, Design, Cookies, Datensicherung) bleiben kurze Textanleitungen, die nur
Personen sehen, die den Bereich öffnen dürfen. Die Textanleitungen, die eine bebilderte Anleitung ersetzt (erste
Bearbeitung, Abschnitte, Bilder, Anfragen, neue Seite), sind entfallen; die Karten „Direkt zu deinem nächsten Schritt“
treten zurück, wo eine bebilderte Anleitung denselben Weg zeigt.

Die Redaktion erreicht die Hilfe jetzt ebenfalls (Navigation „Einstellungen & Hilfe“ und das Fragezeichen). Sie sieht dort
nur Anleitungen und Textanleitungen zu ihren Bereichen, keine Sicherung der Inhalte und kein Wiederherstellen von Versionen.

## Sprache

Die Oberfläche des co:mondi-CMS ist auf Deutsch eingestellt (Einstellungen → Allgemein → Standardsprache des CMS), die
Bilder zeigen deshalb die deutsche Oberfläche (`"language": "de"` im Manifest; ein Test vergleicht das mit
`defaultAdminLanguage`). Wer die Verwaltung oben rechts auf Englisch umstellt, liest Titel, Schritte und
Bildbeschreibungen auf Englisch (`src/lib/admin-i18n/help-guides.en.ts`) und sieht den Hinweis, dass die Bildschirmfotos
die deutsche Oberfläche zeigen. Soll das CMS später zweisprachig gepflegt werden, mit `--language=en` eine zweite Bildreihe
aufnehmen und das Manifest um die Sprache erweitern.

## Bausteine

| Datei | Inhalt |
| --- | --- |
| `src/lib/help-guides.ts` | Anleitungen: Titel, Dauer, Suchwörter, Bereich und Recht, Ziel für „Im CMS zeigen“, Schritte mit Titel, Text und Alternativtext. Dazu `visibleGuides()` (Rechte) und `manifestProblems()` (Prüfung des Manifests). |
| `src/data/help-guides.json` | Manifest, vom Skript erzeugt: je Schritt das Bild, die Hervorhebung als Rechteck und optional Mauszeiger und Vergrößerung. |
| `public/admin-help/guides/<id>/` | Bilder: `1.webp` … je Schritt (Desktop), `cover.webp` für die Karte. Zusammen rund 3,4 MB. |
| `scripts/help-guides/capture.mjs` | Erzeugt Bilder und Manifest. |
| `scripts/help-guides/recipes.mjs` | Was vor jedem Foto im CMS passiert (Klicks, Eingaben) und was hervorgehoben wird. |
| `scripts/help-guides/sandbox.mjs` | Wegwerf-Kopie der lokalen Daten mit erfundenen Konten und eigenem Server. |
| `src/components/admin/help-guide-viewer.tsx`, `help-guides.module.css` | Karten, Anleitungsfenster und das Bild mit Hervorhebung (`GuideFrame`). |
| `src/components/admin/dashboard-help.tsx` | Einbindung in die Hilfe, Textanleitungen mit `requires`. |
| `src/components/admin/guided-tour.tsx` | Schritt-IDs der Einführung (`pages`, `tap`, `change`, `publish`, `save`, `app`) und `startAt`. |

Koordinaten im Manifest sind CSS-Pixel des aufgenommenen Fensters (Desktop 1440 × 900), Ursprung oben links. Die Bilder
sind mit doppelter Pixeldichte aufgenommen und mit 1920 px Breite gespeichert (WebP, Qualität 70); die Hervorhebung rechnet
in Prozent und skaliert mit. Auf dem Handy zeigt das Anleitungsfenster dieselben Bilder als deckendes Blatt.

## Bilder neu erzeugen

Nach Änderungen an der Oberfläche oder an den Texten:

```bash
npm run build                                   # Production-Build, den das Skript startet
npm run help:capture                            # alle Anleitungen
npm run help:capture -- --only=medien,profil    # nur einzelne Anleitungen; die übrigen bleiben unverändert
npm run build                                   # neue Bilder und Manifest in den Build übernehmen
npm test                                        # prüft Manifest, Bilder, Größen, Rechte und Übersetzungen
```

Auf einer gemeinsam genutzten Maschine Build und Aufnahme mit `flock <lockdatei> npm run …` ausführen. Der Server läuft
auf Port 3501 (`--port=`), `HELP_SANDBOX_DIR` wählt den Ordner für die Kopien (Standard: das temporäre Verzeichnis).

Was das Skript tut:

1. Es kopiert `.data` in einen temporären Ordner (`--data=<ordner>` wählt eine andere Quelle). In der Kopie entfernt es
   Sitzungen, Sperrzähler, echte Anfragen und vorhandene Zugänge, legt das Inhaberkonto „Lena Berger“ und den
   Redaktionszugang „Jonas Keller“ (`redaktion.demo`) mit Zufallspasswörtern an, schaltet den E-Mail-Versand aus und setzt
   die Website-Adresse auf `https://comondi.vercel.app`. Hat die lokale Datei noch die Unterseiten vor
   `npm run content:comondi-subpages`, bekommt die Kopie die Unterseiten wie online. `.data` selbst wird nie verändert,
   Namen und Daten sind erfunden, kein Passwort erscheint in den Bildern. Die Anleitung „Anfragen“ bekommt drei erfundene
   Anfragen mit `example.com`-Adressen.
2. Weil das CMS seine Daten immer aus `<Arbeitsverzeichnis>/.data` liest, startet es `next start <projekt>` mit der Kopie als
   Arbeitsverzeichnis; der Build wird geteilt. `DATABASE_URL`, `WS_USE_REMOTE_DATABASE` und `BLOB_READ_WRITE_TOKEN` werden für
   den Server entfernt. Es meldet sich über die API an (Cookie ohne Secure für http) und führt die Schritte aus `recipes.mjs`
   in Chromium aus: Desktop 1440 × 900, deutsche Browsersprache, Zeitzone Berlin, reduzierte Bewegung, feste Uhrzeit.
3. Für jeden Schritt misst es das hervorgehobene Element mit `getBoundingClientRect`, den Mauszeiger und speichert das Foto.
   Danach schreibt es das Manifest und meldet die Gesamtgröße. Server und Kopie werden danach entfernt.

Playwright lädt das Skript aus dem Projekt oder aus einer globalen Installation (`PLAYWRIGHT_MODULES`, Standard
`/opt/node22/lib/node_modules`).

### Eine Anleitung ändern oder hinzufügen

1. In `src/lib/help-guides.ts` die Anleitung mit 3–7 Schritten anlegen, höchstens zwei Sätze je Schritt. `view` ist der
   Bereich (Rechte wie in der Navigation), `publish: true` verlangt das Recht zu veröffentlichen, `target.tour` optional
   ein Schritt der Einführung, bei dem „Im CMS zeigen“ beginnt.
2. Die englischen Texte in `src/lib/admin-i18n/help-guides.en.ts` ergänzen.
3. In `scripts/help-guides/recipes.mjs` unter derselben `id` je Schritt eine Funktion ergänzen, die die Oberfläche in den
   gewünschten Zustand bringt und `{ highlight, cursor, pad, zoom }` zurückgibt. `role: 'editor'` nimmt die Bilder mit dem
   Redaktionszugang auf, `records` ergänzt Datensätze in der Kopie, `setup(data)` ändert die Kopie weiter (die Anleitung
   „praesentation“ schaltet damit das Präsentations-Studio in der Kopie ein).
4. `npm run help:capture -- --only=<id>` und das Ergebnis im Hilfebereich ansehen.

Die Tests (`tests/help-guides.test.ts`) prüfen: 8–10 Anleitungen mit 3–7 Schritten, kurze Schritte, Alternativtexte, keine
Admin-Themen, alle Bilder vorhanden und als WebP, Größen wie im Manifest, Rechtecke und Zeiger im Bild, alle Bilder zusammen
unter 6 MB, Sprache der Bilder, welche Rollen welche Anleitungen sehen, englische Texte und dass die Sandbox nur eine Kopie
mit erfundenen Konten verwendet.
