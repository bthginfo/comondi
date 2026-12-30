# Vorlagen, Sortiment und Belege

Template 1.62.0. Die Module verwenden weiterhin die getrennten Ressourcen und Zugänge der jeweiligen Website.

## Im CMS

- **Vorlagen** (`/admin/vorlagen`) zeigt ein Blatt groß, darunter sechs zur Wahl: Beleg, Bestellbestätigung, abholbereite Bestellung, vollständige Rückerstattung, Teilrückerstattung und neue Kontaktanfrage. Ein Klick auf Logo, Name, Absender, Farbe oder Schlusstext führt in das Feld dazu.
  - **Beleg:** eigenes PNG-, JPEG- oder WebP-Logo bis 2 MB, Aufbau, Schrift, Farben und Abschlusstext. Die Vorschau rendert dieselben PDF-Bytes wie „Als PDF laden“.
  - **E-Mails:** Betreff und Nachricht mit einsetzbaren Angaben, Ansicht „Im Postfach“ und „Am Handy“. Die Vorschau sendet keine Mail; der Versand steht unter **Einstellungen → E-Mail-Versand**.
  - **Absender und Rechnungen:** rechtlicher Anbieter und Steuerprofil. Rechnungen erst nach vollständigen Angaben ausdrücklich einschalten. Es werden keine Steuer- oder Bankdaten erfunden.
- **Shop → Was noch fehlt** führt bis zum ersten Verkauf durch die Einrichtung, ein Schritt nach dem anderen. „Kasse, Rechnung und Mails ansehen“ zeigt den Ablauf an einem Beispiel.
- **Shop → Produkte:** Versandprodukte, private Downloads und Dienstleistungen als Wand mit Bildern, geordnet nach Produktgruppen, mit Varianten und Bestand. Kommapreise sind möglich. Speichern und Veröffentlichen bleiben getrennt; Entferntes holt „Rückgängig“ zurück.
- **Shop → Versand und Steuern:** Liefergebiete mit Pauschale und optionaler Freigrenze, ein Land gehört höchstens zu einem aktiven Gebiet. Bei eingerichteten Gebieten wählt die Kundschaft das Land vor der Kasse; bei Stripe ist die Kasse auf genau dieses Land begrenzt. Darunter stehen Lieferzeit und Abholung mit Ort und Hinweis. Digitale Produkte und Dienstleistungen erhalten keine Versandkosten. Benannte feste Umsatzsteuerregeln mit bis zu zwei Nachkommastellen; Shop-Preise sind Endpreise, die Umsatzsteuer ist enthalten. Sobald Regeln eingerichtet sind, braucht jedes angebotene Produkt eine ausdrückliche Auswahl. Ein Rechenbeispiel zeigt, was eine Bestellung kostet.
- **Shop → Bestellungen:** Jede Bestellung hat genau einen nächsten Schritt: „Ist verschickt“ mit Sendungsnummer oder Hinweis, bei Abholung „Als abholbereit markieren“ mit eigener Mail, bei Dienstleistungen „Ist erledigt“. Alles lässt sich zurücknehmen; der Hinweis bleibt stehen, und der Zahlungsstatus ändert sich dadurch nie. Die Bestellung zeigt Zwischensumme, Versand, enthaltene Umsatzsteuer je Satz, Gesamtbetrag, Bestellnummer, Belegnummer und Rechnungsanschrift. Ältere abgeschlossene Bestellungen liegen im Archiv und bleiben über „Im Archiv suchen“ erreichbar.
- **Betragsfelder:** Beträge lassen sich mit Komma, Punkt oder Tausenderpunkt eingeben (`1250`, `1250,5`, `1.250,50`). Eine unbrauchbare Eingabe wird am Feld markiert und nie stillschweigend gerundet oder begrenzt.
- **Anfragen → Angebot oder Termin** (Projektfreigabe): Die Anfrage zeigt Preis oder Termin, Beschreibung und Antwortfrist des Vorschlags. Der persönliche Link wird nur beim Erstellen angezeigt; ein neuer Link macht den bisherigen ungültig. Anfragen von englischen Seiten bekommen einen Link auf die englische Fassung `/en/project-approval`. Auf `/projektfreigabe` fragt die Seite vor dem Senden einer Annahme oder Ablehnung einmal nach, weil sich die Antwort dort nicht mehr ändern lässt.

Die gewählten Steuerregeln ersetzen keine automatische internationale Steuerbestimmung, OSS-Logik oder steuerliche Einordnung. Für neue Shop-Rechnungen sind explizite Regeln erforderlich; ein Kleinunternehmerprofil akzeptiert keinen positiven Steuersatz.

## Zuverlässigkeit und Zugriff

Beträge werden in Cent mit exakter Mengen-/Steuerberechnung verarbeitet. Die Serverpreise sind maßgeblich. Lieferland und Warenkorb gehören zur Checkout-Identität: Änderungen beenden zunächst die vorherige offene Kasse, statt doppelte Zahlungen zu erzeugen. Bestätigter Betrag, Währung, Sitzung und gegebenenfalls Lieferland werden abgeglichen. Nur ein geprüftes Zahlungsereignis gibt den Beleg frei.

Anbieter, Käuferadresse, Positionen, Preise und Gestaltung werden eingefroren. Nummern werden atomar bei der ersten bestätigten Zahlung vergeben und bei Wiederholungen nicht erneut verbraucht. Der erste berechtigte PDF-Abruf speichert das Original privat mit Prüfsumme. Spätere Gestaltung oder Erstattungen überschreiben es nicht. Erstattungen einer Rechnung erhalten einen eigenen Beleg aus demselben Nummernkreis: bei vollständiger Erstattung eine Stornorechnung, bei einer Teilerstattung mit nur einem Steuersatz eine Rechnungskorrektur. Eine Teilrückerstattung erfindet keine steuerliche Positionsaufteilung: Kommen mehrere Steuersätze infrage, weist die Bestellung im CMS auf den fehlenden Korrekturbeleg hin; er muss fachlich passend erstellt werden. Dasselbe gilt für Erstattungen aus der Zeit vor dieser Funktion.

Rechnungen nennen das Datum des Zahlungseingangs. Bei reinen Downloads ist es zugleich das Leistungsdatum. Bei Waren und Dienstleistungen steht der Hinweis auf die Vorauszahlung, solange die Bestellung beim ersten PDF-Abruf noch nicht als verschickt oder erledigt gemeldet ist, danach das Lieferdatum. Die Bestellseite zeigt das Lieferdatum immer. Belege englischer Bestellungen sind englisch. Ob diese Angaben für den eigenen Fall genügen, klärt die Steuerberatung.

Beleglinks sind signiert und persönlich; geänderte Schlüssel werden abgewiesen. Private Einstellungen benötigen die Admin-Sitzung. Änderungen prüfen Herkunft, Größe, Inhalt und Revision. Logos werden serverseitig dekodiert, verkleinert und als PNG ohne Metadaten neu erzeugt. Bearbeitbare Mailtexte werden HTML-escaped, Logos beim tatsächlichen Versand per CID eingebettet. Es gibt keinen frei ausführbaren HTML-Editor und keine externen Logo-Downloads.

## Social-Formate

Das Studio exportiert Hochformat-Reels mit 1080 × 1920 Pixeln. Die optionale Abstandshilfe reserviert mehr Raum für Videobeschreibung und App-Controls. Sie ist ein konservativer Gestaltungsrichtwert, keine pixelgenaue Garantie für jede App-Version. Exportierte Medien enthalten keine Hilfslinien.

Instagram und weitere freigegebene Plattformen können über den eingerichteten Connector und die Warteschlange veröffentlichen. TikTok verwendet **video.upload zur Inbox**: Der letzte Veröffentlichungs-Schritt erfolgt in TikTok. Fotoposts bleiben dort manuell. Ein für das eigene Team gebautes Tool wird nicht über einen unzulässigen Direct-Post-Weg geschaltet.

Quellen: [TikTok Upload](https://developers.tiktok.com/docs/en/content-posting-api-reference-upload-video), [TikTok Richtlinien](https://developers.tiktok.com/docs/en/content-sharing-guidelines), [YouTube Upload](https://developers.google.com/youtube/data/reference/rest/v3/videos/insert).

## Prüfgrenzen

Die isolierten Prüfungen verwenden eigene lokale Daten bzw. eine ausdrücklich getrennte Entwicklungsdatenbank. Keine realen Kundendaten, Zahlungen, Mails oder Social-Veröffentlichungen wurden für diese Überarbeitung ausgelöst. Provider-Freigaben, ein echter Händler-Testkauf und die Zustellung in unterschiedlichen E-Mail-Clients müssen mit den jeweiligen eingerichteten Konten abgenommen werden. Ein bestandener technischer Test ist kein umfassendes Penetrationstest-Zertifikat.

Ein Shop lässt sich in jedem Profil vorbereiten. **Einstellungen → Funktionen → Shop → Einrichten** legt ausschließlich das ausgeschaltete Shop-Modul an. Creator-Layout, Creator-Abschnitte und neue Verkäufe werden dadurch nicht aktiviert. Der Shop-Abschnitt und die eigenen Shop-Seiten stehen danach bereit.
