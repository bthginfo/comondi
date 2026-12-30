# Schriften der Entwürfe 6 bis 8

Alle Dateien sind Teilmengen frei lizenzierter Schriften (SIL Open Font License 1.1). Der Lizenztext liegt je Schrift als `NAME-LICENSE.txt` daneben und muss bei einer Weitergabe dabeibleiben. Keine der Copyright-Zeilen nennt einen geschützten Schriftnamen („Reserved Font Name“).

| Entwurf | Aufgabe | Schrift | Achsen in der Datei | Herkunft |
| --- | --- | --- | --- | --- |
| 6 Schaufenster | Überschriften | Mozilla Headline | Stärke 500–700, Breite 75–100 | github.com/mozilla/mozilla-type-family |
| 6 Schaufenster | Text | Familjen Grotesk | Stärke 400–700 | github.com/Familjen-Sthlm/Familjen-Grotesk |
| 7 Verzeichnis | Überschriften | Strichpunkt Sans | Stärke 400–600, Breite 100–200 | github.com/strichpunkt-design/Strichpunkt_Sans |
| 7 Verzeichnis | Text | Akt | Stärke 400–700 | github.com/dimgrenev/akt |
| 8 Ausgabe | Überschriften | Savate | Stärke 600–900 | Google Fonts, Familie Savate |
| 8 Ausgabe | Text | Schibsted Grotesk | Stärke 400–800 | github.com/schibsted/schibsted-grotesk |

Je Schrift gibt es `NAME-latin.woff2` (Grundzeichen, wird bei Entwurf 6 bis 8 vorab geladen) und `NAME-latin-ext.woff2` (weitere lateinische Zeichen, lädt der Browser nur bei Bedarf).

## Änderungen gegenüber den Originalen

- Zeichenumfang, Achsen und Schriftfunktionen sind auf das Verwendete gekürzt (fontTools `subset` und `instancer`).
- Strichpunkt Sans: Der Schrägstrich in der Null ist entfernt, Preise und Telefonnummern lesen sich dadurch ruhiger.
- Mozilla Headline: Die Null benutzt die Form des großen O.

Der Ordnername trägt die Fassung, weil die Dateien ein Jahr lang im Browser bleiben (`next.config.ts`). Geänderte Dateien gehören in einen neuen Ordner; der Pfad steht einmal in `src/lib/design-typefaces.ts` und in den `@font-face`-Regeln von `src/styles/variant-showcase.css`, `variant-directory.css` und `variant-issue.css`.
