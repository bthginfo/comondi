# Seitenübersicht vor dem Editor

„Seiten bearbeiten“ öffnet zuerst eine Übersicht aller Seiten (`/admin?view=pages`), erst ein Klick auf eine Karte
öffnet den Editor. Die Funktion stammt aus dem Website-Starter 1.49.0 (Commit `a1666ce`, „Pages: "Seiten bearbeiten"
opens an overview of all pages first“) und ist für co:mondi übernommen und angepasst. Die öffentliche Website ändert sich
dadurch nicht; Status, Hinweise und Gruppen werden aus den Daten gebildet, die das CMS ohnehin geladen hat (Browser-Entwurf,
gespeicherter Entwurf, veröffentlichter Stand). Es gibt keine zusätzliche Anfrage, kein Polling und keine Schemaänderung.

## Was die Übersicht zeigt

- **Startseite oben** als große Karte mit „Startseite bearbeiten“. Auf einer zweisprachigen Website steht daneben die
  andere Sprachfassung; co:mondi ist derzeit einsprachig (Deutsch), deshalb erscheint keine Sprachzeile.
- **Alle weiteren Seiten als Karten** mit gestapelter Skizze der ersten sichtbaren Abschnitte, Titel, Adresse, Stand
  („Veröffentlicht“, „Änderungen nicht veröffentlicht“, „Noch nie veröffentlicht“, zusätzlich „Ungespeichert“ für
  Änderungen nur in diesem Browser), Zahl der Abschnitte (mit ausgeblendeten), ob die Seite im Hauptmenü steht, und einem
  SEO-Hinweis (Titel ab 15 Zeichen und in der Trefferliste vollständig sichtbar, also bis etwa 580 px in Arial 20 px, meist 55–65 Zeichen; Beschreibung 70–155 Zeichen, ideal 120–155; doppelte Texte, noindex).
- **Bereiche:** Seiten mit Unterseiten bilden eine Gruppe. Bei co:mondi sind das „Vier Welten für eure Transformation“
  (`/leistungen` mit den vier Leistungsseiten) und „Perspektiven, Einblicke und neue Verbindungen“ (`/aktuelles` mit den
  Beiträgen). Weil die Seitentitel bei co:mondi ganze Überschriften sind, steht die Adresse des Bereichs in der
  Gruppenüberschrift („/leistungen · Bereich · 5 Seiten“).
- **Suche** nach Titel und Adresse (mit und ohne Umlaute, „Augenhöhe“ = „augenhoehe“), Filter „Alle“,
  „Mit Änderungen“, „Ausgeblendet“.
- **Kartenmenü „…“:** Auf der Website ansehen (nur veröffentlichte Seiten), SEO & Seiteneinstellungen (öffnet den
  Editor mit den Seiteneinstellungen), Unterseite anlegen (Adresse unterhalb der Seite vorbelegt, z. B. `leistungen/`),
  Seite löschen mit „Rückgängig“. „Neue Seite“ steht oben rechts. Der vorgeschlagene SEO-Titel einer neuen Seite endet mit
  dem Namen der Website („Teamworkshops | co:mondi“) statt mit „Ihre Website“.

## co:mondi-Abschnitte in den Skizzen

Die Skizzen nutzen die Diagramme der Abschnittsbibliothek. Für die eigenen co:mondi-Abschnitte legt
`comondiPreviewGroups` in `src/lib/comondi-sections.ts` fest, welchem Standarddiagramm sie entsprechen, zum Beispiel
Planeten-Auftakt und Planeten-Einstieg → Auftakt, Leistungswelten → Leistungen, Landkarte und Standorte → Karte,
Road2Goat-Route und Leistungsbild → Zeitleiste, Ansprechpartner und Porträts → Team, Kontaktaufruf und Nächster Schritt →
Aufruf. Nur die beiden Leselayouts (`comondi-legal`, `comondi-article`) behalten das Textdiagramm. Dieselbe Zuordnung
gilt in der Abschnittsbibliothek und im Seitenaufbau des Editors. Neue co:mondi-Abschnitte bekommen dort einen Eintrag;
`tests/page-overview.test.ts` prüft, dass jeder Abschnitt der Bibliothek zugeordnet ist und das Diagramm Styles hat.

## Wege hinein und zurück

- Navigation „Seiten bearbeiten“ (Handy: „Website“) und „Seiten bearbeiten“ auf der Übersicht öffnen die Seitenübersicht.
- „Alle Seiten“ in der Editorleiste führt zurück; ungespeicherte Änderungen bleiben erhalten, der Fokus liegt wieder auf der
  Karte der zuletzt bearbeiteten Seite. Übersicht und Editor sind eigene Browser-Einträge, Zurück und Vor funktionieren.
- `/admin?view=editor&page=<id>` öffnet eine Seite direkt (z. B. `/admin?view=editor&page=service-ki-im-arbeitsalltag`);
  die Adresse folgt der geöffneten Seite. Eine unbekannte Seite führt mit Hinweis zur Übersicht.
- Schnell finden (Strg/⌘ K), die Vorschau aus „Veröffentlichung prüfen“, „Zu erledigen“ und „Weiter bearbeiten“ öffnen
  weiterhin direkt den Editor.
- Die Redaktion startet in der Übersicht und sieht dort kein Veröffentlichen; das Shop-Team erreicht sie nicht.

## Dateien

| Datei | Inhalt |
| --- | --- |
| `src/lib/page-overview.ts` | Status, Navigation, Sprachfassung, SEO-Hinweis, Gruppen, Suche und Filter je Seite |
| `src/components/admin/page-overview.tsx`, `.module.css` | Übersicht, Karten, Kartenmenü |
| `src/lib/search-readiness.mjs` | `searchSnippetCheck` und die Längen der visuellen Abnahme |
| `src/components/admin/admin-app.tsx` | Ansicht `pages`, Browser-Verlauf, Deep-Links, „Alle Seiten“ |
| `src/components/admin/page-editor.tsx` | „Alle Seiten“ in der Leiste, `NewPageDialog` mit Unterseite und Website-Namen |
| `src/lib/comondi-sections.ts` | `comondiPreviewGroups` für die Skizzen der co:mondi-Abschnitte |
| `tests/page-overview.test.ts` | Status, SEO, Navigation, Gruppen und Suche mit den co:mondi-Seiten, Skizzen, Rollen |

Beim nächsten `npm run upgrade:site` auf eine Starter-Version ab 1.49.0 sind diese Stellen bereits vorhanden; die
co:mondi-Ergänzungen (`comondiPreviewGroups`, Bereichsadresse in der Gruppenüberschrift, Website-Name im SEO-Titel)
beim Zusammenführen erhalten.
