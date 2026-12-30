# Visueller Editor und responsive Vorschau

Der Editor zeigt die echte Seite und macht sie antippbar. Öffentliche und bearbeitbare Ansicht entstehen aus denselben Daten und demselben Renderer. Aufbau, Tokens und Tastenwege stehen in [cms-design.md](../../../docs/cms-design.md), die Messwerte für die Abnahme im [Qualitätsmaßstab](quality-bar.md#cms-und-editor). Diese Datei sagt, was ein neuer oder geänderter Abschnitt dafür mitbringen muss.

## So ist der Editor gebaut

- Die Seite steht im Rahmen eines Geräts und bewegt sich beim Auswählen nicht. Am Element erscheint nur eine Umrandung; sie liegt über der Seite, nicht in ihr (`src/components/admin/editor/`).
- Es gibt **eine** Kontextleiste an einem festen Platz, am Rechner oben, am Smartphone unten. Sie zeigt nur, was zur Auswahl passt: Text, Bild, Abschnitt oder Eintrag, Kopf- und Fußbereich. Mehr öffnet **Alle Einstellungen**; dieses Paneel bleibt zu, bis man es holt.
- Das Paneel hat zwei Reiter. **Inhalt** folgt der Reihenfolge Bild, Texte, Knöpfe, Einträge, danach **Mehr** mit Sichtbarkeit, Name und Link hierher. **Gestaltung** zeigt Farbe und Aufbau, unter **Mehr** eigene Farben, Schrift, Ecken und Bewegung. Neue Felder in diese Reihenfolge einsortieren (`src/components/admin/section-inspector-controls.tsx`).
- Text wird an seiner Stelle geschrieben, Bilder werden an ihrer Stelle ersetzt und auf einen freien Punkt ausgerichtet. „Computer und Handy“ stehen ab 1360 px nebeneinander.
- Neue Abschnitte kommen aus **Abschnitt einfügen**. Die Bibliothek ordnet nach dem, was jemand sagen will, und zeigt jeden Abschnitt mit den Farben und Bildern der eigenen Website.
- Löschen und Verschieben fragen nicht nach, sie lassen sich zurücknehmen. Der Knopf oben rechts trägt Stand und Aktion zugleich.

## Einen Abschnitt bearbeitbar machen

1. **Registrieren** in Typen (`src/lib/types.ts`), `src/lib/validation.ts`, `src/lib/section-library.ts`, `src/components/admin/section-capabilities.ts`, `src/components/admin/editor/library-model.ts` (Gruppe, Name, ein Satz, Suchwörter, Seitenverhältnis) und im Renderer.
2. **Auszeichnen:** Abschnitt mit `data-section-id`, Eintrag mit `data-item-id`, Texte und Bilder über `EditableText` und `EditableImage` (`src/components/site/editable.tsx`). Was aus anderen Inhalten stammt (Beiträge, Karte, Kontaktdaten), bekommt `derivedFrom` (`src/components/site/derived.ts`); der Editor bietet dann den Weg zum zuständigen Bereich an. Der Abschnitt zeichnet keine eigenen Werkzeuge.
3. **Eindeutige Feldadresse:** Abschnitts-ID, bei Einträgen die Eintrags-ID, dazu der Feldname. Zwei Felder dürfen denselben Text, dieselbe Bilddatei oder dasselbe Linkziel haben.
4. **Linktext und Ziel trennen.** Interne Seiten, Beiträge und Abschnitte werden aus einer Liste gewählt, externe Adressen geprüft. Beim Umbenennen einer Seite oder Sprungmarke ziehen interne Links im selben Entwurfsschritt mit; externe Adressen und andere Pfade bleiben.
5. **Gestaltung auf zwei Ebenen:** Eine Farbe am Eintrag geht vor der Farbe des Abschnitts, diese vor dem Entwurf. Jede Abweichung lässt sich einzeln zurücksetzen. Schriften liegen lokal mit Lizenzdatei, ohne Abruf bei Dritten.
6. **Einträge** haben feste IDs, ein Abschnitt fasst höchstens 150. Hinzufügen, Verdoppeln, Verschieben per Ziehen und per Knopf, Entfernen mit Rückgängig; Texte, Bilder, Links und Farben wandern mit. Das Layout mit keinem, einem, zwei und vielen Einträgen ansehen.
7. **Leere Felder** bleiben im Editor auffindbar und auf der Website unsichtbar.

## Verhalten, das erhalten bleiben muss

- Auswählen sendet keinen Entwurf und setzt weder Scrollposition noch aufgeklappte Bereiche zurück. Nur ein gewählter Seitenwechsel bewegt die Vorschau.
- Die Vorschau hat feste Gerätemaße und wird als Ganzes verkleinert. Ihre Höhe wird nie aus der gerenderten Seite zurückgerechnet. Die Leisten liegen außerhalb der Verkleinerung, damit Beschriftungen und Ziele ihre Größe behalten.
- Text im Schreiben ist eine offene Eingabe. Escape stellt den vorigen Text wieder her, ein zweites Escape geht zum Abschnitt. Strg/⌘ + Eingabe, das Verlassen des Feldes und jede Aktion daneben übernehmen den Text in den Entwurf, Strg/⌘ + S sichert (`src/components/admin/use-canvas-text-draft.ts`). Während einer IME-Eingabe hat das Textfeld Vorrang.
- Sichern hält Störungen aus. Eine abgelaufene Anmeldung öffnet sich im Fenster und sichert danach weiter, Netzfehler bieten einen neuen Versuch, zwei Sitzungen werden Teil für Teil zusammengeführt ([gleichzeitiges Speichern](../../../docs/architecture.md#gleichzeitiges-speichern)). Ungesicherte Änderungen liegen zusätzlich als Kopie im Browser und werden nach dem Neuladen angeboten.
- Vor dem Veröffentlichen stehen die Änderungen als Sätze da, mit Sprung zur Stelle und fehlenden Pflichtangaben. Eine Freigabe für Code veröffentlicht keine inhaltlichen Entwürfe.

## Abnahme

`npm run verify:editor -- http://localhost:3000` geht den Weg am Desktop und am Smartphone: Text auf der Arbeitsfläche ändern, sichern, Änderungen prüfen, veröffentlichen. Von Hand kommen für jeden neuen Abschnitt dazu: jeden Text, jedes Bild und jeden Link antippen; Eintrag hinzufügen und sofort beschreiben; mit Tastatur und Maus sortieren; Bild tauschen und Punkt setzen; Farbe am Eintrag und am Abschnitt setzen und zurücknehmen; Rückgängig; neu laden; Vorschau und veröffentlichte Seite vergleichen.
