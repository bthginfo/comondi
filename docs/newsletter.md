# Newsletter und Webanalyse

## Auf einer neuen Website einrichten

1. Anbieteranschrift, veröffentlichte Domain und Impressum prüfen. Unter **Einstellungen → E-Mail-Versand** den Mailversand der Website einrichten, mit einem Postfach des Kunden, und eine Testnachricht an die eigene Adresse senden.
2. **Newsletter → Einrichtung** führt durch fünf Punkte: Absender, E-Mail-Versand, Name des Mailanbieters, „Newsletter eingeschaltet“ und den Anmeldeabschnitt. Der Name des Anbieters steht danach in der Datenschutzerklärung.
3. Auf der gewünschten Seite den Abschnitt **Newsletter-Anmeldung** einfügen und die Seite veröffentlichen. Soll das Formular zu einer Gruppe gehören, die Kennung der Gruppe in den Abschnitt übernehmen: **Leser → Gruppen → Mehr → Bearbeiten**, sobald dort „Anmeldung auf der Website möglich“ eingeschaltet ist. Ein leeres Gruppenfeld ist die allgemeine Anmeldung.
4. Mit einer eigenen Testadresse anmelden. Sie steht unter **Leser** zunächst unter „Warten“ und liest erst mit, wenn der Link in der E-Mail bestätigt ist. Offene Anmeldungen laufen nach 48 Stunden ab.
5. Unter **Ausgaben** eine Ausgabe schreiben. Der Brief wird direkt beschrieben, daneben steht die Mail am Handy. Bilder brauchen eine Beschreibung, sonst fehlen sie in der Mail. Ziele von Knöpfen kommen aus den eigenen Seiten oder sind eine Adresse mit `https://`.
6. Unten auf der Ausgabe steht der Weg zum Versand: **Test an mich**, **Empfänger ansehen**, **Senden**. Gesendet wird erst, wenn die Adressliste bestätigt ist.
7. Versandstand und Abmeldelink mit der eigenen bestätigten Testadresse prüfen. SPF, DKIM und DMARC der Absenderdomain nach den Angaben des Mailanbieters einrichten und die signierten Abmelde-Header beim produktiven Anbieter prüfen.

## Test an mich

Der Test schickt die gesicherte Ausgabe einmal an die eigene E-Mail-Adresse aus den Einstellungen, mit „Test:“ vor dem Betreff. Eine andere Adresse nimmt der Server nicht an. Leser, Zahlen und der Stand der Ausgabe ändern sich nicht. Höchstens fünf Tests in der Stunde (`src/app/api/admin/newsletter/route.ts`, `sendTest` in `src/lib/newsletter/service.ts`).

## Versand und Messung

Der Hintergrundversand nutzt die Vercel Queue dieser Website und deren bestehenden Cleanup-Cron als Rückfallebene. Die Produktion benötigt ein eigenes `AUTH_SECRET` und `CRON_SECRET`. Die Queue erhält eine signierte Wecknachricht ohne Empfängeradresse. Kommt sie nicht an, beginnt der Versand erst mit dem Cron um 03:00 UTC (`vercel.json`) oder sofort mit **Jetzt weitersenden**. Bestätigte Adressen werden vor jeder Zustellung geprüft. Bei einem unklaren SMTP-Ergebnis wird die Nachricht zur Vermeidung von Dubletten als unklar angezeigt. Ist der Mailserver nicht erreichbar oder lehnt er vorübergehend ab, wartet der Versand 5, 15, 60 und 240 Minuten und gilt nach dem fünften Versuch als fehlgeschlagen; **Jetzt weitersenden** versucht es sofort. **Anhalten** stoppt eine laufende Sendung. Bestätigte Empfänger können weitere Gruppen abonnieren und bestätigen jede Gruppe per E-Mail; Einwilligung und Abmeldelink bleiben bestehen.

**Besuche** zeigt zusammengefasste Anmeldungen, Bestätigungen, Abmeldungen und vom Mailserver angenommene Nachrichten im gewählten Zeitraum. Das Modul speichert keine personalisierte Lese- oder Klickstatistik. „Besuche dieser Ausgabe zählen“ ist freiwillig und ergänzt Kampagnenparameter ausschließlich an Links zur eigenen Website; gezählt wird nach Zustimmung zur Statistik.

## Schreiben ohne Verlust

Entfernte Absätze und gelöschte Entwürfe holt **Rückgängig** zurück. Ungesichertes bleibt erhalten, solange das Fenster offen ist. Wurde dieselbe Ausgabe woanders geändert, bietet das CMS an, die eigene Fassung als neue Ausgabe zu behalten. „Mit der letzten Ausgabe beginnen“ und „Als neue Ausgabe kopieren“ übernehmen Aufbau und Aussehen.

Der Abschnitt **Newsletter und Webanalyse zum Ausprobieren** verwendet Beispieldaten. Er zeigt weder Kundendaten, noch schaltet er Statistik oder Versand ein.
