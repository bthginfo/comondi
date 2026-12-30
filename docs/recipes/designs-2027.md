# Die Entwürfe Schaufenster, Verzeichnis und Ausgabe

Drei eigenständige Entwürfe neben Panorama, Magazin, Fotobühne, Noir und Navy. Sie teilen die Technik, sonst nichts: Jeder hat eine eigene Idee, eigene Schriften und einen eigenen Umgang mit Bild und Bewegung. Neue Projekte beginnen damit, vorhandene Websites behalten ihren Entwurf und können im CMS unter **Design** wechseln. Inhalte, Abschnitte und Feldadressen bleiben dabei gleich.

| | 6 Schaufenster | 7 Verzeichnis | 8 Ausgabe |
| --- | --- | --- | --- |
| Idee | Abends vor einem erleuchteten Fenster. Der Name läuft beim Scrollen in die Kopfzeile, Leistungen stehen als leuchtende Flächen in der Straße. | Eine Liste, die man mit dem Finger liest. Die Zeile, auf die man zeigt, wird breit, das Bild steht fest daneben. | Ein Magazin aus farbigem Papier. Freigestellte Motive wachsen über die Titelzeile, Fotos sind einfarbig gedruckt. |
| Schriften | Mozilla Headline, Familjen Grotesk | Strichpunkt Sans, Akt | Savate, Schibsted Grotesk |
| Farben | Nachtwand aus der Hauptfarbe, sechs Fenstertöne | Weiß, Schrift, eine Linienfarbe | fünf Papiere aus Hintergrund und Akzent |
| Passt zu | Handwerk, Laden, Praxis, Betrieb vor Ort | Portfolio, Architektur, Beratung mit vielen Themen | Magazin, Verein mit Geschichten, Redaktion |
| Vorgabe im Profil | `services` | `portfolio`, `consulting` | `editorial` |

`designVariant` in `src/data/content.json` (6, 7 oder 8) legt den Entwurf fest. Beim Erzeugen setzt ihn das Profil oder `--design` mit Nummer oder Name; das gilt auch für Panorama bis Navy:

```sh
node scripts/create-site.mjs --name "Eigenes Studio" --out "../eigenes-studio" --profile services --design Verzeichnis
```

Die Startinhalte kommen immer aus dem Profil. Vor einer anderen Wahl nachsehen, was der Entwurf an Inhalt braucht (nächster Abschnitt).

Liquid Glass und Fotoatlas bleiben ausdrückliche Stile auf Panorama; `--aesthetic` erzeugt weiterhin deren bisherige Startkomposition. Ein eigenes Stylesheet mit Regeln für `.ws-design-N` gilt nur für diesen Entwurf. Beispiele unter `examples/frontends` setzen `designVariant` deshalb selbst, unabhängig vom Profil.

## Was jeder Entwurf an Inhalt braucht

**Schaufenster.** Bildbühne mit einem Foto, das auch dunkel wirkt, zwei bis sechs Leistungen mit je einem eigenen Bild, Projekte mit Foto, Telefonnummer. Das Telefon ist der größte Text im Fuß; ohne Nummer steht dort die E-Mail-Adresse.

**Verzeichnis.** Projekte mit kurzem Titel und Bild oder die Themensuche mit mindestens acht Themen. Ohne Bilder trägt die Liste den Entwurf allein. Die Themensuche beginnt mit einem Satz, den Besucher zu Ende schreiben („Ich brauche Hilfe bei …“); die Suchbegriffe je Thema stehen im CMS.

**Ausgabe.** Beiträge. Der neueste macht den Titel auf, seine Komposition richtet sich nach dem Titelbild:

- Freigestelltes Motiv (`cutout: true` am Bild): Es steht auf der Farbkante und wächst über die Schrift.
- Foto: Es wird einfarbig auf das Papier gedruckt und zeigt seine Farben beim Zeigen und im Artikel.
- Kein Bild: Der Titel wird so groß, dass er die Seite füllt.

Freisteller brauchen Transparenz (WebP oder PNG), eine harte oder kurz auslaufende Unterkante und ein Motiv, das unten aufsteht. Fotos von Menschen nicht freistellen oder umfärben, wenn keine Freigabe dafür vorliegt.

## Farben

Alle drei rechnen aus den drei Farben der Website (Hauptfarbe, Akzent, Hintergrund). `src/lib/design-tones.ts` liefert Fenster-, Papier-, Nacht- und Linientöne und prüft dabei den Kontrast: Text erreicht 4,5:1, große Schrift und Linien 3:1, ein gefüllter Knopf hebt sich mit 3:1 von seinem Abschnitt ab. Farben, die im CMS für einen Abschnitt oder einen Eintrag gewählt sind, gehen vor. `tests/design-tones.test.ts` prüft das für alle acht Entwürfe mit mehreren hundert Farbkombinationen.

Auch Panorama bis Navy bekommen ihre Knopffarben von dort (`buttonPairs` in `src/lib/theme.ts`): Das gewohnte Paar bleibt, solange es zu sehen ist. Liegen Hauptfarbe und Akzent zu dicht beieinander, nimmt der Knopf das nächste lesbare Paar.

Auf Fotos liegt in jeder Palette ein dunkler Schleier aus der Hauptfarbe. `site-view.tsx` setzt dafür am Wurzelelement `--ws-night`, `--ws-night-type` (Schrift darauf) und `--ws-button-night`; `--ws-on-accent` ist die Schrift auf Flächen in der Akzentfarbe. Neue Abschnitte benutzen diese Werte statt fester Farben, sonst bekommt eine rote Marke einen grünen Schleier.

## Überschriften

Die Größe folgt dem Text. `src/lib/display-fit.ts` kennt die Zeichenbreiten der drei Titelschriften und berechnet auf dem Server, in wie viele Zeilen ein Titel passt; die Seite springt deshalb nicht, wenn die Schrift geladen ist. Ein langes Wort verkleinert die Zeile und wird nie abgeschnitten. In den Listen und im Menü des Verzeichnisses teilen sich alle Zeilen eine Größe; dort trennt sich ein Wort, bevor sie auf einem kleinen Handy unter 22 Pixel fällt. Namen bis 48 Zeichen stehen in höchstens zwei Zeilen.

Texte so schreiben, dass sie die Größe tragen: ein Satz, ein Gedanke, kein Punkt-Komma-Bau. Einzelne Wörter bekommen keine Akzentfarbe, über Überschriften steht keine kleine Zeile, Schritte stehen in ihrer Reihenfolge ohne Ziffern davor.

## Bewegung

| Entwurf | Bewegung | Ohne Skript, ohne `animation-timeline`, bei reduzierter Bewegung |
| --- | --- | --- |
| 6 | Der Name läuft in die Kopfzeile, das Licht im Fenster geht an, Projektbilder wischen über stehenden Text. | Name und Bilder stehen an ihrem Platz, alle Texte sind lesbar. |
| 7 | Die aktive Zeile wird breit, das Bild wechselt. Die Themen filtern beim Schreiben. | Die Liste ist vollständig, jede Zeile führt zu ihrer Seite. |
| 8 | Das Motiv wächst beim Scrollen über den Titel, das Titelbild wird beim Öffnen zum Kopf des Artikels, eine Linie zeigt den Lesefortschritt. | Das Motiv steht am unteren Rand, der Titel bleibt frei. |

Regeln für Ergänzungen:

- Die Grundregel im CSS ist der fertige Zustand. Bewegung steht in `@media screen and (prefers-reduced-motion: no-preference)` und, wenn sie am Scrollen hängt, zusätzlich in `@supports (animation-timeline: view()) and (animation-range: entry)`.
- Das größte Element des ersten Bildschirms wird nie eingeblendet. Nichts übernimmt das Scrollen, höchstens vier Bildschirmhöhen einer Seite sind feststehende Szenen.
- `animation-timeline` steht nach der Kurzform `animation`. Eine Kurzform ohne Namen (`animation: both linear`) streicht der Build.
- Seitenwechsel laufen über `<ViewTransition>` und `transitionTypes`. Ein Name darf auf einer Seite nur einmal vorkommen, sonst entfällt der ganze Übergang. `src/components/site/variants/kit/morph.tsx` vergibt die Namen und lässt sie im CMS weg.

## Aufbau im Code

- `src/components/site/variants/{showcase,directory,issue}/`: je Entwurf Kopf, erster Bildschirm, eigene Abschnitte und Fuß mit CSS-Modul. `site-view.tsx` lädt den Ordner erst, wenn der Entwurf gewählt ist.
- `src/components/site/variants/kit/`: gemeinsame Technik (Abschnittshülle, Anbindung der direkten Bearbeitung, Kontaktwege, Verwandtschaft der Abschnittstypen).
- `src/styles/variant-modern.css`: Grundstil aller übrigen Abschnittstypen für 6 bis 8. `variant-{showcase,directory,issue}.css`: Schriften, Maße und Abweichungen. `variant-modern.css` lädt zuletzt, eigene Regeln beginnen deshalb mit `.ws-modern.ws-design-N`.
- `src/lib/design-typefaces.ts` und `public/assets/site-fonts-v1/README.md`: Schriften, Herkunft und Lizenzen.
- `src/lib/system-look.ts` mit `src/components/site/system-page.tsx`: Fehlerseite und „Seite nicht gefunden“ in der Schrift, den Farben und mit dem Bild des gewählten Entwurfs.

Einen eigenen Abschnitt für einen dieser Entwürfe in `families.ts` der passenden Verwandtschaft zuordnen und im Ordner des Entwurfs darstellen. Texte, Bilder und Links laufen über `bindings.tsx`, damit direkte Bearbeitung, Vorschau und öffentliche Seite dieselbe Auswertung benutzen.

## Schriften austauschen oder ergänzen

Die Dateien sind Teilmengen freier Schriften. So sind sie entstanden (fontTools):

```sh
fonttools varLib.instancer Schrift.ttf wght=400:700 -o schrift-achsen.ttf
pyftsubset schrift-achsen.ttf --unicodes="U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2190-2193,U+2212,U+2215,U+FEFF,U+FFFD" --layout-features="kern,liga,calt,ccmp,locl,case,mark,mkmk,rvrn,tnum,pnum" --flavor=woff2 --output-file=schrift-latin.woff2
```

Danach Ersatzmaße (`size-adjust`, `ascent-override`) in der `@font-face`-Regel und die Zeichenbreiten in `display-fit.ts` neu bestimmen. Höchstens zwei Familien je Entwurf, zusammen etwa 120 KB beim ersten Bild. Schriften, die im CMS unter **Design** gewählt sind, ersetzen Titel- oder Textschrift des Entwurfs.

## Abnahme

1. Start, eine Unterseite, Kontakt und ein Beitrag bei 1440 × 900, 1366 × 700, 390 × 844, 390 × 660 und 320 × 640.
2. Längster und kürzester Titel, ein Eintrag und zwölf Einträge, ein fehlendes Bild, helle und dunkle Markenfarben.
3. Erstbesuch mit offener Einwilligungskarte: Überschrift und Hauptaktion bleiben sichtbar.
4. Tastatur: Fokus sichtbar, Menü schließt mit Escape und gibt den Fokus zurück. Ein Tipp auf einen Link schließt es auch dann, wenn das Ziel auf derselben Seite liegt.
5. Reduzierte Bewegung und abgeschaltetes Skript: alle Inhalte stehen da.
6. CMS: Texte auf der Arbeitsfläche ändern, speichern, veröffentlichen; Vorschau und Seite vergleichen.
7. `npm run review:visual`, `npm run review:mobile` und `npm run review:links` gegen das erzeugte Projekt.
