# Optionales Social-Studio

Das Social-Studio ist ein privater Gestaltungsbereich im CMS für Beiträge, Bildfolgen und kurze Reels. Es ist für alle fünf Website-Profile verfügbar und standardmäßig ausgeschaltet. Das Creator-Profil, öffentliche Social-Feeds und der Shop sind unabhängig davon.

## Aktivieren

Bei einem neuen Projekt kann das Modul zusätzlich zum gewünschten Profil angefordert werden:

```sh
node scripts/create-site.mjs --name "Eigenes Studio" --out "../eigenes-studio" --profile services --features social-studio
```

`--social-studio` ist ein Alias. Alternativ das strukturierte Briefing verwenden:

```json
{
  "projectName": "Eigenes Studio",
  "modules": {
    "socialStudio": { "enabled": true }
  }
}
```

Die Briefing-Kurzform `"socialStudio": true` wird ebenfalls normalisiert. Fehlende Angaben bedeuten aus; `enabled: false` bleibt erhalten. Ein ausdrücklich gesetztes positives CLI-Flag überschreibt den Briefing-Wert. Andere Funktionsnamen oder zusätzliche private Felder im Aktivierungsobjekt werden abgelehnt.

In einer bestehenden Website unter **Einstellungen → Funktionen → Social-Studio** einschalten und **Sichern** wählen. Erst der gespeicherte Website-Entwurf gibt Menü und API frei. Eine Veröffentlichung der Website ist dafür nicht erforderlich. Nach dem Abschalten bleiben die gespeicherten Studio-Entwürfe erhalten, sind aber erst nach erneutem Einschalten erreichbar.

Das Menü öffnet den Editor in der bestehenden Verwaltung. `/admin/social` ist der direkte Einstieg. Ohne Sitzung führt er zur Anmeldung, bei ausgeschaltetem Modul zu einer nicht verfügbaren Seite. Editor, Studio-Schriften und Exportwerkzeuge werden erst beim tatsächlichen Öffnen geladen.

## Entwürfe und Medien

Der Start zeigt oben die Formate mit Vorlagen in den Farben und Schriften der Website: Beitrag, Karussell, Quadrat, Story, Reel und Querformat. Ein Klick auf einen Stapel fächert ihn auf, ein Klick auf eine Vorlage legt das Design an und öffnet es. Darunter liegen unter **Weiterarbeiten** die gespeicherten Designs, die älteren hinter „Alle zeigen“; ein Klick öffnet.

Der Editor sichert von selbst, sobald eine kurze Pause entsteht, und noch einmal beim Verlassen. Strg/⌘ S sichert sofort. Hat jemand anderes dasselbe Design geändert, fragt das Studio, welche Fassung gelten soll.

Unter **Bilder** können MP4-Dateien (H.264) und WebM-Dateien (VP8/VP9) bis 60 MB und 90 Sekunden hochgeladen werden. Je Seite lassen sich zwei Videos einsetzen. Startpunkt und Bildausschnitt stehen in der Leiste des ausgewählten Videos. Die heruntergeladenen Videos sind ohne Ton.

Im öffentlichen `config.modules.socialStudio` steht ausschließlich `{ "enabled": true }`. Projekte, Captions, Markenvorgaben und hochgeladene Assets liegen getrennt in privaten `ws_records`-Sammlungen (`social-projects`, `social-brand`, `social-assets`). Dazu ist kein neues Datenbankschema nötig. Speichern verwendet Revisionen und Idempotenzschlüssel; ein konkurrierender Stand darf nicht stillschweigend überschrieben werden.

Die erste Markenvorgabe übernimmt den Namen und die Farben der eigenen Website. Logo, Schriftwahl und weitere Vorgaben bleiben im privaten Studio. Neue Projekte erhalten eine eigene Markenkopie, damit eine spätere Änderung der Grundvorgabe bestehende Designs nicht unerwartet verändert. Der neutrale Starter enthält allgemeine Layouts und Formen; Kundenlogos, Bilder und Texte werden nicht übernommen.

Eigene Rasterbilder lassen sich im Studio hochladen. Vorhandene CMS-Bilder bleiben über die authentifizierte Medienauswahl nutzbar – aus `public/`, aus dem eigenen Blob-Store und, in einer lokalen Installation, aus `.data/media`. Projekte referenzieren geschützte Asset-Routen; hochgeladene Studio-Bilder erhalten keine öffentliche Blob-Adresse im Website-Inhalt. Medien, die in gespeicherten Projekten, im Entwurf, im veröffentlichten Stand oder in aufbewahrten Website-Versionen vorkommen, können nicht versehentlich gelöscht werden.

Lokal liegen Studio-Uploads unter `.data/social-assets`. Im Betrieb einen **eigenen privaten Vercel-Blob-Store dieser Website** einrichten und dessen Token ausschließlich als `PRIVATE_SOCIAL_BLOB_READ_WRITE_TOKEN` setzen. Nicht den öffentlichen `BLOB_READ_WRITE_TOKEN` und keinen Store einer anderen Website wiederverwenden. Ohne diese Einrichtung meldet der Produktionsupload den fehlenden Speicher, statt einen erfolgreichen Upload vorzutäuschen. Eigene Produktionsressourcen und deren Zuordnung nach [Einrichtung](setup.md) dokumentieren.

## Gestalten und exportieren

Das Design liegt groß auf der Fläche. Eine Kopfzeile trägt Name, Speicherstand, Rückgängig, Planen und Herunterladen; links öffnen Vorlagen, Text, Bilder, Formen, Marke, Ebenen und Begleittext ein Blatt und schließen es wieder. Wer etwas auswählt, bekommt darüber eine Leiste mit genau den passenden Einstellungen; „Alle Einstellungen“ zeigt den Rest. Unten stehen die Seiten, bei einem Reel mit Dauer und Übergang, auf dem Smartphone in Daumennähe. Begleittext und Stichworte gehören zum gespeicherten Design. Ungespeicherte Änderungen werden vor dem Verlassen abgefragt.

Unter **Bilder** nach Dateinamen suchen und nach Bildern oder Videos filtern. Bei einem ausgewählten Bild oder Video in der Leiste **Ersetzen** wählen. Position, Rahmen, Gestaltung und Bewegung bleiben erhalten. Der Startpunkt eines ersetzten Videos beginnt wieder bei null. Der Vorgang ist rückgängig machbar.

**Format ändern** legt eine Kopie in einem anderen Format an, mit neuen Kennungen und denselben Inhalten. Die Kopie übernimmt Begleittext, Seiten und Gruppierung. Objekte werden gleichmäßig skaliert, randfüllende Hintergründe bleiben randfüllend. Vor dem Herunterladen Bildausschnitt, Text und sichtbare Ränder prüfen. Das Original und vorhandene Planungen ändern sich dadurch nicht. Überlange Reels können nicht als Reel-Variante angelegt werden.

**Herunterladen** öffnet ein Blatt, das nach dem Zweck fragt statt nach dem Dateityp: Bild zum Posten (PNG), Video mit Bewegung (MP4), kleines Bild für E-Mail und Chat (JPEG) oder Design zum Weiterbearbeiten (JSON). Unter „Genauer einstellen“ stehen Bilder ohne Hintergrund und alle gesicherten Designs auf einmal als ZIP. Mehrere Seiten und gespeicherte Serien kommen als ZIP mit Begleittext und bearbeitbarer Datei. Eine Serie enthält nur selbst gespeicherte Designs; die mitgelieferten Vorlagen zählen nicht dazu. Eine JSON-Datei lässt sich im Start wieder öffnen; ihre hochgeladenen Bilder bleiben an diese Website gebunden.

**Oberflächensprache:** Alle Beschriftungen, Meldungen, Rückfragen und der Fortschritt beim Herunterladen sowie die Namen von Formen, Artworks, Animationen, Übergängen, Formaten und Planungsständen folgen der CMS-Sprache (Deutsch als Quelltext, Englisch aus `src/lib/admin-i18n/modules.en.ts` und `studio.en.ts`; `tests/social-i18n.test.ts` prüft jeden deutschen Text in `src/components/social/` und `src/components/admin/studio/` auf einen englischen Eintrag). Meldungen werden als deutscher Text gesetzt und erst bei der Anzeige übersetzt. Inhalte bleiben, wie sie sind: Vorlagentexte, Starttexte neuer Ebenen und Antworten des Servers. Die Schritt-für-Schritt-Anleitungen der Kanäle (`src/lib/social/connectors/`, `src/lib/social/publishing/platforms.ts`) gibt es bisher nur auf Deutsch.

**Touch:** Auf Geräten mit grobem Zeiger sind Knöpfe, Ebenenzeilen und Farbfelder des Studios sowie alle Bedienelemente des Post-Planers mindestens 44 px groß. Nur die Tageszahlen der Monatsansicht bleiben auf dem Smartphone so breit wie ihre Spalte. Zwei Finger vergrößern die Fläche. Kopf- und Werkzeugleiste sind auf dem Smartphone zusammen höchstens 125 px hoch.

Videos zeigen die animierten Seiten mit 30 Bildern pro Sekunde und ohne Ton. Ist H.264 im Browser verfügbar, entsteht eine MP4-Datei; andernfalls wird nach Möglichkeit eine echte WebM-Datei ausgegeben. Fehlt auch dieser Encoder, meldet die Oberfläche das Problem und die Bild- und Projekt-Exporte bleiben nutzbar. ZIP-Werkzeug und Videoencoder laden erst beim entsprechenden Export.

Ab 1.9.2 können Bildebenen einen langen Website-Screenshot innerhalb eines festen Geräte- oder Bildrahmens durchfahren. Unter **Bewegung** stehen Bildschwenks nach oben, unten, links und rechts bereit. Die Auswahl setzt „Fläche füllen“; Start und Dauer bleiben einstellbar. Die Vorschau als Standbild zeigt den Startausschnitt, der Videoexport die Bewegung. Für einen sichtbaren Schwenk muss der Screenshot entlang dieser Achse größer als der Rahmen sein. Texte und Formen behalten ihre bisherigen Animationen. Echte Bildschirmaufnahmen und lokale Demo-Abläufe klar von Simulationen und tatsächlich verbundenen Anbieterfunktionen unterscheiden.

Das Studio selbst verbindet keine Plattformkonten. Der getrennte optionale [Post-Planer](social-publishing.md) kann gespeicherte Designs übernehmen und nach eigener Instagram-Einrichtung ausdrücklich freigegeben veröffentlichen. Ohne dieses zusätzliche Modul bleiben Exporte zum Herunterladen verfügbar. Für öffentliche Feed-Anbindungen gelten die gesonderten [Plattformquellen](creator-modules.md#plattformquellen).

## Technische Grenzen und Prüfung

Alle Studio-APIs prüfen die Adminsitzung und den gespeicherten Modulschalter. Schreibzugriffe prüfen zusätzlich Ursprung, Eingabeschema und Revision. Medienzugriff erfolgt über `/api/admin/social/assets/:id` beziehungsweise `/api/admin/social/media/:id`. Es gibt keine Abfrage pro Tastendruck und kein Hintergrund-Polling; der Arbeitsstand geht gebündelt nach einer Pause an den Server.

Generatorprüfungen decken die fünf Profile, ausgeschaltete Vorgaben, explizites Opt-in, erhaltenes `false`, CLI-Aliase und abgelehnte private Konfigurationsfelder ab. Server-, Renderer- und Exportprüfungen ergänzen dies. Vor dem Einsatz im Kundenprojekt zusätzlich im echten CMS testen: eigenes Logo und Rasterbild, Speichern und erneutes Öffnen, konkurrierende Revision, Navigation mit ungespeicherten Änderungen, Bildexport, Reel-Export im Zielbrowser sowie Mobil- und Tabletansicht. Lokale Prüfungen ersetzen keinen Uploadtest gegen den eigenen privaten Produktionsspeicher.

Die direkte Seitenbearbeitung und die mobile beziehungsweise Vollbild-Vorschau der Creator-Demo sind bereits Teil des gemeinsamen Website-Editors. Erneutes Kopieren dieser Dateien würde keine zusätzliche Funktion bringen. Eine gemeinsame Verbindung zwischen mehreren Websites ist nicht enthalten.

## Bildschirmaufnahmen für Produktbeispiele

- Desktop und Smartphone in eigenen, tatsächlichen Browsergrößen aufnehmen. Vor dem Einsetzen Pixelmaße und Seitenverhältnis prüfen; das innere Display des Mockups hat dasselbe Verhältnis. Mit „Einpassen“ einbetten, ohne Strecken oder seitlichen Beschnitt.
- Bedienabläufe als echte Aufzeichnung mit Klicks, Texteingaben und natürlichem vertikalem Scrollen zeigen. Ein bewegter Screenshot ist kein Nachweis einer Bedienung. Den Geräte- und Kameraausschnitt während des Ablaufs fest lassen.
- Bei direkter Textbearbeitung die Auswahl und den gespeicherten Text prüfen, danach die veröffentlichte lokale Demo erneut öffnen. Auch die tatsächlichen MP4-Einzelbilder, mobile Darstellung, Lesbarkeit und Abstände zwischen Gerät, Caption und Logo kontrollieren.
- Fertige Bildschirmvideos im Post-Planer als eigenen Upload hinterlegen. Alternativ die Aufnahme als Videolayer im Studio einsetzen und dort mit Text, Formen und Übergängen gestalten. Medienhash, Quelle und manuelle beziehungsweise bestätigte API-Veröffentlichung getrennt nachweisen.
- H.264-Dateien vor dem Upload gegen den Medienvertrag prüfen: 9:16, 23–60 Bilder/Sekunde, 3–90 Sekunden, maximal 4 MB, vorangestellte MP4-Metadaten und keine Edit-Listen. Bei FFmpeg-Ausgaben die Containerstruktur ausdrücklich prüfen; die Endung allein reicht nicht.
