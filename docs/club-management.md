# Vereinsverwaltung und Mitgliederbereich

Die Vereinsverwaltung ist optional. Im Briefing `modules.clubManagement.enabled: true`, beim Erzeugen `--features club-management` oder im CMS **Einstellungen → Funktionen → Vereinsverwaltung** einschalten und den Entwurf speichern. Solange das Modul aus ist, sind Mitgliederbereich, Club-API und Mitglieder-App nicht erreichbar. Das Ausschalten löscht keine Daten. Öffentliche Navigation und Spielabschnitte übernehmen die veröffentlichte Website-Konfiguration.

Die öffentliche Website, der private Mitgliederbereich und das CMS haben getrennte Zugänge. Als CMS-Inhaber findest du die Vereinsverwaltung unter `/admin/club`. Ein Vereinsadmin meldet sich unter `/members/login` an und öffnet **Verein verwalten**. Beide erhalten dieselbe Vereinsverwaltung: im CMS in den Farben der Website, im Mitgliederbereich in der Vereinsfarbe. Der Starter liefert keine Mitglieder, Spielstände, Chats, Geräteanmeldungen oder Kundendaten als Demo.

**Coach Studio** ist unabhängig und bleibt ohne `--features coach-studio` oder eigene Aktivierung im CMS aus. Sind beide Module aktiv, können Trainer eigene Taktiken und Admins alle Taktiken für Personen oder Teams freigeben. Bei deaktiviertem Coach Studio verschwinden Taktikfunktionen und die zugehörige Push-Kategorie.

| Rolle | Zugriff |
| --- | --- |
| Mitglied | Eigene Teams, Termine, Ergebnisse, veröffentlichte Neuigkeiten, eigenes Profil und freigegebene Taktiken. Zu Trainings zu- oder absagen und den Kalender herunterladen. |
| Trainer | Zusätzlich die eigenen Teams betreuen: Trainings und Spiele eintragen, Ergebnisse melden, Antworten lesen und nachfragen, Neuigkeiten fürs Team schreiben und eigene Taktiken zuweisen. |
| Vorstand | Alle Teams, Kader, Trainings, Spiele und Neuigkeiten des Vereins. Trainer festlegen und den Spielplan als Tabelle (CSV) herunterladen. |
| Vereinsadmin und CMS-Inhaber | Alles davon, dazu Rollen und Einladungen, vereinsweite Taktiken und die Darstellung des Mitgliederbereichs. |

## Die Woche

Die Verwaltung beginnt mit den nächsten sieben Tagen. Die Überschrift sagt, was ansteht und was am dringendsten fehlt, daneben steht genau ein nächster Schritt, etwa ein fehlendes Ergebnis oder offene Antworten für das Training heute. Jeder Tag zeigt seine Trainings und Spiele; ein Trikot steht für eine Person im Team, ausgefüllte haben zugesagt. **Termin eintragen** und das Plus an einem Tag öffnen das Formular mit Team, Tag und dem bisherigen Trainingsrhythmus als Vorschlag. Ein Formular mit Eingaben fragt nach, bevor es schließt, auch beim Tippen daneben und beim Schritt zurück. Unter der Woche stehen weitere offene Aufgaben, zuletzt gespielte Partien und die Zeit danach.

Ein neuer Verein beginnt mit vier Schritten: das erste Team, die erste Person, das erste Training, das erste Spiel. Jeder Schritt zeigt mit einem kleinen Beispiel, was daraus wird, und füllt sich mit den eigenen Angaben.

Ein **Ergebnis** trägst du mit zwei großen Zahlen ein, zum Antippen über Plus und Minus oder zum Tippen. **Auf der Website zeigen** gibt Termin und Ergebnis frei, die Vorschau darunter zeigt die öffentliche Darstellung. Ein ausgefallenes Spiel lässt sich an derselben Stelle absagen. Ein Ergebnis kann bewusst im Verein bleiben.

Jede Ansicht und jeder Eintrag hat eine eigene Adresse. Ein Link auf einen privaten Eintrag ändert die Zugriffsrechte nicht.

## Personen und Teams

Unter **Personen → Einladen** Name, E-Mail, Rolle und optional die Teams auswählen. Danach steht der Einladungslink als QR-Code auf dem Bildschirm: Am Spielfeldrand scannt ihn die Person mit der Handykamera, sonst geht er über **Link verschicken** oder **Link kopieren** auf den gewohnten Weg. Den QR-Code zeichnet der Browser, der Link verlässt die Seite dafür nicht. Der Link gilt fünf Tage, funktioniert einmal und führt zur Passwortvergabe. Zu sehen ist er nur in diesem Fenster, deshalb schließt es allein über das Kreuz oder **Fertig**. Mit eingerichtetem SMTP kann das CMS zusätzlich eine E-Mail senden. Offene und abgelaufene Einladungen stehen über der Liste der Personen, dort gibt es auch einen neuen Link; deaktivierte Personen stehen am Ende der Liste. Die Vereinsrolle gibt keinen Zugriff auf das Website-CMS.

Hat ein Mitglied sein Passwort vergessen, setzt ein Vereinsadmin oder der CMS-Inhaber auf der Seite der Person den **Zugang zurück**: Passwort und Sitzungen enden sofort, ein neuer Einladungslink führt zur Passwortvergabe, Profil, Rolle und Teams bleiben. Den eigenen Zugang kann ein Vereinsadmin nicht zurücksetzen; so bleibt immer ein aktiver Admin. Beim einzigen Vereinsadmin übernimmt das der CMS-Inhaber.

Teams stehen als Mannschaftsblatt mit Trikot, Trainer, nächstem Spiel und Kader. Team, Person, Training und Spiel haben eine eigene Seite, **Ändern** öffnet dort das Formular. Auf der Seite einer Person stehen für betreute Teams ihre nächsten Trainings mit der Antwort. Bei einem Training zeigt **Wer kommt?** alle Antworten; **Fragen** öffnet das Gespräch mit einer fertig formulierten Frage, abgeschickt wird sie erst von dir.

## Öffentliche Spielübersichten

Ein Spiel erscheint erst nach aktivierter Einstellung **Auf der Website zeigen** in der öffentlichen Auswahl. Bei einem neuen Spiel ist sie aus, bis dieselbe Mannschaft schon Spiele auf der Website zeigt; für jede Mannschaft, auch im Kinder- und Jugendbereich, bleibt der erste Schritt an die Öffentlichkeit eine eigene Entscheidung. Spiele, die im Verein bleiben, tragen in der Liste den Hinweis „nur im Verein“. In einem Zeitstrahl-Abschnitt lässt sich die Datenquelle auf nächstes Heimspiel, kommende Termine oder Ergebnisse stellen. Veröffentliche den Abschnitt einmal; die Daten aktualisieren sich beim Speichern eines Spiels. Die Zeitzone des Vereins lässt sich in **Einstellungen → Funktionen → Vereinsverwaltung** setzen (Standard: `Europe/Berlin`). Sie gilt für öffentliche Termine, Mitgliederbereich und Verwaltung, auch wenn ein Gerät auf eine andere Zeit eingestellt ist. Interne Notizen, Profile und die Liste der Rückmeldungen bleiben privat.

## Mitgliederbereich gestalten

Unter **Vereinsverwaltung → Darstellung** wählen Admins die **Vereinsfarbe** und was **hinter dem Plakat** des nächsten Termins liegt: Spielfeldlinien, nur die Farbe oder ein eigenes Foto. Unter **Darunter** lassen sich die Abschnitte der Startseite sortieren und einzeln ausblenden; die Bereiche bleiben in der Navigation erreichbar. Dazu kommen die Anordnung auf großen Bildschirmen und eine Begrüßung in beiden Sprachen, `{name}` setzt den Vornamen der angemeldeten Person ein. Die Vorschau besteht aus denselben Bausteinen wie die Startseite und zeigt jede Änderung sofort für Handy und Computer. Nach dem Speichern gilt sie für alle Mitglieder. Hochgeladene Fotos werden über den geschützten Mitgliederbereich ausgeliefert.

Auf der Anmeldung und der Einladung steht der Vereinsname aus den Website-Einstellungen wie auf einem Plakat, je nach Länge in einer bis drei Zeilen und immer vollständig. Dazu kommt das Logo der Website oder, solange es keines gibt, ein Wappen mit den Anfangsbuchstaben.

Hell oder dunkel stellt jede Person unter **Einstellungen → Darstellung** für ihren Browser ein. Ohne Auswahl gilt die Einstellung des Geräts.

## Nachrichten

Im Posteingang können Mitglieder Personen aus ihren Teams und das Vereinsbüro anschreiben. Trainer können außerdem Nachrichten an betreute Teams und die Trainergruppe senden. Vorstand und Vereinsadmins können alle Teams, einzelne Rollen oder den gesamten Verein erreichen. Vor dem Senden an eine Gruppe zeigt eine Vorschau, wie die Nachricht ankommt und an wen sie geht. Antworten an eine Ankündigung gehen privat an die absendende Person. Das Vereinsbüro sieht sein eigenes Postfach; persönliche Nachrichten zwischen anderen Mitgliedern bleiben privat.

## Installation und Benachrichtigungen

Im CMS **Einstellungen → App & Benachrichtigungen** und im Mitgliederbereich **Einstellungen** öffnen. In unterstützten Browsern lässt sich die App dort installieren. Auf iPhone und iPad in Safari über **Teilen → Zum Home-Bildschirm** hinzufügen, anschließend über das neue Symbol öffnen und in der App auf **Benachrichtigungen aktivieren** tippen. Auch die geführte Tour endet mit dieser Anleitung und kann in den Einstellungen neu gestartet werden.

Mitglieder wählen pro Gerät Nachrichten, Training und Spiele, Neuigkeiten und Taktiken. Im CMS wählt der Inhaber Website-Anfragen und Nachrichten fürs Vereinsbüro. Benachrichtigungen zeigen auf dem Sperrbildschirm keine Nachrichtentexte oder Personenprofile. Private Inhalte werden nicht für die Offline-Nutzung gespeichert.

Der CMS-Inhaber kann Favicon sowie CMS- und Mitglieder-Appsymbol separat aktualisieren oder auf die Standardwerte zurücksetzen. Die Symbole sind öffentliche Markenbilder. Details zur Installation und zu Push: [Workspace-Apps](workspace-apps.md).
