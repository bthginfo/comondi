# Motivwerkstatt

Jede Website bekommt eigene Bilder, auch wenn noch kein Foto da ist. Aus dem Namen, den drei Farben und einer Motivart rechnet die Werkstatt eine Materialstudie: Papier, Glas, Sand, Faden, ein Stadtmodell. Gleicher Name, gleiches Bild; anderer Name, andere Komposition. Ohne Bild-KI, ohne Netz und ohne Lizenzfragen. Das Ergebnis sind normale WebP- und JPG-Dateien.

![Sieben Motivarten, vier erfundene Marken und vier Plätze für Text](images/motifs.webp)

Zeile 1 und 2: Relief, Papier, Glas, Faden, Sand, Gelände, Häuser und dieselben Häuser als dunkle Bühne. Zeile 3: vier erfundene Namen mit eigenen Farben. Zeile 4: ein Motiv mit Platz für Text links, rechts, oben und unten.

Die Handschrift ist immer gleich: ein Material in einer ruhigen Farbe, Fensterlicht von links oben, genau ein Teil in der Akzentfarbe. Fotos von Menschen, Räumen und Arbeiten ersetzt das nicht; sobald es welche gibt, gehen sie vor.

## Neue Website

`npm run create:site` zeichnet den Bildsatz beim Anlegen: Farben aus dem Briefing, Zufallswert aus dem Projektnamen, Motivart passend zum Profil. Alternativtexte beschreiben das gezeichnete Motiv in der Sprache der Seite, die Bilder stehen in der Medienverwaltung. Die Wahl liegt in `project/motifs.json`.

Fehlen beim Anlegen die installierten Pakete, startet das Projekt mit den Bildern des Starters. Nach `npm install` zeichnet `npm run motifs` die eigenen.

## Neue Farben oder ein anderes Motiv

```sh
npm run motifs                                        # nach einer Farbänderung in src/data/content.json
npm run motifs -- --main thread:hoop --second glass   # andere Motivart, wahlweise mit Variante
npm run motifs -- --name "Neuer Name"                 # neue Mischung
npm run motifs -- --only stage,share                  # nur einzelne Bilder
npm run motifs -- --help                              # alle Arten, Varianten und Bildnamen
```

Der Befehl schreibt nach `public/media/motifs/`, erneuert `project/motifs.json`, die Alternativtexte in `src/data/content.json` und die Einträge in `src/data/media.json`. Eigene Alternativtexte bleiben stehen. Eine Website, die schon online ist, hat ihre Inhalte in der Datenbank: Dort neue Bilder über das CMS einsetzen. Der Dialog **Motiv gestalten** steht nach einem Update auch in älteren Websites bereit und legt die Bilder in deren eigenen Speicher.

Updates des Starters ([Starter-Update](starter-update.md)) fassen `public/media/motifs/` nicht an. Die Bilder gehören der Website, wie `src/data/content.json` und `src/data/media.json`.

## Motivarten

| Art | Name im CMS | Varianten | Wirkt durch |
| --- | --- | --- | --- |
| `relief` | Relief | `flow`, `ring` | Rillen, die um einen farbigen Lauf fließen |
| `paper` | Papier | `circle`, `arch`, `wave` | ausgeschnittene Bögen übereinander, einer farbig |
| `glass` | Glas | `duo`, `trio`, `cube` | farbiges Glas mit Lichtfleck im Schatten |
| `thread` | Faden | `waist`, `hoop` | gespannte Fäden, die sich zu Kurven verdichten |
| `sand` | Sand | `stone`, `pair` | geharkter Sand um glatte Steine |
| `terrain` | Gelände | `hill`, `valley` | Höhenlinien als geschichtetes Modell |
| `quarter` | Häuser | `blocks`, `towers` | ein Stadtmodell, in dem ein Haus auffällt |

Dazu kommen vier Papierfiguren als Porträtplatzhalter für Personen ohne Foto.

## Bilder in Abschnitten

```js
import { motifImage, personImage, placeholderImage } from '../src/lib/motif/images.mjs';

motifImage('stage'); // Bild der Website mit srcSet, Größe, Alternativtext und Bildausschnitt
personImage(0); // Figur für die erste Person, vier wechseln sich ab
placeholderImage('detail'); // grauer Platzhalter, passt zu jeder Website
```

| Name | Pixel | Freie Seite | Gedacht für |
| --- | --- | --- | --- |
| `hero-wide` | 1920 × 1200 | links | Einstieg mit Text daneben oder darauf |
| `hero-tall` | 1200 × 1500 | oben | hochkante Fläche, Handy |
| `stage` | 1920 × 1080 | links | dunkle Bühne in der Hauptfarbe, weiße Schrift ohne Schleier; das farbige Haus oder Glas steht unter einer Überschrift, die über die ganze Breite läuft |
| `band-1` bis `band-3` | 1200 × 1400 | schmal links | Bilder, die ohne Kante aus einer Fläche in der Hauptfarbe wachsen |
| `detail-1`, `detail-2` | 1200 × 900 | keine | Nahaufnahme des Hauptmotivs, zweite Motivart |
| `relief` bis `quarter` | 1600 × 1000 | links | Einstiege der Unterseiten, je Seite eine andere Art |
| `portrait`, `portrait-2` bis `-4` | 960 × 1200 | keine | Personen ohne Foto |
| `share` | 1200 × 630, JPG | links | Vorschau geteilter Links |

- `hero-wide`, `hero-tall`, `detail-1`, `detail-2`, `portrait` und `share` bekommt jede Website. Alle anderen zeichnet der Generator nur, wenn ein Abschnitt sie zeigt.
- Schmale Fassungen mit 640 px (große Motive auch 1080 px) stehen im `srcSet`.
- `position` hält beim Zuschneiden das Motiv im Bild, nicht die freie Seite.
- Kein Motiv zweimal auf einer Seite.
- Graue Platzhalter (`public/assets/placeholders/`) gehören in neue Abschnitte und Beispiele. Sie sind Teil des Starters und kommen mit jedem Update in bestehende Websites, auch wenn diese keine eigenen Motive haben. Abschnittsvorlagen im CMS deshalb nie mit `motifImage` füllen, ohne vorher nachzusehen, ob die Website eines zeigt.

## Selbst rechnen

```js
import { renderMotif } from './src/lib/motif/index.mjs';

const { data, width, height } = renderMotif({
  kind: 'paper',
  variant: 'arch', // ohne Angabe entscheidet der Name
  seed: 'Name der Website',
  colors: { primary: '#142b27', accent: '#d6f07d', background: '#f6f4ed' },
  width: 1600,
  height: 1000,
  calm: 'left', // left, right, top, bottom, none: wo der Text steht
  tone: 'primary', // light, primary, accent, brand, dark: Farbe des Materials
  light: 0.6, // 0 Dämmerung bis 1 hell
});
// RGBA-Werte, zum Beispiel für sharp(data, { raw: { width, height, channels: 4 } })
```

Weitere Angaben: `room` (freier Anteil für Text), `zoom` (über 1 eine Nahaufnahme), `drop` (setzt Glas und Häuser um diesen Anteil der Höhe tiefer), `ground: '#hex'` (die ruhige Kante bekommt genau diese Farbe und geht ohne Naht in eine Fläche über), `detail` (Rechenpunkte je Bildpunkt) und `draft` (schneller Entwurf). `motifGrounds(theme)` liefert die Grundfarben, die sich bei einer Marke wirklich unterscheiden, `describeMotif` den Alternativtext. Der Rechenkern besteht aus reinen Modulen ohne Paket und läuft in Node, in Tests und im Browser-Worker.

## Platz für Text

Links oder rechts bleiben zwei Fünftel der Breite frei, oben oder unten ein gutes Viertel der Höhe (`textRoom`). Das Motiv wird dafür verschoben und in schmalen Formaten etwas kleiner gezeigt, nicht überblendet. In dieser Fläche liegt nur glattes, gleichmäßig beleuchtetes Material: Zwischen zwei Punkten im Abstand eines Buchstabens schwankt die Helligkeit um weniger als 3 %. In den Farben des Starters erreicht Weiß oder die Hauptfarbe darauf mindestens 4,5:1; bei mittelhellen Markenfarben den Kontrast vorher prüfen.

Das gilt für jede Art, jeden Namen und jedes Format, solange das ganze Motiv zu sehen ist (`zoom` bis 1). Text, der breiter ist als die freie Fläche, braucht ein eigenes Feld.

## Im CMS

**Medien → Motiv gestalten** und derselbe Knopf in jedem Bildwähler. Links steht das Bild mit der Überschrift der Startseite zur Probe, rechts Motivart, Farbe, Licht, Platz für Text und Format (1920 × 1200, 1600 × 1600, 1440 × 1800). „Neu mischen“ ändert die Komposition, der Pfeil daneben holt die vorige zurück. Das fertige WebP landet mit Alternativtext und Bildausschnitt in den Medien, aus dem Bildwähler direkt im Abschnitt.

Gerechnet wird im Browser, in einem eigenen Worker: zuerst ein schneller Entwurf, nach einer kurzen Pause das feine Bild, im Hintergrund die volle Größe. Der Rechenkern (27 KB komprimiert) lädt erst mit dem Dialog; Besucher laden ihn nie. Für Stellen, an denen ein Motiv nicht passt, etwa beim Logo, blendet `motifs={false}` am `MediaPicker` den Knopf aus.

## Dateigrößen und Zeiten

Obergrenzen: 250 KB für Bilder über 1200 px Breite, 120 KB für alle anderen. Wird eine Datei zu groß, sinkt die Qualität schrittweise.

| Bild im neutralen Starter | 640 px | 1080 px | voll | Ladezeit bei 1,6 Mbit/s und 150 ms Laufzeit |
| --- | --- | --- | --- | --- |
| `stage` (Einstieg) | 6 KB | 12 KB | 27 KB | 0,19 s · 0,23 s · 0,32 s |
| `hero-wide` | 11 KB | 22 KB | 59 KB | 0,22 s · 0,29 s · 0,49 s |
| `thread` (feinste Zeichnung) | 22 KB | – | 97 KB | 0,27 s · 0,68 s |
| `band-2` (größte Datei) | 69 KB | – | 108 KB | 0,53 s · 0,73 s |

Gemessen in Chromium vom Aufruf bis zum fertig dekodierten Bild. Alle 35 Dateien des Satzes zusammen haben 1,3 MB; eine Seite zeigt davon ein bis fünf Bilder.

Rechenzeiten, gemessen auf einer Maschine, die nebenbei andere Arbeit hatte: der ganze Satz mit 16 Motiven 80 Sekunden bei zwei Rechenprozessen, ein Bild mit 1600 × 1000 Punkten je nach Material 1 bis 5 Sekunden (Faden am schnellsten, Glas und Relief am längsten). Im Dialog steht der Entwurf nach 0,3 bis 1,5 Sekunden, das feine Bild nach 1,3 bis 3 Sekunden. Tests und Probeläufe setzen `WS_MOTIFS=draft`: kleine Bilder statt voller Größe.

## Aufbau

| Datei | Aufgabe |
| --- | --- |
| `src/lib/motif/index.mjs` | `renderMotif`, Arten und Varianten |
| `src/lib/motif/kinds/*.mjs` | eine Datei je Material |
| `src/lib/motif/{frame,stage,light,film}.mjs` | Bildraum und Platz für Text, Kamera, Licht und Schatten, Korn und Belichtung |
| `src/lib/motif/{color,palette}.mjs` | Farbrechnung, Materialfarben und Grundfarben einer Marke |
| `src/lib/motif/images.mjs` | Namen, Größen und Adressen der Bilder; der einzige Teil, den auch Besucherseiten laden |
| `src/lib/motif/describe.mjs` | Namen und Alternativtexte, deutsch und englisch |
| `scripts/lib/starter-motifs.mjs` | Auswahl je Name und Profil, Schreiben der Dateien |
| `src/components/admin/motif-studio.tsx`, `motif-press.ts` | Dialog im CMS, Reihenfolge der Entwürfe |
| `public/placeholders/motifs/` | sieben kleine Materialproben für den Dialog, höchstens 4 KB |

Die grauen Platzhalter und Materialproben sind in jedem Projekt gleich. Nach einer Änderung am Rechenkern im Starter mit `npm run motifs -- --placeholders` neu zeichnen.

`tests/motifs.test.ts` prüft Wiederholbarkeit, Platz für Text über alle Arten, Seiten und Farben, Rechenzeit, Dateigrößen, Alternativtexte und fünf angelegte Projekte mit fünf verschiedenen Bildsätzen ohne doppelte Bilder auf einer Seite. Dazu: Platzhalter kommen mit Updates an, Besucher laden den Rechenkern nicht.
