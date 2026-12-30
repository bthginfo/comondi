# Coach Studio

Eine Taktiktafel für das Training: Spieler aufs Feld setzen, Wege zeichnen, abspielen, teilen. Das Modul wird nur bei Bedarf im jeweiligen Website-Projekt aktiviert.

```sh
node scripts/create-site.mjs --name "SV Beispiel" --out "../sv-beispiel" --features coach-studio
```

Alternativ im Projektbriefing `modules.coachStudio.enabled` auf `true` setzen. In einem vorhandenen Workspace kann der Eigentümer unter **Einstellungen → Funktionen → Coach Studio** einschalten und den Entwurf speichern. Es erscheint dann im Menü unter den Werkzeugen als **Coach Studio**.

## Sportart

Zwölf Sportarten haben ihr eigenes, maßstäbliches Feld samt Trikots, Material, Begriffen und Vorlagen: Rugby, Fußball, Futsal, Handball, Basketball, Volleyball, Hockey, Eishockey, American Football, Tennis, Tischtennis und Badminton. Die Sportart wird in den Einstellungen beim Schalter des Moduls gewählt, im Briefing unter `modules.coachStudio.sport` (Werte in `src/lib/coach/sport-ids.mjs`). Fehlt die Angabe, gilt Rugby. Jede Taktik merkt sich ihre Sportart; ein späterer Wechsel ändert vorhandene Taktiken nicht.

## Eine Taktik zeichnen

Unter **Neue Taktik** beginnt man mit einem leeren Feld oder einer Vorlage, mit eingerichtetem Assistenten auch mit einer Beschreibung in Worten. Danach reichen drei Handgriffe:

1. **Spieler**, **Gegner** oder **Ball** wählen und auf den Platz tippen. Jeder Tipp setzt die nächste Nummer, Ziehen verschiebt.
2. Den **Stift** nehmen und von einem Spieler aus ziehen: Das wird sein Laufweg, vom Ball aus ein Pass. Die nächste Phase entsteht dabei von selbst, und die Bewegung läuft einmal vor.
3. **Abspielen**. Der Filmstreifen zeigt alle Phasen. Man ordnet sie durch Ziehen und ändert mit einem Tipp auf die Sekunden das Tempo.

Laufwege sind durchgezogen, Pässe gestrichelt, Schüsse und Kicks doppelt gezeichnet. Sie bleiben mit Spieler, Ball und Empfänger verbunden, auch wenn man diese später verschiebt. **Phase im Einzelnen** enthält Standzeit, Bogen und Ballflug, **Angaben zur Taktik** Lernziel, Spielerzahl, Feldgröße, Material, Dauer und Steigerung.

Alles geht auch ohne Ziehen. Pfeiltasten springen von Element zu Element, Enter nimmt eines auf, die Pfeile bewegen es, Enter setzt es ab. **Hilfe und Tasten** zeigt die Bedienung mit laufenden Beispielen und alle Tastenkürzel.

Unter **Ansicht** wechselt man zwischen Draufsicht und **Tribüne** (räumlicher Blick), zwischen Platz und Tafel, dreht das Feld und blendet Namen oder Wege aus. Zwei Finger, Strg mit dem Mausrad oder die Tasten + und − holen das Feld näher heran. Diese Wahl gilt für das eigene Gerät und ändert die Taktik nicht.

## Sichern

**Sichern** oder Strg/⌘ + S legt den Stand im Workspace ab; daneben steht, wann das zuletzt geschah. Bis dahin hält der Browser eine Kopie auf dem Gerät. Nach einem Neuladen, einem gesperrten Handy oder einem Verbindungsabbruch bietet der Editor sie an. Wurde die Taktik inzwischen an anderer Stelle gesichert, lässt sich die Kopie nur als neue Taktik ablegen, damit nichts überschrieben wird. Antwortet der Server nicht oder ist man inzwischen abgemeldet, bleibt die Taktik offen stehen: in einem neuen Tab anmelden, dann **Erneut versuchen**. Die letzten 60 Schritte lassen sich zurücknehmen.

## Teilen

**Teilen** erstellt einen befristeten Link samt QR-Code zum Ansehen oder Mitbearbeiten. Der Eigentümer sieht alle gültigen Links und sperrt sie einzeln. Wer mitbearbeitet, schreibt in dieselbe Taktik; vor jeder Änderung wird die gesicherte Fassung geprüft.

Die Ansicht für das Team füllt den Bildschirm mit dem Feld. Ein Tipp spielt ab, ein Wisch geht zur nächsten Phase, zwei Finger zoomen. Die Kamera zeigt den Ausschnitt, den die Phase braucht, und geht mit; **Ansicht → Ganzer Platz** hält das ganze Feld im Bild. Ist die Vereinsverwaltung eingeschaltet, lässt sich eine Taktik außerdem einem Team zuweisen und erscheint in dessen Mitgliederbereich.

## Mitnehmen und drucken

Das Menü **Mehr** im Editor erzeugt drei Dateien:

- **Als PDF**: eine Übersicht mit allen Phasen und den Angaben zum Training, danach ein Blatt je Phase, so wie auf dem Bildschirm.
- **Als PDF zum Drucken**: derselbe Aufbau als Zeichnung auf weißem Papier.
- **Als Datei zum Abspielen**: eine HTML-Datei mit Feld, Wiedergabe und allen Phasen, ohne Internet und ohne weitere Dateien. Ohne Skripte oder ausgedruckt zeigt sie die Phasen als Bilder.

## In eigene Seiten einbauen

Entwickler setzen eine Taktik mit den Bausteinen des Studios in jede Seite; außen steht dabei die Klasse `embeddedBoard` aus `studio.module.css`, die Farben und Maße mitbringt.

- `CoachMotionPitch` zeigt eine Taktik und lässt sie laufen, `CoachPicture` ein kleines Bild mit dem Ausschnitt, in dem gespielt wird.
- `CoachBoard` (`src/components/coach/coach-board.tsx`) ist die Tafel mit allen Werkzeugen, `CoachTransport` die Wiedergabe in einer Zeile dazu. Beide lassen sich auch in einer öffentlichen Demo ohne CMS verwenden.

## KI-Assistent

Der Coach-Assistent liest die aktuelle Taktik und schlägt Änderungen an Aufstellung, Bewegungen, Phasen oder Trainingsplan vor. Der Eigentümer prüft und übernimmt den Vorschlag im Entwurf. Der Assistent benötigt das separat aktivierte KI-Modul und einen [eigenen serverseitig konfigurierten Anbieter](ai-assistant.md).
