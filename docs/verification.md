# Prüfstand · 30. Oktober 2026

Der Starter wurde aus dem in `template.manifest.json` dokumentierten CMS-Stand abgeleitet. Neutrale Inhalte, eigene Beispielgrafiken, der Projektgenerator und der Skill wurden ergänzt. Kundenspezifische Daten und Infrastrukturverknüpfungen sind ausgeschlossen.

## Erfolgreiche Prüfungen

- **Saubere Installation, Typprüfung, 22 Tests und Produktions-Build:** [GitHub Actions](https://github.com/bthginfo/website-starter/actions/runs/41026823191), Code-Commit `7e82893eb64eb512530a1f287befb485739135cd`, Node 24 auf Ubuntu.
- **CMS gegen den echten Produktionsserver:** nicht angemeldeter Zugriff, unzulässige Schreibherkunft, Anmeldung, Cookie-Eigenschaften, Entwurf speichern, veraltete Revision ablehnen, Entwurf öffentlich unsichtbar, Veröffentlichung einschließlich Cache-Aktualisierung, Anfrage speichern, Export, Wiederherstellung und Abmeldung. Derselbe GitHub-Lauf bestätigt diesen Ablauf mit deaktiviertem SMTP und synthetischen Daten.
- **Generator:** alle vier Profile erzeugen valide eigenständige Projekte; Namen, Kontakt, Farben, Blogprofil und Briefing werden übernommen. Bestehende Ziele werden erhalten. Zugangsdaten, Laufzeitdaten, vorhandene Git-Historie und Hostingverknüpfungen werden ausgeschlossen.
- **Inhalt und Sicherheit:** Abschnittsregistry, interne Links, öffentliche Blogprojektionen, Scrypt, authentifizierte Verschlüsselung, sichere Links und Escaping strukturierter Daten geprüft.
- **Abhängigkeiten:** `npm audit --package-lock-only --json` meldete nach der Korrektur einer indirekten Zod-Abhängigkeit am Prüftag null bekannte Schwachstellen. Die Korrektur verwendet Zod 4.6.7; [zugehöriger Sicherheitshinweis](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5).
- **Skill:** formale Prüfung erfolgreich; die installierte persönliche Kopie und der Repository-Quelltext sind identisch. Automatische Auswahl ist zugelassen.
- **Repository:** privat und als GitHub-Template angelegt.

## Einordnung der Umgebung

Die lokale Windows-Neuinstallation und Browser-/Development-Laufzeitversuche liefen in Zeitüberschreitungen. Lokale Typ- und Modultests verwendeten vorübergehend bestehende Abhängigkeiten. Der vollständige Nachweis mit sauber installierten Paketen und Produktionsserver erfolgte deshalb in GitHub Actions. Die vorübergehende Verknüpfung wird nicht mit der Vorlage ausgeliefert.

Für diesen Starter wurden keine produktiven Neon-, Blob- oder SMTP-Ressourcen angelegt. Echte Uploads und Mailzustellung benötigen die eigene Einrichtung und Prüfung je Website. Neue Kundendesigns werden zusätzlich visuell und auf Bedienbarkeit geprüft; die enthaltenen Rechtstextseiten und Unternehmensangaben sind bewusst Platzhalter.

## Starter 1.58.6 · 5. Dezember 2026

Übernommen mit `scripts/apply-starter-release.mjs` (1.58.5 → 1.58.6), lokal mit `.data` und den Startinhalten geprüft:

| Prüfung | Ergebnis |
| --- | --- |
| Produktions-Build vorher (`a1f7fe9`) und nachher, `/`, `/kontakt`, `/ueber-uns`, `/leistungen/projektmanagement`, 390 und 1440 px, reduzierte Bewegung, ganze Seite | 0 abweichende Pixel, sichtbarer Text gleich |
| Font-Preload der öffentlichen Seiten | weiter genau eine Datei: Manrope, jetzt `/cms-fonts/manrope-latin-wght-normal.woff2` statt der Datei unter `/_next/static/media/`; DM Sans wird nicht vorgeladen. Die co:mondi-Seiten laden selbst vor (`comondi.tsx`, nicht für Atlas), Seiten ohne co:mondi-Abschnitte über `preloadSiteFonts` |
| Bilder | Porträts (342 und 522 px) sind schmaler als die kleinste Stufe und bleiben ohne `srcset`; die Planetenszene behält ihr eigenes `srcset`. `/_next/image` liefert für das Planetenbild und ein Porträt aus dem Blob-Store 200 (AVIF) |
| Build mit `VERCEL=1 VERCEL_ENV=preview` ohne `DATABASE_URL` | bestanden; `/`, `/kontakt`, `/sitemap.xml` 200, `/admin/login` mit Hinweis, `POST /api/admin/login` 503, `.data` unverändert |
| `npm run typecheck`, Tests (690, davon 3 übersprungen), `npm run build` | bestanden |

Nicht geprüft: Live-Domain, Vercel-Bildoptimierung, Lighthouse.

## Starter 1.58.7 (Bearbeitungsfelder außerhalb der öffentlichen Seite, Einwilligung nach der Hydration, Schrift-Adressen mit `?v=`)

Übernommen mit dem Skript aus dem Starter (`apply-starter-release.mjs`, 1.58.6 → 1.58.7), lokal mit `.data` und den Startinhalten geprüft; Vergleichsstand `e072b64` als eigener Produktions-Build:

| Prüfung | Ergebnis |
| --- | --- |
| `/`, `/kontakt`, `/ueber-uns`, `/leistungen/projektmanagement`, 390 und 1440 px, reduzierte Bewegung, ganze Seite, mit Einwilligungsbanner | 0 abweichende Pixel auf allen 8 Aufnahmen, sichtbarer Text gleich, keine Konsolen- oder Netzwerkfehler |
| Startseite im Entwurf „Atlas“ (`?entwurf=atlas`) und ein Beitrag, 390 und 1440 px | 0 abweichende Pixel, Text gleich; Atlas lädt wie vorher Manrope, Archivo und Syne je einmal |
| Schriften | je Seite eine Anfrage: vorher `/cms-fonts/manrope-latin-wght-normal.woff2`, nachher dieselbe Datei mit `?v=a4566175` (Preload in `comondi.tsx` und `@font-face` in `globals.css` nennen dieselbe Adresse; `public, max-age=31536000, immutable`, ohne `?v=` ein Tag) |
| Skripte der Startseite (übertragen, 390 px) | mit dem Dokument 204,8 kB in 11 Dateien (vorher 216,0 kB); Einwilligung 7,8 kB nach der Hydration; Planetenszene unverändert 145,9 kB. Insgesamt 358,5 kB (vorher 362,0 kB) |
| Skripte `/kontakt` | mit dem Dokument 210,4 kB (vorher 216,0 kB), insgesamt 218,2 kB (vorher 216,0 kB): das Formular und die Einwilligung sind eigene Dateien |
| Einwilligung | Banner erscheint nach dem Laden (rund 0,5 s lokal), „Nur notwendige“ schließt ihn, „Datenschutzeinstellungen“ in der Fußzeile öffnet den Dialog, auch auf einer zweiten Seite ohne Banner |
| CMS, „Startseite bearbeiten“ bei 1440 und 390 px | 121 Textfelder, 3 Bildschaltflächen und 14 Link-Schaltflächen sind mit dem ersten Abschnitt da (wie vorher); Tippen in die Überschrift des co:mondi-Auftakts und in einen neu eingefügten Abschnitt „Bild und Text“ kommt an, Bilddialog öffnet in beiden, Entwurf gespeichert (`PUT /api/admin/content` 200), Veröffentlichtes unverändert, keine Konsolenfehler |
| Editor auf `/ueber-uns`, `/aktuelles`, `/kontakt`, einer Leistungs- und einer Beitragsseite | Textfelder, Bild- und Link-Schaltflächen, Platzhalter für ein leeres Beitragsbild und Herkunftshinweis am Kontaktlink wie vorher |
| `npm run verify:local` | bestanden |
| `npm run typecheck`, Tests (698, davon 3 übersprungen), `npm run build` | bestanden |

Nicht geprüft: Live-Domain, Vercel-Bildoptimierung, Lighthouse, Abschnitte des allgemeinen Renderers auf der öffentlichen Seite (die Inhalte enthalten keine).

## Starter 1.58.8 (Creator-Einstieg ohne Seiten-Renderer, Starter-Update-Skript bleibt im Starter)

Übernommen mit dem Skript aus dem Starter (`apply-starter-release.mjs`, 1.58.7 → 1.58.8), lokal mit `.data` und den Startinhalten geprüft; Vergleichsstand `1c37c3e` als eigener Produktions-Build. Die Kopien `scripts/apply-starter-release.mjs` und `tests/apply-starter-release.test.ts` sind entfernt (`--remove-old-copy`); die Prüfung des Creator-Einstiegs steht in `tests/comondi-public-bundle.test.ts`.

| Prüfung | Ergebnis |
| --- | --- |
| `/`, `/kontakt`, `/ueber-uns`, `/leistungen/projektmanagement`, 390 und 1440 px, reduzierte Bewegung, ganze Seite, alle Bilder geladen | 0 abweichende Pixel auf allen 8 Aufnahmen, sichtbarer Text gleich, keine Konsolen- oder Netzwerkfehler |
| Stylesheets je Seite (Chromium, CSS-Coverage nach Durchscrollen, 1440 px) | vorher und nachher gleich: 5 Dateien, 55,04 kB übertragen, 267,1 kB entpackt; siehe Tabelle unten |
| Creator-, Shop-, Commerce- oder Coach-Styles auf diesen Seiten | keine, vorher wie nachher: `public-site-view.tsx` erreicht keine Datei unter `src/components/creator/`, und `comondi.tsx` importiert nur die eigenen CSS-Module |
| `experimental.cssChunking: 'graph'` (eigener Build, nicht übernommen) | öffentliche Seiten 53,59 kB statt 55,04 kB in weiter 5 Dateien, 8 von 8 Aufnahmen pixelgleich; `/admin/login` 25 statt 15 Stylesheets (201,8 statt 188,3 kB), Übersicht 36 statt 26, Seiteneditor 34 statt 24, dort ebenfalls pixelgleich. Verworfen: 1,45 kB je öffentlicher Seite gegen 10 Anfragen mehr im CMS |
| CMS: Anmeldung, Übersicht, „Startseite bearbeiten“ bei 1440 und 390 px gegen `1c37c3e` | 6 von 6 Aufnahmen pixelgleich; 121 Textfelder im Editor wie vorher, Tippen in die erste Zeile des co:mondi-Auftakts kommt an (nicht gespeichert), keine Konsolenfehler |
| `robots.txt` ohne `NEXT_PUBLIC_DESIGN_REVIEW=false` | weiter `Disallow: /` |
| `npm run verify:local` | bestanden |
| `npm run typecheck`, Tests (695, davon 3 übersprungen), `npm run build` | bestanden |

| Stylesheet (alle vier Seiten laden dieselben) | übertragen | entpackt | ungenutzt auf `/` |
| --- | --- | --- | --- |
| `globals.css` mit `site.css`, `site-motion.css`, `modules.css` (allgemeiner Renderer, Arbeitsbereiche) | 20,06 kB | 98,9 kB | 94,3 kB |
| `comondi.module.css`, `comondi-pages.module.css`, `comondi-atlas.module.css` (Entwurf „Atlas“) | 23,36 kB | 117,2 kB | 93,9 kB |
| `comondi-pages-atlas.module.css` (Entwurf „Atlas“), `motion.module.css` und kleine Module | 7,25 kB | 35,0 kB | 33,6 kB |
| Stilvorgaben und Markenzeile (`site-style-presets.css`) | 3,14 kB | 8,4 kB | 6,1 kB |
| `@font-face` der CMS-Schriften (`cms-typefaces.css`) | 1,23 kB | 7,7 kB | 7,7 kB |

Ungenutzt je Seite: `/` 235,6 kB (88 %), `/kontakt` 244,3 kB (91 %), `/ueber-uns` 242,6 kB (91 %), `/leistungen/projektmanagement` 241,3 kB (90 %). Coverage zählt Zustände, die erst bei Bedienung gelten (`:hover`, geöffnetes Menü), als ungenutzt.

Nicht geprüft: Live-Domain, Vercel-Vorschau, Lighthouse, Entwurf „Atlas“ und Beitragsseiten im Pixelvergleich, die Creator-Demo (`/demo/…`; das Modul ist hier nicht aktiv), WebKit und Firefox.
