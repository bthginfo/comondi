# Vier Frontends aus demselben Website-Starter

Alle vier Beispiele verwenden das öffentliche Rendering und den visuellen Editor des Starters. Texte, Marken, Konzerttermine, Touren, Kanzlei und Personen sind Beispieldaten. Die Vorschauen zeigen tatsächlich generierte Seiten.

## TONWERK

[![TONWERK. Ein freigestelltes Gefäß auf eisenrotem Grund neben dem Titel „Eisenrand.“](material-studio/preview.webp)](material-studio/)

Untersuche das freigestellte Gefäß direkt auf der eisenroten Tafel. Die optische Ansicht wechselt vom ganzen Objekt zur Glasurkante oder zum Fußring. Das Werkblatt führt die Materialstudie mit Werkdaten und vergrößerbaren Fotos fort.

```sh
node scripts/create-site.mjs --example material-studio --out ../tonwerk
```

## NACHTFUNK

[![NACHTFUNK. Eine schwarz-gelb marmorierte Platte und die große Plakatschrift eröffnen das Programm „Tiefer Takt“.](night-programme/preview.webp)](night-programme/)

Schlage die marmorierte Platte an. Puls, Synkope und Wirbel geben der lautlosen Bewegung einen anderen Rhythmus. Der Spielplan öffnet für jeden Abend ein eigenes Konzertblatt mit Setzeiten und Spielort.

```sh
node scripts/create-site.mjs --example night-programme --out ../nachtfunk
```

## GRATLINIE

[![GRATLINIE. Eine Wanderfigur am Kalkgrat und ein bedienbares Höhenprofil begleiten den Titel „Am Falkengrat.“](field-notes/preview.webp)](field-notes/)

Wähle einen Wegpunkt im Höhenprofil. Die markierte Etappe führt zur zugehörigen Stelle im bebilderten Etappenblatt. Der Verlauf nutzt dieselben Höhen- und Streckenangaben, die sich im CMS bearbeiten lassen.

```sh
node scripts/create-site.mjs --example field-notes --out ../gratlinie
```

## LINDENKONTOR

[![LINDENKONTOR. Kompakter Einstieg „Steuern, geordnet.“ mit Belegchips, dem Status „Jetzt geöffnet“ und einer Unterlagenliste auf dem Foto, darunter die Themen-Suche.](tax-office/preview.webp)](tax-office/)

Wähle auf dem Foto eine Situation und sieh, welche Unterlagen zum Erstgespräch gehören. Darunter findet die Themen-Suche ein Anliegen in eigenen Worten und führt mit dem Thema ins Kontaktformular. Bento mit Foto, Gesichterreihe aus der Teamseite, Schritte und Ratgeberkarten zeigen das moderne Dienstleistungsmuster aus dem Musterkatalog. Personen, Porträts und Kanzlei sind fiktiv.

```sh
node scripts/create-site.mjs --example tax-office --out ../lindenkontor
```

Im erzeugten Verzeichnis starten `npm ci` und `npm run dev` die lokale Website nach der Installation. Jedes Beispiel enthält ein Briefing, eine Zusammenstellung regulärer CMS-Abschnitte, sein Stylesheet, die interaktive Bildbühne und lokale Medien. Die Anleitung erläutert, welche Entscheidungen sich auf einen Kundenauftrag übertragen lassen. [Frontend-Anleitung für den Starter](../../skills/website-starter/references/frontend-directions.md)
