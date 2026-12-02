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
- Jede Folie beginnt mit `layout:` und endet vor einer Zeile `---`.
- Felder: `feld: Wert`, am Zeilenanfang, klein geschrieben, englische Feldnamen wie unten.
- Listen: `items:` und darunter `  - title: …`; weitere Felder desselben Eintrags mit vier Leerzeichen darunter.
- `notes: |` ist das letzte Feld jeder Folie; jede Zeile darunter mit zwei Leerzeichen eingerückt.
- Zweisprachig (Deutsch und Englisch mit Umschalter): im Kopfblock `languages: de, en` und `title@en:`. Zu jedem Textfeld die Übersetzung `feld@en:` direkt darunter, auch in Listen-Einträgen, und `notes@en: |` nach `notes`.
- Hervorhebung im Text: `**fett**`, `*Akzent*` – höchstens eine pro Text.

## Layouts – nur diese, mit diesen Feldern

Jede Folie kann `eyebrow` (Überzeile), `title`, `subtitle`, `lead` (ein erklärender Satz) und `notes` haben.

- `title` – Auftakt: `chips: A | B | C`
- `agenda` – Ablauf: `items` (title, text)
- `chapter` – Kapiteltrenner: `title`, `lead`
- `statement` – eine Aussage groß: `text`, `accent` (die Pointe)
- `bullets` – 3–5 Punkte: `items` (title, text)
- `cards` – 2–6 Karten: `items` (icon, title, text)
- `process` – 3–6 Schritte: `items` (icon, title, text)
- `phases` – Phasen mit „Wir sind hier“: `items` (icon, title, text), `current` (Nummer)
- `timeline` – Meilensteine: `items` (date, title, text), `current` (Nummer)
- `stats` – 2–4 große Zahlen: `items` (value, label, text), `source`
- `compare` – vorher / nachher: `left`, `leftitems`, `right`, `rightitems` (je title, text)
- `table` – Vergleichstabelle: `labels: Kriterium | A | B`, `items` (title, values: x | y)
- `columns` – Säulendiagramm: `unit`, `items` (label, value), `source`
- `donut` – Anteile am Ganzen: `items` (label, value), `center`, `source`
- `roadmap` – Vorhaben über Zeit: `labels: Q1 | Q2 | Q3 | Q4`, `items` (lane, title, from, to)
- `checklist` – Aufgaben mit Status: `items` (title, text, state: done | next | open | risk)
- `summary` – Zusammenfassung: `items` (title, text), `recommendation`
- `orbit` – System mit Kern: `core`, `items` (icon, title) 4–6
- `textcols` – 2–4 Textspalten: `items` (title, text)
- `qa` – Fragen und Antworten: `items` (title = Frage, text = Antwort)
- `quote` – echtes Zitat: `quote`, `name`, `role`
- `media` – Bild und Text: `image` (Bildidee in einem Satz), `items` (2–4 kurze Punkte)
- `people` – Team: `items` (name, role, text)
- `closing` – Abschluss: `title`, `lead`, `contacts` (Liste: E-Mail, Telefon, Link)

Icons – nur diese Namen: `add` · `api` · `apps` · `arrowBack` · `arrowDown` · `arrowForward` · `arrowUp` · `audit` · `award` · `bolt` · `box` · `brain` · `bug` · `building` · `calendar` · `call` · `camera` · `cancel` · `car` · `cart` · `certificate` · `chart` · `chat` · `check` · `checkCircle` · `checklist` · `chevronLeft` · `chevronRight` · `chip` · `clock` · `close` · `cloud` · `code` · `compass` · `construction` · `contrast` · `copy` · `darkMode` · `dashboard` · `database` · `delete` · `devices` · `doc` · `dot` · `download` · `edit` · `energy` · `error` · `euro` · `expand` · `eye` · `eyeOff` · `factory` · `feedback` · `filter` · `fingerprint` · `flag` · `folder` · `fullscreen` · `fullscreenExit` · `globe` · `grid` · `handshake` · `health` · `heart` · `help` · `history` · `home` · `hub` · `idea` · `image` · `info` · `insights` · `inspect` · `key` · `lab` · `language` · `law` · `layers` · `leaf` · `lightMode` · `link` · `lock` · `loop` · `mail` · `map` · `medical` · `mic` · `money` · `more` · `motion` · `move` · `northEast` · `notes` · `palette` · `panelClose` · `panelOpen` · `pause` · `person` · `phone` · `pie` · `pin` · `plane` · `play` · `policy` · `print` · `puzzle` · `question` · `quote` · `recycle` · `redo` · `remove` · `replay` · `robot` · `robotArm` · `rocket` · `route` · `save` · `saveAs` · `school` · `science` · `search` · `sensor` · `settings` · `shield` · `ship` · `slideshow` · `solar` · `sparkle` · `speed` · `star` · `target` · `team` · `terminal` · `text` · `thumb` · `timeline` · `tools` · `train` · `tree` · `trend` · `trendDown` · `trophy` · `truck` · `tune` · `undo` · `upload` · `userCheck` · `verified` · `video` · `warehouse` · `warning` · `water`

## Regeln

1. Eine Aussage pro Folie. `title` ist ein ganzer Satz mit Punkt (höchstens etwa 8 Wörter), `subtitle` die zweite Zeile.
2. Listen mit 3–5 Einträgen, Texte kurz (höchstens etwa 14 Wörter).
3. Nie dreimal hintereinander dasselbe Layout. Alle 4–6 Folien eine Atempause (`statement` oder `chapter`), ab 12 Folien Kapitel.
4. Etwa eine Folie pro Minute: 10 Minuten → 10–12 Folien, 20 Minuten → 16–20 Folien.
5. Keine erfundenen Zahlen, Zitate, Namen oder Quellen. Fehlt etwas: Platzhalter `[…]` und in `notes` darauf hinweisen.
6. Kein HTML, keine Links, keine Dateinamen. Bilder: `image:` mit einer Bildidee in einem Satz – daraus wird ein Platzhalter, den der Nutzer ersetzt.
7. Kein Emoji.
