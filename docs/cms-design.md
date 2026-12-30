# CMS-Gestaltung

Template 1.62.0. Gilt für die Verwaltung unter `/admin` in jedem Projekt aus dem Starter; die öffentliche Website behält ihre eigene Gestaltung. Dateien ohne Ordner liegen in `src/components/admin/`.

## Die Idee

Das CMS zeigt die eigene Website, nicht sich selbst. Der Rahmen trägt ihre dunkle Hausfarbe, darauf liegt ein einziges helles Blatt mit dem, woran gerade gearbeitet wird. Jede Ansicht sagt in der Überschrift, wie es steht, und bietet einen nächsten Schritt an. Werkzeuge erscheinen, wenn etwas ausgewählt ist.

Wer nur alle paar Wochen etwas ändert, soll nichts lernen müssen: die Stelle antippen oder das Feld „Was möchten Sie ändern?“ benutzen, ändern, veröffentlichen.

## Ein Weg durch das CMS

1. **Anmelden.** `/admin/login` zeigt Bild und ersten Satz der veröffentlichten Startseite, davor das Blatt mit einem Feld (mit Teamzugang zwei). Der zweite Schritt ersetzt das Passwortfeld und sendet sich nach der sechsten Ziffer selbst (`admin-login.tsx`, `sign-in-code.tsx`).
2. **Heute.** Die Überschrift ist der Stand: „Alles ist online.“, „Drei Änderungen warten.“, „Noch sechs Punkte bis zum Start.“ Darunter steht die echte Startseite, dann genau ein nächster Schritt, danach Anfragen, Seiten zum Weiterarbeiten, Besuche und Termine (`start/`).
3. **Was möchten Sie ändern?** Das Feld (Strg/⌘ K, am Handy der runde Suchknopf) findet Angaben, Texte, Seiten, Abschnitte, Bereiche und Einstellungen. Name, Telefon, E-Mail, Anschrift und Öffnungszeiten ändert man gleich dort und sieht dabei die Stelle auf der Website. Von hier geht es auch zum Assistenten (`command/`).
4. **Website.** Alle Seiten als Miniaturen der echten Seiten, die Startseite groß. Ein Klick auf eine Miniatur öffnet genau diesen Abschnitt im Editor (`page-overview.tsx`, `site-miniature.tsx`).
5. **Editor.** Die Seite liegt auf dem Blatt. Antippen wählt Text, Bild, Eintrag oder Abschnitt aus, geschrieben wird direkt auf der Seite. Eine einzige Leiste zeigt, was dazu passt; alles Weitere liegt hinter „Alle Einstellungen“ (`page-editor.tsx`, `editor/`).
6. **Veröffentlichen.** Der Knopf zählt mit, sichert bei Bedarf zuerst und zeigt dann die Änderungen als Sätze neben der echten Seite, mit dem bisherigen Stand zum Vergleich (`publication-review.tsx`, `publication/`).
7. **„Bearbeiten“ auf der Live-Seite.** Wer in diesem Browser angemeldet ist, kommt von jeder öffentlichen Seite mit einem Klick zu genau dem Abschnitt, den er gerade sieht (`src/components/site/edit-here.tsx`).

## Regeln

| Regel | Grund | Steckt in |
| --- | --- | --- |
| Der Rahmen trägt die dunkle Hausfarbe der Website, auch die Statusleiste des Handys. | Man erkennt sofort, welche Website man vor sich hat, und das CMS wirkt wie ein Teil davon. | `src/lib/cms-accent.ts`, `workspace-frame.tsx` (`useFrameColour`) |
| Auf dem Rahmen liegt ein Blatt, darin keine Karten und darüber keine Kopfleiste. | Inhalt statt Behälter: Abstand und Überschriften ordnen, die Höhe gehört der Arbeit. | `src/styles/cms-glass.css`, `workspace-frame.tsx` |
| Farbe heißt „geht online“: Je Ansicht trägt nur „Veröffentlichen“ den Akzent, andere Hauptknöpfe sind Tinte. | Der Schritt mit Folgen für Besucher ist nicht zu verwechseln. | `src/styles/cms-glass.css` (`--cms-live`, `--cms-ink-solid`) |
| Grün heißt nur „online“. | Ein Punkt genügt, um den Stand zu lesen. | `src/styles/cms-glass.css` (`--cms-online`) |
| Die Überschrift nennt den Zustand als Satz und ist die einzige H1. | Der erste Blick beantwortet die häufigste Frage. | `start/state.ts`, `area/area.tsx` (`AreaHead`) |
| Es gibt einen nächsten Schritt, und er lässt sich auf später legen. | Eine Aufgabe wird erledigt, eine Liste wird übersehen. | `start/state.ts` (`nextStep`), `start/start-view.tsx` |
| Ein Feld führt überall hin und ändert Angaben sofort. | Niemand muss wissen, in welchem Bereich die Telefonnummer steht. | `command/commands.ts`, `command/command-field.tsx` |
| Die Seite im Editor ändert beim Auswählen weder Lage noch Größe (±1 px). | Was sich bewegt, muss man neu suchen. Der Auswahlrahmen liegt deshalb über der Seite. | `editor/canvas.tsx`, `tests/canvas-editor.test.ts` |
| Eine Leiste an festem Platz: am Rechner über der Seite, am Handy am unteren Rand. | Werkzeuge, die der Auswahl folgen, verdecken sie. | `editor/context-bar.tsx`, `editor/tools.tsx` |
| Das Paneel mit allen Einstellungen bleibt zu, bis man es holt. | Die meisten Änderungen brauchen es nicht, und die Seite behält den Platz. | `editor/panel.tsx` |
| Stand und Aktion teilen sich einen Platz: „Online“, „Veröffentlichen 3“, „Geht online …“, „Jetzt online“. Einen grauen Knopf gibt es nicht. | Man schaut an eine Stelle. Ohne Änderungen steht dort ein Satz. | `workspace-frame.tsx` (`PublishControl`) |
| Gesichert wird der Entwurf bewusst mit „Sichern“ (Strg/⌘ S) oder beim Veröffentlichen. | Ausprobieren bleibt folgenlos; eine Kopie im Browser schützt vor Verlust. | `admin-app.tsx`, `browser-draft.ts`, `draft-recovery-strip.tsx` |
| Bilder von Seiten und Abschnitten sind Miniaturen der echten Seite. | Man erkennt die eigene Seite wieder; Symbole und Skizzen muss man deuten. | `site-miniature.tsx`, `site-miniature-source.tsx` |
| Rückgängig statt Rückfrage. Gefragt wird nur bei Endgültigem. | Rückfragen werden weggeklickt, ein Rückweg hilft auch danach. | `area/area.tsx` (`useUndo`), `editor/history.tsx` |
| Die Bestätigung steht am Knopf, am Feld oder in der Zeile, nicht in einer Meldung am Rand. | Dort liegt der Blick. | `admin-kit.tsx` (`useConfirmed`), `area/area.tsx` (`SavedMark`) |
| Jeder Bereich und jede Ebene darin hat eine Adresse. | Zurück, Neuladen und geteilte Links führen dorthin, wo man war. | `src/lib/workspace-views.ts`, `area/use-step.ts` |
| „Bearbeiten“ auf der Live-Seite erscheint nur in angemeldeten Browsern; Besucher laden nur die Prüfung darauf. | Fehler fallen auf der Website auf, und die Seiten bleiben statisch aus dem CDN. | `src/components/site/edit-link.tsx`, `src/lib/edit-mark.ts` |
| Bewegt werden drei Dinge: eine Seite wird zum Editor, Teile tauschen den Platz, die Website geht online. | Was man zwanzigmal am Tag tut, soll nicht warten lassen. | `cms-motion.ts` |
| Titel und Zustand stehen in der Überschriftenschrift der Website, die Bedienung in einer gut lesbaren Schrift. | Eine Zeile je Ansicht spricht mit der Stimme der Website. | `src/lib/cms-title.ts`, `src/app/cms-font.ts` |

## Navigation

Die Schiene links ist nur durch Abstände gegliedert, die Gruppen haben keine sichtbaren Namen:

- **Inhalte:** Heute, Website, Beiträge, Medien, Speisen & Getränke
- **Menschen:** Anfragen, Termine, Reservierungen, Shop, Newsletter, Besuche
- **Werkzeuge:** Design Studio, Präsentationen, Social-Studio, Post-Planer, Vorlagen, Vereinsverwaltung, Coach Studio (mehr als sechs klappen nach dem fünften unter „Mehr“ zusammen)
- am Fuß Einstellungen und Hilfe

Bereiche von Modulen erscheinen, sobald das Modul im gespeicherten Entwurf eingeschaltet ist. Zusammengehörige Ansichten stehen als Reiter nebeneinander: unter **Website** Seiten, Design und Seitenvorlagen, unter **Einstellungen** Mein Zugang, Team & Zugänge, KI & Agenten und Sicherheit. Der Name der Website oben öffnet das Menü mit Website, Rundgang, Erscheinungsbild, Sprache und Abmelden.

Bis 1180 px Breite steht der Name unter dem Symbol. Editor und Design-Seite blenden die Schiene aus; der Pfeil oben links holt sie als Schublade zurück.

**Handy (bis 760 px).** Oben stehen auf jeder Ansicht dieselben zwei Dinge: der Name der Website, der alle Bereiche öffnet, und Stand oder „Veröffentlichen“. Bei langem Namen oder schmalem Handy bleibt vom Knopf ein Pfeil mit der Zahl der Änderungen. Unten in Daumennähe liegen bis zu drei Ziele, „Mehr“ und der runde Suchknopf. Im Editor nimmt die Kontextleiste diesen Platz ein und zeigt ohne Auswahl Aufbau, Einfügen, Design, Rückgängig und Mehr. Blätter kommen von unten, lassen sich am Griff hinunterziehen und schließen mit der Zurück-Taste (`sheet-gesture.ts`). Alle Leisten des Editors zusammen bleiben unter 125 px.

## Farben

`src/lib/cms-accent.ts` nimmt Markenfarbe und Akzent des Designs, das Besucher sehen, und rechnet daraus je einen Satz für hell und dunkel. Heraus kommen Variablen `--cms-l-*` und `--cms-d-*` am Wurzelelement; `cms-glass.css` wählt je nach Darstellung. Die Anmeldung nutzt den veröffentlichten Stand, die Verwaltung den Entwurf: Eine neue Markenfarbe färbt das CMS sofort ein.

- Der Rahmen behält den Farbton der Marke und bleibt dunkel. Text darauf erreicht mindestens 4,5:1.
- Der Akzent steht unverändert auf dem einen Knopf, die Schrift darauf mit mindestens 4,5:1. Hebt er sich vom Rahmen zu wenig ab (unter 3:1), wird der Knopf im Rahmen papierweiß.
- Für Auswahl, Fokus und Links wird der Akzent lesbar gemacht. Sehr helle Akzente wie Lime oder Gelb weichen dort der Tinte der Hausfarbe.
- Ohne brauchbare Markenfarbe gilt Tinte auf Papier (`CMS_FALLBACK_ACCENT`).
- Die Fläche um eine bearbeitete Seite bleibt neutral, damit deren Farben stimmen.

`tests/cms-design.test.ts` rechnet diese Grenzen für alle Paare aus Markenfarbe und Akzent nach.

| Token | Rolle |
| --- | --- |
| `--cms-ground`, `-active`, `--cms-on-ground`, `--cms-on-ground-2`, `--cms-ground-line` | Rahmen und alles, was darauf steht; dort nie feste Farbwerte |
| `--cms-live`, `-hover`, `-edge`, `--cms-on-live`, `--cms-ground-live`, `--cms-on-ground-live` | „Veröffentlichen“, auf dem Blatt und auf dem Rahmen |
| `--cms-sheet`, `--cms-sunken`, `--cms-surface`, `--cms-stage` | Blatt, vertiefte Felder, angehobene Ebenen, Boden um die bearbeitete Seite |
| `--cms-ink`, `--cms-ink-2`, `--cms-muted`, `--cms-faint` | Text in vier Stufen, die letzte nur für Symbole |
| `--cms-ink-solid`, `--cms-on-ink` | Hauptknopf einer Ansicht |
| `--cms-accent`, `-hover`, `-pressed`, `--cms-on-accent`, `--cms-accent-text`, `--cms-accent-tint(-strong)`, `--cms-ring` | Auswahl, Schalter, Links, Tastaturfokus |
| `--cms-line(-strong)`, `--cms-edge`, `--cms-fill(-2)` | Linien, Unterkante von Feldern (3:1), ruhige Flächen |
| `--cms-online`, `--cms-success`, `--cms-warning`, `--cms-danger` (je mit `-tint`, außer `--cms-online`) | online, gelungen, Hinweis, Fehler |

Hell, dunkel oder wie das Gerät wählt man im Menü unter dem Namen der Website; gespeichert wird es im Browser. Bereiche, die noch keine dunkle Darstellung haben, bleiben im Rahmen hell; welche das sind, steht bei `lightOnly` in `admin-app.tsx`.

## Maße und Material

- Glas gibt es nur für das, was schwebt: Befehlszeile, Handyleiste, Kontextleiste, Hinweise (`--cms-glass`, `--cms-blur`). Inhalte liegen nie auf Glas. `backdrop-filter` steht nur in der Standardform im Quelltext, das Präfix ergänzt der Build.
- Radien 8 und 12 (Felder, Knöpfe), 16, 22 (Blatt), 28 (Handyblatt), Kapsel. Innen gilt: äußerer Radius minus Abstand.
- Schatten in drei Stufen und einer eigenen für Seiten (`--cms-shadow-1` bis `-3`, `--cms-shadow-page`).
- Dauern 120, 180, 280 ms; Kurven `cubic-bezier(.16,1,.3,1)` beim Ankommen, `cubic-bezier(.32,.72,0,1)` für Blätter und Menüs. Dieselben Werte stehen für Skripte in `cms-motion.ts`.
- Platzhalter erscheinen erst, wenn etwas spürbar dauert, und haben schon die Maße des Inhalts.

## Barrierefreiheit

- `prefers-reduced-transparency` und `prefers-contrast: more` machen Glas deckend und Linien kräftiger, `forced-colors` erhält Rahmen und Zustände, `prefers-reduced-motion` lässt nur Deckkraft wechseln.
- Text mindestens 12 px, in Eingabefeldern am Handy 16 px. Ziele mindestens 24 px, am Handy 44 px (`tests/cms-core-usability.test.ts`).
- Im Editor geht alles mit der Tastatur: Alt+F10 in die Leiste, Esc eine Ebene höher, Eingabe schreibt, Pfeile gehen zum Nachbarn, Alt+Pfeil verschiebt, Strg/⌘ D verdoppelt, Entf löscht, 1/2/3 wechselt die Ansicht, 0/+/− die Größe.
- Zustände stehen immer auch als Text da, nie nur als Farbe. Was sich ohne Fokuswechsel ändert, sagt `announce` aus `admin-kit.tsx` an.

## Design-Seite

**Website → Design** (`design-studio.tsx`, `design/`) hat die Themen Design, Farbe, Schrift, Form und Logo. Die Seite selbst ist die Vorschau: Sie folgt Zeiger, Farbrad und Pfeiltasten, behalten wird nur, was man anklickt oder loslässt. „Bisher online zeigen“ stellt den veröffentlichten Stand daneben.

- **Design:** acht Entwürfe und Liquid Glass, gezeigt mit der eigenen Startseite. Wann welcher passt, steht in [Drei Designs](recipes/designs-2027.md) und in der [Design-Referenz](../skills/website-starter/references/design-patterns.md).
- **Farbe:** Farbrad, Farbcode, Pipette, Farben aus eigenen Bildern; vier Stimmungen mit Kontrastprüfung (`src/lib/brand-palette.ts`), „Lesbar machen“ und „Farben im Einzelnen“.
- **Schrift:** lokal ausgelieferte Paare, gezeigt mit der eigenen Überschrift, dazu die Schriftgröße.
- **Form:** Ecken, Knöpfe, Bilder und Abstände, bei Liquid Glass auch Licht und Bewegung.
- **Logo:** Bild, Name daneben, Beschreibung und Symbol im Browser-Tab. Das Symbol gilt sofort und gehört nicht zum Entwurf.

Datenformat: optionale Felder in `config.theme` (`brandColor`, `paletteStyle`, `headingFont`, `bodyFont`, `typeScale`, `buttonShape`, `corners`, `density`, `imageStyle`, `logo`). Fehlen sie, bleibt eine Website unverändert. Die öffentliche Darstellung liest sie über `siteStyleAttributes` und `src/styles/site-style-presets.css`.

## Arbeitsbereiche: Anfragen, Medien, Beiträge, Besuche, Einstellungen

Gemeinsame Teile stehen in `src/components/admin/area/area.tsx`: `Area`, `AreaHead`, `AreaSearch`, `Segments`, `MoreMenu`, `AreaEmpty`, `useSaving` mit `SavedMark` und `useUndo` mit `UndoHint` (nimmt Löschen und Verschieben acht Sekunden lang zurück). Stile sind CSS-Module; ihre Variablen `--a-*` zeigen auf die Tokens des Rahmens, eigene Farbwerte gibt es nicht. Leere Bereiche zeigen, was dort entsteht, und den ersten Handgriff.

| Bereich | Aufbau | Dateien |
| --- | --- | --- |
| Anfragen | Liste und Nachricht nebeneinander, am Handy nacheinander. J/K blättert, Eingabe öffnet, E erledigt. Antworten ist die einzige Hauptaktion; die Notiz wird beim Verlassen des Feldes gesichert. | `inquiry-inbox.*`, `area/inquiry-empty.*` |
| Medien | Bilderwand aus Zeilen gleicher Höhe, Ablegen überall, Mehrfachauswahl. Das große Bild trägt Beschreibung, wichtigsten Punkt und „Wird verwendet auf“. | `media-manager.*`, `area/picture-wall.*`, `area/media-view.*`, `area/focus-point.*` |
| Beiträge | Übersicht als kleines Magazin; geschrieben wird auf dem Blatt in Schrift und Farben der Website. Angaben und Bausteine liegen in einer Leiste, die zu bleibt, bis man sie holt. | `blog-manager.tsx`, `area/post-*`, `area/writing-desk.*`, `src/lib/post-writing.ts` |
| Besuche | Eine Kurve mit Fazit, darunter Seiten, Herkunft, Geräte und Ergebnisse. Der laufende Tag ist gepunktet, Beiträge stehen als Bild auf der Zeitachse, ein Bereich der Kurve lässt sich aufziehen (Umschalt und Pfeiltasten). | `area/visits.*`, `area/visit-*`, `area/curve-shape.ts` |
| Einstellungen | Links die Liste mit den aktuellen Werten, in der Mitte ein Thema, rechts die echte Stelle der Website. Eine Leiste zum Sichern erscheint nur bei Änderungen. | `site-settings.*`, `area/setting-*`, `area/link-*`, `area/frame-*`, `src/lib/admin-settings-search.ts` |

Neue Einstellung: Feld in `<Setting id="…">` setzen, in `settingFields` (`src/lib/admin-settings-search.ts`) mit Bereich, Name und anderen Wörtern dafür eintragen, englischen Text in `src/lib/admin-i18n/areas.en.ts` ergänzen. Suche und Befehlszeile springen dann dorthin; `tests/settings-area.test.ts` prüft alle drei Stellen.

## Weitere Bereiche

| Bereich | Leitgedanke | Ordner |
| --- | --- | --- |
| Termine, Reservierungen, Speisen & Getränke | Ein Tag in echten Längen, ein Abend mit seinen Gästen, eine Karte auf Papier. Eine Leiste am unteren Rand bleibt stehen, solange die Website die Änderung noch nicht zeigt. | `day/` |
| Shop | Produkte als Bilder im Regal mit dem Bestand als Leiste darunter; Bestellungen beginnen mit dem, was zu tun ist; die Einrichtung öffnet einen Schritt nach dem anderen. | `shop/` |
| Newsletter | Die Ausgabe ist ein Brief, darunter der Weg: Test an sich selbst, Empfänger ansehen, senden. | `newsletter/` |
| Vorlagen | Beleg und E-Mail liegen groß auf dem Tisch; ein Klick auf eine Stelle führt zu ihrem Feld. | `papers/` |
| Team & Zugänge, KI & Agenten, Sicherheit | Eine Zeile je Person oder Programm, daneben die Schiene, wie diese Person sie sieht; Sicherheit in Alltagssprache mit den Fachangaben zum Aufklappen. | `people/`, `connections/`, `safety/` |
| Design Studio, Präsentationen, Social-Studio | Eine Werkstatt für alle: Arbeit auf dem Tisch, Werkzeuge der Auswahl im Kopf, unter 1100 px schwebend am unteren Rand; ein gemeinsames Blatt zum Herunterladen und Teilen. | `studio/`, `flyers/`, `presentations/`, `src/components/social/` |
| Vereinsverwaltung und Mitgliederbereich | Farben des Vereins für Tag und Nacht (`src/lib/club/palette.ts`), auf dem Handy dieselben Blätter und Gesten. | `src/components/club/` |
| Coach Studio | Spielfeld im Mittelpunkt, Werkzeuge am Rand. | `src/components/coach/` |

## Einen Bereich ergänzen

1. Adresse in `src/lib/workspace-views.ts`, Platz in `workspace-navigation.tsx`, Beschreibung und Suchwörter in `areaWords` (`command/commands.ts`), Rechte in `src/lib/team/permissions.ts`.
2. Laden über `workspace-areas.tsx`, damit der Rahmen ohne den Code des Bereichs startet (`tests/admin-bundle-boundaries.test.ts`).
3. Mit `Area` und `AreaHead` beginnen: ein Satz zum Stand, höchstens eine Hauptaktion, ein Leerzustand mit erstem Handgriff. Ein Symbol kommt in der Navigation nur einmal vor.
4. Farben nur über Tokens. Trägt der Bereich beide Darstellungen, gehört er in die Liste bei `lightOnly` (`admin-app.tsx`).
5. Englische Texte in `src/lib/admin-i18n/`, einen Hilfeweg nach [Hilfe mit echten Aufnahmen](help-guides.md).

## Für abgeleitete Websites

1. `npm run upgrade:site` übernimmt Rahmen, Editor und Bereiche. Eigene Anpassungen an `admin-app.tsx`, `page-editor.tsx`, `publication-review.tsx`, `section-inspector-controls.tsx`, `site-view.tsx` und `validation.ts` beim Zusammenführen prüfen.
2. Eigene Admin-Stylesheets mit festen Farben auf Tokens umstellen (`var(--cms-surface)`, `var(--cms-ink)`), sonst bleiben in der dunklen Darstellung helle Inseln mit hellem Text. Auf dem Rahmen gelten nur `--cms-on-ground` und `--cms-on-ground-2`.
3. Eigene Website-Kopfzeilen können `theme.logo` selbst darstellen.
4. Der Editor zeichnet Auswahl und Werkzeuge nicht mehr in die Seite. Er findet eine Stelle an `data-section-id`, `data-item-id` und an den Feldern `EditableText` und `EditableImage` (`src/components/site/editable.tsx`); Teile, die aus anderen Inhalten stammen, kennzeichnet `derivedFrom` (`src/components/site/derived.ts`). Eigene Abschnitte brauchen genau diese Auszeichnung und keine eigenen Werkzeuge.
5. Eigene Regeln für `.cms-settings-*`, `.cms-inquiry-*`, `.cms-media-*`, `.cms-blog-*`, `.cms-footer-*` und `.cm-kpi*`/`.cm-chart*` greifen nicht mehr, weil diese Bereiche CSS-Module benutzen. Welche Dateien entfallen sind, steht in [Funktionsumfang](features.md#hinweise-beim-aktualisieren).
6. Der Umbau ändert weder Daten noch Schema.

## co:mondi

Diese Website zeichnet ihre Seiten mit eigenen Abschnitten (`comondi-*`, `src/components/site/comondi/`). Im CMS erscheinen sie wie die des Starters; was dafür nötig ist, liegt in eigenen Dateien:

| Bereich | Datei |
| --- | --- |
| Bibliothek: Gruppe „co:mondi“ mit Namen, Suchwörtern und Beispieltexten | `src/components/admin/comondi-library.ts` |
| „Alle Einstellungen“: Felder und Feldnamen der Unterseiten-Abschnitte, Planet und Motiv | `src/components/admin/comondi-section-fields.tsx`, `src/lib/comondi-sections.ts` (`comondiSectionGuides`) |
| Design: Kosmos, Atlas, Originalfarben | `src/components/admin/design/comondi.ts` |
| Design → Form: Bewegung, Scroll-Reise, Weltraum im Hintergrund | `src/components/admin/design/comondi-motion.tsx` |
| Englische Texte dazu | `src/lib/admin-i18n/comondi.en.ts` |

- Weitere Entwürfe kommen über `ComondiDesign` und `comondiDesignNames` (`src/lib/comondi-motion.ts`) von selbst in den Streifen. Hat ein Entwurf ein eigenes helles Papier wie Atlas, gehört er zusätzlich in `ownPaper` (`design/comondi.ts`): Dort zählt von der Palette nur der Akzent.
- Der Rahmen des CMS nimmt das Navy, „Veröffentlichen“ und der Stand der Website das Pink (`src/lib/cms-accent.ts`, `tests/comondi-cms-accent.test.ts`).
- Ein eigenes Logo ersetzt das co:mondi-Zeichen in Kopf- und Fußzeile. Ecken und Abstände der ganzen Website wirken auf die co:mondi-Abschnitte nicht; dort zählen Abstand, Breite, Spalten und Rundung des einzelnen Abschnitts.
- „Vorlagen“ (Belege, E-Mails, Absender) und „Newsletter“ gibt es hier nicht: `retiredViews` in `src/lib/team/permissions.ts` nimmt beide aus Navigation, Suche, Rundgang und Hilfe, die alten Adressen öffnen „Heute“. Gespeicherte Vorlagen und die Schnittstellen bleiben. „Seitenvorlagen“ ist ein anderer Bereich und bleibt.
