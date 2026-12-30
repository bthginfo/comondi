# Optionaler CMS-Assistent

Der Assistent steckt im Feld **„Was möchten Sie ändern?“** (Strg/⌘ K, am Handy der runde Suchknopf) und in der Leiste des Editors; einen schwebenden Knopf gibt es nicht. Er beantwortet Fragen zum gespeicherten Stand, überarbeitet ausgewählte Texte und bereitet neue Seiten, Social-Beiträge und Ideen vor. Jeder Vorschlag bleibt zunächst eine Vorschau, erst die ausdrückliche Übernahme ändert den Arbeitsstand. Es wird nichts automatisch gespeichert oder veröffentlicht.

**Ohne eingeschaltetes Modul oder ohne KI-Anbieter** schlägt er im Gespeicherten nach: Er findet Seiten, Beiträge, Bestellungen, Anfragen oder Rechnungen und öffnet die passende Stelle, mit einem Satz dazu, was für frei formulierte Antworten noch fehlt. Erst mit Modul und Anbieter schreibt er.

## Freischalten

Das Modul ist unabhängig vom Website-Profil und vom Social-Studio. Fehlende Einstellungen bedeuten aus. Bei neuen Projekten `--features ai-assistant` beziehungsweise `--ai-assistant` verwenden. Mehrere optionale Funktionen lassen sich kombinieren:

```sh
node scripts/create-site.mjs --name "Eigenes Studio" --out "../eigenes-studio" --profile services --features social-studio,ai-assistant
```

Im Briefing entspricht dies `"modules": { "aiAssistant": { "enabled": true } }`; auch die Kurzform `"aiAssistant": true` wird akzeptiert. Ein explizites `false` bleibt ohne positiven CLI-Schalter erhalten. In einer bestehenden Website unter Einstellungen → Funktionen einschalten und den Entwurf speichern. Die private Freigabe richtet sich nach dem gespeicherten Website-Entwurf, nicht nach einer öffentlichen Veröffentlichung.

Nur `{ "enabled": true }` steht im öffentlichen Website-Inhalt. Anbieter, Modell, Schlüssel und Chatverlauf gehören nicht in `config.modules`. Ein eigener OpenAI- oder Anthropic-Zugang und ein passendes Modell werden ausschließlich serverseitig eingerichtet. Die API gibt nur den Einrichtungsstatus zurück, niemals einen Schlüssel. Dafür gibt es `CMS_AI_PROVIDER` (`openai` oder `anthropic`), `CMS_AI_MODEL` und den passenden Schlüssel `OPENAI_API_KEY` oder `ANTHROPIC_API_KEY`. Aktivieren allein verbindet keinen Dienst: Ohne Anbieter wird keine Generierungsanfrage gesendet.

Die Einrichtung eines eigenen kostenpflichtigen Anbieters ist eine gesonderte Entscheidung. Die Starter-Aktivierung richtet kein Konto ein, erzeugt keinen Schlüssel und führt keine bezahlten Testanfragen aus.

## Was er kann

**Fragen.** Antworten kommen aus dem gespeicherten Stand der Bereiche, die der Zugang öffnen darf, mit den gefundenen Einträgen als Beleg. Änderungen, die noch nicht gesichert sind, stehen nicht darin; das sagt die Antwort dazu. Eine gewünschte Aktion bereitet er als Karte vor, ausgeführt wird sie erst nach „Ausführen“. Beispielfragen stammen aus der eigenen Website.

**Text umschreiben.** Im Editor bietet die Leiste bei einem ausgewählten Text „Kürzer“, „Freundlicher“ und „Fehler prüfen“; der Vorschlag steht an der Stelle selbst mit „Übernehmen“, „Noch einmal“ und „Verwerfen“. Beim Übernehmen werden Ziel und Originaltext erneut geprüft: Wurde der Text inzwischen geändert, braucht es einen neuen Vorschlag. Rückgängig nimmt die Übernahme zurück. Unbekannte Fakten bleiben unbekannt.

**Seite aufbauen** entwirft Seitennamen, freie Adresse, Beschreibung und einen geordneten Aufbau aus verfügbaren Abschnitten. Die Bibliothek wird serverseitig auf das aktive Profil und dessen Module begrenzt. Vor der Übernahme ist alles sichtbar; beim Bestätigen werden Adresse, Bibliothek, Grenzen und der aktuelle Entwurf erneut geprüft. Fremde Beispielbilder, Links und Standardinhalte werden nicht ungeprüft übernommen. Die Seite kommt in einem Schritt dazu, der sich zurücknehmen lässt. Menü, bestehende Seiten und öffentliche Website bleiben, wie sie sind.

**Social-Beitrag und Ideen.** Der Entwurf zeigt Bildtext, Kurztext und Begleittext. Mit eingeschaltetem Social-Studio wird daraus auf Wunsch ein ungespeicherter Entwurf im aktuellen Markenlook; ein offenes ungespeichertes Design wird nur nach Rückfrage verlassen. Ohne Social-Studio lässt sich der Text kopieren.

## Was an den Anbieter geht

- Beim Umschreiben, bei Seiten, Beiträgen und Ideen nur der ausgewählte Text, die eigenen Angaben dazu und neutrale Beschreibungen verfügbarer Abschnitte.
- Bei **Fragen** liest das Modell die Einträge, nach denen gefragt wird. Wer nach einer Anfrage oder Bestellung fragt, übermittelt deren Inhalt (auch Name, E-Mail-Adresse und Nachricht) an den eingerichteten Anbieter. Dafür braucht es eine passende Vereinbarung mit diesem Anbieter und einen Satz in der Datenschutzerklärung. Zugangsdaten, Schlüssel und Passwörter gehören nicht zu den lesbaren Bereichen (`src/lib/server/assistant/workspace-core.ts`, `workspace-next-read.ts`).
- Ohne Modell bleibt jede Antwort auf dem eigenen Server.

Die API schützt Sitzung, Ursprung, Modulfreigabe, Eingabeschema, Anfragehäufigkeit und Laufzeit. Abbruch und erneuter Versuch erhalten die Eingabe. Ein Anbieterfehler wechselt niemals heimlich zu einem simulierten Ergebnis.

Der Assistent umgeht keine Anmeldung bei Instagram, TikTok oder anderen Anbietern. Er führt zur passenden Einrichtung; Zustimmung und Zielkontowahl erfolgen über den vorhandenen offiziellen Connector. Zahlungsfreigaben, Erstattungen, Preisänderungen, Antworten auf Anfragen und Veröffentlichungen werden nicht automatisch ausgeführt. Eine Shop-Hilfe ersetzt keine Einrichtung und Prüfung des Zahlungsanbieters.

Vorschläge auf konkrete Angaben, Stil und Aussage prüfen. Der Assistent ist kein Werkzeug für unbeaufsichtigte Änderungen an Rechtstexten, Referenzen oder ganzen Websites. Personenbezogene oder vertrauliche Inhalte nur nach einer passenden Vereinbarung mit dem tatsächlich verwendeten Anbieter übermitteln.

## Öffentliche Beispiele

Der öffentliche CMS-Browser verwendet ausschließlich einen getrennten lokalen Demo-Adapter. Er trägt immer den Hinweis **Beispiel · keine echte KI-Verbindung**. Vorgefertigte Vorschläge lassen sich lokal übernehmen, bearbeiten, zurücknehmen und zurücksetzen. Es gibt weder eine Anfrage an `/api/admin/assistant` noch eine Verbindung zu einem KI-Anbieter. Ein erzeugter Demo-Post ist lokal bearbeitbar und als JSON-Entwurf herunterladbar. Beispiele haben keinen Zugriff auf echte Anfragen, Bestellungen oder Social-Konten.

Der Abschnitt **KI-Assistent zum Ausprobieren** (`assistant-showcase`) stellt den optionalen Nutzen unabhängig vom normalen CMS-Beispiel vor. Er ist für Unternehmens- und Creator-Profile verfügbar und vollständig im Editor bearbeitbar. Der Abschnitt selbst ist eine öffentliche Simulation; das Hinzufügen aktiviert kein privates Modul und keinen Anbieter. Die neutralen Vorgaben enthalten keine Kundenmarke oder fremden Ressourcen.

Die Demo eignet sich zum Ausprobieren der Bedienung. Sie belegt keine Antwortqualität eines Anbieters und enthält keine automatische Veröffentlichung auf Instagram oder anderen Plattformen.

## Prüfung

Generatorprüfungen sichern ausgeschaltete Vorgaben, die fünf Profile, kombinierte Opt-ins, explizites `false` und den Ausschluss privater Konfigurationsfelder. Die Serveradapter werden mit einem simulierten SDK-Modell geprüft; dabei entstehen keine Anbieteraufrufe. Vor einer realen Kundennutzung zusätzlich den eigenen freigegebenen Anbieter mit bewusst gewählten Testinhalten prüfen. Öffentliche Demo und echte Verbindung müssen dabei weiterhin klar getrennt bleiben.

## Provider-Vertrag geprüft (2026-11-02)

Die Provider-Ausgabe nutzt ein separates striktes JSON-Schema. Jede Eigenschaft ist verpflichtend; Abschnitte ohne Listeneinträge liefern `items: []`. Die Varianten verwenden `anyOf` statt `oneOf`. Interne CMS-Pläne behalten ihre bisherigen optionalen Felder und werden nach der Provider-Antwort erneut gegen die erlaubten Abschnitte, Ziele und Aktionen geprüft.

Vertragstests führen die tatsächlich installierten OpenAI- und Anthropic-SDKs mit abgefangenen HTTP-Antworten aus. Sie prüfen den ausgehenden Anfragekörper und das Einlesen von Seitenplänen. Dabei wird kein echter KI-Dienst aufgerufen. OpenAI-Datenspeicherung bleibt ausgeschaltet; der Anthropic-Fallback besitzt nur das interne JSON-Formatierungswerkzeug und keine schreibenden CMS-Werkzeuge. Ein echter Provider-Aufruf bleibt vom eigenen Schlüssel, Modellzugang und der bewussten Einrichtung abhängig.
