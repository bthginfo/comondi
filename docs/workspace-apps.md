# Installierbare Arbeitsbereiche

Das CMS lässt sich bei jeder neuen Website als eigene App installieren. **Einstellungen → App & Benachrichtigungen** öffnet die Einstellungen für dieses Gerät; Redaktion und Shop-Team finden sie unter **Mein Zugang**. Bei aktivierter Vereinsverwaltung hat `/members` eine zweite, getrennte App. Beide bleiben online: Der Service Worker speichert keine privaten Seiten, Bilder, Nachrichten oder Antworten.

Chrome, Edge und andere unterstützte Browser bieten **Installieren** in der App oder im Browsermenü. Auf iPhone und iPad in Safari über **Teilen → Zum Home-Bildschirm** hinzufügen und dann das neue Symbol öffnen. Erst dort auf **Mitteilungen aktivieren** tippen.

Push wird pro Gerät nach einer ausdrücklichen Auswahl freigeschaltet. CMS-Inhaber können Website-Anfragen und, bei aktiviertem Club, Nachrichten fürs Vereinsbüro auswählen. Mitglieder können Nachrichten, Termine, News und bei freigeschaltetem Coach Studio Taktiken abonnieren. **Testmitteilung senden** prüft die Zustellung zum eigenen Gerät. Sperrbildschirme zeigen nur den Ereignistyp, keine Texte oder Namen. Das Postfach bleibt die zuverlässige Quelle, wenn das Betriebssystem Push verzögert, blockiert oder nicht unterstützt.

Für Push ist kein externer API-Schlüssel nötig. Die Site erzeugt einen eigenen VAPID-Schlüssel und verschlüsselt den privaten Teil sowie die Geräteabonnements mit `AUTH_SECRET`. Keine Schlüssel zwischen Projekten kopieren. Die produktive Site-URL in den CMS-Einstellungen auf die tatsächliche HTTPS-Adresse setzen. Abmeldung oder Geräte-Deaktivierung entfernt das Abonnement aus der Site; eine Neuinstallation kann eine erneute Freigabe erfordern.

## Rundgang und Hilfe

Beim ersten Anmelden in einem Browser bietet das CMS einen Rundgang an, danach steht er im Menü unter dem Namen der Website und in den App-Einstellungen („Neu starten“). Er hat vier Schritte: Seite wählen, antippen, ändern, veröffentlichen (Redaktion: sichern). Redaktion und Shop-Team sehen zusätzlich, wie das CMS als App auf das Gerät kommt. Schritte, die der Zugang nicht öffnen darf, entfallen (`src/components/admin/guided-tour.tsx`).

Alles Weitere erklärt die **Hilfe** mit bebilderten Anleitungen für die Rolle und die eingeschalteten Bereiche, jede mit „Im CMS zeigen“ ([Bebilderte Anleitungen](help-guides.md)).

## Symbole für Browser und App

Unter **Einstellungen → App & Benachrichtigungen → Symbole** lädt der Inhaber das Symbol im Browser-Tab und das Symbol der Verwaltung hoch, bei eingeschalteter Vereinsverwaltung auch das des Mitgliederbereichs. Das Symbol im Browser-Tab steht zusätzlich unter **Design → Logo**. Geeignet ist ein gut erkennbares, quadratisches Bild als PNG, JPEG, WebP oder AVIF bis 3 MB. Symbole sind öffentlich und gelten sofort, ohne Veröffentlichung. Die App erzeugt die Varianten für Browser, Apple-Startbildschirm und maskierbare Appsymbole. Installierte Symbole können vom Betriebssystem zwischengespeichert werden.

## Abnahme

Teste beide freigegebenen Manifeste, Scope und Start-URL, die Symbole in allen Varianten, den Neustart des Rundgangs, die tatsächlichen Rollen und einen berechtigten Gerätetest in einem unterstützten Browser. Benenne klar, wenn lediglich Web-Push-API und Service Worker geprüft wurden und kein reales Handy verfügbar war. Aktiviere keine Benachrichtigung ungefragt auf fremden Geräten.
