# Shop und Zahlungen

Für den konkreten Auftrag Anbieter, Sortiment, Währungen, Versand, Steuern und Rückabwicklung festlegen. Einen geeigneten Zahlungs-/Commerceanbieter auswählen und dessen aktuelle offizielle Integration verwenden.

Preise und Berechtigungen auf dem Server berechnen. Checkout-Sitzungen serverseitig erzeugen, Webhook-Signatur prüfen, Ereignisse idempotent verarbeiten. Eine Weiterleitung auf eine Erfolgsseite ist kein Zahlungsnachweis.

Bestellungen, Zahlstatus und Zustellung dauerhaft speichern. Private Downloads erst nach serverseitiger Berechtigungsprüfung freigeben. Kundendaten und Bestelldokumente nicht in den öffentlichen Medien-Store legen.

Im Sandboxmodus erfolgreiche Zahlung, Abbruch, verspäteten/doppelten Webhook, Rückerstattung und unberechtigten Download prüfen. Die dafür nötigen Anbieterressourcen gehören dem neuen Projekt.

### Vorlagen und Preisregeln

Das native optionale Commerce-Modul enthält jetzt Produktgruppen, Dienstleistungen, feste inklusive Steuerregeln, Ländergebiete und private PDF-Originale. Einrichtung und Grenzen: [Vorlagen und Sortiment](../business-studio.md). Ein eigener Zugang bei Stripe oder PayPal, Webhooks und ein freigegebener Testkauf bleiben Voraussetzung.

## Zahlungsanbieter wählen

| | Stripe (Vorgabe) | PayPal direkt |
| --- | --- | --- |
| Passt, wenn | Karte gebraucht wird, PayPal nur zusätzlich | der Betrieb nur ein PayPal-Geschäftskonto hat und kein Stripe-Konto will |
| Schalter | keiner, oder `COMMERCE_PAYMENT_PROVIDER=stripe` | `COMMERCE_PAYMENT_PROVIDER=paypal` |
| Webhook | `<Website-Adresse>/api/commerce/webhook` | `<Website-Adresse>/api/commerce/paypal/webhook` |

Beide verwenden dieselben Produkte, Bestände, Bestellungen, Mails und Belege. Jede Bestellung merkt sich ihren Anbieter: Nach einem Wechsel laufen ältere Bestellungen und Erstattungen über den bisherigen weiter, solange dessen Zugang gespeichert bleibt. Bestehende Projekte ohne den Schalter bleiben bei Stripe.

### PayPal anbinden

Test und Echtbetrieb liegen nebeneinander und werden nie gemischt. In der Produktion gilt der echte Zugang, in jeder anderen Umgebung der Testzugang. Fehlt vom passenden Zugang ein Teil, bleibt die Kasse zu.

| | Test | Echtbetrieb |
| --- | --- | --- |
| Client-ID | `PAYPAL_SANDBOX_CLIENT_ID` | `PAYPAL_LIVE_CLIENT_ID` |
| Secret | `PAYPAL_SANDBOX_CLIENT_SECRET` | `PAYPAL_LIVE_CLIENT_SECRET` |
| Webhook-ID | `PAYPAL_SANDBOX_WEBHOOK_ID` | `PAYPAL_LIVE_WEBHOOK_ID` |

1. Im [PayPal Developer Dashboard](https://developer.paypal.com/dashboard/) je eine App für Test und Echtbetrieb anlegen. Beide gehören dem Betrieb, dessen Website verkauft.
2. In jeder App den Webhook mit der endgültigen Adresse eintragen. PayPal folgt keinen Weiterleitungen: Leitet die Domain auf `www` um, gehört `www` in die Adresse.
3. Diese Ereignisse auswählen: `CHECKOUT.ORDER.APPROVED`, `PAYMENT.CAPTURE.COMPLETED`, `PAYMENT.CAPTURE.PENDING`, `PAYMENT.CAPTURE.DECLINED`, `PAYMENT.CAPTURE.REFUNDED`, `PAYMENT.CAPTURE.REVERSED`. Den älteren Namen `PAYMENT.CAPTURE.DENIED` versteht der Server auch. Andere Ereignisse nimmt er an, ohne etwas zu tun.
4. Werte und `COMMERCE_PAYMENT_PROVIDER=paypal` auf dem Server speichern und neu veröffentlichen. **Shop → Was noch fehlt** nennt, was offen ist.
5. Testkäufe durchführen, danach `COMMERCE_CHECKOUT_ENABLED=1` setzen.

Jede Meldung wird mit ihrem unveränderten Wortlaut bei PayPal geprüft. Abgelehnte Meldungen stehen mit Art und Grund im Serverprotokoll, ohne Kundendaten. Betrag, Währung und Bestellnummer müssen zur gespeicherten Bestellung passen. Bei Versand kommt die Lieferadresse aus PayPal in die Bestellung, bei Abholung fragt PayPal keine ab. Erstattet wird im PayPal-Konto; die Meldung aktualisiert Bestellung und Beleg.

### Testkauf

Zwei Sandbox-Konten mit dem Land des Betriebs verwenden, eines zum Verkaufen und eines zum Kaufen. Je einen Kauf mit Versand und mit Abholung durchspielen, dazu Abbruch, abgelehnte Zahlung, Teil- und Vollerstattung, Beleg und alle Mails. Nach dem Start einen kleinen echten Kauf machen und erstatten; das prüft auch die Webhook-Adresse der Live-Domain. Die automatischen Tests des Starters verwenden nachgebaute Antworten und ersetzen diesen Testkauf nicht.

## Versand und Abholung

Am Produkt steht unter **Wie kommt es zum Kunden?** Versand, Abholung oder beides. Ohne Angabe gilt Versand wie bisher. Abholort, Hinweis und englischen Hinweis unter **Shop → Versand und Steuern → Abholung** eintragen; ohne Abholort bietet der Shop keine Abholung an.

Im Warenkorb wählt der Kunde den Weg, wenn beide möglich sind. Abholung kostet nichts und braucht kein Lieferland. Haben die Produkte keinen gemeinsamen Weg, nennt der Warenkorb sie und bittet um zwei Bestellungen. Die Bestellung speichert Abholort und Hinweis, wie sie beim Kauf galten. **Als abholbereit markieren** schickt eine eigene Mail; ihren Text ändern Sie unter **Vorlagen**.

## Angaben am Preis

| Angabe | Woher |
| --- | --- |
| Umsatzsteuer | Steuerregel des Produkts; bei einem Kleinunternehmerprofil ohne Steuersatz |
| Versandkosten | Liefergebiete, nur bei Produkten mit Versand |
| Grundpreis je kg, l, m oder m² | **Inhalt** und **Einheit** am Produkt |
| Lieferzeit | **Lieferzeit von … bis** unter Versand und Steuern |
| Hergestellt von | **Varianten, Hersteller, Englisch, Adresse** am Produkt |
| EU-Mitteilung zur gesetzlichen Gewährleistung | erscheint im Warenkorb, sobald der Shop an Verbraucher verkauft und Waren enthält |

Die Mitteilung unter `public/legal/` ist die unveränderte Datei der Europäischen Kommission, in Deutsch und Englisch. Nicht umfärben, beschneiden oder nachbauen. Der Bestellknopf heißt „Zahlungspflichtig bestellen“ beziehungsweise „Order with obligation to pay“. Welche Angaben ein Betrieb für seine Waren braucht, klärt er selbst oder mit fachlicher Beratung; der Starter prüft das nicht. Eine Herstellergarantie mit GARAN-Kennzeichen ist nicht eingebaut.

## Vorschau und Sichtbarkeit

Oben im CMS unter **Shop** lässt sich der veröffentlichte Shop direkt ein- oder ausblenden. Der Schalter übernimmt keine ungespeicherten Inhalte. Unter **Einrichtung** öffnen Sie die Vorschauen für Kasse, Zahlungsstatus, E-Mails und Musterrechnung. Als Beispiel markierte Produkte lassen sich im Warenkorb prüfen. Der Zahlungsendpunkt lehnt sie ab. Im Warenkorb bleibt eine Position stehen, während die Menge neu getippt wird; entfernt wird sie nur über **Entfernen**.

Empfehlungen pflegen Sie im Editor mit dem Abschnitt **Empfehlungen** (**Abschnitt einfügen → Angebot**). Wählen Sie die passende Kennzeichnung pro Link und prüfen Sie die Zieladresse vor der Veröffentlichung.

## Veröffentlichung

Verbrauchershops können unter **Einstellungen → Shop** die Widerrufsfunktion einschalten. Nach dem Veröffentlichen führt **Vertrag widerrufen** im Fußbereich zum Formular. Der Kunde prüft seine Angaben und bestätigt den Widerruf. Der Vorgang erscheint mit Eingangszeit im Anfragepostfach. Dort ist der Status der Bestätigung sichtbar und der Versand lässt sich bei einem Fehler erneut versuchen. Lassen Sie die Funktion auch bei einer Verkaufspause erreichbar, solange Kunden einen Widerruf einreichen können. Testen Sie die E-Mail mit dem vorgesehenen SMTP-Konto vor Verkaufsstart. [§ 356a BGB](https://www.gesetze-im-internet.de/bgb/__356a.html)

Test- und Live-Zahlungen verwenden getrennte Zugänge, Webhooks und Datenbestände. Mit Stripe lässt sich PayPal zusätzlich über den eigenen Stripe-Händlerzugang anbieten, sobald diese Zahlungsart dort freigeschaltet ist. [Stripe-Testmodus](https://docs.stripe.com/test-mode) · [PayPal in Stripe Checkout](https://docs.stripe.com/payments/paypal)
