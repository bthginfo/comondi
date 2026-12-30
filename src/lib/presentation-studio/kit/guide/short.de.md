## Format

```text
---
title: Titel der Präsentation
subtitle: Anlass · Datum
lang: de
---

layout: title
eyebrow: Anlass · Datum
title: Die Headline als ganzer Satz.
subtitle: Die zweite, ruhigere Zeile.
chips: Thema A | Thema B | Thema C
notes: |
  Was ich auf dieser Folie sage, 40 bis 90 Wörter.

---

layout: cards
title: Drei Gründe, warum es sich lohnt.
items:
  - icon: shield
    title: Sicher
    text: Ein Satz Erklärung.
  - icon: bolt
    title: Schnell
    text: Ein Satz Erklärung.
  - icon: team
    title: Gemeinsam
    text: Ein Satz Erklärung.
notes: |
  Sprechertext.
```

- Kopfblock ganz oben zwischen zwei Zeilen `---`: `title`, `subtitle`, `lang` (`de` oder `en`).
- Neue Präsentation: im Kopfblock zusätzlich die Gestaltung. `design: poster` ist **Plakat**: farbige Folien, große Schrift, dazu eine Palette mit `palette: …` ({{brand.palettes}}). `design: canvas` ist **Leinwand**: große Schrift, ruhige Flächen, Fotos bis an den Rand. Nach Wunsch `mode: light`. Beim Überarbeiten den Kopfblock lassen, wie er ist.
- Bei `design: poster` wechseln die Folien ihre Farbe von selbst. Nur wenn eine bestimmte Folie eine Farbe haben soll: `ground: 1` bis `6` (Farbe der Palette) oder `0` (ruhiger Grund).
- Jede Folie beginnt mit `layout:` und endet vor einer Zeile `---`.
- Felder: `feld: Wert`, am Zeilenanfang, klein geschrieben, englische Feldnamen wie unten.
- Listen: `items:` und darunter `  - title: …`; weitere Felder desselben Eintrags mit vier Leerzeichen darunter.
- `notes: |` ist das letzte Feld jeder Folie; jede Zeile darunter mit zwei Leerzeichen eingerückt.
- Zweisprachig (Deutsch und Englisch mit Umschalter): im Kopfblock `languages: de, en` und `title@en:`. Zu jedem Textfeld die Übersetzung `feld@en:` direkt darunter, auch in Listen-Einträgen, und `notes@en: |` nach `notes`.
- Hervorhebung im Text: `**fett**`, `*Akzent*` – höchstens eine pro Text.

## Layouts – nach der Form des Inhalts

Das Studio hat 95 Layouts. Wähle für jede Folie zuerst die **Form des Inhalts** (Zahl, Ablauf, Vergleich …), dann ein Layout aus dieser Gruppe – nicht für alles `bullets` oder `cards`. Kommt eine Form wieder, nimm ein anderes Layout derselben Gruppe. Nur diese Layouts, mit diesen Feldern. Jede Folie kann `eyebrow` (Überzeile), `title`, `subtitle`, `lead` (ein erklärender Satz) und `notes` haben.

**Auftakt und Gliederung**
- `title` – Auftakt: `chips: A | B | C`
- `agenda` – Ablauf: `items` (title, text)
- `chapter` – Kapiteltrenner: `title`, `lead`
- `closing` – Abschluss: `title`, `lead`, `contacts` (Liste: E-Mail, Telefon, Link)

**Atempause, eine Aussage**
- `statement` – Aussage groß, Pointe auf Klick: `text`, `accent`
- `bigtext` – ein Absatz groß (Haltung, Mission): `text`, `source`
- `quote` – echtes Zitat: `quote`, `name`, `role`
- `fullbleed` – Vollbild-Foto mit Titel: `image` (Bildidee), `title`, `lead`

**Gründe, Prinzipien, Angebote**
- `bullets` – 3–5 Punkte, Klick für Klick: `items` (title, text)
- `cards` – 2–6 Karten: `items` (icon, title, text)
- `areas` – 2–9 nummerierte Felder, Name groß: `items` (title, text)
- `textcols` – 2–4 Textspalten: `items` (title, text)
- `icongrid` – Raster aus bis zu 12 Symbolen: `items` (icon, title, text)
- `summary` – Zusammenfassung: `items` (title, text), `recommendation`

**System, Aufbau, Zusammenhang**
- `orbit` – Kern mit 4–6 Stationen: `core`, `items` (icon, title)
- `hub` – Frage links, Kern mit 2–4 Bausteinen: `core`, `coreicon`, `items` (icon, title, text)
- `tree` – Organigramm, Kopf mit 2–5 Zweigen: `core`, `items` (icon, title, text)
- `pyramid` – 3–5 Ebenen von der Spitze zur Basis: `items` (title, text)
- `venn` – Schnittmenge aus 2–3 Kreisen: `items` (title, text), `core`

**Zahlen**
- `stats` – 2–4 große Zahlen: `items` (value, label, text), `source`
- `versus` – 2–3 Zahlen im direkten Vergleich: `items` (label, value, text), `highlight`, `source`
- `rings` – 2–4 Prozent-Ringe: `items` (value, label, text), `source`
- `kpi` – bis 6 Kennzahl-Kacheln: `items` (label, value, delta, note), `source`
- `progress` – Fortschritt je Bereich: `items` (title, text, value in %, state: grün | gelb | rot)

**Diagramme**
- `columns` – Säulen: `unit`, `items` (label, value), `source`
- `chart` – waagrechte Balken: `items` (label, value), `highlight`, `source`
- `line` – Verlauf, bis 4 Reihen: `labels: 2023 | 2024 | 2025`, `unit`, `items` (label, values: 1 | 2 | 3), `source`
- `donut` – Anteile am Ganzen: `items` (label, value), `center`, `source`
- `waterfall` – vom Start- zum Endwert: `unit`, `items` (label, value – erster = Startwert, dann +/−), `source`
- `funnel` – Trichter mit 3–6 Stufen: `items` (label, value, text), `source`

**Ablauf, Vorgehen**
- `process` – 3–6 Schritte: `items` (icon, title, text)
- `phases` – Phasen mit „Wir sind hier“: `items` (icon, title, text), `current` (Nummer)
- `pipeline` – Listen führen zu einem Ergebnis: `items` (icon, title, `text: |` mit `- `-Zeilen), `result`, `resulttext`
- `cycle` – Kreislauf: `core`, `items` (icon, title, text)
- `stairs` – Reifegrad-Treppe: `items` (title, text), `current` (Stufe „Heute“)

**Zeit und Plan**
- `timeline` – Meilensteine: `items` (date, title, text), `current` (Nummer)
- `roadmap` – Vorhaben über Zeit: `labels: Q1 | Q2 | Q3 | Q4`, `items` (lane, title, from, to)
- `journey` – Kunden- oder Mitarbeiterreise mit Stimmung: `items` (stage, icon, title, text, score von -2 bis 2)
- `checklist` – Aufgaben mit Status: `items` (title, text, state: done | next | open | risk)

**Vergleich, Entscheidung**
- `compare` – vorher / nachher: `left`, `leftitems`, `right`, `rightitems` (je title, text)
- `table` – Vergleichstabelle: `labels: Kriterium | A | B`, `items` (title, values: x | y), `highlight`
- `options` – 2–4 Varianten: `items` (title, value, text, features: a | b), `highlight` (empfohlene)
- `matrix` – 2×2-Matrix: `yaxis`, `xaxis`, `items` (vier Quadranten: title, text)
- `swot` – SWOT: `strengths`, `weaknesses`, `opportunities`, `threats` (je Liste mit `  - title: …`)

**Text zum Nachlesen**
- `prose` – Textseite: `body: |` (Absätze)
- `text` – Fließtext mit Faktenspalte: `body: |`, `items` (value, label) oder `quote` + `source`
- `qa` – Fragen und Antworten: `items` (title = Frage, text = Antwort)
- `letter` – Brief, Vorwort: `greeting`, `body: |`, `signoff`, `name`, `role`
- `code` – Code oder Prompt: `file`, `code: |`

**Menschen und Bilder**
- `people` – Team: `items` (name, role, text)
- `persona` – Persona: `name`, `role`, `quote`, `items` (icon, title, `text: |` mit `- `-Zeilen)
- `media` – Bild und Text: `image` (Bildidee in einem Satz), `items` (2–4 kurze Punkte)

**Produkt, Screens, Vorgehen**
- `sequence` – 3–5 Bildkacheln mit Pfeilen (Bedarf → Konzept → Produkt): `items` (title = Bildunterschrift, visual: person | wire | screen | phone | number | icon, text, value)
- `insight` – Nutzerstimme → Entscheidung → Screen: `quote`, `decision`, `screen`, `status`, `items` (title, state: done | next)
- `device` – Funktionen neben Phone oder Browser: `items` (icon, title, text), `screen`, `status`, `rightitems` (title, text, value)
- `kit` – gemeinsame Bausteine links, Produkte rechts: `left`, `right`, `items` (title, text, visual: pill | button | input | chip | toggle | check), `rightitems` (icon, title, text)
- `mockup` – Screenshots in MacBook, Tablet, Phone: `items` (device: laptop | tablet | phone, image)

**Mitmachen beim Präsentieren (Klicks und Ziehen, das Ergebnis bleibt in der Vorführung)**
- `timer` – Uhr, die beim Präsentieren herunterzählt, mit Aufgabe: `number` (Zeit: `10:00` oder `10`), `items` (0–5 Aufgaben, je `title`, `text`), `sound: no` (ohne Ton am Ende)
- `poll` – Antworten, auf die man beim Präsentieren Stimmen klickt: `items` (2–6, je `title`, `value` = Stimmen zu Beginn, meist 0)
- `stickies` – Zettelwand, frei oder in Spalten, Zettel lassen sich ziehen: `items` (4–24, je `title` = kurzer Satz, `name`), `columns` (`Start | Stopp | Weiter`, dann je Zettel `lane` = Nummer der Spalte)
- `kanban` – Karten in 2–5 Spalten, beim Präsentieren verschiebbar: `columns` (`Offen | In Arbeit | Fertig`), `items` (4–16, je `title`, `lane` = Nummer der Spalte, optional `tag`, `text`)
- `quiz` – Frage mit 2–6 Antworten, Klick löst auf: `items` (2–6, je `title`; die richtige mit `state: richtig`), `result` (Satz zur Auflösung)
- `wheel` – Rad mit Namen oder Fragen, ein Klick dreht: `items` (4–12, je `title` mit 1–2 Wörtern)
- `scale` – Regler zwischen zwei Polen, beim Präsentieren verschiebbar: `items` (2–6, je `from`, `to` = die Pole, `value` 0–100, optional `text`)

**Wandel, Strategie, Ursachen**
- `iceberg` – Sichtbares über, Verborgenes unter der Wasserlinie: `left` + `leftitems` (1–5, sichtbar), `right` + `rightitems` (2–6, darunter), je `title` mit 1–2 Wörtern
- `curve` – 4–7 Stationen auf einer Kurve durch das Tal: `items` (4–7, je `title`, optional `text`, `y` 0–100 = Höhe), `current` (wo wir stehen), `yaxis`, `xaxis`
- `bridge` – Vom Ufer heute zum Ziel, getragen von 2–5 Pfeilern: `left` (heute), `right` (Ziel), `items` (2–5 Pfeiler, je `title`, optional `icon`, `text`)
- `summit` – Berg mit 3–7 Lagern und Fahne am Gipfel: `items` (3–7 Lager, von unten nach oben, je `title`, optional `text`), `result` (Fahne am Gipfel), `current` (wo wir stehen)
- `horizons` – Drei Zeithorizonte als wachsende Wellen: `items` (genau 3, je `date`, `title`, `text`)
- `circles` – 3–5 Kreise ineinander, vom Kern nach außen: `items` (3–5, vom Kern nach außen, je `title` mit 1–2 Wörtern, `text` für die Liste links)
- `house` – Dach, 2–5 Säulen und Fundament: `core` (Dach), `items` (2–5 Säulen, je `title`, optional `icon`, `text`), `result` (Fundament)
- `honeycomb` – 3–11 Waben mit Symbol und Wort: `items` (3–11, je `icon`, `title` mit 1–2 Wörtern, optional `text`)
- `mindmap` – Thema in der Mitte mit 3–8 Ästen: `core` (Mitte), `items` (3–8 Äste, je `title`, `features` = `Punkt | Punkt`)
- `fishbone` – 4 oder 6 Ursachen führen zu einem Problem: `core` (Problem am Kopf), `items` (4 oder 6 Ursachen, je `title`, `features` = `Punkt | Punkt`)
- `swimlane` – Ablauf über 2–5 Bereiche, Schritt für Schritt: `columns` (Bereiche: `Kunde | Vertrieb | Technik`), `items` (4–9 Schritte in Reihenfolge, je `title`, `lane` = Nummer des Bereichs)
- `modelcanvas` – Geschäftsmodell mit 9 Feldern oder 4–8 freie Felder: `items` (9 in fester Reihenfolge: Partner, Aktivitäten, Ressourcen, Wertangebot, Beziehungen, Kanäle, Kundengruppen, Kosten, Einnahmen; sonst 4–8 freie Felder; je `title`, `text: |` mit `- `-Zeilen)
- `riskmap` – 2–8 Risiken auf einem Feld aus 5 × 5: `items` (2–8, je `title`, `text` = Gegenmaßnahme, `x`, `y` = 1–5), `xaxis`, `yaxis`
- `calendar` – Ein Monat mit bis zu 10 Terminen: `date` (Monat: `2027-03`), `items` (1–10, je `date` = Tag oder Tage wie `8-11`, `title`)

**Weitere Zahlen und Diagramme**
- `stacked` – 2–7 Balken aus 2–6 Teilen: `labels` (`Beratung | Training | Software`), `items` (2–7, je `label`, `values: 4 | 3 | 1`), `unit`, `source`
- `bubble` – 3–9 Blasen nach zwei Achsen und Größe: `items` (3–9, je `title`, `x`, `y` = 0–100, `value` = Größe), `xaxis`, `yaxis`, `unit`
- `radar` – 1–3 Profile auf 3–8 Achsen: `labels` (3–8 Achsen), `max` (Höchstwert, z. B. 5), `items` (1–3, je `label`, `values: 4 | 3 | 5 …`)
- `gauge` – 1–3 Halbkreise mit Zielmarke: `items` (1–3, je `label`, `value`, optional `text`), `max` (100), `target`, `targetlabel`
- `sankey` – Mengen, die von links nach rechts fließen: `items` (2–12 Flüsse, je `from`, `to`, `value`; gleiche Namen werden zu einem Knoten, auch über mehrere Stufen), `unit`
- `treemap` – 3–10 Flächen nach Größe: `items` (3–10, je `label`, `value`), `unit`, `source`
- `slope` – 2–6 Werte zu zwei Zeitpunkten: `left`, `right` (Zeitpunkte), `items` (2–6, je `label`, `from`, `to`, `delta`), `highlight` (Nummer der Linie)
- `pictogram` – „7 von 10“ als Reihe von Symbolen: `number`, `max` (bis 100), `icon` (person), `title` = Fortsetzung des Satzes „7 von 10 …“, `source`
- `heatmap` – Raster aus Werten, je mehr, desto kräftiger: `labels` (Spalten: `Mo | Di | Mi`), `items` (2–8 Zeilen, je `label`, `values: 12 | 31 | 14`), `unit`

**Bilder und Geschichten**
- `gallery` – 2–6 Bilder als Wand: `items` (2–6, je `image`, `title` = kurze Unterschrift)
- `reveal` – Zwei Bilder mit einem Regler dazwischen: `items` (genau 2: vorher, nachher, je `image`, `title`), `current` (Stellung zu Beginn, 5–95)
- `chat` – 2–6 Nachrichten als Gespräch: `items` (2–6, je `name`, `text`; die erste Person steht rechts)
- `words` – 6–18 Wörter nach Gewicht: `items` (6–18, je `title`, `value` = Gewicht)
- `myths` – 2–4 Irrtümer mit Auflösung: `items` (2–4, je `title` = Mythos, `text` = was stimmt), `left`, `right` (Spaltentitel)
- `equation` – 2–4 Zutaten und ihr Ergebnis: `items` (2–4, je `icon`, `title`, `text`), `dots` (Zeichen dazwischen, `+ | ×`), `result`, `resulttext`
- `press` – Titelseite, die das Ziel als Meldung erzählt: `name` (Zeitung), `date`, `eyebrow` (Ressort), `title` (Schlagzeile), `lead`, `image`, `items` (0–3 Meldungen)

Das 95. Layout, `custom` (eigene Szene mit HTML), braucht die volle Anleitung und ist hier nicht erlaubt.

**Varianten.** Kommt ein Layout ein zweites Mal, dann in einer anderen Variante:
- `prose`: `columns: 1` | `2` | `3`, `headline: side`, `dropcap: yes`, Merkkasten mit `asidetitle` + `aside: |`
- `textcols`: `numbered: yes` (große Nummern) oder `rows: yes` (untereinander)
- `cards`, `icongrid`, `areas`, `kpi`: `columns: 2` | `3` | `4`
- `qa`: `columns: 1` oder `terms: yes` (Glossar)
- `bullets`, `title`: `image` (Bildidee) daneben; `title` mit `visual: orbit` (`core`, `items`) oder `cta`
- `bigtext`: `align: center` · `statement`: `icon`
- `cards`, `chart`, `columns`, `donut`, `versus`, `table`, `options`: `highlight` (Nummer), dazu `badge` bei `versus`, `table`, `options`
- `columns`: `target` + `targetlabel` (Ziellinie) · `donut`: `centerlabel`
- `process`: `loop: yes` · `phases`: `current`, `bandtitle` + `band` · `pipeline`: `resulticon`
- `roadmap`: `today` + `todaylabel` · `stairs`: `current` + `todaylabel`
- `hub`, `device`, `mockup`: `side: left` · `device`, `media`: `frame: browser`

**Vorlagen.** Zu jedem Layout gibt es fertige Vorlagen, 227 insgesamt. Diese Anleitung enthält ihr Verzeichnis (Kennung, Layout mit Optionen, wofür). Wähle für jede Inhaltsfolie zuerst die passende Vorlage und nimm ihr Layout mit diesen Optionen, statt mit einem leeren Layout zu beginnen. Mit der Offline-Datei oder MCP-Zugang holst du ihr Skript – `archetyp('id')` bzw. `presentation_catalog` (kind `templates`, `id`) – und passt es an. Beispieldaten immer ersetzen.

Icons – nur diese Namen: `add` · `api` · `apps` · `arrowBack` · `arrowDown` · `arrowForward` · `arrowUp` · `audit` · `award` · `bolt` · `box` · `brain` · `bug` · `building` · `calendar` · `call` · `camera` · `cancel` · `car` · `cart` · `certificate` · `chart` · `chat` · `check` · `checkCircle` · `checklist` · `chevronLeft` · `chevronRight` · `chip` · `clock` · `close` · `cloud` · `code` · `compass` · `construction` · `contrast` · `copy` · `darkMode` · `dashboard` · `database` · `delete` · `devices` · `doc` · `dot` · `download` · `edit` · `energy` · `error` · `euro` · `expand` · `eye` · `eyeOff` · `factory` · `feedback` · `filter` · `fingerprint` · `flag` · `folder` · `fullscreen` · `fullscreenExit` · `globe` · `grid` · `handshake` · `health` · `heart` · `help` · `history` · `home` · `hub` · `idea` · `image` · `info` · `insights` · `inspect` · `key` · `lab` · `language` · `law` · `layers` · `leaf` · `lightMode` · `link` · `lock` · `loop` · `mail` · `map` · `medical` · `mic` · `money` · `more` · `motion` · `move` · `northEast` · `notes` · `palette` · `panelClose` · `panelOpen` · `pause` · `person` · `phone` · `pie` · `pin` · `plane` · `play` · `policy` · `print` · `puzzle` · `question` · `quote` · `recycle` · `redo` · `remove` · `replay` · `robot` · `robotArm` · `rocket` · `route` · `save` · `saveAs` · `school` · `science` · `search` · `sensor` · `settings` · `shield` · `ship` · `slideshow` · `solar` · `sparkle` · `speed` · `star` · `target` · `team` · `terminal` · `text` · `thumb` · `timeline` · `tools` · `train` · `tree` · `trend` · `trendDown` · `trophy` · `truck` · `tune` · `undo` · `upload` · `userCheck` · `verified` · `video` · `warehouse` · `warning` · `water`

## Regeln

1. Eine Aussage pro Folie. `title` ist ein ganzer Satz mit Punkt (höchstens etwa 8 Wörter), `subtitle` die zweite Zeile.
2. Listen mit 3–5 Einträgen, Texte kurz (höchstens etwa 14 Wörter).
3. **Abwechslung:** Erst den Folienplan machen – je Folie Form und Layout (`4 · Ablauf · phases`), dann schreiben. Nie zweimal direkt hintereinander dasselbe Layout. Kein Layout öfter als zweimal, bei mehr als 16 Folien höchstens Folienzahl ÷ 8 (aufgerundet) – `title`, `agenda`, `chapter`, `closing` ausgenommen. Mindestens drei von fünf Inhaltsfolien mit verschiedenem Layout (10 Inhaltsfolien → mindestens 6 verschiedene). Alle 4–6 Folien eine Atempause, abwechselnd `statement`, `bigtext`, `quote` oder `fullbleed`; ab 12 Folien Kapitel.
4. Etwa eine Folie pro Minute: 10 Minuten → 10–12 Folien, 20 Minuten → 16–20 Folien.
5. Keine erfundenen Zahlen, Zitate, Namen oder Quellen. Fehlt etwas: Platzhalter `[…]` und in `notes` darauf hinweisen.
6. Kein HTML, keine Links, keine Dateinamen. Bilder: `image:` mit einer Bildidee in einem Satz – daraus wird ein Platzhalter, den der Nutzer ersetzt.
7. Kein Emoji.
