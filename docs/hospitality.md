# Speisen, Getränke und Tischreservierungen

Die beiden Module lassen sich unabhängig einschalten. Im Generator stehen `--features restaurant-menu,reservations` zur Verfügung. In einem bestehenden CMS finden Inhaber die Schalter unter **Einstellungen → Funktionen**.

## Zentrale Karte

1. Unter **Speisen & Getränke** Rubriken und Einträge direkt auf der Karte schreiben. Die Reihenfolge auf der Website folgt der Karte.
2. Unter „Mehr“ am Eintrag stehen Beschreibung, Herkunft oder Jahrgang, Kennzeichen, „Enthält“ und weitere Größen. Ein Eintrag kann mehrere Preise mit Angaben wie „0,1 l“ und „Flasche“ haben. Eingabe in Euro, Speicherung in Cent.
3. **Heute aus** nimmt einen Eintrag vorübergehend von der Karte, **Wieder da** bringt ihn zurück; „Ganze Rubrik ausblenden“ gilt für alle Einträge darin. „Empfehlung“ stellt einen Eintrag in Abschnitten mit einer Auswahl nach vorn.
4. Im Editor den Abschnitt **Speisekarte** einfügen (**Abschnitt einfügen → Gastronomie**). Unter „Was dieser Abschnitt zeigt“ stehen **Die ganze Karte**, **Eine kurze Vorschau** und **Empfehlungen zuerst**, darunter die Rubriken (ohne Auswahl alle sichtbaren) und „Höchstens so viele Einträge je Rubrik“.
5. „Karte bearbeiten“ im Editor führt zur Karte. Eine Änderung gilt für jeden Abschnitt, der die Karte zeigt, und gehört zum Entwurf der Website: sichern, danach veröffentlichen. Die Redaktion kann die Karte bearbeiten, Veröffentlichung und Modulschalter bleiben beim Inhaber.

Ein eigenes Bild je Gericht und eine zweite Sprache der Karte sind nicht enthalten.

## Tischreservierungen

1. **Reservierungen → Tische und Zeiten** öffnen. Tische mit ihren Plätzen eintragen; Gäste bekommen den kleinsten freien Tisch, an den alle passen.
2. Unter „Wann Gäste kommen können“ je Wochentag Beginn und Ende festlegen, bei Bedarf eine zweite Zeit am selben Tag. Der letzte Besuch endet zur eingetragenen Zeit. Urlaub und geschlossene Gesellschaften als Schließzeit eintragen.
3. „Regeln für Anfragen“ enthält Vorlauf, Vorausbuchung, Abstand zwischen zwei Uhrzeiten, Dauer eines Besuchs, die Frist, für die eine Anfrage den Tisch freihält, und die Zeitzone. Fehlerhafte Angaben markiert das CMS am Feld; der Entwurf lässt sich sichern, sobald keine Markierung mehr offen ist. „Gäste können online reservieren“ einschalten.
4. Im Editor den Abschnitt **Tischreservierung** einfügen und zwischen **Kompakt**, **Formularkarte** und **Mit Bild** wählen. Die Vorschau sendet keine echten Anfragen.
5. Sichern und veröffentlichen. Die Gästeseite rechnet freie Zeiten aus der veröffentlichten Einrichtung und der aktuellen Belegung. Tische und Zeiten liest sie aus einem getaggten Cache, den jede Veröffentlichung erneuert; in der öffentlichen Inhaltsfassung stehen sie nicht.
6. Neue Anfragen stehen oben und kommen auf Wunsch per E-Mail und Mitteilung. **Zusagen** und **Ablehnen** wirken sofort; einige Sekunden lang holt „Rückgängig“ die Entscheidung zurück, erst dann geht die E-Mail an den Gast. Das CMS prüft die Kapazität bei der Zusage erneut. Läuft die Frist einer Anfrage ab, wird der Tisch wieder frei. „Tag“ zeigt den Abend mit seinen Gästen, „Alle“ jede Reservierung; Zugesagtes lässt sich **stornieren**.
7. Ohne E-Mail-Versand sagt der Bereich, welche Gäste noch nichts wissen, und öffnet eine vorbereitete Nachricht. „E-Mail-Versand einrichten“ führt zu den Zugangsdaten; danach eine Testnachricht senden, nach jeder Änderung erneut. Die Antwort an den Gast hat die Sprache seiner Seite. Zusage und Zustellung der E-Mail sind getrennte Zustände.

Kontakt- und Anfragedaten sind im CMS nur für Inhaber sichtbar. Gelöscht wird nach der Aufbewahrungsdauer unter **Einstellungen → Daten & Sicherung**, gerechnet ab dem Reservierungsdatum. Für die Datenschutzhinweise die tatsächliche Verarbeitung, Ansprechpartner und eingesetzten Dienste des Betriebs eintragen.

## Abnahme

- Karte in mindestens zwei Abschnitte einsetzen. Einen Preis ändern, den Entwurf sichern, neu laden und erst dann veröffentlichen. Beide Abschnitte zeigen denselben aktualisierten Preis. Ausgeblendete Einträge bleiben im CMS.
- Mit einem Testgast auf der veröffentlichten Seite einen offenen Tag, eine passende Personenzahl und eine Uhrzeit auswählen. Das Formular bietet Uhrzeiten an, sobald Tische und Buchungsfenster veröffentlicht sind. Ablehnung, Zusage und Stornierung in einer Testinstallation durchspielen. Prüfen, dass ein geschlossener Tag und eine zu große Gruppe keine Zeiten liefern. Zwei Anfragen für denselben letzten freien Tisch dürfen nicht beide eine Tischfreihaltung erhalten.
- Öffentliche Formulare, die drei Layouts, Entwurfsbearbeitung, Tastatur und Mobilansicht prüfen. Mit eingerichtetem SMTP eine Testadresse für die echte Zustellung verwenden.
- Nach einer Änderung der veröffentlichten Buchungsfenster eine offene Anfrage prüfen. Das CMS sagt sie nur zu, wenn der ursprüngliche Termin weiterhin vollständig hineinpasst.
