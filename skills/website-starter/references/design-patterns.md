# Muster und Anti-Muster für moderne öffentliche Seiten

Lies diese Datei in der Phase Gestaltung, nach [Design und Inhalte](design-and-content.md) und [Frontend-Richtungen](frontend-directions.md). Sie sammelt Abschnittsmuster, die sich in Kundenprojekten bewährt haben, und die Fehler, die erst in mehreren Entwurfsrunden sichtbar wurden. Die Untergrenzen zum Messen stehen im [Qualitätsmaßstab](quality-bar.md).

## Was mehrere Entwurfsrunden gelehrt haben

In einer Runde mit zehn Entwürfen für eine Kanzlei hat der Auftraggeber dieselben Punkte wiederholt beanstandet. Jeder Punkt ist hier als Regel formuliert, damit der erste Entwurf ihn bereits erfüllt.

| Rückmeldung im Kern | Regel für den ersten Entwurf |
| --- | --- |
| Der Einstieg ist oft viel zu groß. | Der erste Bildschirm zeigt Angebot, Hauptaktion, Belege und den Anfang des nächsten Abschnitts. Eine Überschrift mit drei Wörtern braucht keine 8 rem. |
| Zu textlastig, zu wenig Bilder, zu sehr Standard. | Jeder Abschnitt trägt ein Foto, eine bedienbare UI-Karte oder eine starke typografische Geste. Höchstens zwei reine Textabschnitte folgen aufeinander. |
| Ein Mittelweg, nicht nur Bilder: modern, ein wenig wie SaaS, auf iOS-Niveau. | Fotos zeigen Menschen, Orte und Arbeit. UI-Karten zeigen Zustände, Zahlen und nächste Schritte. Beides wechselt sich ab. |
| Alle Entwürfe unterschiedlich, nur Logo und Farbwelt sind gesetzt. | Entwürfe unterscheiden sich in mindestens drei der fünf Achsen unter [Mehrere Designsprachen](#mehrere-designsprachen-entwerfen), nicht nur in der Farbe. |
| Ein paar leicht animierte Elemente. | Eine tragende Bewegung je Seite, sonst höchstens ein bewegtes Element pro Abschnitt, mit lesbarem Endzustand ohne Unterstützung des Browsers. |
| Auf dem Smartphone noch nicht gut, immer noch Fehler. | Jede Seite wird auf iPhone und Android mit echter Bewegung über jeden Bildschirm geprüft, mit `npm run review:mobile`. |
| Bilder werden zu oft wiederholt. | Kein Bild zweimal auf einer Seite, jedes Thema mit eigenem Motiv. `npm run review:links` meldet Wiederholungen. |
| Das lässt sich nicht anklicken. | Was wie ein Link aussieht, ist einer, und die ganze Karte reagiert. `npm run review:links` prüft Trefferflächen. |

## Musterkatalog

Jedes Muster hat eine Aufgabe. Setze es ein, wenn der Inhalt diese Aufgabe stellt, und lass es weg, wenn nur die Fläche gefüllt würde. „Im Starter“ nennt den vorhandenen Baustein; alle Texte, Bilder und Links bleiben im CMS.

### Kompakter Einstieg mit Hauptaktion und Belegchips

- **Wann:** Dienstleistung, Beratung, Praxis, Handwerk. Besucher wollen in Sekunden wissen, was angeboten wird und wie es weitergeht.
- **Aufbau:** H1 mit dem Angebot in Klartext, ein bis zwei Sätze, eine Hauptaktion und eine leise zweite Aktion, darunter drei Belegchips mit Symbol (höchstens etwa 35 Zeichen je Chip). Daneben oder darunter ein eigenes Hauptmotiv. Der nächste Abschnitt beginnt im ersten Bildschirm.
- **Nicht:** Chips mit Werbefloskeln („Höchste Qualität“), erfundenen Zahlen oder Bewertungen. Ein Chip ist eine überprüfbare Tatsache: „Feste Ansprechperson“, „Festpreis oder Tagessatz“, „Vor Ort oder per Video“.
- **Im Starter:** Bildbühne (`showcase-hero`) mit Einträgen als Belegchips. Das Profil `services` beginnt damit im Entwurf Schaufenster: ein erleuchtetes Fenster am Abend, der Name läuft beim Scrollen in die Kopfzeile. `portfolio` öffnet mit derselben Bildbühne, `consulting` mit der Themensuche, `editorial` mit dem neuesten Beitrag ([Entwürfe 6 bis 8](../../../docs/recipes/designs-2027.md)).

### Status-Widget „Jetzt geöffnet“

- **Wann:** Erreichbarkeit entscheidet über den nächsten Schritt: Praxis, Kanzlei, Laden, Werkstatt, Hotline.
- **Aufbau:** Eine deckende Karte auf dem Hauptmotiv oder im Kontaktbereich: Punkt, Zustand („Jetzt geöffnet“ / „Geschlossen“) und Detail („bis 17:00 Uhr“ / „öffnet morgen um 08:00 Uhr“). Der Zustand wird im Browser berechnet, die statische Seite zeigt die erste Zeile der Öffnungszeiten.
- **Nicht:** Ohne feste Zeiten einen Live-Zustand vortäuschen. „Termine nach Vereinbarung“ bleibt als Text stehen. Keine erfundenen Zeiten in Entwürfen.
- **Im Starter:** Schalter „Erreichbarkeit im Bild zeigen“ an der Bildbühne; die Zeiten kommen aus den Einstellungen (`openingHours`), berechnet von `src/lib/opening-status.ts`.

### Themen-Suche oder Themen-Chips

- **Wann:** Ab etwa acht Themen, die Besucher in eigenen Worten suchen („Kündigung“, „Unfall“, „Zahnschmerzen“).
- **Aufbau:** Suchfeld mit Beispielbegriffen als Platzhalter, darunter Filter-Chips als Buttons mit `aria-pressed`, Trefferliste mit sofortigem Ergebnis, leerer Zustand mit direktem Kontaktweg. Suchbegriffe und Synonyme im CMS pflegbar.
- **Nicht:** Bei drei bis fünf Themen. Dann genügen direkte Karten oder ein Register mit Tabs.
- **Im Starter:** „Suche nach Themen“ (`topic-search`): Suchfeld mit Beispielbegriffen, Kategorie-Chips aus der Zusatzzeile, Trefferzahl und leerer Zustand mit Kontaktweg. Je Thema pflegen Sie Suchbegriffe und Synonyme; die Suche filtert im Browser, ohne Anfrage pro Tastendruck, und findet „Kündigung“ auch als „kuendigung“. Jedes Thema kann direkt zu `/kontakt?thema=…` führen, das Formular übernimmt den Betreff. Das Profil `consulting` beginnt damit. Bei wenigen Themen genügen „Themenverzeichnis“ (`editorial-index`) oder „Projekte zum Filtern“ (`project-index`).

### Bento mit Bild und UI-Karte

- **Wann:** Vier bis sechs unterschiedlich gewichtete Fakten: eine Kennzahl, ein Ablauf, eine Person, ein Ort, ein Foto.
- **Aufbau:** Die wichtigste Aussage bekommt die größte Kachel. Mindestens eine Kachel ist ein Foto, mindestens eine eine UI-Karte mit Zustand oder Zahl. Gleichmäßige Abstände (10–18 px), ein Radius, keine Schlagschatten-Orgie.
- **Nicht:** Für gleichrangige Leistungen. Ein Bento mit sechs gleich großen Kacheln ist ein Kartenraster.
- **Im Starter:** Kennzahlen (`stats`) erscheinen als Bento mit Akzentkachel; die Startprofile enthalten keine, weil dort noch keine geprüften Zahlen vorliegen. Mit einem Bild im Abschnitt (seit 1.55) steht daneben eine Fotokachel.

### Gesichterreihe

- **Wann:** Ein Team mit echten, freigegebenen Porträts und die Person ist Teil der Entscheidung (Beratung, Medizin, Recht).
- **Aufbau:** Vier bis sieben runde Porträts, leicht überlappend, daneben „Ihre Ansprechpersonen“ als Link zur Teamseite. Auf dem Telefon in einer Zeile ohne Umbruch.
- **Nicht:** Mit Platzhaltern oder einer einzelnen Person. Dann eine Personenkarte mit Foto, Rolle und direkten Kontaktwegen.
- **Im Starter:** Gesichterreihe (`face-row`, seit 1.55). Sie zeigt die Personen der Seite, auf die ihr Link zeigt (meist `/team`), bis zu sieben Porträts und „+n“ für weitere; Personen ohne Foto erscheinen mit Initialen. Gepflegt werden die Personen nur auf der Teamseite. Das Profil `consulting` zeigt sie nach den Angeboten. Eine einzelne Person erscheint groß mit Bild und direkten Kontaktwegen (`team`).

### Schritte

- **Wann:** Der Ablauf nimmt Unsicherheit: Erstgespräch, Angebot, Umsetzung, Übergabe.
- **Aufbau:** Drei bis fünf Schritte mit kurzem Titel und zwei Sätzen in sichtbarer Reihenfolge (Linie, Treppe, Richtung). Ziffern nur, wenn der Text sich auf sie bezieht. Ein Link „Ablauf im Detail“ führt zur Unterseite.
- **Nicht:** Für mehr als sechs Schritte oder für Leistungen ohne Reihenfolge.
- **Im Starter:** Ablauf (`steps`); jeder Entwurf zeigt die Reihenfolge auf seine Weise, ohne Ziffern.

### Kapitelleiste

- **Wann:** Lange Detailseiten ab etwa fünf Abschnitten, zum Beispiel ein Rechtsgebiet, eine Behandlung oder eine Leistung.
- **Aufbau:** Unter der Kopfleiste haftende Leiste mit Sprungmarken, aktuelle Stelle mit `aria-current="true"`, auf dem Telefon waagerecht scrollbar. Deckender Hintergrund (siehe Qualitätsmaßstab).
- **Nicht:** Auf kurzen Seiten oder als zweite Hauptnavigation.

### Ratgeberkarten

- **Wann:** Es gibt echte Ratgebertexte, die eine konkrete Situation beantworten.
- **Aufbau:** Titel als Situation („Kündigung erhalten?“), ein Satz Antwort, Lesedauer, eigenes Motiv oder Symbol. Die ganze Karte ist ein Link.
- **Nicht:** Als Platzhalter ohne Inhalt oder mit „Mehr erfahren“ ohne Ziel.
- **Im Starter:** „Themenkarten“ (`cards`) mit Symbol, Lesedauer in der Zusatzzeile und Link auf eine Sprungmarke der Ratgeberseite; das Beispiel `tax-office` macht die ganze Karte zum Link.

### Abschluss-CTA

- **Wann:** Am Ende jeder Seite, die zu einer Handlung führen soll.
- **Aufbau:** Eine konkrete Handlung als Überschrift („Termin für ein Erstgespräch wählen“), ein Satz zum Ablauf, eine Hauptaktion, daneben der zweite Weg (Telefon). Kontrastfläche in der Akzentfarbe.
- **Nicht:** Die Überschrift des Einstiegs wiederholen oder zwei gleich starke Hauptaktionen anbieten.

### Fußbereich mit Nutzen

- **Wann:** Auf jeder Seite. Wer unten ankommt, sucht Kontakt, Weg oder Öffnungszeiten.
- **Aufbau:** Der größte Text ist eine Handlung oder ein Kontaktweg, etwa die Telefonnummer als Link. Darunter Zeiten, Anschrift, wenige Links, rechtliche Seiten und „Cookie-Einstellungen“.
- **Nicht:** Das Logo in Übergröße oder die ganze Navigation noch einmal.
- **Im Starter:** Im Entwurf Schaufenster ist die Telefonnummer der größte Text im Fuß, ohne Nummer die E-Mail-Adresse.

### Navigationspille

- **Wann:** Lange Startseiten mit vier bis sechs klaren Stationen, vor allem am Smartphone.
- **Aufbau:** Eine schwebende Pille am unteren Rand in Daumennähe nennt die aktuelle Station und öffnet die Liste. Beschriftet wird sie mit der Zeile über der Überschrift des Abschnitts; auf der Seite selbst steht diese Zeile dann nicht noch einmal.
- **Nicht:** Zusätzlich zu Kapitelleiste oder Handlungsleiste. Die Pille verdeckt weder Hauptaktion noch Einwilligung, darunter bleiben Pillenhöhe + 16 px frei.
- **Im Starter:** Kein fertiger Baustein. Als eigenes Element der Website bauen und auf jeder Seite mit offener Einwilligungskarte prüfen.

### Eigenes Motiv ohne Foto

- **Wann:** Es gibt noch keine freigegebenen Fotos, die Seite braucht aber ab dem ersten Entwurf eine eigene Bildwelt.
- **Aufbau:** Eine Materialstudie aus den Farben und dem Namen der Marke, je Thema eine eigene Komposition. Platz für Text liegt im Motiv, nicht als Kasten darüber.
- **Nicht:** Als Ersatz für Menschen, Räume und Arbeiten. Sobald echte Fotos vorliegen, gehen sie vor.
- **Im Starter:** Motivwerkstatt: `npm run create:site` zeichnet den Bildsatz, `npm run motifs` erneuert ihn, im CMS steht sie unter **Medien → Motiv gestalten** ([Anleitung](../../../docs/motifs.md)).

### Leistungsregister mit Tabs

- **Wann:** Drei bis sechs Leistungen mit je Umfang, Ergebnis und Link.
- **Aufbau:** Links die Liste als Tabs, rechts Bild und Detailkarte des gewählten Eintrags. Auf dem Telefon springt die Auswahl zur Detailkarte.
- **Im Starter:** Leistungen (`services`).

## Anti-Muster

| Anti-Muster | Woran du es erkennst | Besser |
| --- | --- | --- |
| Übergroßer Einstieg | Der Einstieg füllt mehr als einen Bildschirm, der nächste Abschnitt ist nicht zu ahnen, die Hauptaktion liegt auf dem Telefon unter dem Rand. | Bildschirmhöhe als Obergrenze, H1 nach Wortzahl skalieren, Bild auf dem Telefon kleiner und nach der Hauptaktion. |
| Textwüste | Drei Abschnitte hintereinander bestehen aus Überschrift und Absatz. Karten haben mehr als vier Zeilen Fließtext. | Text kürzen und in Chips, Schritte, Kennzahlen oder ein Foto mit Bildunterschrift übersetzen. |
| Austauschbare Leistungskarten | Drei oder sechs gleiche Karten mit Symbol, Titel und zwei Zeilen. Logo tauschen, und die Seite passt zu jedem Anbieter. | Leistungsregister mit Detail, Bento mit Gewichtung oder ein konkretes Beispiel je Leistung. |
| Bildwiederholung | Dieselbe Datei erscheint zweimal auf einer Seite, mehrere Unterseiten beginnen mit demselben Foto, ein Ausschnitt steht neben seinem Ausgangsbild. | Ein Motiv je Thema. Bei wenig Material Ausschnitte in getrennten Abschnitten oder UI-Karten statt Fotos. |
| 0815-Raster | Jeder Abschnitt hat denselben Kopf (H2 links, Satz rechts), dieselben Abstände, dieselben Karten. | Maßstab und Dichte wechseln: Bildbühne, kompakte Liste, Bento, Zitat, Schritte. |
| Scheinlinks | Pfeil, Chevron oder „Mehr“ ohne Link. Ein Label über einer Karte fängt den Klick ab. | Echter Link mit Ziel, gestreckter Link über die ganze Karte, dekorative Ebenen mit `pointer-events: none`. |
| Durchsichtige Leisten | Beim Zurückscrollen scheint Text durch Kopf-, Kapitel- oder Anrufleiste, besonders in Safari. | Deckender Hintergrund (Alpha ab 0,97) oder `backdrop-filter` mit Tönung ab 0,85. Nur die Standardform schreiben, das Präfix ergänzt der Build. |
| Hängende Einblendungen | Karten bleiben in WebKit halb transparent, Zähler stehen auf 0. | Endzustand als Grundzustand, Animation nur als Ergänzung (siehe [Bewegung](#bewegung)). |
| Hover als einzige Information | Details erscheinen nur beim Überfahren, auf Touch bleibt ein Hover-Zustand kleben. | Information sichtbar setzen, Hover-Bewegung nur unter `@media (hover: hover)`. |
| Kleine Zeile über jeder Überschrift | Vor jeder H2 steht ein Etikett in Versalien, das dasselbe Thema noch einmal nennt. | Weglassen. Das Feld bleibt im CMS und beschriftet höchstens eine Navigationspille oder ein Verzeichnis. |
| 01 / 02 / 03 | Ziffern vor Leistungen oder Abschnitten, auf die sich kein Text bezieht. | Reihenfolge durch Linie, Treppe oder Richtung zeigen. Ziffern nur bei echten Nummern wie Spieltagen, Kapiteln oder Preisen. |
| Ein Wort in Akzentfarbe | In jeder großen Überschrift ist ein Wort eingefärbt, kursiv oder mit Verlauf gefüllt. | Eine Farbe je Überschrift. Betonung entsteht durch Wortwahl, Umbruch und Größe. |
| Alles blendet von unten ein | Jeder Abschnitt fährt beim Scrollen gleich hoch, auch der erste Bildschirm. | Eine tragende Bewegung, der Rest steht. Das größte Element im ersten Bildschirm wird nie eingeblendet. |
| Neon auf Fast-Schwarz | Die ganze Seite ist dunkel mit einer Leuchtfarbe, auch lange Texte. | Dunkelheit als einzelner Moment, Leseabschnitte hell. Farben aus der Marke ableiten. |
| Creme mit Serifenschrift | Beiger Grund, feine Serife, viel Luft, gleich für jede Branche. | Papier- und Flächentöne aus den Farben der Marke, eine Titelschrift mit eigenem Charakter. |
| Riesenwortmarke im Fuß | Der größte Text am Seitenende ist das halb durchscheinende Logo. | Der größte Text im Fuß ist eine Handlung: Telefonnummer, Adresse oder Termin. |
| Geliehene Kulissen | Browserrahmen mit drei Punkten um jedes Bild, Laufband aus Logos, Häkchenlisten statt Inhalt. | Die Arbeit frei auf ihrer Farbfläche oder im echten Gerät zeigen, Belege einzeln mit Name und Aufgabe. |
| Effekt vor Bedienung | Ladebildschirm, Tor vor der Seite, Zeiger als Blase, weiches Scrollen per Skript. | Die Seite steht sofort, der Zeiger bleibt der Zeiger, gescrollt wird nativ. |

## Mehrere Designsprachen entwerfen

Werden mehrere Entwürfe bestellt, bleiben Inhalt, Logo und Farbwelt gleich. Unterschiedlich werden fünf Achsen. Jede Richtung bekommt außerdem eine eigene Informationsarchitektur, nicht nur eine andere Oberfläche.

| Achse | Mögliche Pole |
| --- | --- |
| Typografie | Grotesk mit enger Laufweite · Serife mit kursivem Akzent · Mono für Daten · kondensierte Plakatschrift |
| Raster | asymmetrisch 7 + 5 · Seitenleiste mit Inhalt · Bento · Magazinspalten · geteilte Bildschirme |
| Navigation | Kopfleiste · schwebende Kapsel · Seitenleiste mit Suche · Tab-Leiste auf dem Telefon · geführter Weg in Schritten |
| Bildführung | randlose Fotos · gerahmte Bildkarten · Duoton · Porträts zuerst · UI-Karten statt Fotos |
| Bewegung | ruhige Einblendungen · haftende Bühne · Kapitel mit Fortschritt · Zähler · Mikroreaktionen an Bedienelementen |

Drei Entwürfe des Starters zeigen, wie weit das reicht. Neue Projekte beginnen je Profil mit einem davon; alle acht stehen im CMS unter **Website → Design** und lassen sich dort mit den eigenen Inhalten vergleichen.

| Entwurf | Idee | Passt zu |
| --- | --- | --- |
| 6 Schaufenster (`services`) | Ein erleuchtetes Fenster am Abend. Der Name läuft beim Scrollen in die Kopfzeile, Leistungen stehen als leuchtende Flächen in der Straße. | Handwerk, Laden, Praxis, Betrieb vor Ort |
| 7 Verzeichnis (`portfolio`, `consulting`) | Eine Liste, die man mit dem Finger liest. Die aktive Zeile wird breit, das Bild steht fest daneben. | Portfolio, Architektur, Beratung mit vielen Themen |
| 8 Ausgabe (`editorial`) | Ein Magazin aus farbigem Papier. Freigestellte Motive wachsen über die Titelzeile. | Magazin, Verein mit Geschichten, Redaktion |

Was jeder Entwurf an Inhalten braucht, wie er Farben und Überschriften berechnet und wie er sich bewegt, steht in [designs-2027.md](../../../docs/recipes/designs-2027.md). Vor eigenen Entwürfen lesen: Eine neue Richtung unterscheidet sich von allen dreien.

Beispiel für sechs weitere Richtungen mit demselben Inhalt:

| Richtung | Kombination |
| --- | --- |
| Produktseite | hell, große zentrierte Überschriften, Pill-Buttons, Bildkarten-Karussell, haftende Ablaufbühne |
| App | iOS-artig, große Titel, gruppierte Listen, Tab-Leiste und Sheets auf dem Telefon, Sofortsuche |
| Magazin | Serifen-Überschriften, asymmetrisches Raster, Coverfoto, Register als Typoliste mit Bildvorschau |
| Nacht | dunkle Flächen, Haarlinien, Bento mit Live-Widget, Themenkacheln |
| Wegweiser | geführt in drei Fragen, Fortschrittsbalken, am Ende die passende Ansprechperson |
| Support-Center | Seitenleiste mit Suche, Brotkrumen, Drill-down-Liste auf dem Telefon |

Gegenprobe: Lege die ersten Bildschirme nebeneinander und blende das Logo aus. Wirken zwei Entwürfe wie dieselbe Vorlage, ändere bei einem mindestens zwei Achsen.

## Bewegung

Bewegung zeigt, was sich ändert, und bleibt leicht. Eine Idee trägt die Seite: höchstens zwei Übergänge über die volle Fläche, danach bewusst Ruhe. Nicht jeder Abschnitt braucht Bewegung; wo sie hilft, genügt ein Element: ein Statuspunkt pulsiert, ein Zähler läuft hoch, ein gedrückter Button gibt nach.

- **Endzustand zuerst.** Inhalte sind ohne JavaScript, ohne Unterstützung des Browsers und bei reduzierter Bewegung vollständig sichtbar. Die Animation beginnt erst, wenn eine Klasse gesetzt ist oder die Funktion unterstützt wird. Nie `opacity: 0` als Grundzustand im CSS.
- **Scroll-gekoppelte Einblendung** nur in `@media screen and (prefers-reduced-motion: no-preference)` und hinter `@supports (animation-timeline: view()) and (animation-range: entry)`, mit einem Bereich, der vor dem Ende des Sichtbereichs abschließt. Browser ohne Unterstützung zeigen den Endzustand. `animation-timeline` steht nach der Kurzform `animation`, die Kurzform nennt immer den Namen der Animation; eine Kurzform ohne Namen streicht der Build.

  ```css
  .reveal { opacity: 1; }
  @media screen and (prefers-reduced-motion: no-preference) {
    @supports (animation-timeline: view()) and (animation-range: entry) {
      .reveal { animation: reveal linear both; animation-timeline: view(); animation-range: entry 0% entry 70%; }
    }
  }
  @keyframes reveal { from { opacity: 0; translate: 0 16px; } to { opacity: 1; translate: none; } }
  ```

- **IntersectionObserver als Ersatz** mit Rand von etwa 15 % unterhalb der Kante, damit WebKit nicht zu spät meldet. Einmal eingeblendet, bleibt der Zustand.
- **Zähler** stehen mit dem Endwert im HTML und zählen nur sichtbar und ohne reduzierte Bewegung. Keine CSS-Zähler über `@property`, die in WebKit bei 0 stehen bleiben.
- **Dauer und Weg:** Einblendungen 400–600 ms mit 8–16 px Weg, Rückmeldung auf Druck 120–180 ms, Pulsieren langsam (2–3 s). Haftende Bühnen höchstens 2,5 Bildschirmhöhen, zusammen höchstens vier je Seite, in `svh` gemessen und auf dem Telefon vereinfacht.
- **Kurven:** Einblenden `cubic-bezier(.16,1,.3,1)`, Menüs und Blätter `cubic-bezier(.32,.72,0,1)`, große Flächen `cubic-bezier(.76,0,.24,1)`. Hinaus geht es schneller als hinein.
- **Reduzierte Bewegung:** keine Transformationen und kein Pulsieren, Inhalte sofort sichtbar, Status und Auswahl bleiben verständlich.
- **Touch:** Hover-Bewegungen nur unter `@media (hover: hover)`. Filter-Übergänge an Porträts auf Telefonen weglassen; sie haben WebKit schon zum Absturz gebracht.

## Mobile Navigation und Leisten

- Kopfleiste über Inhalt deckend (Alpha ≥ 0,97) oder mit `backdrop-filter` und Tönung ab 0,85. Über dem eigenen Einstieg darf sie durchsichtig sein.
- Eine Handlungsleiste am unteren Rand (Anrufen, Termin) liegt in Daumenreichweite, berücksichtigt `env(safe-area-inset-bottom)`, verdeckt weder Einwilligung noch Abschluss-CTA und verschwindet, wenn der Abschluss im Bild ist.
- Menü als ganzflächiges Sheet mit Fokusfalle, 44-px-Zielen und sichtbarem Schließen. Höhen mit `svh` oder `dvh`, nie `vh` für Sheets und Paletten.
- Eine Tab-Leiste nach iOS-Vorbild nur für drei bis fünf Hauptbereiche und nur zur Navigation, nicht für Aktionen.

## Quellen

[Apple HIG: Tab bars](https://developer.apple.com/design/human-interface-guidelines/tab-bars) · [Apple HIG: Motion](https://developer.apple.com/design/human-interface-guidelines/motion) · [WebKit: Scroll-driven Animations](https://webkit.org/blog/17101/a-guide-to-scroll-driven-animations-with-just-css/) · [Safari 26: Neue Funktionen](https://webkit.org/blog/17333/webkit-features-in-safari-26-0/) · [Chrome: Scrollytelling](https://developer.chrome.com/docs/modern-web-guidance/guides/ui-behaviors/scrollytelling) · [Smashing Magazine: The Thumb Zone](https://www.smashingmagazine.com/2016/09/the-thumb-zone-designing-for-mobile-users/) · [web.dev: INP optimieren](https://web.dev/articles/optimize-inp)
