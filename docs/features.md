# Funktionskatalog

„Enthalten“ bedeutet: Der Starter besitzt ausführbaren Code. „Bauanleitung“ bedeutet: Codex muss die Funktion bei einem entsprechenden Auftrag noch implementieren, einrichten und prüfen.

| Funktion | Stand | Konfiguration / Einstieg |
| --- | --- | --- |
| Zentrale Speisen- und Getränkekarte | Enthalten, optional | Kategorien, Einträge und Portionspreise zentral oder aus der Vorschau pflegen. Drei Kartenlayouts in der Abschnittsbibliothek. [Anleitung](hospitality.md) |
| Tischreservierungen | Enthalten, optional | Tische, Kapazitäten, Buchungsfenster und Schließtage, manuelle Zusagen und Absagen, drei Widget-Layouts. [Anleitung](hospitality.md) |
| Visuelles CMS, Seiten und Abschnittsbibliothek | Enthalten | `/admin`, `src/components/admin/`. Seit 1.47.0 im Liquid-Glass-Look mit Akzent aus der Markenfarbe. [CMS-Gestaltung](cms-design.md) |
| Design-Bereich: Markenfarbe, Farbvorschläge, Schriften, Stil, Logo | Enthalten seit 1.47.0 | CMS → Design. Live-Vorschau, Kontrastprüfung, Veröffentlichung über die gewohnte Prüfung. [CMS-Gestaltung](cms-design.md) |
| Karten, FAQ und andere Listen pflegen | Enthalten | Im Abschnitt hinzufügen, duplizieren, suchen, sortieren oder mehrere Titel einfügen. Das Raster passt sich der Anzahl an. |
| Interne Links bei Adressänderungen | Enthalten | Wird eine Seitenadresse oder Sprungmarke im Entwurf geändert, folgen passende interne Links. |
| Einstellungen suchen | Enthalten | Im Einstellungsbereich nach Begriffen wie SMTP, Schriften oder Consent suchen. |
| Speichern, Vergleich mit der Live-Fassung, Veröffentlichen, Konflikte, Versionen, Undo/Redo | Enthalten | CMS und `src/lib/db.ts`. Seit 1.46.0 mit Neuanmeldung ohne Datenverlust, Tab-Abgleich, lokaler Sicherungskopie und Vorschau aus der Veröffentlichungsprüfung. |
| Gemeinsame öffentliche Schriftskala | Enthalten seit 1.45.0 | Tokens `--ws-text-xs` bis `--ws-heading-xl` auf `.ws-site`; das Basislayout nutzt sie für Fließtext, Einstieg, Bildunterschriften, Fußbereich und Formularhilfen. [Öffentliche Typografie](../DESIGN.md) |
| Farben, Typografie, Navigation, Footer, fünf Ausgangslayouts | Enthalten | CMS, profilspezifischer Einstieg bei neuen Projekten und [Designstandard](../skills/website-starter/references/design-and-content.md) für die individuelle Gestaltung |
| Vollständige Startseiten je Profil | Enthalten seit 1.45.0 | `services`, `portfolio`, `consulting` und `editorial` starten mit sieben bis acht bearbeitbaren Abschnitten: Angebot, Beleg (als Beispiel gekennzeichnet), Ablauf, Ansprechperson, FAQ zu Preislogik, Dauer und Ablauf sowie Abschlussaufruf; `editorial` mit drei Beispielbeiträgen. Jedes Profil hat einen eigenen Rhythmus. |
| Ausführbare Frontend-Beispiele | Eigenständige Beispielprojekte für Objektstudio, Musikprogramm und Feldjournal | `--example` im neutralen Generator. [Komposition und Beispiele](../skills/website-starter/references/frontend-directions.md) |
| Visuelle Abnahme und Qualitätsmaßstab | Enthalten; nutzt eine vorhandene Playwright-Installation | `npm run review:visual -- http://localhost:3000`: Bildschirmfolgen, Kontaktbögen, axe, Schriftgrößen, Schrift-Fallbacks und nicht geladene Schriftfamilien, Überlauf, Platzhalter, Hauptaktion, Ladewerte. [Qualitätsmaßstab](../skills/website-starter/references/quality-bar.md) |
| Liquid Glass · iOS mit räumlicher Tiefe | Enthalten, ausdrückliche Gestaltungsoption für die vier Standardprofile | CMS Gestaltung oder `--aesthetic liquid-glass`; [Anleitung](recipes/liquid-glass.md). Schwebende Glaskapsel als Navigation, geschichtete Glasflächen, Lichtfeld; deckend bei „Transparenz reduzieren“. Bisherige Vorgaben bleiben erhalten. |
| Medienbibliothek, Alt-Text, Fokus, Rasterbild-Upload | Enthalten; live mit eigenem Blob-Store, lokal ohne Blob-Store in `.data/media` | CMS Medien. Zeigt, wo ein Bild verwendet wird, und fragt nach dem Hochladen die Bildbeschreibung ab. |
| Galerien, Lightbox, Team, Leistungen, FAQ, Abläufe, Downloads | Enthalten | Abschnittsbibliothek; Downloads verlinken eigene Dateien |
| Blog, Beitragsstatus und drei Teaser-Layouts | Enthalten, standardmäßig aus | Beiträge, Abschnittsbibliothek und Seitenvorlagen |
| Seitenvorlagen für Blogübersicht, Beitragsdetail, Produktdetail, Kategorie und Suche | Enthalten | CMS Seitenvorlagen. Shop-Vorlagen erscheinen nach Einrichtung des Shops. |
| Ankündigung mit Zeitraum und Link | Enthalten | Abschnittsbibliothek |
| Animierter Hero mit 3D-Szene | Enthalten, einzeln hinzufügbar | Abschnittsbibliothek → Cinematic |
| Anfrageformular, Postfach, Notizen, Status, CSV | Enthalten | `/api/contact`, CMS Anfragen |
| SMTP-Benachrichtigungen | Enthalten, standardmäßig aus | Eigene SMTP-Verbindung im CMS |
| Karten, Videos und Einwilligungen | Enthalten | Externe Medien erst nach Zustimmung |
| GA4 / Matomo | Enthalten, ohne vorkonfigurierte IDs | CMS; Einwilligung und tatsächliche Einrichtung nötig |
| SEO, Sitemap, Robots, Open Graph, JSON-LD, `llms.txt` | Enthalten | Seiten-/Site-Einstellungen; Open Graph nutzt die Suchtexte oder optional eigene Teilen-Texte (`seo.share`), Seiten ohne eigenes Bild das Standard-Vorschaubild (`config.seo.shareImage`); JSON-LD passend zum Betrieb erweitern |
| Suchergebnis-Titel und Meta-Beschreibungen prüfen | Enthalten | Übersicht → Startcheck. Hinweise zu fehlenden und wiederholten Angaben. |
| Inhaber-Zugang und persönliche Teamzugänge | Enthalten | Team & Zugänge. Redaktion bearbeitet Entwürfe, das Shop-Team wickelt Bestellungen ab. |
| Betriebscheck mit letzten gespeicherten Bestätigungen | Enthalten | Übersicht. E-Mail-Test, Zahlungsstand und Zustand aktiver Social-Kanäle. |
| Kontrollierte Starter-Updates und verschlüsselte Sicherung | Enthalten | [Wartung und Wiederherstellung](maintenance.md) |
| Newsletter mit Design-Editor, Empfängergruppen, Double-Opt-in, Abmeldelink und Versandstatus | Enthalten, optional und standardmäßig aus | [Newsletter einrichten](newsletter.md) |
| Social-Studio für Beiträge, Bildfolgen und kurze Reels | Enthalten, optional und standardmäßig aus; unabhängig vom Profil | [Social-Studio](social-studio.md), CMS Einstellungen → Allgemein. Formatkopie, Mediensuche und Austausch im Rahmen. |
| Post-Planer und native Kanal-Connectoren | Optional enthalten, standardmäßig aus; benötigt Social-Studio, eigene Kanal-/App-Einrichtung und Queue | [Post-Planer](social-publishing.md), [Connectoren](social-connectors.md); Planung funktioniert auch unkonfiguriert |
| KI verbinden (MCP): Claude, ChatGPT, Gemini, Copilot und eigene Agenten | Enthalten, standardmäßig aus; OAuth seit dem Abschnitt [KI verbinden per OAuth](#ki-verbinden-per-oauth) | KI & Agenten (`/admin/agents`): Schalter, Anbieter-Anleitungen, verbundene KIs, API-Schlüssel und OAuth-Apps. [KI verbinden](mcp-agent-access.md) |
| CMS-Assistent für gespeicherte Daten und bestätigte Aktionen, Texte, Seitenaufbau und Social-Entwürfe | Arbeitsbereich im Admin enthalten. Modellgestützte Vorschläge mit eigenem Anbieter. | [CMS-Assistent](ai-assistant.md); eigene bearbeitbare Nutzen-Section, öffentliche Beispiele ausschließlich lokal simuliert |
| Angebots- und Terminvorschläge mit persönlichem Freigabelink | Optional enthalten | Einstellungen → Projektfreigaben. Entscheidung erscheint in der Anfrage. Kalender, Kundenportal und Rechnungsprozess sind eigene Erweiterungen. |
| Podcast-RSS, Archiv, redaktionelle Overrides, Sync | Bauanleitung aus Amélie | [Podcast](recipes/podcast.md) |
| Bewertungen von externem Anbieter | Bauanleitung | [Bewertungen](recipes/reviews.md) |
| Visitenkarten / Druckstudio mit PDF-Ausgabe | Bauanleitung aus Amélie | [Druckstudio](recipes/print-studio.md) |
| Einzeltermine und Erstgespräche | Enthalten, optional | CMS Termine. Freie Zeitfenster, Buchung, Umbuchung, Absage, E-Mail und optionaler Push. [Anleitung](recipes/consultations.md) |
| Kundenportal, CRM, Angebote, Rechnungen, Outbox | Bauanleitung; Kantiq vor Wiederverwendung erneut prüfen | [Portal und CRM](recipes/portal-crm.md) |
| Creator-Profil, optionale Creator-Abschnitte, isoliertes echtes Demo-CMS | Enthalten, nur ausdruecklich aktiviert | [Creator-Module](creator-modules.md) |
| Creator Media Kit mit Kooperationsanfragen | Enthalten im Creator-Profil | Seite „Media Kit“ oder Startlayout im Editor. Kennzahlen und Zeitraum redaktionell pflegen. |
| Shop mit Stripe Checkout, optionalem PayPal über Stripe, privaten Downloads und Bestellungen | Optionaler Kern enthalten. Händlerkonto, Webhook und Testkauf pro Projekt prüfen. | Shop und [Einrichtung](recipes/commerce.md) |
| Shop-Vorschauen und Partnerlinks | Enthalten | Shop sofort ein- oder ausblenden. Kasse, Status, PDF und E-Mails mit Beispielprodukten prüfen. Partnerlinks im Editor kennzeichnen. |
| Elektronischer Widerruf mit Bestätigung per E-Mail | Optional im Shop. Das Formular legt eine Nachricht im Anfragepostfach ab. | Einstellungen → Shop. Testwiderruf vor dem Start durchführen. |
| Offizielle Social-Quellen | Adaptervertrag vorhanden; Anbieteradapter je Kunde gesondert implementieren | [Creator-Module](creator-modules.md) |
| Deutsch und Englisch für Website und CMS | Enthalten. Beide Standardsprachen sind separat im CMS einstellbar | [Mehrsprachigkeit](recipes/multilingual.md) |
| Coach Studio für Rugby-Taktiken | Enthalten als eigenständiges Opt-in | [Coach Studio](coach-studio.md) |
| Vereinsverwaltung und privater Mitgliederbereich | Enthalten als eigenes Opt-in, unabhängig vom Coach Studio | [Club management](club-management.md): Rollen, Einladungen, Teams, Detailseiten, Termine, Ergebnisse, News, Nachrichten, Darstellung, App und Push |
| Interaktive 3D-Scroll-Story | Ausdrückliches Opt-in in jedem Profil | [3D-Scroll-Story](recipes/3d-scroll-story.md) mit kontinuierlicher GLB-Animation, Kapitelgestaltung und Browser-Abnahme |
| CMS als installierbare App, geführte Tour und Favicon/Appsymbole | Im Kern enthalten, Push je Gerät freiwillig. Die Tour zeigt fünf Kernaufgaben; optionale Bereiche erklärt die Hilfe. | [App & notifications](workspace-apps.md) |

Ein Briefing kann jede dieser Funktionen anfordern. Der Skill verwendet den vorhandenen Kern und ergänzt nur die konkret benötigten Erweiterungen. Keine leeren Menüpunkte oder scheinbar aktiven Funktionsschalter anlegen.

Die gemeinsame Verwaltung und der visuelle Wochenplaner sind in [Admin-Arbeitsbereich](admin-workspace.md) beschrieben. Die Einrichtungshilfe ist bei Bedarf erreichbar; bestehende Modul- und Veröffentlichungsgrenzen bleiben erhalten.

Für Upgrades und neue Websites die [gemeinsamen Modulabläufe](../skills/website-starter/references/admin-modules.md) als Abnahmematrix nutzen.

### Admin-Usability · 1.12.2

Gemeinsamer Schutz vor dem Verwerfen lokaler Dialogeingaben, mobile Studio-Werkzeuge ohne überlagernde globale Navigation und Zahlenbearbeitung mit erlaubten Zwischenständen. Details und Prüfgrenzen stehen in [Admin-Arbeitsbereich](admin-workspace.md). Kunden-/Finanzabläufe bleiben eine gesonderte Umsetzung nach [Portal-/CRM-Rezept](recipes/portal-crm.md), kein automatisch aktiviertes Starter-Modul.

## Visuelle Abschnitte

Unter **Abschnitt hinzufügen** stehen diese visuellen Bausteine für alle Profile bereit.

- **Bildbühne** mit großer Überschrift, einem eigenen Motiv und bis zu zwei Aktionen. Unter **Gestaltung** stehen Panorama, Porträtfokus und eine Anordnung nebeneinander zur Wahl.
- **Fotogeschichte** mit einem Motiv, das auf breiten Bildschirmen stehen bleibt und beim nächsten Kapitel sanft wechselt. Auf schmalen Bildschirmen und bei reduzierter Bewegung stehen die Kapitel mit ihrem jeweiligen Bild untereinander.
- **Szenenwechsel beim Scrollen** mit großflächigen Bildern und Texten. Beim Scrollen schieben sich die Szenen seitlich aus der Bühne. Auf kleinen Bildschirmen und bei reduzierter Bewegung sind die Szenen direkt untereinander lesbar.
- **Animierter Ablauf** für eine Beispielanfrage, Freigabe oder Übergabe. Besucher können zu einem Schritt springen, den Ablauf pausieren und weiterschalten. Die automatische Wiedergabe läuft im sichtbaren Bereich bei aktivierter Bewegung.
- **Projektgalerie** mit einem großen Motiv, Beschreibung und optionalem Link je Eintrag. Mit den Pfeilen lässt sich auch auf dem Smartphone zwischen Einträgen wechseln.
- **Filterbare Projektübersicht** mit einem großen Auftaktprojekt und einer Übersicht der weiteren Arbeiten. Projekte derselben Kategorie erscheinen unter einem Filter.
- **Themenverzeichnis** mit übersichtlichen Zeilen für Titel, Erklärung, kleines Bild und Link. Es eignet sich für Leistungen, Themen und redaktionelle Empfehlungen.

Die Startseiten der vier Standardprofile setzen diese Bausteine zu einer vollständigen Seite zusammen; Personen, Projekte, Kennzahlen und Beiträge sind bis zum Austausch als Beispiel gekennzeichnet. Die Kennzeichnung „Beispielmotiv“ liegt als kleines Etikett auf dem Bild. Das Profil `services` verwendet auf der Leistungsseite die klickbare **Leistungen**-Übersicht. Beim Wechsel passt sich das Bild zusammen mit der Beschreibung an. `consulting` startet mit einem Szenenwechsel und zeigt einen animierten Ablauf unter `/ablauf`. `portfolio` zeigt auf der Projektseite die filterbare Übersicht.

Im Seiteneditor sind Kapitel und Galerieeinträge direkt zugänglich. Unter **Gestaltung** lassen sich Farben, Abstände, Bildseite und Bewegung einstellen. Ersetzen Sie die lokalen, generierten Beispielmotive und Texte vor dem öffentlichen Start.

Sanfte Einstiege sind Bestandteil der Ausgangsgestaltung. Ausgewählte Texte und Karten erscheinen einmal beim Eintritt in den Sichtbereich. Bedienbare Karten und Buttons geben Feedback für Zeiger und Tastatur. Die Einstellung „Sanft einblenden“ liegt im Abschnitt; „Keine Animation“ und die Systemeinstellung für reduzierte Bewegung deaktivieren sie. Scroll-Szenen behalten eigene Bewegungsabläufe.

## Animierter Hero

Wählen Sie **Abschnitt hinzufügen → Cinematic → Animierter Hero**. Die mitgelieferte 3D-Szene zeigt den Aufbau eines Sideboards aus Nussbaum. Über **Animation startet** wählen Sie die automatische Schleife oder die Kamerafahrt beim Scrollen. **Animation testen** zeigt die Bewegung schon im Entwurf. Überschrift, Text, Links und Standbild bleiben bearbeitbar.

Für eine eigene Szene legt das Projektteam eine GLB-Datei unter `public/assets/motion-story/models/` ab. Sie enthält Geometrie, Texturen und mindestens einen Animationsclip. Der Hero spielt den ersten Clip und übernimmt eine eingebettete Perspektivkamera, falls vorhanden. Hinterlegen Sie den öffentlichen Modellpfad und das Standbild im Editor. Das Standbild erscheint auch bei reduzierter Bewegung oder wenn der Browser WebGL nicht bereitstellt. Die Render-Schleife pausiert außerhalb des Sichtbereichs.

Die Modi **Material verwandeln** und **Elemente zusammenführen** stehen weiterhin für freigestellte PNG- und WebP-Motive zur Verfügung. Vorhandene Abschnitte behalten ihre gewählte Darstellung.

## Vorlagen und Sortiment (1.13.0)

[Dokument-Studio, E-Mail-Vorlagen und Sortiment](business-studio.md): echte PDF-Vorschau, Logo und Layout, bearbeitbare automatische Mails, Produktgruppen, Dienstleistungen, feste Steuerregeln und Liefergebiete. Shop-Rechnungen und private Originale sind ausdrücklich konfigurierbar.

## Mehrkanal-Versand · 1.14.0

Der native Versand ist für Instagram, Facebook-Seiten, Threads, LinkedIn, Pinterest, YouTube und Bluesky enthalten. Alle verwenden die vorhandene dauerhafte Queue, ausdrückliche Inhaltsfreigabe und ein eigens autorisiertes Ziel. TikTok verwendet eine terminierte Inbox-Übergabe über eine beim Anbieter verifizierte HTTPS-Domain; der letzte Veröffentlichungsschritt erfolgt in TikTok. Einrichtung unter **Post-Planer → Kanäle verbinden**. [Prüfbericht und Funktionsmatrix](social-connectors-verification-2026-11-04.md). Ohne eigene Anbieterfreigaben, Konto und Queue wird nichts automatisch gesendet.

Die **Webanalyse** bündelt Besucher, Besuche, Aufrufe, aktive Zeit, Zielseiten und erfasste Geschäftsergebnisse. Zeiträume lassen sich vergleichen und nach Seite, Gerät, Land, Herkunft und Kampagne eingrenzen. Die geschützte Live-Ansicht nutzt die vorhandenen Statistik-Signale der letzten fünf Minuten. Der Consent-Bereich und der dynamische Datenschutzhinweis erläutern diese Auswertung. Bei neuen Starter-Installationen ist die Webanalyse eingeschaltet und misst erst nach ausdrücklicher Statistik-Einwilligung. Unter **Webanalyse → Einrichten** lässt sie sich ausschalten. Gespeicherte Aus-Einstellungen bestehender Projekte bleiben erhalten.

## CMS-Bedienung · 1.46.0

Dieses Update macht die tägliche Arbeit im CMS verlässlicher und übersichtlicher. Inhalte, Datenbankschema und öffentliche Gestaltung bleiben unverändert; es ist keine Migration nötig.

- **Übersicht mit nächstem Schritt.** Die Karte „Website-Stand“ nennt, wie viele gespeicherte Änderungen auf die Veröffentlichung warten und welche Seiten betroffen sind, und öffnet direkt „Prüfen und veröffentlichen“. Darunter sammelt „Zu erledigen“ Bilder ohne Bildbeschreibung, Hinweise des Startchecks und einen fehlenden E-Mail-Versand – jeweils mit Sprung an die richtige Stelle.
- **Veröffentlichung prüfen.** Die Prüfung zeigt fehlende Pflichtangaben vor dem Veröffentlichen, zählt die Änderungen und öffnet den Entwurf als Desktop-, Tablet- oder Smartphone-Vorschau oder eine bestimmte Seite im Editor.
- **Sicher speichern.** Der Speicherstatus zeigt „Ungespeicherte Änderungen“, „Entwurf gespeichert um …“ oder „Nicht gespeichert“. Fehlgeschlagenes Speichern oder Veröffentlichen bietet „Erneut versuchen“, die Eingaben bleiben erhalten.
- **Abgelaufene Sitzung.** Statt zur Anmeldeseite zu wechseln, öffnet sich eine Anmeldung im Fenster. Danach wird das Speichern fortgesetzt; die Änderungen lassen sich vorher auch als Datei sichern.
- **Zwei Tabs oder zwei Personen.** Beim Zurückkehren in einen Tab prüft das CMS einmal die gespeicherte Fassung. Ein Tab ohne eigene Änderungen zeigt dann den neuen Stand, ein Tab mit eigenen Änderungen wird sofort gewarnt. Überschreiben ohne Rückfrage ist weiterhin ausgeschlossen.
- **Lokale Sicherungskopie.** Ungespeicherte Änderungen liegen zusätzlich im Browser. Nach einem Absturz oder versehentlichen Neuladen bietet das CMS sie zum Wiederherstellen an, solange der gespeicherte Entwurf unverändert ist; sonst nur als Datei.
- **Medien.** Format und Größe werden vor dem Hochladen geprüft, mehrere Dateien zeigen „Bild 2 von 5 …“. Nach dem Hochladen öffnet sich die Bildbeschreibung. Der Dialog nennt, wo ein Bild verwendet wird, und sperrt das Löschen verwendeter Bilder. Der Filter „Ohne Bildbeschreibung“ findet fehlende Alt-Texte. Lokal ohne Blob-Store speichert das CMS Bilder in `.data/media`, damit die Mediathek auch in der Testumgebung vollständig funktioniert; der Startcheck meldet solche Bilder vor dem Livegang.
- **Anfragen.** „Per E-Mail antworten“ und „Als erledigt markieren“ direkt in der Anfrage; ein leeres Postfach erklärt, wie Nachrichten ankommen.
- **Suche (Strg/⌘ K).** Findet neben Bereichen auch Seiten und Einstellungen, etwa „SMTP“, „Passwort“ oder „Impressum“.
- **Smartphone und Barrierefreiheit.** Keine Verwaltungsschrift unter 12 px, größere Bedienziele, Einstellungsbereiche als umbrechende Auswahl, mehr Platz für die Vorschau, Hinweise und Speichern-Leisten über der unteren Navigation, kompakter KI-Assistent. Der Sprachschalter erfüllt die Namensregel für Screenreader.
- **Neue Projekte** starten mit einem deutschen CMS. Bestehende Projekte behalten ihre gespeicherte Spracheinstellung.

Beim Übernehmen mit `npm run upgrade:site` sind keine Datenänderungen nötig. Projekte mit eigenen Anpassungen an `admin-app.tsx`, `media-manager.tsx`, `dashboard-help.tsx` oder `cms-saas.css` prüfen die zusammengeführten Stellen. Eigene Admin-Stylesheets mit Schriftgrößen unter 12 px sollten nachgezogen werden. Die neue Route `/api/media/local/…` liefert nur lokal ohne Blob-Store Bilder aus; auf Vercel antwortet sie mit 404.

## Korrekturen · 1.46.1

- **Fehler beim Veröffentlichen im Prüfdialog.** Schlägt „Jetzt veröffentlichen“ fehl, erscheint die Meldung jetzt direkt im Dialog „Veröffentlichung prüfen“ statt als Hinweis dahinter. Bei Verbindungs-, Server- oder Anmeldefehlern heißt der Hauptknopf „Erneut versuchen“, der gespeicherte Entwurf bleibt unverändert. Wurde der Entwurf inzwischen an anderer Stelle geändert, sperrt der Dialog das Veröffentlichen und bietet „Aktuellen Stand laden“ an.
- **Ausgeblendete Abschnitte gut lesbar.** Im Seitenaufbau wird bei ausgeblendeten Abschnitten nur noch das Abschnittssymbol abgeschwächt. Der Name behält den vollen Kontrast (mindestens 4,5:1), dazu kommen ein gestrichelter Rahmen und der Hinweis „Ausgeblendet“.

Keine Daten- oder Schemaänderung. Projekte mit eigenen Anpassungen an `admin-app.tsx` oder `publication-review.tsx` prüfen beim `npm run upgrade:site` die zusammengeführte Fehlerbehandlung von `confirmPublication`; `PublicationReview` nimmt weiterhin einen einfachen Fehlertext an.

## Korrekturen · 1.46.2

- **Kontakt nur per E-Mail möglich.** Bleibt das Feld „Telefon“ in den Einstellungen leer, verschwinden alle Telefon-Links der Website (Kopfzeile, Menü, Hero, Kontaktbereich, Standort, Fußzeile) in allen Layout-Varianten, statt einen leeren `tel:`-Link zu zeigen. Auch `llms.txt` und die strukturierten Daten nennen dann keine Telefonnummer.
- **Kein Rückruf-Feld ohne eigenes Telefon.** Das Kontaktformular fragt die optionale Telefonnummer für einen Rückruf nur noch ab, wenn die Website selbst eine Telefonnummer angibt. Das Feld „Anliegen“ nimmt dann die ganze Zeile ein.

Keine Daten- oder Schemaänderung. Projekte mit eigenen Layout-Varianten prüfen, dass Telefon-Links an `site.phone &&` gebunden sind; `tests/optional-phone.test.ts` prüft das für alle Dateien unter `src/components/site/variants` und dass jedes `ContactForm` der Website `askPhone` aus `site.phone` erhält.

## CMS im Liquid-Glass-Look · 1.47.0

Die Verwaltung ist neu gestaltet: Sie sehen Ihre echte Seite, tippen an, was sich ändern soll, und veröffentlichen mit einem Knopf. Inhalte, Datenbankschema und bestehende Website-Gestaltung bleiben unverändert; es ist keine Migration nötig.

- **Farbe aus Ihrer Marke.** Die Verwaltung übernimmt automatisch die Hauptfarbe Ihrer Website, in hellen und dunklen Varianten mit geprüftem Kontrast. Sehr helle, sehr dunkle oder graue Markenfarben ergeben ein ruhiges Blau.
- **Glas statt Kästen.** Leisten, Bereiche und Dialoge schweben als durchscheinende Flächen über der Seite. Bei „Transparenz reduzieren“ oder „Kontrast erhöhen“ werden sie deckend. Hell, Dunkel oder Automatisch unter **Einstellungen → App & Benachrichtigungen**.
- **Mehr Platz für die Seite.** „Seiten bearbeiten“ und „Design“ öffnen sich im Vollbild; das Menü liegt hinter „Menü“. Oben eine schwebende Leiste mit Seite, Handy/Tablet/Desktop, Speicherstand, Versionen, Rückgängig und „Veröffentlichen“.
- **Antippen, ändern, Fertig.** Ein Tipp auf einen Abschnitt öffnet rechts den Bereich „Bearbeiten“, auf dem Handy als Blatt von unten (größer ziehen, nach unten wischen schließt). „Fertig“ oder Esc schließt ihn. Selten gebrauchte Einstellungen liegen unter „Mehr Gestaltung“.
- **Abschnitt einfügen, wo er hin soll.** Ein „+“ an der Unterkante des gewählten Abschnitts öffnet die Abschnittsgalerie mit Suche und zuletzt verwendeten Bausteinen.
- **Ein Knopf zum Veröffentlichen.** Ungespeicherte Änderungen werden vorher gespeichert. Die Prüfung zeigt „Design geändert: Farben, Schrift“ mit Vorher/Nachher-Miniaturen und für jede Seite eine Miniatur mit den neuen oder geänderten Abschnitten.
- **Neuer Bereich „Design“.** Markenfarbe per Farbrad, Farbcode, Pipette oder aus Logo und Bild; vier Farbvorschläge mit Kontrastprüfung und automatischer Korrektur. Neun geprüfte Schriftkombinationen mit Ihrer echten Überschrift, Schriftgröße „Kompakt · Ausgewogen · Großzügig“. Stil-Kacheln für Design, Ecken, Schaltflächen, Abstände und Bilder. Logo mit Beschreibung, Favicon aus dem Logo. Alles mit Live-Vorschau und Rückgängig.
- **Einführung in 30 Sekunden.** Drei Schritte: antippen, ändern, veröffentlichen. Überspringen jederzeit möglich, wiederholen unter Hilfe.
- **Handy.** Tab-Leiste mit Übersicht, Website, Design, Medien und Mehr; im Editor liegt die Aktionsleiste im Daumenbereich, Bild-Knöpfe sind am gewählten Abschnitt sichtbar.

Beim Übernehmen mit `npm run upgrade:site` sind keine Datenänderungen nötig. Die neuen Felder in `config.theme` sind optional; ohne Auswahl bleibt jede Website wie bisher. Projekte mit eigenen Anpassungen an `admin-app.tsx`, `page-editor.tsx`, `canvas-editor-tools.tsx`, `publication-review.tsx`, `section-inspector-controls.tsx`, `guided-tour.tsx`, `site-view.tsx` oder `validation.ts` prüfen die zusammengeführten Stellen. Eigene Admin-Stylesheets mit festen Farben sollten Tokens wie `var(--cms-surface)` und `var(--cms-ink)` verwenden, damit der dunkle Modus lesbar bleibt. Details und Tokens: [CMS-Gestaltung](cms-design.md).

## Korrekturen · 1.47.1

- **Hilfe: Anleitungen und Tastenkürzel gut lesbar.** Die Anleitungen unter „Hilfe“ sind ruhige Karten mit Innenabstand, Titel in Schriftfarbe und einem Pfeil zum Aufklappen. „Gut zu wissen“ zeigt Tastenkürzel als Tasten neben ihrer Beschreibung. Vorher klebte der Titel am Kartenrand und war im dunklen Modus in Linkfarbe gesetzt.

Nur `src/styles/cms-glass.css`; keine Daten- oder Schemaänderung.

## Korrekturen · 1.47.2

- **KI-Assistent immer unten rechts.** Der Assistent ist ein runder Knopf, fest in der rechten unteren Bildschirmecke (Desktop 24 px Abstand, Handy über der Tab-Leiste, über einer offenen Speicherleiste). Vorher hing er am Ende des scrollenden Seitenbereichs und tauchte je nach Seite mitten im Inhalt auf. Der Bereich öffnet sich aus derselben Ecke; ein Tooltip nennt „KI-Assistent“.

Nur `src/styles/cms-glass.css` und ein `title` in `assistant.tsx`; keine Daten- oder Schemaänderung. Eingebettete, Inline- und Demo-Assistenten behalten ihren Platz.

## Präsentations-Studio (co:mondi, aus Starter 1.56)

- **Optionales Modul `presentation-studio`** aus dem Website-Starter 1.56 übernommen: Präsentationen im co:mondi-Look online erstellen, gemeinsam bearbeiten (Präsenz, folienweises Zusammenführen, Konfliktdialog), kommentieren, über ablaufende Links teilen, Versionen, Export als PDF, PowerPoint, Offline-HTML, Folienskript und Folienbild, MCP-Werkzeuge für KI-Agenten. Anleitung: [Präsentations-Studio](presentation-studio.md), dort auch „Mit KI nutzen“ (MCP mit Claude, „Mit KI erstellen“, offline).
- **Unterschiede zum Starter:** kein Flyer Studio (die TrueType-Dateien der elf CMS-Schriftarten liegen dafür allein in `src/assets/flyer-fonts/`), Navigation ohne `workspaceViewVisible` (Sichtbarkeit in `admin-app.tsx`), Testdaten über `process.chdir` statt `WS_LOCAL_DATA_DIR`, Hilfe-Anleitung im co:mondi-Format.

**Bestehende Daten:** keine Schemaänderung, keine Migration, keine Pflicht-Umgebungsvariable; das Modul bleibt aus, bis es eingeschaltet wird. Neue Collections in `ws_records`: `presentations`, `presentation-revs`, `presentation-versions`, `presentation-presence`, `presentation-comments`, `presentation-thumbnails`, `presentation-assets` (ohne privaten Blob-Store dazu `presentation-asset-data` und `presentation-asset-usage`). Optional `PRIVATE_PRESENTATION_BLOB_READ_WRITE_TOKEN` (privater Blob-Store für Bilder), sonst `PRIVATE_SOCIAL_BLOB_READ_WRITE_TOKEN`, ohne beide auf Vercel in der Datenbank (25 MB je Präsentation, 100 MB für alle).

**Nachgezogen aus dem Starter:** sicheres gleichzeitiges Speichern (keine fremde Revision als gespeichert), Uploads überstehen fremdes Speichern, Speicherquote mit Aufräumen, Konfliktentscheidungen nur für ihre Revision, Version vor dem Überschreiben, Antworten unter 4,3 MB mit einzeln geladenen Vorschaubildern, Iframe-Brücke mit Schlüssel (`?k=`, `kn:bye`, `kn:reload`), Gäste ohne CMS-Anmeldenamen, Kopien behalten die Zugriffe, MCP-Werkzeugliste erst nach Anmeldung und Ratenbegrenzung.

**„Mit KI“ in beiden Dialogen gleich (aus dem Starter):** „Neue Präsentation → Mit KI“ und der Studio-Dialog „Mit KI erstellen oder überarbeiten“ zeigen dieselben drei Wege wie die Hinweiskarte „Mit KI arbeiten – drei Wege“, in derselben Reihenfolge: **Verbundene KI** (kopierbare Beispielsätze mit dem Website-Namen, ohne Verbindung „KI verbinden“ für die Inhaberin bzw. den Inhaber – öffnet „KI & Agenten“ wie die Hinweiskarte, aus dem Studio über `kn:navigate`), **Im Studio** (ein freies Feld „Worum geht es?“, „Anleitung kopieren“, „Antwort einfügen“; Titel und Sprache kommen aus der Antwort) und **Offline-Datei** (im Neu-Dialog derselbe Download `/api/admin/presentations/offline` wie in der Übersicht, im Studio der Export der Seite über `kn:download`, auf Teilen-Seiten nicht). Verbunden heißt: KI-Zugang an und mindestens eine nicht widerrufene, nicht abgelaufene Verbindung mit `presentations:write` (`src/lib/presentations/connection.ts`, im Studio-Dokument als `host.ai`). Die Übersicht lädt beim Zurückkehren in den Tab neu (höchstens alle 15 s, kein Polling). Die deutsche Oberfläche des Studios spricht durchgehend mit „Sie“ oder neutral.

## KI verbinden per OAuth

Aus dem Website-Starter übernommen (auf Basis von 1.56), ohne Versionssprung. Unterschiede in co:mondi:

- **Eigenes Konto:** co:mondi verbindet das eigene Claude-, ChatGPT-, Gemini- oder Copilot-Konto der Inhaberin bzw. des Inhabers. „KI & Agenten“, die Freigabeseite, die Hinweiskarte „Mit KI arbeiten – drei Wege“ und der Dialog „Neue Präsentation → Mit KI“ sagen das ausdrücklich: Die Inhaberin oder der Inhaber schaltet den Zugang frei und bestätigt jede Verbindung im CMS. Es gibt keine vorkonfigurierten Verbindungen, Schlüssel oder OAuth-Apps; „KI-Verbindungen erlauben“ ist standardmäßig aus.
- **Präsentations-Studio:** Rechte `presentations:read`/`presentations:write` werden nur angeboten, solange das Modul an ist. Die Hinweiskarte nennt die Connectoren nicht mehr als „folgen in Kürze“, sondern verlinkt wie der Dialog „Verbundene KI“ direkt auf die Anleitungen (`/admin/agents#claude`, `#chatgpt`, `#gemini`, `#copilot`); `openAgents(anchor)` in `admin-app.tsx` meldet den Anker auch einer schon geöffneten Seite. Eine OAuth-Verbindung mit `presentations:write` zählt in beiden „Mit KI“-Dialogen als verbundene KI.
- **Kein Newsletter-Recht**, Anmeldeseite mit co:mondi-Branding; die Rückkehr zur Freigabe (`/admin/login?next=…`) gilt nur für `/admin/agents/authorize`. Die Content-Security-Policy des CMS (`src/proxy.ts`, `frame-ancestors 'none'`, `form-action 'self'`) gilt auch für die Freigabeseite; die Weiterleitung an den Client erfolgt per Navigation, nicht per Formular.

- **claude.ai, ChatGPT, Gemini und Copilot ohne festen Schlüssel.** Der MCP-Zugang `/api/mcp` ist jetzt zusätzlich ein OAuth-2.1-geschützter Endpunkt nach MCP-Autorisierung 2026-07-28: `401` mit `resource_metadata`, Metadaten unter `/.well-known/oauth-protected-resource/api/mcp` und `/.well-known/oauth-authorization-server`, Freigabeseite `/admin/agents/authorize`, Token-, Registrierungs- und Widerrufs-Endpunkt unter `/api/mcp/oauth/…`. PKCE S256 ist Pflicht, `iss` steht in jeder Antwort, Tokens gelten nur für `<Website>/api/mcp`. Bearer-Schlüssel funktionieren unverändert.
- **Drei Wege der Client-Registrierung:** Client ID Metadata Documents (claude.ai, ChatGPT; SSRF-geschützt geladen), Dynamic Client Registration (begrenzt, mit Aufräumen) und OAuth-Apps mit Client-ID und Secret, die der Inhaber unter „KI & Agenten“ anlegt (Gemini Enterprise, Copilot Studio). `token_endpoint_auth_methods`: `none`, `client_secret_post`, `client_secret_basic`.
- **Jede Freigabe ist eine normale Verbindung** in „KI & Agenten“ mit Rechten, Gültigkeit (1–365 Tage, für OAuth kein Endless), Audit und sofortigem Trennen. Zugriffstokens 1 h; Refresh-Tokens öffentlicher Clients rotieren mit Wiederverwendungserkennung (jeder ersetzte Token widerruft, Wiederholung binnen 60 s idempotent), vertrauliche Clients behalten ihren Refresh-Token.
- **Freigabeseite geschützt:** geprüfter Host zuerst, nicht bestätigte Namen markiert, Warnung bei Herstellernamen auf fremden Hosts, nur „Seiten lesen“ vorgewählt, „Zugriff erlauben“ erst nach 1 s sichtbarer Nutzung mit echter Interaktion, „Ich kenne diese Anwendung“ für selbst registrierte Clients; Fehler fremder Clients ohne automatische Weiterleitung.
- **„KI & Agenten“ neu für Nicht-Techniker:** „KI verbinden“ mit Schalter „KI-Verbindungen erlauben“, Kacheln je Anbieter mit Schritt-für-Schritt-Anleitung und kopierbarer Adresse (Deep-Links `/admin/agents#claude`, `#chatgpt`, `#gemini`, `#copilot`, `#entwickler`), „Verbundene KIs“ mit Rechten in Klartext, „zuletzt genutzt“ und „Trennen“. Schlüssel, Befehle und JSON-Vorlage stehen unter „Für Entwickler“; der Assistent im CMS erscheint nur, wenn er eingerichtet ist. Rechte heißen jetzt „Seiten lesen“, „Texte und Seiten als Entwurf ändern“, „Social-Entwürfe anlegen“, „Webanalyse lesen“, „Präsentationen lesen“ und „Präsentationen erstellen und ändern“. Alle Texte auf Deutsch und Englisch.
- **Anleitungen:** [KI verbinden](mcp-agent-access.md) je Anbieter (ChatGPT, Gemini, Copilot und OpenAI-/Gemini-API als „nicht live verifiziert“ gekennzeichnet) und [Präsentations-Studio → Mit KI nutzen](presentation-studio.md#mit-ki-nutzen).

**Bestehende Daten:** Keine Schemaänderung, keine Migration, keine neue Umgebungsvariable. Neue Collections in `ws_records`: `mcp-oauth-clients`, `mcp-oauth-codes`, `mcp-oauth-grants`; Verbindungen stehen in `mcp-control` (optionales Feld `oauth`). Der tägliche Cleanup räumt Codes, beendete Token-Sätze und ungenutzte Registrierungen auf. Die Website-Adresse in den Einstellungen ist der OAuth-Aussteller: Sie muss die öffentliche https-Domain sein (Vorschau-Domains antworten mit 404). Projekte mit Anpassungen an `src/lib/server/agents/*`, `src/lib/agents/*`, `src/lib/workspace/agents-panel.ts`, `src/app/admin/login/page.tsx`, `src/components/admin/admin-login.tsx` oder `src/app/api/internal/cleanup/route.ts` prüfen beim `npm run upgrade:site` die zusammengeführten Stellen. Tests: `tests/agent-oauth.test.ts`.

## Betrieb und Ladezeit · 1.58.6

- **Starter-Version übernehmen:** `scripts/apply-starter-release.mjs` führt die Änderungen einer oder mehrerer Versionen im Repository der Website dreifach zusammen, lässt Inhalte, `project/`, `public/media/`, `.env`-Dateien und `.data/` unberührt, behält Name und Version in `package.json`/`package-lock.json` und listet übernommene Dateien und Konflikte. Anleitung: [Starter-Version übernehmen](starter-update.md).
- **Vorschau ohne Datenbank:** Eine Vercel-Vorschau ohne `DATABASE_URL` baut und zeigt die Startinhalte schreibgeschützt; die CMS-Anmeldung ist dort geschlossen ([Einrichtung](setup.md)). Production ist unverändert.
- **Schriften nach Gestaltung:** Jede öffentliche Seite lädt nur die Schriften ihrer Gestaltung vor (Fließtext und Überschrift, auch gewählte Schriftpaare). Bisher lud jede Seite DM Sans vor, auch wenn die Website in Manrope gesetzt ist, und fand Manrope erst nach den Stylesheets. DM Sans und Manrope kommen jetzt wie die übrigen CMS-Schriften aus `public/cms-fonts` (dieselben Dateien wie bisher). CMS, Mitgliederbereich, Coach Studio, geteilte Präsentationen, Bestell- und Terminseiten laden weiter DM Sans vor.
- **Bilder in Bildschirmbreite:** Fotos aus `public/` und dem eigenen Blob-Store bekommen auf der öffentlichen Seite ein `srcset` über die Bildoptimierung von Next.js (640, 828, 1200, 1920 Pixel, AVIF/WebP). `src` bleibt die Originaldatei, eigene `srcSet`-Angaben, SVG, GIF und Adressen unter `/api/` bleiben unverändert, der Editor sieht diese Adressen nicht.
- **KI-Freigabe in der Entwicklung:** Der Ersatzschlüssel für ein fehlendes `AUTH_SECRET` gilt je Prozess (`globalThis`), sodass Freigabeseite und Entscheidung im Dev-Server denselben Wert verwenden. Auf Vercel bleibt ein fehlendes oder zu kurzes `AUTH_SECRET` ein Fehler.

**Bestehende Websites:** Keine Schemaänderung, keine Migration. Optionale Variable `WS_RESPONSIVE_IMAGES=0` schaltet das `srcset` ab; nötig bei eigenem Bild-Loader, `images.unoptimized` oder geänderten `images.deviceSizes`. Die Bildoptimierung zählt auf Vercel als Transformation je Bild, Breite und Format; bei sehr vielen Bildern das Kontingent des Tarifs prüfen. Projekte mit eigenem `next/font`-Vorladen in `src/app/layout.tsx` oder eigenen Schriften prüfen nach dem Übernehmen den Kopf der Startseite: Vorgeladen wird nur, was die Seite oben zeigt. Messwerte in [Prüfung](verification.md).

## Weniger JavaScript, Bildbreiten, Starter-Update · 1.58.7

- **Bearbeitungscode nur im CMS:** Textfelder, Bilddialog mit Upload und Medienbibliothek und der Link-Chip der direkten Bearbeitung liegen in `src/components/site/editing-fields.tsx` und werden von Besuchern nicht mehr geladen. `page-editor.tsx`, `blog-manager.tsx` und `design-studio.tsx` importieren `@/components/site/editing`; die Vorschau rendert damit wie bisher ohne Ladeschritt.
- **Abschnittsteile bei Bedarf:** Kontaktformular, Terminbuchung, Newsletter-Anmeldung, Beitragsliste, Themensuche, eingebettete Medien, Bildbühne, Fotogeschichte, Projektgalerie, Ablauf-Demo, Hero-Kompositionen, Gesichterreihe und Öffnungsstatus sind eigene Dateien, die nur Seiten mit diesem Abschnitt laden (`sectionPart` in `src/components/site/section-parts.tsx`). Der Server rendert sie weiter mit, das HTML ist unverändert.
- **Symbole je Seite:** Die öffentliche Seite bekommt nur die Zeichnungen der Symbole, die ihre Abschnitte verwenden (`src/lib/page-icons.ts`). Die ganze Symbolliste lädt erst, wenn ein Symbol fehlt, und im CMS.
- **Einwilligung und Design-Umschalter nach dem Start:** Der Einwilligungsdialog lädt nach der Hydration, wenn die Website einwilligungspflichtige Dienste nutzt oder jemand die Einstellungen öffnet (`consent-loader.tsx`); der Design-Umschalter der Vorschau ebenso.
- **zod:** Nur die deutsche Sprachdatei (`zod/v4/locales/de.js`); Client-Einstiege mit Formularprüfung laden zuerst `@/lib/zod-csp` (`jitless`, kein `new Function` unter CSP). Die Startseite enthielt zod schon vorher nicht.
- **Originaldatei ausliefern:** Schalter im Bilddialog der Medienauswahl (`original` am Bild). Das Bild bekommt kein `srcset` und wird nicht umgerechnet; gedacht für Bildschirmfotos und Grafiken mit feinen Linien, die als schmale AVIF-Fassung weich werden. Der Renderer kann dasselbe je Stelle mit `responsive={false}` an `EditableImage` festlegen.
- **`sizes` je Platz:** Raster, zweispaltige Abschnitte, Kennzahlen-Foto, Galerie, Porträts, Logos und Zeitachse nennen ihre Spaltenbreite (`gridSizes`, `SIZES_HALF`, `slotSizes` in `src/lib/responsive-image.ts`). Auf breiten Bildschirmen lädt eine Drittelspalte damit 828 statt 1920 Pixel. Eigene `sizes` am Bild gehen vor.
- **Schriften dauerhaft im Cache:** Die Schriftdateien werden mit `?v=<Inhaltsversion>` angefragt (`CMS_FONT_VERSION`) und mit `immutable` ausgeliefert. Adressen ohne `?v=` gelten weiter und behalten einen Tag Cache.
- **Starter-Version übernehmen:** `--check`, `--continue`, `--abort`, `--diff`, `--json`; Konflikte stehen als Stufen 1–3 im Index; Dateien mit CRLF werden zeilenweise zusammengeführt; die Version in `template.manifest.json` und `project/origin.json` wird erst ohne offene Konflikte eingetragen. Anleitung: [Starter-Version übernehmen](starter-update.md).

**Bestehende Websites:** Keine Schemaänderung, keine Migration, keine neue Umgebungsvariable. Eigene Abschnitte, die `EditableText`, `EditableImage` oder `ContentLink` verwenden, bleiben unverändert. Eigene Editoren außerhalb der drei genannten Dateien importieren `@/components/site/editing`, sonst erscheinen die Felder einen Moment später. Wer `src/components/site/site-view.tsx` oder `editable.tsx` angepasst hat, bekommt dort beim Übernehmen Konflikte; `--dry-run --diff` zeigt sie vorab. Tauscht ein Projekt eine Schriftdatei in `public/cms-fonts` aus, `CMS_FONT_VERSION` und die `?v=`-Angaben in `src/app/globals.css` und `src/styles/cms-typefaces.css` gemeinsam ändern (`tests/public-loading.test.ts` prüft den Wert). Messwerte in [Prüfung](verification.md).

## Starter-Update: Konflikte lesen und lösen, Creator-Stylesheets getrennt · 1.58.8

- **Scheinkonflikte:** Unterscheiden sich die Zeilen der Website an einer Konfliktstelle von denen des Starters (oder von dessen vorherigem Stand) nur in ganzen Kommentarzeilen, Einrückung, Leerzeilen, Anführungszeichen oder dem Semikolon hinter `import "…"`, übernimmt `scripts/apply-starter-release.mjs` die Zeilen des Starters und listet die Datei eigens auf. Gilt für JS, TS und CSS; alles andere bleibt ein Konflikt.
- **Fehlende Importe und aufgeteilte Dateien:** Sauber übernommene Dateien, die eine Starter-Datei importieren, die der Website fehlt, stehen als „importiert X, das es in der Website nicht gibt“ in der Ausgabe. Verschiebt der Starter Code in eine neue Datei und hat die Website die alte verändert, heißt es „Eigene Änderungen in X können in die neue Datei Y gehören“.
- **`--diff`:** Übersicht je Datei vorweg, lange Zeilen auf den ersten Unterschied gekürzt, bei einzeiligen Stellen die geänderten Wörter je Seite. `--diff <Datei>` zeigt eine Datei ungekürzt, auch nach dem Lauf ohne Starter-Angabe.
- **`--take starter|website <Datei>[:n]`:** löst eine Datei oder einzelne Konfliktstellen mit einer Seite und lässt alles sauber Zusammengeführte stehen. `git checkout --theirs <Datei>` ersetzt dagegen die ganze Datei.
- **`--check`:** je offener Datei eine Zeile mit dem Befehl, der sie löst, auch für Dateien, die eine Seite gelöscht hat. `--continue` merkt `template.manifest.json` und `project/origin.json` selbst vor und nennt alten und neuen Stand von `project/origin.json`.
- **`--remove-old-copy`:** löscht eine alte Kopie des Skripts und seines Tests aus der Website.
- **Tests mit Starter-Vorgaben:** `tests/public-bundle-boundaries.test.ts` ist gekennzeichnet; Dateien der Website, die `@/lib/zod-csp` importieren und in der Liste des Tests fehlen, nennt der Lauf (`// starter-defaults-entries: <Modul>`).
- **Creator-Stylesheets nur für Creator-Seiten:** `src/components/creator/creator-public-site.tsx` importiert den Seiten-Renderer nicht mehr, sondern bekommt ihn von `public-site-client.tsx` als `View`; die Creator-Demo rendert über `PublicSiteClient`. Vorher gehörte jedes Stylesheet, das eine Website in oder unter `site-view.tsx` importiert, auch zum Creator-Einstieg und stand dort direkt hinter den Creator-Styles. Turbopack legt solche Nachbarn in eine gemeinsame Datei, und jede Seite einer Website ohne Creator-Modul lud Shop-, Social- und Commerce-Styles mit. Der Starter selbst war nicht betroffen, weil sein Renderer keine eigenen Stylesheets importiert.

**Bestehende Websites:** Keine Schemaänderung, keine Migration, keine neue Umgebungsvariable. Websites mit eigenen Abschnitts-Stylesheets (CSS-Module in oder unter `site-view.tsx`) prüfen nach dem Übernehmen im Build, welche Stylesheets eine Seite lädt (Chrome DevTools, Coverage); die Creator-Dateien gehören nicht mehr dazu. Eigener Code, der `CreatorPublicSiteView` direkt rendert, übergibt `View={SiteView}` oder verwendet `PublicSiteClient`. Anleitung zum Skript: [Starter-Version übernehmen](starter-update.md). Messwerte in [Prüfung](verification.md).
