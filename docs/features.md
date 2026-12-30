# Funktionskatalog

Stand 1.62.0. „Enthalten“ bedeutet: Der Starter besitzt ausführbaren Code. „Bauanleitung“ bedeutet: Codex muss die Funktion bei einem entsprechenden Auftrag noch implementieren, einrichten und prüfen.

Zuschaltbare Bereiche sind aus, bis sie jemand einschaltet: im CMS unter **Einstellungen → Funktionen**, beim Anlegen mit `--features` oder im Briefing unter `modules`. Beim Abschalten verschwindet der Bereich, die Daten bleiben. Keine leeren Menüpunkte und keine scheinbar aktiven Schalter anlegen; der Skill verwendet den vorhandenen Kern und ergänzt nur, was das Briefing verlangt.

- [CMS](#cms): Heute, Website, Editor, Design, Beiträge, Medien, Anfragen, Besuche, Einstellungen, Zugänge
- [Zuschaltbare Bereiche](#zuschaltbare-bereiche): Termine, Gastronomie, Shop, Newsletter, Studios, Verein, Coach Studio, KI
- [Öffentliche Website](#öffentliche-website), [Visuelle Abschnitte](#visuelle-abschnitte), [Animierter Hero](#animierter-hero)
- [Prüfen und Betrieb](#prüfen-und-betrieb), [Bauanleitungen](#bauanleitungen)
- [Hinweise beim Aktualisieren](#hinweise-beim-aktualisieren): was eine bestehende Website je Version beachten muss

## CMS

Wie das CMS gedacht ist, warum es so aussieht und in welcher Datei jede Regel steckt, steht in [CMS-Gestaltung](cms-design.md). Alles hier gehört zum Kern jeder Website. Wer welchen Bereich sieht, entscheidet `src/lib/team/permissions.ts`; die Übersicht je Rolle steht in [Admin-Arbeitsbereich](admin-workspace.md).

| Bereich | Umfang |
| --- | --- |
| Anmeldung (`/admin/login`) | Bild und erster Satz der eigenen Startseite, ein Passwortfeld, mit Teamzugang dazu der Benutzername. Fehlversuche zählen je Zugang und Netzwerk (5 in 15 Minuten, `tests/admin-login-limits.test.ts`); richtige Passwörter verbrauchen nichts, fremde Netze sperren niemanden aus. Je Zugang wahlweise ein zweiter Schritt mit Authenticator-App (TOTP) und zehn einmaligen Notfallcodes (`src/lib/second-factor.ts`). Das Geheimnis liegt mit `AUTH_SECRET` verschlüsselt am Zugang, Notfallcodes nur als Hash. |
| Heute (`/admin`) | Der Stand der Website als Überschrift, die echte Startseite, ein nächster Schritt. Darunter neue Anfragen, Seiten zum Weiterarbeiten, Besuche und was ansteht. **Vor dem Start** führt durch alle Punkte bis zur Freigabe (Anbieter, Platzhalter, Rechtstexte, eigene Adresse, Suchmaschinen), jeder mit dem Weg zur Stelle. **Technik** zeigt Verbindungen, den Betriebscheck (E-Mail-Versand, Bestellungen, Social-Kanäle) und Texte für Google. |
| „Was möchten Sie ändern?“ (Strg/⌘ K) | Findet Angaben, Texte, Seiten, Abschnitte, Beiträge, Anfragen, Bereiche und Einstellungen, auch mit anderen Wörtern und auf Englisch. Name, Zusatzzeile, Telefon, Fax, E-Mail, Anschrift und Öffnungszeiten ändert man dort sofort und sieht dabei die Stelle auf der Website. Von hier geht es auch zum Assistenten. |
| Website (`/admin?view=pages`) | Alle Seiten als Miniaturen der echten Seiten, die Startseite groß für Computer und Handy. Suche, Filter „Mit Änderungen“ und „Noch nicht sichtbar“, Reihenfolge durch Ziehen. Je Seite: Name, Adresse und Google-Texte, verdoppeln, Unterseite anlegen, andere Sprachfassung, löschen. Ändert sich eine Adresse oder Sprungmarke, folgen die internen Links im Entwurf. |
| Editor (`/admin?view=editor&page=ID`) | Schreiben direkt auf der Seite, eine Leiste mit den Werkzeugen der Auswahl, alles Weitere hinter „Alle Einstellungen“. Computer und Handy nebeneinander ab 1360 px. Aufbau zum Sortieren, Bibliothek mit den eigenen Farben und Bildern, Rückgängig und lesbarer Verlauf, frühere Fassungen. Einträge in Listen lassen sich hinzufügen, verdoppeln, sortieren und löschen. Teile, die aus den Einstellungen kommen (Kontakt, Öffnungszeiten), führen dorthin; eigene Abschnitte kennzeichnen sie mit `derivedFrom()` (`src/components/site/derived.ts`). |
| Sichern und veröffentlichen | Der Entwurf wird bewusst gesichert, eine Kopie im Browser schützt vor Verlust, nach abgelaufener Sitzung geht es im selben Fenster weiter. Zwei Personen oder Fenster werden Teil für Teil zusammengeführt; nur derselbe Teil ist ein Konflikt, und das CMS lässt die Fassung wählen (`src/lib/draft-merge.ts`, [Architektur](architecture.md#gleichzeitiges-speichern)). Vor dem Veröffentlichen stehen die Änderungen als Sätze neben der echten Seite. Fehlende Pflichtangaben sperren und haben einen Weg zur Stelle. Bis zu 30 veröffentlichte Fassungen lassen sich zurückholen. |
| „Bearbeiten“ auf der Live-Seite | Wer in diesem Browser angemeldet ist, kommt von jeder öffentlichen Seite zu dem Abschnitt, den er gerade sieht. Besucher laden davon nur die Prüfung, die Seiten bleiben statisch (`src/components/site/edit-link.tsx`). |
| Design (`/admin?view=design`) | Acht Entwürfe und Liquid Glass, Farben mit Kontrastprüfung, Farben aus eigenen Bildern, Schriftpaare, Ecken, Knöpfe, Abstände, Bilder, Logo und Symbol im Browser-Tab. Die eigene Seite ist die Vorschau. |
| Seitenvorlagen (`/admin?view=templates`) | Aufbau der Beitragsübersicht und einzelner Beiträge, bei eingerichtetem Shop auch Produkt, Kategorie und Suche. Die Vorschau nutzt echte Daten, veröffentlicht wird mit dem Website-Entwurf. |
| Beiträge (`/admin?view=blog`) | Schreiben in den Schriften und Farben der Website, eigener Stand und eigene Veröffentlichung je Beitrag, Angaben für Adresse, Datum und Google. Auf der Website drei Darstellungen zum Einsetzen. Die öffentliche Übersicht ist aus, bis „Blog auf der Website zeigen“ eingeschaltet ist. |
| Medien (`/admin?view=media`) | Bilderwand, Ablegen überall, Mehrfachauswahl, Beschreibung, freier Bildausschnitt, „Wird verwendet auf“; benutzte Bilder lassen sich nicht löschen. Der Browser verkleinert Fotos vor dem Hochladen (längste Kante 2560 px, `src/lib/media-upload-prepare.ts`), auch AVIF und, soweit er es öffnen kann, HEIC. Live mit eigenem Blob-Store, lokal in `.data/media`. |
| Motivwerkstatt | **Medien → Motiv gestalten** und jeder Bildwähler: Materialstudien aus Name, Markenfarben und einer von sieben Motivarten, ohne Dienst und ohne Lizenzfragen. Jedes neue Projekt beginnt mit einem eigenen Satz, `npm run motifs` zeichnet nach einer Farbänderung neu. [Motivwerkstatt](motifs.md) |
| Anfragen (`/admin?view=inquiries`) | Postfach des Kontaktformulars mit Stand, Notiz, Antworten, Spam, Kooperationen, Widerrufen und CSV. Neue Nachrichten zeigen die Seite, auf der geschrieben wurde (nur den Pfad). Auf Wunsch E-Mail an den Betrieb und Bestätigung an die absendende Person. |
| Besuche (`/admin/analytics`) | Eigene Statistik nach Einwilligung: eine Kurve mit Fazit, Seiten, Herkunft, Geräte, Länder, Kampagnen, Ziele, „Gerade jetzt“, CSV. [Webanalyse](native-analytics.md) |
| Vorlagen (`/admin/vorlagen`) | Beleg als PDF und automatische E-Mails mit Logo, Farben, Absender und Texten, mit echter Vorschau. [Vorlagen, Sortiment und Belege](business-studio.md) |
| Einstellungen (`/admin?view=settings`) | Zehn Themen: Allgemein, Kontakt & Öffnungszeiten, Navigation & Fußbereich, Gestaltung, Funktionen, Cookies & Statistik, E-Mail-Versand, App & Benachrichtigungen, Daten & Sicherung, Zugang. Die Suche findet einzelne Felder, daneben steht die echte Stelle der Website. |
| Team & Zugänge | Eigene Zugänge für Redaktion (Entwürfe) und Shop-Team (Bestellungen) mit der Ansicht, die diese Person sehen wird. Zugangsdaten stehen einmal da; sperren und neues Passwort jederzeit. |
| KI & Agenten (`/admin/agents`) | Claude, ChatGPT, Gemini, Copilot und eigene Programme über MCP mit OAuth oder Schlüssel. Aus, bis der Inhaber den Zugang einschaltet; jede Verbindung mit ihren Rechten und einzeln trennbar. [KI verbinden](mcp-agent-access.md) |
| Sicherheit (`/admin/sicherheit`) | Bekannte Schwachstellen der verwendeten Bausteine, verschlüsselte Verbindung, eigene Anmeldung mit zweitem Schritt, Sicherung. Eine ausgefallene Prüfung ist nie grün. |
| Hilfe, Rundgang, App | Bebilderte Anleitungen je Rolle und eingeschaltetem Bereich ([Anleitung](help-guides.md)), ein Rundgang in vier Schritten, das CMS als installierbare App mit freiwilligen Mitteilungen und eigenen Symbolen ([App](workspace-apps.md)). |
| Sprache des CMS | Deutsch und Englisch, je Person im Menü unter dem Namen der Website, Vorgabe unter Einstellungen → Allgemein. Neue Projekte mit englischem CMS über `--cms-language en` oder `"cmsLanguage": "en"` im Briefing. |

Ohne Smartphone und Notfallcodes: Teamzugänge bekommen vom Inhaber ein neues Passwort; beim Inhaber-Zugang die Felder `totp` und `totpSetup` im Datensatz `auth`/`admin` (`ws_records`) entfernen.

## Zuschaltbare Bereiche

| Bereich | Umfang | Einschalten |
| --- | --- | --- |
| Terminbuchung | Zeiten freigeben, Buchung, Verlegung und Absage durch den Gast über einen persönlichen Link, E-Mail an beide Seiten, Benachrichtigung aufs Gerät. [Anleitung](recipes/consultations.md) | Einstellungen → Funktionen |
| Speisen & Getränke | Eine Karte mit Rubriken, Größen, Preisen und Kennzeichen, „Heute aus“ mit einem Klick, drei Darstellungen auf der Website. [Anleitung](hospitality.md) | `--features restaurant-menu` |
| Reservierungen | Tische, Zeiten, Schließtage und Regeln, Anfragen zusagen oder ablehnen, Belegung des Abends, drei Formulare. [Anleitung](hospitality.md) | `--features reservations` |
| Shop | Produkte, private Downloads und Dienstleistungen, Gruppen, Varianten, Bestand, Steuerregeln, Liefergebiete, Versand oder Abholung je Produkt, Grundpreis und weitere Angaben am Preis, Stripe Checkout (auch mit PayPal) oder PayPal direkt ohne Stripe, Bestellungen mit Beleg, Erstattung und Korrekturbeleg, Widerrufsformular (deutsch und englisch). Ältere abgeschlossene Bestellungen wandern ins Archiv und bleiben suchbar. Händlerkonto, Webhook und Testkauf je Projekt prüfen. [Einrichtung](recipes/commerce.md) | Einstellungen → Funktionen → Shop → Einrichten; im Profil `creator` enthalten |
| Newsletter | Ausgabe als Brief schreiben, Test an die eigene Adresse, Empfänger ansehen, senden, anhalten und fortsetzen; Gruppen, doppelte Bestätigung, Abmeldelink. Keine Öffnungs- oder Klickmessung je Person. [Newsletter](newsletter.md) | Newsletter → Einrichtung |
| Projektfreigaben | Aus einer Anfrage ein Angebot oder einen Terminvorschlag mit persönlichem Link schicken; Annahme oder Ablehnung wird einmal bestätigt und steht in der Anfrage. Kalender, Kundenportal und Rechnungsprozess sind eigene Erweiterungen. | Einstellungen → Funktionen |
| Design Studio | Social Posts, Storys, Reels und Videos, Präsentationsfolien, Flyer, Plakate und Drucksachen in 94 Formaten, mit Vorlagen aus den Website-Daten. Export als PNG, JPG, WebP, SVG, PDF, MP4, WebM und GIF. [Design Studio](flyer-studio.md) | `--features flyer-studio` |
| Präsentationen | Folien im Look der Website, gemeinsam bearbeiten, kommentieren, über ablaufende Links teilen, Versionen, Import aus PowerPoint, Export als PDF, PowerPoint, Offline-Datei und Folienskript, mit KI über MCP. [Präsentations-Studio](presentation-studio.md) | `--features presentation-studio` |
| Social-Studio | Beiträge, Bildfolgen und kurze Reels im Markenlook, unabhängig vom Profil. [Social-Studio](social-studio.md) | `--features social-studio` |
| Post-Planer | Kalender, Texte je Kanal, Freigabe und Versand für acht Kanäle; Planung funktioniert ohne verbundenes Konto. Braucht das Social-Studio. [Post-Planer](social-publishing.md), [Kanäle verbinden](social-connectors.md) | `--features social-publishing` |
| Vereinsverwaltung | Teams, Personen, Trainings, Spiele, Ergebnisse, Neuigkeiten, Nachrichten und ein privater Mitgliederbereich als eigene App. [Vereinsverwaltung](club-management.md) | `--features club-management` |
| Coach Studio | Taktiktafel für zwölf Sportarten mit Wegen, Phasen, Teilen-Link und Export, unabhängig vom Verein. [Coach Studio](coach-studio.md) | `--features coach-studio` |
| KI-Assistent | Texte umschreiben, Seiten entwerfen, Social-Beiträge und Ideen, immer als Vorschlag zum Übernehmen. Braucht einen eigenen KI-Anbieter. Fragen zum CMS und zum gespeicherten Stand beantwortet das Feld auch ohne. [CMS-Assistent](ai-assistant.md) | `--features ai-assistant` |
| 3D-Scroll-Stories | Ein weiterer Abschnitt mit GLB-Szene, die sich beim Scrollen bewegt. [3D-Scroll-Story](recipes/3d-scroll-story.md) | `--features scroll-3d` |
| Creator-Profil | Eigene Abschnitte, Media Kit mit Kooperationsanfragen, Partnerlinks, Beispielwebsite mit eigenem Demo-CMS. Offizielle Social-Quellen sind ein Adaptervertrag, der Anbieteradapter wird je Kunde gebaut. [Creator-Module](creator-modules.md) | `--profile creator` |

## Öffentliche Website

| Funktion | Umfang |
| --- | --- |
| Acht Entwürfe | Panorama, Magazin, Fotobühne, Noir und Navy, dazu Schaufenster, Verzeichnis und Ausgabe mit eigenen Schriften und eigener Bewegung. Beim Anlegen mit `--design` wählbar, im CMS unter **Design** wechselbar; Inhalte und Feldadressen bleiben gleich. [Die drei Entwürfe von 1.61.0](recipes/designs-2027.md) |
| Startseite je Profil | `services` beginnt mit Schaufenster (Leistungen, Schritte, Arbeiten, Ansprechperson, Fragen), `portfolio` mit Verzeichnis (Arbeiten zuerst), `consulting` mit Verzeichnis (Themensuche als Satz zum Ausfüllen, Szenen, Angebote, Gesichter), `editorial` mit Ausgabe (neuester Beitrag als Titel, fünf Beispielbeiträge). Unterseiten haben je Profil einen eigenen Aufbau, Beispiele sind gekennzeichnet. |
| Liquid Glass und Fotoatlas | Zwei Stile auf dem Entwurf Panorama, nur auf ausdrücklichen Wunsch: `--aesthetic liquid-glass` ([Anleitung](recipes/liquid-glass.md)) und `--aesthetic photo-atlas`. |
| Fehlerseiten | „Diese Seite gibt es nicht, diese schon.“ mit den Seiten der Website als großer Liste, in Schrift, Farben und mit dem ersten Bild der Website, deutsch und englisch, statisch. |
| Einstieg mit Belegen und Erreichbarkeit | Bis zu drei Belege unter der Hauptaktion und auf Wunsch „Jetzt geöffnet“ aus den eigenen Öffnungszeiten, im Browser berechnet. |
| Lesbarkeit | Gemeinsame Schriftskala (`--ws-text-xs` bis `--ws-heading-xl`), Farben mit geprüftem Kontrast, Knöpfe mit lesbarem Farbpaar in jedem Entwurf (`src/lib/theme.ts`, `src/lib/design-tones.ts`). |
| Zwei Sprachen | Deutsch und Englisch für Seiten, Menüs, Rechtstexte, Shop, Termine, Newsletter und Fehlerseiten; Sprachfassungen werden je Seite verknüpft. [Mehrsprachigkeit](recipes/multilingual.md) |
| Suche und Teilen | Titel und Beschreibung je Seite mit Längenregel nach sichtbarer Breite (580 px, 120 bis 155 Zeichen), eigene Texte und Bild fürs Teilen, strukturierte Daten je Seitentyp, Sitemap, Robots mit KI-Crawlern und `llms.txt`. Eine Quelle für CMS, Prüfung und Tests: `src/lib/search-readiness.mjs`. |
| Einwilligung | Kompakte Karte mit drei gleichwertigen Antworten; Karten, Videos, Google Analytics und Matomo laden erst nach Zustimmung. Einstellungen → Cookies & Statistik. |
| Formulare | Kontakt, Terminbuchung, Reservierung, Newsletter, Widerruf. Jede Nachricht wird zuerst gespeichert, dann verschickt. |
| Ladezeit | Öffentliche Seiten sind statisch und kommen aus dem CDN. Stile, Schriften und Skripte laden je Entwurf und Abschnitt, Fotos in passender Breite als AVIF oder WebP. „Originaldatei ausliefern“ lässt feine Grafiken unverändert. |
| Unterlagen und Downloads | Der Abschnitt „Dateien zum Herunterladen“ verlinkt eigene Dateien; geschützte Dateien gehören zu einem Produkt im Shop. |

## Visuelle Abschnitte

Die Bibliothek (**Abschnitt einfügen** im Editor) enthält 68 Abschnitte, mit Shop, Gastronomie, Creator und 3D-Szene 85 (`src/lib/section-library.ts`). Sie sind nach dem geordnet, was man sagen möchte: Einstieg, Angebot, Ablauf und Zahlen, Menschen, Bilder, Texte, Fragen und Hinweise, Kontakt, Beiträge. Diese Bausteine tragen eine Seite:

- **Bildbühne** mit großer Überschrift, einem eigenen Motiv und bis zu zwei Aktionen, als Panorama, Porträtfokus oder nebeneinander.
- **Fotogeschichte:** Das Motiv bleibt auf breiten Bildschirmen stehen und wechselt beim nächsten Kapitel. Schmal und bei reduzierter Bewegung stehen die Kapitel mit ihrem Bild untereinander.
- **Szenenwechsel** mit großflächigen Bildern, die sich beim Scrollen ablösen; schmal und bei reduzierter Bewegung untereinander lesbar.
- **Ablauf in Bewegung** für eine Beispielanfrage, Freigabe oder Übergabe. Besucher springen zu einem Schritt, halten an oder schalten weiter.
- **Projekte in groß** mit Motiv, Beschreibung und Link je Eintrag, auch am Handy mit Pfeilen zu blättern.
- **Projekte zum Filtern** mit einem großen Auftakt und allen weiteren Arbeiten nach Kategorie.
- **Themenverzeichnis** mit Zeilen für Titel, Erklärung, Bild und Link.
- **Suche nach Themen** ab etwa acht Themen: Suchfeld, Kategorien, Suchbegriffe und Synonyme je Thema, ein Kontaktweg, wenn nichts passt.
- **Gesichterreihe** mit den Personen einer verlinkten Seite.
- **Ankündigung** mit Zeitraum, Hinweis und Link, etwa unter dem Einstieg.

Dieselben Abschnitte sehen in jedem Entwurf anders aus: In „Schaufenster“ werden Leistungen zu Fenstern, in „Verzeichnis“ zu Zeilen, in „Ausgabe“ zu Papierbögen.

Im Editor sind Kapitel und Einträge direkt zugänglich. Farbe, Abstände, Bildseite und Bewegung stehen unter „Alle Einstellungen“. „Keine Animation“ und die Systemeinstellung für reduzierte Bewegung schalten Einblendungen ab; der fertige Zustand ist immer der Ausgangspunkt.

Vor dem Start die Beispiele ersetzen. Fünf Grundmotive wurden für den Starter generiert, sechzehn neutrale Fotos stammen von Unsplash (kommerzielle Nutzung ohne Namensnennung), dazu kommen drei daraus freigestellte Motive. Herkunft, Lizenz und Verarbeitung stehen in `project/design/visual-starter-assets.json`. Die gerechneten Motive der [Motivwerkstatt](motifs.md) gehören der Website und dürfen bleiben.

## Animierter Hero

**Abschnitt einfügen → Einstieg → Auftakt in Bewegung.** Die mitgelieferte 3D-Szene zeigt den Aufbau eines Sideboards aus Nussbaum. **Animation startet** wählt die automatische Schleife oder die Kamerafahrt beim Scrollen. Überschrift, Text, Links und Standbild bleiben bearbeitbar.

Für eine eigene Szene legt das Projektteam eine GLB-Datei unter `public/assets/motion-story/models/` ab. Sie enthält Geometrie, Texturen und mindestens einen Animationsclip. Der Hero spielt den ersten Clip und übernimmt eine eingebettete Perspektivkamera, falls vorhanden. Modellpfad und Standbild im Editor hinterlegen. Das Standbild erscheint auch bei reduzierter Bewegung oder ohne WebGL; außerhalb des Sichtbereichs pausiert die Szene. Vorgaben für Kamerafahrt und Material: [Filmischer Hero](recipes/cinematic-hero.md).

**Material verwandeln** und **Elemente zusammenführen** stehen für freigestellte PNG- und WebP-Motive zur Verfügung.

## Prüfen und Betrieb

| Funktion | Einstieg |
| --- | --- |
| Quelltext | `npm run check` (Format, ESLint, Typen, Tests, Build). |
| Gestaltung öffentlicher Seiten | `npm run review:visual -- http://localhost:3000`: Bildschirmfolgen, Kontaktbögen, Barrierefreiheit, Schriftgrößen, Überlauf, Platzhalter, Hauptaktion, Ladewerte. Braucht eine vorhandene Playwright-Installation. [Qualitätsmaßstab](../skills/website-starter/references/quality-bar.md) |
| Handy, Links und Bilder | `npm run review:mobile` (jeder Bildschirm auf iPhone und Android mit echter Bewegung) und `npm run review:links` (Linkziele, Sprungmarken, verdeckte und zu kleine Trefferflächen, doppelte Bilder), jeweils `-- http://localhost:3000`. |
| CMS-Ablauf | `npm run verify:local` und im Browser auf Computer und Handy `npm run verify:editor`, jeweils `-- http://localhost:3000`, nur gegen lokale Testdaten. |
| Vor dem Start | `npm run preflight`, im CMS **Heute → Vor dem Start**, dazu [Veröffentlichung](launch.md). |
| Hilfebilder der eigenen Website | `npm run help:capture` nach dem Build. [Bebilderte Anleitungen](help-guides.md) |
| Sicherung | `npm run backup:create` und `backup:restore`, verschlüsselt. [Wartung und Wiederherstellung](maintenance.md) |
| Starter-Update | [Starter-Version übernehmen](starter-update.md) |
| Schwachstellen | Wöchentlicher Workflow im eigenen Repository und der Bereich **Sicherheit** im CMS. |
| Beispielprojekte | `--example material-studio`, `night-programme`, `field-notes` oder `tax-office`. [Komposition und Beispiele](../skills/website-starter/references/frontend-directions.md) |

## Bauanleitungen

Ein Briefing kann diese Funktionen anfordern; sie sind nicht enthalten.

| Funktion | Anleitung |
| --- | --- |
| Podcast mit RSS, Archiv, redaktionellen Ergänzungen und Abgleich | [Podcast](recipes/podcast.md) |
| Bewertungen eines externen Anbieters | [Bewertungen](recipes/reviews.md) |
| Visitenkarten und Druckstudio mit PDF | [Druckstudio](recipes/print-studio.md); einfache Drucksachen kann schon das Design Studio |
| Kundenportal, CRM, Angebote, Rechnungen, Postausgang | [Portal und CRM](recipes/portal-crm.md) |

## Hinweise beim Aktualisieren

Für bestehende Websites, je Version nur, was beim Übernehmen zu tun oder zu prüfen ist. **Seit 1.46.0 braucht keine Version eine Migration, eine Schemaänderung oder eine neue Pflicht-Variable.** Neue Bereiche bleiben aus, bis sie jemand einschaltet. Wer Versionen überspringt, liest von der eigenen Version nach oben.

Bei jeder Version: `npm install`, danach `npm run check`. Eigene Änderungen an gemeinsamen Dateien meldet das [Update-Skript](starter-update.md) als Konflikt.

### 1.62.0

Der Shop kann Zahlungen direkt über PayPal annehmen und Bestellungen zur Abholung anbieten. Ohne Änderung an Produkten und Variablen bleiben Zahlungsanbieter und Versand wie bisher.

- **PayPal ohne Stripe:** `COMMERCE_PAYMENT_PROVIDER=paypal` mit eigenem Zugang für Test und Echtbetrieb. Variablen, Webhook und Testkauf: [Shop und Zahlungen](recipes/commerce.md#paypal-anbinden). Ohne den Schalter gilt Stripe.
- **Versand, Abholung oder beides:** je Produkt wählbar, Abholort und Hinweis unter **Shop → Versand und Steuern**. „Als abholbereit markieren“ schickt eine eigene Mail mit eigener Vorlage. Produkte ohne Angabe werden verschickt.
- **Nach dem Update sichtbar:** Am Preis stehen Umsatzsteuer und Versandkosten, der Bestellknopf heißt „Zahlungspflichtig bestellen“, und Shops für Verbraucher zeigen im Warenkorb die EU-Mitteilung zur gesetzlichen Gewährleistung. Bitte Steuerregeln und Liefergebiete prüfen, bevor das Update live geht.
- **Neue freiwillige Angaben:** Inhalt für den Grundpreis, Hersteller und Lieferzeit.
- **Fehlermeldungen:** Antwortet der Server nicht oder unerwartet, sagt der Shop in Worten, was los ist und dass nichts doppelt bestellt wird.
- **Eigene Shop-Ansichten:** Wer `commerce-storefront.tsx` oder `commerce-receipt.tsx` ersetzt hat, übernimmt Auswahl, Angaben und Knopftext selbst.

### 1.61.3

Eine Korrektur für ältere Browser, nichts einzurichten.

- **Ältere iPhones:** Bis iOS 18.3 (Safari vor 18.4), in Chrome vor 129 und in Firefox aus derselben Zeit hing alles Fixierte der Website am Seitenende statt am Bildschirmrand: Cookie-Hinweis, Kontaktleiste, Menüs, Bildansicht. Betroffen sind alle Websites aus dem Starter in allen acht Entwürfen. `src/components/site/fixed-parts.tsx` erkennt diese Browser und stellt die Seite dort auf Fensterabfragen um (`window-queries.ts`). Andere Browser laden davon nichts.
- **Eigene Stylesheets:** Container-Abfragen der Website brauchen den Namen und fragen nur nach der Breite: `@container ws-site (max-width: 700px)`. Regeln für `.ws-site` selbst gehören nicht hinein, sie wirken dort nie. `tests/stylesheets.test.ts` nennt die Stellen, die eine Website noch anpassen muss.

### 1.61.2

Eine Korrektur, nichts einzurichten.

- **Mehrere Builds im selben Ordner:** `next build` übernahm die zwischengespeicherten Inhalte des vorigen Builds. Betroffen sind eigene Server, CI-Läufe mit behaltenem `.next/cache` und die lokale Abnahme: Wer dazwischen etwas veröffentlicht hatte, sah nach dem nächsten Build wieder den alten Stand. `scripts/fresh-content.mjs` leert diesen Ordner jetzt vor jedem `npm run build`; eigene Build-Befehle rufen deshalb `npm run build` auf und nicht `next build`. Auf Vercel ändert sich nichts, dort liegen die Inhalte im Data Cache der Plattform, den jede Veröffentlichung erneuert.

### 1.61.1

Feinschliff zu 1.61.0, nichts einzurichten. Wer von einer älteren Version kommt, liest den Abschnitt 1.61.0 mit.

- **Newsletter:** Steht ein Versand still, meldet das CMS das auch nach dem Neuladen; „Jetzt weitersenden“ setzt ihn fort.
- **Design Studio:** Herunterladen, Video und Bildwahl stehen im gemeinsamen Ausgabeblatt; Seltenes liegt unter „Genauer einstellen“. Eigene Änderungen an `flyers/export-dialog.tsx`, `flyers/image-picker.tsx` und `flyers/video/` von Hand abgleichen.
- **Speisekarte:** „Erster Eintrag“ reagiert auch direkt nach dem Tippen.
- **Tastatur und Windows-Kontrast:** Der Fokusring ist überall sichtbar, nach einem Ansichtswechsel steht der Fokus im neuen Inhalt. Aktueller Bereich, Gerätewahl und Hauptknöpfe bleiben im hohen Kontrast erkennbar.
- **Auf der Website sichtbar:** Entwurf 3 zeigt im Ablauf nur dort einen Pfeil, wo ein Ziel hinterlegt ist.

### 1.61.0

**Für die Menschen im CMS.** Die Verwaltung ist neu aufgebaut: Heute, Website, Editor, Design und alle Bereiche. Inhalte und Entwurf bleiben. Kurz ansagen, wo jetzt was liegt:

| Bisher | Jetzt |
| --- | --- |
| Übersicht | Heute |
| Startcheck, Zu erledigen | Heute → Vor dem Start, „Als Nächstes“ |
| Betriebscheck | Heute → Technik |
| Seiten bearbeiten | Website |
| Webanalyse | Besuche |
| Einführung | Rundgang (Menü unter dem Namen der Website) |
| Schnellsuche, schwebender KI-Knopf | „Was möchten Sie ändern?“ (Strg/⌘ K) |
| Module unter Einstellungen → Allgemein | Einstellungen → Funktionen |
| Newsletter → Empfänger & Gruppen | Newsletter → Leser |
| Vorlagen → Dokumente, E-Mails, Absender | Vorlagen, ein Blatt je Vorlage |

**Wer darf was.** „Design“ gehört nicht mehr zur Rolle Redaktion; Farben, Schriften, Logo und Entwurf ändert nur der Inhaber. Neue Seiten der Redaktion kommen ohne Menüeintrag. Die Adresse einer Seite oder die Sprungmarke eines Abschnitts, auf die Menü oder Fußbereich zeigen, ist für die Redaktion gesperrt. Vor dem Update mit allen absprechen, die mit einem Redaktionszugang arbeiten.

**Auf der Website sichtbar.** Der Entwurf bleibt, wie er ist; „Schaufenster“, „Verzeichnis“ und „Ausgabe“ gelten erst nach einer Auswahl unter Design. Ohne Zutun ändern sich die Fehlerseiten, die Einwilligungskarte am Handy (sie weicht nach oben aus, wenn sie sonst Überschrift oder Hauptaktion verdeckt) und Knöpfe, deren Farbpaar bisher schlecht lesbar war (`buttonPairs` in `src/lib/theme.ts`). Angemeldete sehen auf der Live-Seite den Knopf „Bearbeiten“.

**Prüfen**

- **Pakete:** keine neuen, 32 aktualisiert, darunter Next.js 16.5.3 (bisher 16.4.6).
- **Datenschutzerklärung ergänzen:** Das Kontaktformular speichert jetzt den Pfad der Seite, von der eine Nachricht kam, ohne Suchparameter (`sentFrom` in `src/app/api/contact/route.ts`). Er steht im Postfach neben der Nachricht und wird mit ihr gelöscht. Den Abschnitt zum Kontaktformular um diese Angabe erweitern.
- **Zurück auf 1.60:** Ein Entwurf mit freiem Bildausschnitt (`"40% 25%"`), mit Design 6, 7 oder 8 oder mit einer Sportart im Coach Studio lässt sich dort nicht mehr speichern. Freigestellte Motive (`cutout`), die Ecken (`theme.corners`) und die Farben zu Design 6 bis 8 fallen beim Speichern ohne Meldung weg. Vor dem Update eine Sicherung anlegen ([Wartung](maintenance.md)), sonst vor dem Rückweg diese Angaben im CMS zurücknehmen.
- **Vereinsverwaltung:** „Auf der Website zeigen“ bleibt bei einem neuen Spiel aus, solange die Mannschaft dort kein Spiel zeigt. Neu: Hat sie schon ein öffentliches Spiel, steht der Schalter bei jedem weiteren gleich an; bisher war er immer aus. Eingetragene Spiele behalten ihre Einstellung. Den Vereinen vor der nächsten Eintragung sagen, vor allem bei Kinder- und Jugendmannschaften.
- **Bilder fremder Blob-Stores:** Die Bildoptimierung nimmt nur noch den eigenen Store an (`src/lib/blob-host.ts`). Bilder aus einem früheren Store neu hochladen.
- **Eigene Admin-Stile:** Rund 480 der 650 globalen CMS-Klassen sind entfallen: alle `.cm-*`, `.cms-inquiry-*`, `.cms-footer-*`, `.cms-status-*`, `.cms-preview-*` und `.cms-upload-*`, die meisten `.cms-settings-*` und `.cms-blog-*`, dazu `.cms-tabs` und `.cms-muted`. Eigene CMS-Bereiche danach durchsuchen und im Browser ansehen. Der Rahmen hat neue Klassen, siehe unten. Feste Farben auf Tokens umstellen ([CMS-Gestaltung](cms-design.md#für-abgeleitete-websites)).
- **Eigene Website-Stile:** Am Wurzelelement stehen neu `--ws-on-accent`, `--ws-night`, `--ws-night-type`, `--ws-button-night`, `--ws-type` und `--ws-heading-breadth`; `theme.corners` („square“ oder „round“) setzt `data-ws-corners`. Ein eigenes Stylesheet, das Schleier oder Knopffarben selbst festlegt, nutzt besser diese Werte.
- **Eigene Abschnitte:** Der Editor findet Stellen an `data-section-id`, `data-item-id`, `EditableText` und `EditableImage`. Eigene Werkzeuge in der Seite entfallen.
- **Eigene Motive:** `public/media/`, `src/data/content.json` und `src/data/media.json` bleiben beim Update unangetastet; einen Bildsatz in den eigenen Farben zeichnet danach `npm run motifs` ([Motivwerkstatt](motifs.md)).
- **Hilfebilder:** neu aufnehmen mit `npm run build && npm run help:capture && npm run build`.

**Weitere Neuerungen:** Newsletter-Test an die eigene Adresse; Stornorechnung und Rechnungskorrektur, Liefer- und Zahlungsdatum auf Rechnungen, Archiv für ältere Bestellungen; englische Seiten für Widerruf, Bestellergebnis, Projektfreigabe und Fehler; vollständigere Sicherungen einschließlich Studios, Teamzugängen ohne Passwort und Statistik; englisches CMS schon beim Anlegen (`--cms-language en`).

**Neue Websites:** `--design 1` bis `8` oder der Name („Noir“) wählt beim Anlegen den Entwurf, im Briefing `design`. Ohne Angabe gilt der Entwurf des Profils. `aesthetic` und das Creator-Profil haben ihre eigene Gestaltung und schließen `design` aus. Die Beispieltexte sprechen auf allen Seiten die Besucher an, jede Seite hat eine eigene Beschreibung für Suchmaschinen. Als Platzhalter markiert bleiben Anbieterangaben, Rechtstexte und die Beschreibung der Startseite; **Heute → Vor dem Start** fragt danach. Das Creator-Profil beginnt mit Start, Zusammenarbeit, Media Kit und Kontakt.

**Klassen im Rahmen des CMS**

| Bisher | Jetzt |
| --- | --- |
| `cms-sidebar*` | `cms-rail` |
| `cms-app-header*` | `cms-topbar`, `cms-command-line` |
| `cms-mobile-dock*` | `cms-dock` |
| `cms-loading*` | `cms-opening`, `cms-skeleton` |
| `cms-login-mark`, `cms-login-note`, `cms-second-factor-*` | `cms-login-site`, `cms-login-code` |
| `cms-embedded-*`, `cms-onboarding*`, `data-cms-fab` | entfallen |

Neu sind außerdem `cms-title`, `cms-state`, `cms-menu`, `cms-kbd`, `cms-ring`, `cms-family`, `cms-layer-backdrop`, `cms-announcements` und `cms-button--live`, `--small`, `--large`.

**Entfallene Dateien.** Eigene Importe darauf ersetzen:

- `src/components/admin/`: `business-pdf-preview.tsx`, `canvas-editor-tools.tsx`, `canvas-format-controls.*`, `cms-assistant.tsx`, `cms-assistant-loader.tsx`, `commerce-module-settings.tsx`, `consent-settings.css`, `dashboard-clarity.module.css`, `dashboard-disclosure.tsx`, `editor-feedback.*`, `footer-editor.tsx`, `localized-navigation-editor.tsx`, `preview-frame.tsx`, `private-canvas-tools.*`, `reservation-tabs.module.css`, `settings-area-nav.*`, `flyers/format-picker.tsx`, `flyers/gallery.module.css`, `flyers/home.module.css`, `presentations/menu-keys.ts`
- `src/components/`: `club/admin/club-admin-views.tsx`, `coach/coach-focus.ts`
- `src/lib/`: `assistant/section-search.ts`, `launcher-tuck.ts`, `workspace/agents-panel.ts`, `workspace/analytics-panel.ts`, `workspace/newsletter-panel.ts`, `workspace/{agents,analytics,modules,newsletter}.css`
- `src/styles/`: `business-studio.css`, `commerce-admin.css`, `planner-board.css`, `post-planner.css`, `security-center.css`, `social-studio.css`, `social-workflow.css`, `studio-workflow.css`

### 1.60.0

- Aus dem Flyer Studio wird das Design Studio; Kennung `flyer-studio`, Schalter und gespeicherte Flyer bleiben.
- Videos und Musik brauchen einen privaten Blob-Store: `PRIVATE_DESIGN_BLOB_READ_WRITE_TOKEN`, ersatzweise `PRIVATE_SOCIAL_BLOB_READ_WRITE_TOKEN`.
- Neue Collections `flyer-templates` und `flyer-media`.

### 1.59

- **1.59.2:** Eigene Anpassungen an Tests, die Startinhalte lasen, können entfallen (`--take starter tests/<datei>`). Die Skript-Richtlinie des CMS erlaubt Worker aus `blob:`.
- **1.59.1:** `/admin` und `/members` senden eine Skript-Richtlinie mit Nonce. Fremdskripte dort brauchen das `nonce`-Attribut, Client-Einstiege mit zod importieren zuerst `@/lib/zod-csp`. Eine eigene `proxy.ts` oder `middleware.ts` mit `src/proxy.ts` zusammenführen und den Matcher auf die beiden Bereiche begrenzt lassen.
- **1.59.0:** Der Quelltext ist mit Prettier formatiert. Das Update-Skript gleicht das aus, eigene Dateien danach mit `npm run format` formatieren. Stylesheets, die `.ws-blog-feed h3` ansprechen, wechseln auf `.ws-blog-title`.

### 1.58

- **1.58.8:** Code, der `CreatorPublicSiteView` direkt rendert, übergibt `View={SiteView}` oder verwendet `PublicSiteClient`.
- **1.58.7:** Eigene Editoren importieren `@/components/site/editing`, sonst erscheinen Felder verzögert. Wer eine Schriftdatei in `public/cms-fonts` austauscht, ändert `CMS_FONT_VERSION` und die `?v=`-Angaben mit (`tests/public-loading.test.ts`).
- **1.58.6:** Fotos bekommen ein `srcset` über die Bildoptimierung von Next.js. Sie zählt auf Vercel je Bild, Breite und Format; `WS_RESPONSIVE_IMAGES=0` schaltet sie ab, nötig bei eigenem Bild-Loader oder geänderten `images.deviceSizes`.

### 1.57

- `npm install` ist nötig. Neue Collections `mcp-oauth-clients`, `mcp-oauth-codes`, `mcp-oauth-grants`.
- Die Website-Adresse in den Einstellungen ist der OAuth-Aussteller und muss die öffentliche https-Domain sein. Vorhandene Schlüssel funktionieren weiter.

### 1.56

- Neue Collections `presentations`, `presentation-revs`, `presentation-versions`, `presentation-presence`, `presentation-comments`, `presentation-thumbnails`, `presentation-assets`, ohne privaten Blob-Store dazu `presentation-asset-data` und `presentation-asset-usage`. Optional `PRIVATE_PRESENTATION_BLOB_READ_WRITE_TOKEN`.
- Eine eigene `next.config.ts` übernimmt die Ausnahme der Studio-Route von der globalen CSP und `outputFileTracingIncludes`.

### 1.53 bis 1.55

- **1.55:** Im CMS gepflegte Formulartexte gelten jetzt auch in Magazin, Fotobühne, Noir und Navy.
- **1.54:** Eigene Abschnitte, die Inhalte aus Einstellungen oder anderen Abschnitten zeigen, markieren sie mit `derivedFrom()`.
- **1.53:** Die Sitemap ist leer, bis `NEXT_PUBLIC_DESIGN_REVIEW=false` gesetzt ist. Seiten ohne eigenen SEO-Titel, deren „Seitenname | Website-Name“ zu breit ist, tragen nur den Seitennamen.

### 1.46 bis 1.52

- **1.52:** Eigene Texte fürs Teilen (`seo.share`) und Standard-Vorschaubild (`config.seo.shareImage`) sind freiwillig.
- **1.51:** Neue Collection `flyers`.
- **1.50:** Lokale Daten lassen sich mit `WS_LOCAL_DATA_DIR` auf einen anderen Ordner lenken.
- **1.48:** Öffentliche Seiten sind statisch. Eigener Code in Root-Layout und öffentlichen Seiten liest weder `headers()` noch `cookies()` (`tests/static-public-pages.test.ts`).
- **1.47.7:** Stile laden je Entwurf und Abschnitt (`tests/public-bundle-boundaries.test.ts`). Dateien mit `-vN` oder `?v=` im Namen werden ein Jahr unveränderlich gecacht, bei Änderungen also neu benennen.
- **1.47.4:** Öffentliche Aufrufe wecken die Datenbank nicht. Eigene öffentliche Daten über getaggte Caches lesen (`tests/database-sleep.test.ts`).
- **1.46.2:** Telefon-Links in eigenen Entwürfen an `site.phone &&` binden, `ContactForm` bekommt `askPhone` (`tests/optional-phone.test.ts`).
- **1.46.0:** Bilder ohne Blob-Store liegen lokal unter `/api/media/local/…`; auf Vercel antwortet die Adresse mit 404.
