# Entwürfe der co:mondi-Website

Alle 15 Seiten gibt es in fünf Entwürfen. Sie zeigen dieselben Inhalte aus dem CMS; es ändern sich Bildidee, Schrift, Farben und Bedienung.

| Entwurf | Bildidee | Bedienung zum Anfassen | Schrift |
| --- | --- | --- | --- |
| **Kosmos** (`kosmos`) | Dunkle Weltraumszene, vier Planeten in Echtzeit (Three.js) | Scroll-Reise von Planet zu Planet | Manrope |
| **Atlas** (`atlas`) | Heller Kartenentwurf mit gezeichneten Planeten | Karte mit Punkten | Manrope |
| **Gipfel** (`gipfel`) | Road2Goat als Bergmodell: sechs Lager, ein pinker Weg, oben der Steinbock | Höhenprofil zum Ziehen | Instrument Sans |
| **Miniwelten** (`miniwelten`) | Vier kleine bewohnte Planeten, verbunden durch eine pinke Bahn | Planeten mit dem Finger drehen, Linienplan | Gabarito |
| **Kugelbahn** (`kugelbahn`) | Der Doppelpunkt aus co:mondi rollt als zwei Kugeln durch die Seite | Bahnstücke drehen, bis die Kugel läuft | Anybody, Hanken Grotesk |

## Ansehen und auswählen

- **Vergleichen:** Solange die Website in der Abstimmung ist (`NEXT_PUBLIC_DESIGN_REVIEW` nicht `false`), liegt unten rechts der Umschalter. Er bleibt beim Wechsel an derselben Stelle der Seite. Ein Entwurf lässt sich mit `?entwurf=gipfel` direkt verschicken.
- **Festlegen:** CMS → **Design** → Entwurf antippen, speichern, veröffentlichen. Gespeichert wird `comondiMotion.design`; ohne Angabe gilt Kosmos. Nach der Entscheidung `NEXT_PUBLIC_DESIGN_REVIEW=false` setzen, dann verschwindet der Umschalter.
- **Farben:** Atlas bringt eigenes Papier mit, von der Palette der Website zählt dort der Akzent. Gipfel, Miniwelten und Kugelbahn haben feste Farben, passend zu ihren Bildern; der Bereich „Design“ zeigt sie statt des Farbrads. Farben, die im Editor an einem Abschnitt gewählt sind, gehen immer vor.
- **Schrift und Knöpfe:** Schriftpaar, Schriftgröße und die Knopfform „Kantig“ wirken in allen Entwürfen.
- **Bewegung:** CMS → Design → Form. Die drei neuen Entwürfe folgen „Bewegung auf der Website“, „Inhalte sanft einblenden“ und „Auf Berührung antworten“. Besucher können die Szenen in der Fußzeile anhalten; „Bewegung reduzieren“ am Gerät zeigt ruhige Standbilder.

## Aufbau

- `src/lib/comondi-designs.ts` nennt alle Entwürfe mit Name, Kurztext und vier Farben. Daraus entstehen Umschalter, Streifen im CMS und die erlaubten Werte im Schema.
- `src/components/site/comondi/comondi.tsx` zeichnet Kosmos und Atlas (ein Markup, zwei Stylesheets). Alle weiteren Entwürfe liegen unter `src/components/site/comondi/designs/<name>/` und bringen Rahmen (`Shell`) und Abschnitte (`Section`) selbst mit (`contract.ts`). Sie werden erst geladen, wenn sie gebraucht werden: Code, Stylesheet und Schriften eines Entwurfs belasten die anderen nicht (`tests/comondi-designs.test.ts`).
- Gemeinsam: `kit.tsx` (bearbeitbare Texte, Bilder, Links und Listen), `motion.ts` (Scrollstrecken, Einblenden), `film.ts` und `scene-film.tsx` (gerenderte Kamerafahrt als Bildfolge, erst die Haltepunkte, dann die Bilder dazwischen).
- Im CMS liegen in jedem Entwurf alle Texte offen; Scrollfahrten und verschlossene Reiter gibt es dort nicht. Jeder Text, jedes Bild und jeder Link trägt seine Feldadresse.

## Bilder neu rendern

Die Szenen sind in Blender (`bpy`) gebaut, die Quellen liegen unter `blender/<name>/` mit eigener `README.md`. Fertige WebP-Dateien kommen nach `public/comondi/<name>/`; danach die Version in `designs/<name>/media.ts` erhöhen, damit Browser die neuen Dateien laden. Die Porträts und das Logo kommen aus dem CMS und werden nicht verändert.

## Einen weiteren Entwurf anlegen

1. Namen in `ComondiDesign` (`src/lib/types.ts`) und in `src/lib/comondi-designs.ts` eintragen, bei eigenem Papier zusätzlich in `ownPaper` (`src/components/admin/design/comondi.ts`).
2. Ordner unter `designs/` mit `Shell` und `Section` anlegen und in `designs/index.tsx` anmelden.
3. Alle 15 Seiten auf 1440, 1024, 390 und 320 Pixeln ansehen, dazu das CMS auf Desktop und Smartphone.
