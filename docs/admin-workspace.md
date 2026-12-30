# Admin-Arbeitsbereich

Template 1.62.0. Diese Seite sagt, wer im CMS was sieht, wie Speichern und Veröffentlichen zusammenhängen und was vor einer Übergabe zu prüfen ist. Warum das CMS so aussieht und welche Datei wofür zuständig ist, steht in [CMS-Gestaltung](cms-design.md), der Umfang je Bereich im [Funktionskatalog](features.md#cms).

## Wer was sieht

Regeln in `src/lib/team/permissions.ts`. Navigation, Befehlszeile, Rundgang und Hilfe folgen ihnen, die API prüft dieselben Rechte noch einmal.

| Rolle | Beginnt mit | Bereiche |
| --- | --- | --- |
| Inhaber | Heute | Alle. Nur hier: Veröffentlichen, Anfragen, Besuche, Newsletter, Vorlagen, Termine, Reservierungen, Social-Studio, Post-Planer, Vereinsverwaltung, Coach Studio, Einstellungen, Team, KI & Agenten, Sicherheit |
| Redaktion | Website | Website, Editor, Seitenvorlagen, Beiträge, Medien, dazu Speisen & Getränke, Design Studio und Präsentationen, wenn eingeschaltet. Sichert den Entwurf, veröffentlicht nicht. Design, Menü, Fußbereich und Einstellungen ändert nur der Inhaber, ebenso die Adresse einer Seite, die im Menü steht. |
| Shop-Team | Shop | Bestellungen und Produktdaten |

Jede Person hat „Mein Zugang“ (Inhaber: Einstellungen → Zugang) und die Hilfe mit den Anleitungen für ihre Bereiche.

Bereiche von Modulen erscheinen erst, wenn das Modul eingeschaltet ist. Design Studio, Präsentationen, Social-Studio, Post-Planer, Vereinsverwaltung und Coach Studio warten dafür auf den gesicherten Entwurf.

## Sichern, veröffentlichen, zurückholen

- **Sichern** schreibt nur den Entwurf (Knopf oben oder Strg/⌘ S). Besucher sehen davon nichts.
- **Veröffentlichen** sichert bei Bedarf zuerst, zeigt dann die Änderungen als Sätze neben der echten Seite und meldet „Jetzt online“ erst, wenn der Server es bestätigt hat. Fehlende Pflichtangaben sperren und führen mit „Beheben“ zur Stelle.
- **Verloren geht nichts:** Ungesichertes liegt als Kopie im Browser und wird nach dem Neuladen angeboten. Eine abgelaufene Sitzung wird im selben Fenster erneuert.
- **Zwei Personen oder Fenster:** Änderungen an verschiedenen Teilen führt das CMS zusammen. Haben beide denselben Teil geändert, wählt die Person eine Fassung ([Architektur](architecture.md#gleichzeitiges-speichern)).
- **Frühere Fassungen** liegen im Editor im Menü der Seite und kommen in den Entwurf zurück, nicht direkt auf die Website.
- Das CMS fragt den Server nicht regelmäßig ab. Es gleicht den Stand beim Zurückkehren in den Tab einmal ab.

Eigenen Stand haben Beiträge (je Beitrag), Newsletter, Shop, Termine, Reservierungen, Anfragen, Design Studio, Präsentationen, Social-Studio und Coach Studio: Sie sichern für sich und ändern den Website-Entwurf nicht. Die Speisekarte gehört zum Entwurf.

## Vorlagen für Belege und E-Mails

**Vorlagen** (`/admin/vorlagen`) zeigt ein Blatt groß und sechs zur Wahl: Beleg, Bestellbestätigung, abholbereite Bestellung, vollständige und teilweise Rückerstattung, neue Kontaktanfrage. Ein Klick auf Logo, Absender, Farbe oder Schlusstext führt in das Feld dazu, der Beleg ist als PDF zu laden. Änderungen gelten für neue Belege und E-Mails, Verschicktes bleibt. Einzelheiten in [Vorlagen, Sortiment und Belege](business-studio.md).

## Post-Planer im Alltag

1. Der Kalender zeigt Woche, Monat oder Liste mit den echten Motiven, Kanal, Uhrzeit und Stand. Ziehen verschiebt einen Beitrag auf einen anderen Tag, Ideen ohne Termin warten unter dem Kalender.
2. „Beitrag planen“ beginnt mit einem Design aus dem Studio, einer fertigen Datei oder einer Textidee.
3. „Kanäle“ zeigt, welche Konten verbunden sind. Ohne verbundenes Konto postet man selbst und hakt den Beitrag ab.

Ein Termin ist noch keine Freigabe. Versendet wird nur, was jemand für genau diesen Inhalt, dieses Konto und diesen Zeitpunkt freigegeben hat; mit einem neuen Termin verfällt die Freigabe. „Veröffentlicht“ steht erst da, wenn die Plattform es bestätigt hat, selbst Erledigtes bleibt davon getrennt. Vorschauen kommen nur aus dem geschützten eigenen Medienspeicher, nie von fremden Adressen. Ablauf und Einrichtung: [Post-Planer](social-publishing.md).

## Modulgrenzen

Der Starter bleibt neutral. Social-Studio, Post-Planer und alle anderen zuschaltbaren Bereiche kommen ohne Konten, Schlüssel, Termine, Datenbank- oder Blob-Zuordnungen. Anmeldung bei Plattformen, Berechtigungen, Medienprüfung und Versandfreigabe bleiben je Website eigene Schritte.

## Prüfung vor der Übergabe

- **Inhaber** arbeitet **Heute → Vor dem Start** ab, prüft unter **Heute → Technik** Verbindungen und Betriebscheck und sendet eine Testmail an das eingerichtete Postfach. Bei aktivem Shop den Bestellablauf im Testkonto, beim Post-Planer den erwarteten Kanal und die letzte Bestätigung prüfen.
- **Redaktion** meldet sich mit dem eigenen Zugang am Handy an, ändert einen Text und ein Bild und sichert den Entwurf. Der Inhaber prüft die Änderung und veröffentlicht sie.
- **Shop-Team** findet eine Testbestellung, öffnet den Beleg und meldet eine bezahlte Testbestellung als verschickt. Zahlungs- und Zugangseinstellungen verwaltet der Inhaber.
- **Creator** lädt im Post-Planer ein fertiges Testmotiv hoch, wählt einen Zeitpunkt und prüft den Eintrag im Kalender. Im Media Kit ergänzt die Person eine echte Kennzahl mit Zeitraum und beantwortet eine Test-Kooperationsanfrage.
- **Projektfreigabe:** in einer Anfrage „Angebot oder Termin“ anlegen und den Link in einem getrennten Browserprofil öffnen. Die Entscheidung steht danach in der Anfrage. Angenommene Termine trägt man im eigenen Kalender ein.
- **Hilfe:** Bilder mit `npm run help:capture` neu aufnehmen und die Hilfe als Inhaber und als Redaktion ansehen ([Bebilderte Anleitungen](help-guides.md)).
