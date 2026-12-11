# Präsentations-Studio

Optionales Modul, standardmäßig aus. Im CMS entstehen Präsentationen im Look der Website: Farben, Logo, Schrift, Name, Claim und Fußzeile kommen automatisch aus **Design** und **Einstellungen**. Mehrere Personen bearbeiten eine Präsentation gemeinsam, kommentieren Folien, teilen sie über ablaufende Links und laden sie als PDF, PowerPoint, Offline-Datei, Folienskript oder Folienbild. Eine KI arbeitet über den vorhandenen MCP-Zugang mit, über „Mit KI erstellen“ mit jedem beliebigen Assistenten oder offline mit der heruntergeladenen Datei.

Die Engine ist das markenfähige Kit aus `src/lib/presentation-studio/` (58 Layouts, 155 Vorlagen, 74 Elemente, 8 Szenen, 153 Symbole, Referentenansicht, PowerPoint-Import und -Export); der Abschnitt „Kit“ unten beschreibt es.

## co:mondi

- **Markenpaket** `src/lib/presentation-studio/brands/site/` (Kosmos-Design von comondi.de): Nachtbühne mit Sternenfeld, auf Kapitelfolien nacheinander Jupiter, Neptun, Saturn und Mond (die vier Welten), auf Titelfolien ohne Bild der Ringplanet, der Verlauf von Magenta zu Orange aus dem Logo als Signatur, Manrope und Fira Code (OFL), Logo hell und dunkel. Das Paket legt Farben, Logo, Schriften, Claims („Wir verbinden Welten. Damit Wandel wirkt.“, „Die Verbindung zwischen Welten.“) und die deutsche Fußzeile („comondi GmbH · München & Stuttgart“) fest; der Name „co:mondi“, die Domain und die englische Fußzeile kommen aus den Einstellungen. Ohne das Paket leitet das Studio den Look aus CMS → Design ab.
- **Startfolge** (`brands/site/start.deck.txt`): die vier Welten wie auf der Website – Titel, Überblick, je Welt ein Kapitel mit ihrem Planeten, Road2Goat in sechs Schritten, Abschluss mit Kontakt. Keine Zahlen oder Referenzen.
- **Einschalten:** `npm run content:comondi-presentation-studio` zeigt im Trockenlauf Quelle, Revision und was sich ändert; `npm run content:comondi-presentation-studio -- --apply --backup <Ordner> --revision <n>` schreibt erst eine vollständige Sicherung und setzt dann `modules.presentationStudio.enabled: true` im Entwurf und in der veröffentlichten Fassung (offene Entwurfsänderungen bleiben unveröffentlicht, Eintrag „Präsentations-Studio aktiviert“ im Versionsverlauf). Die öffentlichen Seiten bleiben gleich; das Skript prüft das vor dem Speichern für jede öffentliche Adresse. Ohne `WS_USE_REMOTE_DATABASE=1` arbeitet es mit `.data`.
- **„Vorlagen“** (Belege, E-Mails, Absender) gibt es im co:mondi-CMS nicht: kein Menüpunkt, kein Treffer in Schnellsuche und Einstellungssuche, kein Link aus den E-Mail-Einstellungen; `/admin?view=documents` und `/admin/vorlagen` öffnen die Übersicht. Automatische E-Mails nutzen weiter ihre gespeicherten oder die Standardvorlagen. „Seitenvorlagen“ bleibt.

## Aktivieren

- **Neue Website:** `node scripts/create-site.mjs … --features presentation-studio` oder im Briefing `modules.presentationStudio.enabled: true`.
- **Bestehende Website:** CMS → Einstellungen → Allgemein → „Präsentations-Studio aktivieren“ und den Entwurf speichern. Eine Veröffentlichung ist nicht nötig.
- Danach steht „Präsentationen“ unter **Tagesgeschäft** (`/admin/presentations`, eine Präsentation unter `/admin/presentations/<id>`, präsentieren mit `?present=1`). Die Schnellsuche (Strg/⌘ K) findet „Neue Präsentation erstellen“; die bebilderte Hilfe zeigt „Präsentation erstellen und teilen“.
- **Ausgeschaltet** gibt es den Bereich nicht: Seiten, `/api/admin/presentations/**`, `/api/presentations/**` und `/praesentation/**` antworten mit 404, die Navigation zeigt nichts, das CMS lädt keinen Code des Studios, der MCP-Zugang bietet keine Präsentations-Werkzeuge an. Gespeicherte Präsentationen bleiben erhalten.
- **Keine Migration, keine neuen Pflicht-Umgebungsvariablen.** Optional `PRIVATE_PRESENTATION_BLOB_READ_WRITE_TOKEN` (siehe „Bilder“).

## Rechte

| Wer | Darf |
| --- | --- |
| Inhaber | Alles, in jeder Präsentation |
| Redaktion | Alle Präsentationen bearbeiten, solange eine Präsentation nicht auf „Nur ausgewählte Personen“ steht; dann gilt das Recht, das der Inhaber oder die verwaltende Person vergibt: **Verwalten** (umbenennen, archivieren, löschen, Zugriff, Teilen-Links, Markenlook), **Bearbeiten**, **Ansehen** (präsentieren, kommentieren, herunterladen) oder kein Zugriff |
| Shop-Team | Kein Zugriff |
| Gast mit Teilen-Link | „Ansehen und präsentieren“ oder „Mitbearbeiten“ genau dieser Präsentation, bis zum Ablauf oder Widerruf |
| KI-Agent (MCP) | Mit `presentations:read` lesen, mit `presentations:write` anlegen und ändern; im Namen des Inhabers, der den Schlüssel erstellt hat |

Wer eine Präsentation anlegt, verwaltet sie. Löschen verlangt die Eingabe des Titels.

## Im CMS

**Übersicht:** Karten mit Vorschaubild (im Browser aus der ersten Folie erzeugt, kein Server-Rendering), Titel, Stand und Person, Folienzahl, offenen Kommentaren, Erwähnungen, aktiven Teilen-Links, fixiertem Markenlook und eingeschränktem Zugriff. Suche über Titel und Personen, Filter „Alle“, „Von mir“, „Erwähnungen“, „Archiv“. Menü je Karte: Öffnen, Präsentieren, Umbenennen, Duplizieren, Herunterladen, Archivieren, Löschen.

**Anlegen** – fünf Wege:

1. **Startfolge:** sechs Folien (Titel, Ablauf, Kernaussage, drei Bausteine, nächste Schritte, Abschluss) mit dem Namen der Website. Hat das Projekt ein Markenpaket in `src/lib/presentation-studio/brands/site/` mit eigenem Startdeck (`deck` in `brand.json`), nehmen Präsentationen in dessen Sprache (`lang`, sonst Deutsch) dieses Deck; der Titel kommt nur in den Kopfblock.
2. **Leer:** eine Titelfolie; Vorlagen kommen im Studio aus der Bibliothek (+).
3. **Folienskript:** einfügen oder als `.md`/`.txt` hochladen. Auch eine **Offline-Datei** (`.html`) des Studios: Skript und eingebettete Bilder kommen zurück. Codeblöcke, Text um das Skript, deutsche Feldnamen und Nummerierungen werden bereinigt; die Prüfung zeigt Fehler und Hinweise, bevor angelegt wird.
4. **PowerPoint:** eine `.pptx` wählen. Das Studio öffnet seinen Import mit einem Vorschlag je Folie (Layout, Begründung, Vorschau); Texte, Listen, Tabellen, Bilder und Notizen gehen in passende Layouts, Animationen und frei gezeichnete Formen werden vereinfacht.
5. **Mit KI:** drei Wege in derselben Reihenfolge wie im Studio-Dialog „Mit KI erstellen oder überarbeiten“: **Verbundene KI** (im Chat schreiben, die Präsentation erscheint in der Übersicht; sonst „KI verbinden“ für die Inhaberin bzw. den Inhaber), **Im Studio** (beschreiben, worum es geht, „Anleitung kopieren“, „Antwort einfügen“; Titel und Sprache kommen aus der Antwort, keine feste Folienzahl) und **Offline-Datei** (siehe „Mit KI nutzen“).

**Sprache:** Der Dialog schlägt die Sprache der Website vor: Deutsch, außer die Website hat englische Seitentexte (`locales.en`) und nennt Englisch zuerst (`studioLanguage()` in `src/lib/site-languages.ts`). `defaultWebsiteLanguage` allein entscheidet das nicht – im Starter steht dort „en“, obwohl die Seiten deutsch sind. Dieselbe Regel gilt für Startfolge, Offline-Studio, Markenpaket und Präsentationen, die ohne Sprachangabe entstehen.

**Studio:** die Engine des Kits in einem Iframe. Text anklicken und tippen, Folien aus der Bibliothek (in der Folienleiste über die gestrichelte Kachel „Folie hinzufügen“ am Ende oder „Hier einfügen“ zwischen zwei Folien bzw. über der ersten), Einfach/Erweitert, Sprechernotizen, Hell/Dunkel je Folie, Referentenansicht. Oben: Präsentieren (Vollbild), KI, Kommentare, Versionen, Teilen, Herunterladen, wer gerade dabei ist (Avatare mit Folie und Zeitpunkt).

**Bilder** aus der **Medienbibliothek** (Bild anklicken → „Aus der Medienbibliothek“, höchstens 2400 px, WebP oder PNG mit Transparenz) oder **vom Gerät** (Bilder auf 2400 px verkleinert, Videos bis 3 MB online). Jede Präsentation hat eigene, **private** Kopien: gespeichert nach Inhalt (SHA-256), einmal je Datei, auch über Versionen und Kopien hinweg. Lokal liegen sie in `.data/presentation-assets/`, live im privaten Blob-Store (`PRIVATE_PRESENTATION_BLOB_READ_WRITE_TOKEN`, sonst der private Store des Social-Studios `PRIVATE_SOCIAL_BLOB_READ_WRITE_TOKEN`), ohne privaten Store in der Datenbank (Metadaten in `presentation-assets`, Bytes in `presentation-asset-data`). Öffentlich erreichbar ist keine Datei.

**Speicherquote:** Jede Präsentation zählt alle Dateien, die sie gespeichert hat – auch solche, die nur noch ältere Versionen, Basis-Revisionen oder noch nicht gespeicherte Uploads verwenden. Grenzen: mit privatem Blob-Store (und lokal) **60 MB** je Präsentation; **ohne privaten Blob-Store** (Dateien in der Datenbank, Neon Free hat 0,5 GB) **25 MB** je Präsentation und **100 MB für alle Präsentationen zusammen** (Zähler `presentation-asset-usage`); höchstens 1000 verschiedene Dateien je Präsentation, 200 Bilder/Videos je Stand, 3 MB je Datei. Die Quote wird vor dem Speichern der Datei geprüft. **Aufräumen ohne Polling:** Fallen Basis-Revisionen (die letzten 40 bleiben) oder Versionen (bis 50) weg und bevor ein Upload die Quote überschreiten würde, werden Dateien freigegeben, die weder der aktuelle Stand noch eine behaltene Version oder Basis verwendet; Dateien, die eine andere Präsentation (z. B. eine Kopie) hält, bleiben gespeichert. Uploads und erneut hochgeladene Dateien der letzten 30 Minuten bleiben unangetastet. Für Websites mit vielen Bildern oder Videos einen privaten Blob-Store verbinden.

**Markenlook:** `brandFromSiteConfig()` leitet aus der aktiven Palette eine dunkle und eine helle Bühne mit geprüften Kontrasten ab, nimmt die Grundschrift des Designs (TrueType aus `src/assets/flyer-fonts`, in PowerPoint eingebettet), Name, Claim (Tagline) und Fußzeile (Rechtsname · Ort). Das Logo aus Design → Logo wird eingebettet; ein dunkles Logo mit Transparenz bekommt für dunkle Folien automatisch eine weiße Fassung. Ändert sich das Design, folgen alle Präsentationen beim nächsten Öffnen. **Markenelemente, die das Design nicht ausdrückt** (Motive, Kapitelbilder, Sternenfeld, eigene Claims, Bühnenhintergründe), legt ein Projekt als Markenpaket nach `src/lib/presentation-studio/brands/site/brand.json` (Format wie unten, nur die gewünschten Teile, z. B. `css`, `assets`, `stage`, `claims`, `texts`; `colors`, `logo` und `fonts` nur, wenn sie das Design ersetzen sollen). Das Paket gehört zum Website-Projekt, nicht zum Starter. „Teilen → Markenlook → Auf aktuellem Stand fixieren“ hält Farben, Schrift und Logo einer Präsentation fest (z. B. ein Angebot, das so verschickt wurde); „Wieder dem Website-Design folgen“ hebt das auf.

## Speichern und Versionen

- **Gebündelt:** Das Studio speichert drei Sekunden nach der letzten Änderung, mit Strg+S, beim Wechsel in einen anderen Tab, vor Exporten und beim Verlassen. Keine Anfrage pro Tastendruck.
- **Text, der gerade getippt wird:** Eine Folie ändert sich erst, wenn die Eingabe abgeschlossen ist (Klick daneben, Enter, Esc). Schon der erste Tastendruck meldet der Seite aber „Ungespeicherte Änderungen“ (`kn:dirty`): Schließen des Tabs fragt nach, und „Alle Präsentationen“ sowie jeder andere Weg aus dem Editor lässt das Studio die offene Eingabe übernehmen und speichern (`kn:flush`), bevor er schließt – auch wenn die Leiste noch „Gespeichert“ zeigt. Wurde getippt und nichts geändert, steht danach wieder „Gespeichert“.
- **Übersicht und Tastatur:** Das Menü einer Karte („Aktionen für …“) öffnet sich zu der Seite, auf der zwischen CMS-Kopfzeile und unterem Rand bzw. der Navigationsleiste des Smartphones mehr Platz ist, und rollt in sich, wenn es nirgends ganz hineinpasst; die Karte schneidet es nicht ab. Pfeiltasten, Pos1 und Ende wandern durch die Einträge, Esc schließt und gibt den Fokus an den Knopf zurück (ebenso im Menü „Herunterladen“). „Umbenennen“ und „Löschen“ setzen den Cursor ins Eingabefeld.
- **Teilen-Links** zeigen ihr Ablaufdatum als Datum mit Uhrzeit („bis 18.12.2026, 17:46“), ebenso „Fixiert am …“ beim Markenlook.
- **Touch:** Auf Geräten mit grobem Zeiger sind Sprachwahl im Anlegen-Dialog, Menüeinträge, „Wiederherstellen“ und die Knöpfe der geteilten Seite mindestens 44 px groß.
- **Datensatz:** `ws_records`, Collection `presentations` (Titel, Skript, Bildverweise, gespeicherte Dateien mit Größe, Revision, Folienzahl, Sprache, Personen, Zugriff, Teilen-Links nur als Hash, Revision des Vorschaubilds, Markenlook). Dazu `presentation-revs` (Skript je Revision als Basis zum Zusammenführen, die letzten 40), `presentation-versions` (bis zu 50, automatische zuerst gelöscht), `presentation-presence`, `presentation-comments`, `presentation-thumbnails` (Vorschaubild je Präsentation), `presentation-assets`, `presentation-asset-data` und `presentation-asset-usage` (nur ohne privaten Blob-Store). Keine Schemaänderung.
- **Prüfung auf dem Server:** Sitzung oder Teilen-Link, Herkunft (`sameOrigin`), Größe (Skript 600 KB, 150 Folien, Bild/Video 3 MB je Anfrage, Speicherquote siehe oben), Ratenbegrenzung (Gäste mit Mitbearbeiten-Link: 40 Uploads je 10 Minuten und Adresse, 120 je Stunde und Link), Revision. Antworten bleiben unter 4,3 MB (Vercel erlaubt 4,5 MB): Bilder werden vor dem Lesen nach ihrer Größe als data:-URL gemessen; was nicht mehr passt, nennt die Antwort unter `later` und kommt in der nächsten Anfrage. Die Übersicht liest nur Titel, Stand und Rechte (höchstens 500 Präsentationen, keine Skripte); Vorschaubilder kommen einzeln über `/api/admin/presentations/thumbnail?id=…&v=<revision>` (privat, einen Tag im Browser). Das Skript läuft durch den DOM-freien Parser (`deck-format.mjs`) und `validateDeck()` (`src/lib/presentations/validate.ts`): Kopfblock, bekannte Layouts, Notizen, kein `<script>`/`on…=`/`javascript:`, keine externen Dateien, keine Tabulatoren, fehlende Übersetzungen. Fehler verhindern Anlegen aus Skript, KI-Antwort und MCP.
- **Versionen:** automatisch nach 15 Minuten Pause oder wenn jemand anderes speichert, „Version sichern“ mit Namen, vor dem Wiederherstellen, vor dem Überschreiben („Vor dem Überschreiben“) und vor jeder Änderung durch einen KI-Agenten. „Wiederherstellen“ macht aus einer Version eine neue Revision; der ersetzte Stand bleibt als Version. Die Version des ersetzten Stands entsteht erst, wenn die Änderung gespeichert ist (kein Rest bei einem abgelehnten Versuch).
- **Gleichzeitiges Speichern:** Auf Neon schreibt `updateExistingRecord` per Vergleichen-und-Tauschen und wiederholt die Änderung, wenn jemand anderes zuerst gespeichert hat. Das Speichern wertet nur den letzten Durchlauf aus und prüft den geschriebenen Stand (Revision, Zeit, Person); ging der Tausch verloren, führt es neu zusammen. Bildverweise kommen immer aus dem gespeicherten Stand: Uploads anderer, die noch kein Skript verwendet, bleiben 30 Minuten erhalten. Fehlt dem Server eine Datei, die der Browser verwendet, antwortet er mit `reason: "assets"` und `missing`; die Seite lädt diese Dateien aus dem Studio erneut hoch und speichert noch einmal. Andere 409-Antworten sind Fehler mit Meldung, kein Angebot zum Überschreiben.

## Gemeinsam bearbeiten

**Ansatz: ereignisbasiert, ohne Polling und ohne Live-Kanal.** Die Projektregel lautet „keine Datenbankabfrage pro Tastendruck, kein Admin-Polling“. Das Studio spricht deshalb nur bei Ereignissen mit dem Server:

| Ereignis | Anfrage | Antwort |
| --- | --- | --- |
| Studio öffnet | Präsenz „open“ | Wer sonst dabei ist, gespeicherte Revision |
| Änderung (gebündelt nach 3 s), Strg+S, Tab wird verlassen | Speichern | Neue Revision; bei zwischenzeitlichen Änderungen anderer das zusammengeführte Skript |
| Fenster/Tab bekommt den Fokus zurück | Präsenz „focus“ | wie oben; neuere Revision → wird übernommen |
| Folienwechsel (gebündelt, 2,5 s nach dem letzten) | Präsenz „slide“ | wie oben |
| Seite wird verlassen | Präsenz „leave“ (`keepalive`) | – |

Gründe: (1) die Projektregel; (2) Neon im Free-Tarif pausiert ohne Abfragen – Polling oder ein dauerhaft offener Kanal hielten die Datenbank wach und verbrauchten Rechenzeit; (3) ein WebSocket- oder SSE-Kanal in Vercel Functions bräuchte für mehrere Instanzen einen Broker (Redis o. ä.), also neue Infrastruktur pro Website; (4) das folienweise Zusammenführen macht gleichzeitiges Arbeiten auch ohne Live-Kanal sicher. Der Preis: Änderungen anderer erscheinen beim nächsten eigenen Ereignis (Speichern, Folienwechsel, Fokus), nicht sekundengenau. Präsenz ohne neues Ereignis gilt nach 10 Minuten als beendet.

**Zusammenführen:** Jede Folie trägt eine feste `id`. Speichert jemand auf einer älteren Revision, führt der Server sein Skript dreifach (Basis, eigene Fassung, gespeicherte Fassung) Folie für Folie zusammen (`src/lib/presentations/merge.ts`): verschiedene Folien, neue Folien, gelöschte Folien und Reihenfolge werden ohne Rückfrage übernommen, das Ergebnis geht sofort ins Studio zurück (während jemand tippt, erst danach). **Echte Kollisionen** – dieselbe Folie auf beiden Seiten verschieden geändert, geändert gegen gelöscht, Kopfblock (Titel, Sprachen, Deck-CSS) verschieden – öffnen den Dialog „Gleichzeitig geändert“: je Folie „Meine Fassung“, „Fassung von …“ oder „Beide behalten“ (die eigene Fassung folgt als neue Folie). Schließen behält beide. Nichts wird stillschweigend überschrieben; „Überschreiben“ gibt es nur, wenn die Basis älter als 40 Revisionen ist, und der überschriebene Stand bleibt als Version „Vor dem Überschreiben“. Die Entscheidungen im Dialog gelten für genau die Revision, zu der er geöffnet wurde (`resolve.expect`); speichert inzwischen jemand anderes, kommen die Konflikte neu.

**Kommentare** je Folie mit Antworten, Erwähnung von Personen aus Team & Zugänge (Filter „Erwähnungen“ und Zähler in der Übersicht), „Erledigt“/„Wieder öffnen“, Löschen eigener Kommentare (Verwaltende: alle). Gelesen beim Öffnen der Seitenleiste und bei Fokus.

**Teilen-Links** (Verwalten-Recht): „Ansehen und präsentieren“ oder „Mitbearbeiten“, gültig 1, 7, 30 oder 90 Tage, höchstens 30 aktiv, jederzeit widerrufbar. Die Adresse `/praesentation/zugang#<id>.<geheimnis>` erscheint einmal; das Geheimnis steht nur im Fragment (nicht in Server-Logs), wird gegen ein httpOnly-Cookie dieser Präsentation getauscht (SameSite=strict, Laufzeit = Restgültigkeit) und als SHA-256 gespeichert. Ablauf und Widerruf gelten bei jeder Anfrage. Die Teilen-Seiten `/praesentation/zugang` und `/praesentation/<id>` sind `noindex`, `no-store`, `no-referrer`; `/praesentation/…` ist als Seitenadresse reserviert, eine CMS-Seite `/praesentation` bleibt möglich und normal indexierbar. Gäste sehen keine Teammitglieder und keine Kommentare, von Personen nur Namen (statt CMS-Anmeldenamen eine undurchsichtige Kennung je Präsentation); Mitbearbeiten speichert unter „Name (Link)“.

## Herunterladen

| Format | Weg | Größe (Messung 2. Dez. 2026) |
| --- | --- | --- |
| **PDF** | Drucken → „Als PDF speichern“ (eine Seite je Folie, Endzustand der Animationen, Vektortext mit eingebetteten Schriften) | Startfolge 7 Folien: ≈ 0,8–1,1 MB |
| **PowerPoint (.pptx)** | Im Browser auf dem Master der Marke (Theme, Layouts, Schriften eingebettet), Notizen als Sprechernotizen | Startfolge 7 Folien: 1,0 MB; Comondi-Startdeck 3 Folien: 1,4 MB (vorher 3,5 MB) |
| **Offline-Datei (.html)** | Das ganze Studio mit Präsentation, Bildern und KI-Anleitung in einer Datei | ≈ 1,8 MB + Bilder |
| **Folie als Bild (.png)** | Aktuelle Folie in 1920 × 1080 | ≈ 0,3–0,7 MB |
| **Folienskript (.md/.txt)** | Vom Server; `.md` mit Gliederung und Rückweg-Hinweis | wenige KB |

**Kleinere PowerPoint-Dateien:** Nicht nativ darstellbare Teile (Unschärfe, Leuchten, Pseudo-Elemente, schattierte Formen) gehen weiter als Bild ein, aber: deckende Bühnenhintergründe als JPEG statt PNG (350 KB → 18 KB je Modus), große halbtransparente Teile mit höchstens 600 000 Pixeln (mindestens 1×) statt doppelter Auflösung, WebP/GIF/AVIF-Fotos als JPEG (nur mit Transparenz PNG), höchstens 2560 px. Der Export der Comondi-Startfolge sank von 3,5 auf 1,4 MB und von 17 auf 8 Sekunden.

## Mit KI nutzen

### 1. Über MCP mit Claude, ChatGPT, Gemini oder Copilot (direkt im CMS)

Verbunden wird das eigene Claude-, ChatGPT-, Gemini- oder Copilot-Konto der Inhaberin bzw. des Inhabers; sie oder er schaltet den Zugang frei und bestätigt die Verbindung im CMS. Die KI liest und schreibt Präsentationen selbst; sie nutzt ihr eigenes Modell, das CMS braucht keinen KI-Schlüssel. Hinweiskarte und Dialog „Verbundene KI“ verlinken direkt auf die Anleitung je Anbieter (`/admin/agents#claude`, `#chatgpt`, `#gemini`, `#copilot`). Ausführlich je Anbieter: [KI verbinden](mcp-agent-access.md#je-anbieter).

1. CMS → **KI & Agenten** (`/admin/agents`) → **KI-Verbindungen erlauben** einschalten → Anbieter wählen.
2. Verbinden:
   - **claude.ai (auch Claude Desktop und App), ohne Schlüssel:** claude.ai → **Anpassen → Connectors** → **„+“ → Benutzerdefinierten Connector hinzufügen** → Name und `https://comondi.vercel.app/api/mcp` eintragen, Client-ID und Secret leer lassen → **Hinzufügen** → **Verbinden**. Es öffnet sich die Freigabeseite des CMS (bei Bedarf erst anmelden): **„Präsentationen lesen“** und **„Präsentationen erstellen und ändern“** einschalten, Gültigkeit wählen, **Zugriff erlauben**. Die Verbindung steht danach unter „Verbundene KIs“ und lässt sich dort trennen. Im Chat den Connector über „+“ → Connectors einschalten.
   - **ChatGPT (nicht live verifiziert):** chatgpt.com, je nach Tarif im Entwicklermodus (**Einstellungen → Apps → Erweiterte Einstellungen → Entwicklermodus**) → eigene App mit MCP-Server anlegen → Server-URL `https://comondi.vercel.app/api/mcp`, Authentifizierung **OAuth** → **Verbinden** → dieselbe CMS-Freigabe.
   - **Gemini Enterprise / Microsoft Copilot Studio (nicht live verifiziert):** Verbindung mit der Serveradresse anlegen; verlangt die Oberfläche Client-ID und Secret, im CMS unter dem Anbieter eine **OAuth-App** anlegen. Schritte: [KI verbinden](mcp-agent-access.md#gemini-nicht-live-verifiziert).
   - **Claude Code (Schlüssel):** unter **Für Entwickler** → **API-Schlüssel erstellen** (Rechte wie oben) → `claude mcp add --transport http comondi https://comondi.vercel.app/api/mcp --header "Authorization: Bearer <Schlüssel>"`, danach in Claude Code `/mcp` prüfen. Ohne `--header` meldet sich Claude Code per OAuth über die Freigabeseite an.
   - **Claude Desktop mit Schlüssel** (statt Connector): in `claude_desktop_config.json` (Einstellungen → Entwickler → Konfiguration bearbeiten) über den Adapter `mcp-remote` (npm, MIT), der den Header mitsendet:
     ```json
     { "mcpServers": { "comondi": { "command": "npx", "args": ["-y", "mcp-remote", "https://comondi.vercel.app/api/mcp", "--header", "Authorization:${CMS_MCP_AUTH}"], "env": { "CMS_MCP_AUTH": "Bearer <Schlüssel>" } } } }
     ```
     Claude Desktop neu starten; die Werkzeuge erscheinen unter dem Hammer-Symbol.
   - **Gemini CLI, OpenAI Responses API, eigene Programme:** API-Schlüssel als Bearer-Token, Vorlagen unter **Für Entwickler** und in [KI verbinden](mcp-agent-access.md#programme-und-apis-ohne-chat-oberfläche).
3. Beispiel-Prompts:
   - „Lies mit presentation_guide die Anleitung und erstelle eine Präsentation ‚Workshop hybride Zusammenarbeit‘ mit 8 Folien für ein Entwicklungsteam: Ausgangslage, drei Fragen für den Workshop, Ablauf an zwei Tagen, nächste Schritte. Prüfe das Skript vorher mit presentation_validate.“
   - „Lies die Präsentation ‚Erstgespräch KI im Arbeitsalltag‘ und schärfe alle Headlines zu ganzen Sätzen. Ändere nur die betroffenen Folien.“
   - „Füge nach Folie 3 die sechs Schritte von Road2Goat als Ablauf ein (Layout aus presentation_catalog).“
   - „Gib mir den Link zum Präsentieren.“

**Werkzeuge:** `presentation_list`, `presentation_read` (Skript, Revision, Gliederung mit Folien-ids, offene Kommentare, Prüfhinweise), `presentation_create` (aus Skript oder einfacher Gliederung), `presentation_update` (ganzes Skript oder `replace`/`insert`/`remove`/`move` einzelner Folien, mit `baseRevision`), `presentation_validate`, `presentation_catalog` (Layouts, Vorlagen mit Skript, Elemente, Symbole), `presentation_guide` (markenbezogene Anleitung in Teilen), `presentation_link`. Schreibvorgänge mit eigener `operationId` (Wiederholung ohne Doppelanlage), atomar mit der Freigabe geprüft, im technischen Audit protokolliert; vor jeder Änderung entsteht eine Version. Präsentationen haben keine Entwurfsstufe: Gäste mit einem bestehenden Teilen-Link sehen die Änderung eines Agenten sofort. Teilen-Links, Löschen und Rechte bleiben Sache des CMS. Grenzen je Schlüssel oder Verbindung: 60 Werkzeugaufrufe pro Minute und 2000 pro Tag, 20 MB Eingabe schreibender Werkzeuge pro Tag; ab 150 Präsentationen legt ein Agent keine neue an ([KI verbinden](mcp-agent-access.md#betrieb-und-sicherheit)).

### 2. Im Studio mit beliebiger KI

- **Neu:** Präsentationen → „Mit KI erstellen“: Thema, Publikum, Folienzahl → „Prompt kopieren“ → in ChatGPT, Claude, Copilot, Gemini … einfügen → die ganze Antwort zurück ins Feld kopieren. Prüfung und Bereinigung laufen sofort; „Anlegen und öffnen“.
- **Überarbeiten:** im Studio oben „KI“ (oder Menü → „Mit KI erstellen“): Der Prompt enthält auf Wunsch die aktuelle Präsentation; die Antwort mit Strg+V ins Studio einfügen. Das Ergebnis lässt sich wie jede Änderung rückgängig machen; vorher gesicherte Versionen bleiben.

Der Prompt enthält Format, Layouts und Symbole, aber keine Daten aus dem CMS.

### 3. Offline

1. Präsentation öffnen → Herunterladen → **Offline-Datei (.html)** – oder in der Übersicht **Offline-Studio herunterladen** (Markenlook mit Startfolge bzw. leerer Titelfolie, ohne CMS-Daten; `GET /api/admin/presentations/offline?deck=start|blank`, Sitzung mit Präsentationsrechten).
2. Per Doppelklick im Browser öffnen (Edge, Chrome, Firefox, Safari): bearbeiten, präsentieren (Referentenansicht), PDF und PowerPoint erzeugen – ohne Internet. Strg+S speichert in die Datei (Chrome/Edge) oder als Kopie.
3. **KI ohne MCP:** die Datei einem KI-Chat mit Datei-Upload geben. Am Anfang steht die KI-Anleitung (Block `ki-anleitung`); mit Code-Ausführung setzt der Python-Baustein das neue Skript in eine Kopie ein, ohne Code-Ausführung gibt die KI das Skript als Codeblock aus, das im Studio mit Strg+V eingefügt wird.
4. **Zurück ins CMS:** Präsentationen → Neue Präsentation → **Folienskript** → die `.html`-Datei wählen (Skript und Bilder kommen mit) oder ein Skript einfügen. Alternativ die PowerPoint-Datei importieren.

## Technik

| Pfad | Inhalt |
| --- | --- |
| `src/lib/presentations/model.ts` | Grenzen, Schemas, Typen (auch im Browser) |
| `src/lib/presentations/merge.ts` | Folien-ids, Dreiwege-Zusammenführung, Gliederung |
| `src/lib/presentations/validate.ts` | Prüfung wie `pruefen()` der KI-Anleitung |
| `src/lib/presentations/store.ts` | Datensätze, Rechte, Speichern, Versionen, Präsenz, Kommentare, Teilen-Links, Exporte des Skripts |
| `src/lib/presentations/assets.ts`, `media.ts` | Private Dateien nach Inhalt; Medienbibliothek und Logo (weiße Fassung) |
| `src/lib/presentations/studio.ts` | Studio-Dokument aus Kit und Markenpaket (Kit im Speicher, eine Engine, ein CSP-Hash) |
| `src/lib/presentations/agent.ts`, `src/lib/server/agents/*` | Katalog, Anleitung, Folienoperationen; MCP-Werkzeuge |
| `src/app/api/admin/presentations/[[...operation]]` | CMS-API |
| `src/app/api/presentations/studio/[id]` | Studio-Dokument (CMS oder Teilen-Link) |
| `src/app/api/presentations/shared/[[...operation]]` | Teilen-Links: Zugang, Lesen, Speichern, Präsenz |
| `src/app/admin/presentations`, `src/app/praesentation` | Seiten |
| `src/components/admin/presentations/*`, `src/components/presentations/*` | Übersicht, Editor, Seitenleisten, Brücke (`studio-bridge.ts`), Teilen-Seite |
| `kit/engine/37-host.js` | Studio-Seite der Brücke (Protokoll 2) |

**Sicherheit:** Das Studio-Dokument trägt eine eigene CSP (`script-src 'sha256-…' 'unsafe-eval'`, `connect-src 'none'`, `frame-ancestors 'self'`, `sandbox allow-scripts allow-popups allow-modals allow-downloads`) und `X-Frame-Options: SAMEORIGIN`; die globale CSP schließt nur diese Route aus. Es läuft als Iframe ohne `allow-same-origin` in einem undurchsichtigen Ursprung – auch wenn jemand die Adresse direkt öffnet. Eigenes Folien-JavaScript (`js:`) läuft erst nach Zustimmung und erreicht weder CMS noch Netz. Die Seite gibt jedem Iframe einen zufälligen Schlüssel (`?k=…`), den das Studio mit jeder Nachricht zurückschickt; angenommen wird nur, was aus dem eigenen Iframe mit dem Ursprung `null` und diesem Schlüssel kommt. Beim Verlassen oder Neuladen meldet das Studio `kn:bye`; bis zum nächsten `kn:ready` mit Schlüssel schickt die Seite nichts ins Iframe – ein Dokument, zu dem das Iframe navigiert, bekommt weder Skript noch Präsenz und kann nicht speichern. Alles ist `private, no-store`.

**Brücke (Protokoll 2):** zusätzlich zu Phase 1 `kn:slide`, `kn:pick-image`, `kn:remote` (gespeicherte Fassung übernehmen), `kn:assets` (Bilder nach der ersten Folie), `kn:presence`, `kn:capture` (Folie als Bild), `kn:import` (PowerPoint), `kn:flush`, `kn:ai`, `kn:bye`, `kn:reload` („Neu laden“ im Konfliktbanner: die Seite schickt die gespeicherte Fassung, weil ein Neuladen des Sandbox-Iframes ohne Sitzungs- oder Link-Cookie liefe); `kn:save` sendet nur neue Bilder (`fresh`), die Antwort kann `merged` tragen; mit `host.key` tragen alle Nachrichten des Studios `key`. Beschreibung in `kit/engine/37-host.js`.

**Schnelles Öffnen:** Kit einmal je Server-Instanz gelesen; Bilder bis 1,5 MB stehen im Dokument, soweit sie neben dem Kit unter 4,3 MB passen (große Videos nie), der Rest folgt nach der ersten Folie über die Seite; Vorschaubilder entstehen im Browser (480 px WebP) und höchstens alle 90 Sekunden.

**Prüfungen:** `tests/presentation-studio-module.test.ts` (Modul aus, Rechte, Zusammenführen, Konflikte, Versionen, Teilen-Links, Studio-Dokument, Folienoperationen, Übersetzungen, verlorener Vergleichen-und-Tauschen-Durchlauf wie auf Neon, Uploads beim Speichern anderer, Quote und Aufräumen, Antwortgrößen, Schlüssel der Brücke, Gastsicht, Kopien), `tests/agent-access.test.ts`, `tests/presentation-kit.test.ts`, `npm run presentation:verify`.

## Kit

### Offline-Datei bauen

```bash
npm run presentation:build                                  # neutrales Starter-Paket → .checks/presentation-studio.html
npm run presentation:build -- --brand pfad/zum/markenpaket --out studio.html [--deck deck.txt] [--report]
npm run presentation:verify -- [--brand pfad] [--out .checks/presentation-kit]   # Browserprüfung, braucht Playwright
```

- `--report` zeigt Größen je Teil und die Kontraste der Farb-Tokens (WCAG; Text ≥ 4,5 : 1, Fußnoten ≥ 3 : 1).
- Die Datei öffnet per Doppelklick in einem aktuellen Browser, läuft ohne Internet und speichert sich selbst (Strg+S).
- Die Engine ist für jede Marke dieselbe Datei: ein CSP-Hash (`script-src 'sha256-…' 'unsafe-eval'`, `connect-src 'none'`). `'unsafe-eval'` braucht nur eigenes JavaScript in Folien (`js: |`), das erst nach Zustimmung läuft.

### Aufbau (`src/lib/presentation-studio/`)

| Pfad | Inhalt |
| --- | --- |
| `kit/engine/*.js` | Engine in Abschnitten (Strings, Layouts, Szenen, Archetypen, Präsentieren, Bearbeiten, Elemente, Bibliothek, Inspector, Datenbearbeitung, Layout-Prüfung, Symbole, Verbinder, PowerPoint-Import und -Export, PowerPoint-Master, Host-Brücke). Der Build hängt die Dateien in Namensreihenfolge in eine Funktion. |
| `kit/styles/*.css` | Folien, Layouts, helle Folien, Studio-Oberfläche, Hilfe. Farben nur über Tokens (`--kn-*`, `--kn-dark-*`, `--kn-light-*`). |
| `kit/library/*.json` | 155 Vorlagen in neun Kategorien: `id`, `layout`, Titel, Verwendung und Skript, je Deutsch und Englisch. Inhalte sind neutrale Platzhalter und Beispieldaten. |
| `kit/icons.json` | 153 Symbole (Pfade im Stil der Material Symbols, Apache-2.0) mit 27 Aliassen. |
| `kit/guide/*.md` | KI-Anleitung mit Platzhaltern (`{{brand.name}}`, `{{brand.tokens}}` …); Übersicht und Vorlagen-Katalog erzeugt der Build aus der Bibliothek. |
| `deck-format.mjs` | Deck-Skript lesen und schreiben (ohne DOM), auch für Server und MCP-Prüfungen. |
| `catalogue.mjs` | Vorlagen-Katalog schreiben und lesen. Die Bibliothek steht genau einmal in der Datei: im Katalog der KI-Anleitung, aus dem Engine und Python-Baustein lesen. |
| `compose.mjs` | Markenpaket prüfen und ergänzen, Tokens, Schriften, Anleitung, Dokument mit CSP. Ohne Dateizugriff. |
| `kit-files.mjs` | Kit und Markenpaket von der Festplatte lesen; `withSiteFonts()` ergänzt Schriften der Website. |
| `site-brand.ts` | `brandFromSiteConfig(config, { siteUrl, logo })`: Markenpaket aus den Design-Einstellungen (Farben mit Kontrastprüfung, Schrift, Name, Claim, Fußzeile). |
| `brands/neutral/` | Neutrales Starter-Paket: Musterfirma, Inter und Fira Code (OFL), Logo und Zeichen als SVG, Beispielfoto (Unsplash, siehe `project/design/visual-starter-assets.json`). |

Prüfungen: `tests/presentation-kit.test.ts` (Vorlagen, Layouts, Katalog, Parser, CSP, Markenfreiheit, Kontraste, Site-Paket), `scripts/presentation-kit/verify.mjs` (alle Vorlagen hell und dunkel mit Kontaktbogen, PDF, PowerPoint, Präsentieren und Bearbeiten, Einbettung im Sandbox-Iframe).

### Markenpaket (`brand.json`)

```jsonc
{
  "id": "beispiel", "name": "Beispiel", "legalName": "Beispiel GmbH", "domain": "beispiel.de", "lang": "de",
  "claims": ["Ein Satz, der auf importierten Folien als Markenelement erkannt wird."],
  "logo": { "dark": "logo-dark.svg", "light": "logo-light.svg", "mark": "zeichen.svg", "markLight": "zeichen-hell.svg" },
  "favicon": "zeichen.svg",
  "fonts": {
    "sans": { "family": "Inter", "files": { "400": "fonts/inter-400.woff", "500": "…", "700": "…" }, "metrics": "fonts/metrics.json", "license": "fonts/OFL-Inter.txt" },
    "mono": { "family": "Fira Code", "files": { "400": "fonts/fira-code-400.woff" } }
  },
  "colors": {
    "dark":  { "bg": "#…", "ink": "#ffffff", "accent": "#…", "action": "#…", "brand": "#…", "chart": ["#…", "…"] },
    "light": { "bg": "#ffffff", "ink": "#…", "accent": "#…", "action": "#…" },
    "paper": { "paper": "#…", "ink": "#…" }
  },
  "stage": { "dark": "radial-gradient(…), linear-gradient(…)" },
  "css": "brand.css",
  "assets": { "hero": "bilder/titel.webp" },
  "deck": "start.deck.txt",
  "texts": { "de": { "character": ["…"], "imagery": "…", "voice": "…", "footer": "…" } }
}
```

- **Farben:** Pflicht sind je Modus `bg`, `ink`, `accent`, `action`. Fehlende Rollen ergänzt der Build (Verläufe, Flächen, gedimmte Textstufen, Linien, Glas, Hover, Diagrammreihen, Signalfarben). Rollen und Token-Namen: `bg`, `bgTop`, `bgBottom`, `surface`, `surfaceCode`, `surfacePanel`, `ink`, `soft`, `muted`, `faint`, `line`, `lineStrong`, `glass`, `glassStrong`, `brand`, `action` (`--kn-blue`), `actionHover`, `actionDeep`, `onAction`, `accent`, `accentStrong`, `accentPale`, `accentTint`, `success` (`--kn-green`), `info` (`--kn-teal`), `warning` (`--kn-amber`), `danger` (`--kn-red`), `chart[6]`. Schrift auf `action` ist weiß; die Aktionsfarbe braucht dafür 4,5 : 1.
- **Schriften:** nur frei lizenzierte (SIL OFL o. ä.), Lizenztext liegt bei. `scripts/presentation-kit/prepare-fonts.py` macht aus einer variablen oder statischen Quelle die drei Schnitte 400/500/700 als WOFF (lateinische Teilmenge, `kern`, `liga`, `tnum`) und `metrics.json` für den PowerPoint-Export. WOFF statt WOFF2, weil der Browser WOFF selbst entpacken kann: dieselbe Datei dient CSS und den in PowerPoint eingebetteten Schriften.
- **Logo:** `dark` für dunkle, `light` für helle Folien; `mark` (quadratisch) ersetzt in der Kopfzeile das Logo. Der PowerPoint-Master trägt die passenden Varianten.
- **`css`:** Marken-Overrides ohne Eingriff in die Engine, z. B. Sternenfeld, Kapitelmotive (`.L-chapter[data-variant="0…3"]`), Titelbild für Titelfolien ohne Bild (`.L-title.is-rings`). `url(./datei)` wird eingebettet.
- **Ohne Markenpaket** gilt `brands/neutral`. Für eine Website liefert `brandFromSiteConfig()` das Paket aus Design-Einstellungen; `withSiteFonts()` nimmt die Schriften der Website aus `src/assets/flyer-fonts` (TrueType, OFL).

### Lizenzen

Engine, Vorlagen und Anleitung gehören zum Starter. Symbole: Material Symbols (Apache-2.0). Schriften des neutralen Pakets: Inter und Fira Code (SIL OFL 1.1, Lizenztexte unter `brands/neutral/fonts/`). Keine Cloud-Dienste, keine KI-Schlüssel.
