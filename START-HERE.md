# Einstieg

1. `project/brief.json` lesen, wenn vorhanden. Sonst das Briefing aus dem aktuellen Auftrag in dieser Struktur festhalten; `project/brief.example.json` ist nur ein Beispiel.
2. `template.manifest.json` und `docs/features.md` zeigen Version und tatsächlichen Funktionsumfang.
3. Neue Projekte mit `scripts/create-site.mjs` in einem neuen Ordner erzeugen. Bestehende Kundenprojekte direkt dort bearbeiten.
4. `src/data/content.json` ist ausschließlich der Erstinhalt einer neuen Installation. Laufende CMS-Daten liegen separat. Ein Deploy darf sie nicht überschreiben.
5. `src/lib/types.ts`, `validation.ts` und `section-library.ts` verbinden CMS und Renderer. Bei neuen Abschnitten auch die Capability-Zuordnung ergänzen.
6. Das passende Startprofil wählen und den [Designstandard](skills/website-starter/references/design-and-content.md) auf das Projekt anwenden. Die Richtung unter `style` festhalten. Fertige Hero-Texte können über `hero.heading` und `hero.text` direkt in den Erstentwurf. Das Profil bringt seinen Entwurf mit (`services` Schaufenster, `portfolio` und `consulting` Verzeichnis, `editorial` Ausgabe), einen anderen der acht wählt `--design` oder `design` im Briefing; [Idee, Inhaltsbedarf und Bewegung](docs/recipes/designs-2027.md) vor dem ersten Umbau lesen. Die [visuellen Abschnitte](docs/features.md#visuelle-abschnitte) fügt man im Editor ein. Farben, Schrift, Form und Logo stehen im CMS unter **Website → Design**, Bewegung und Abstände je Abschnitt unter „Alle Einstellungen“. Fehlen Fotos, zeichnet die [Motivwerkstatt](docs/motifs.md) eigene Motive (`npm run motifs`).
   [Texte, SEO und KI-Suchen](skills/website-starter/references/search-and-copy.md) für jede Seite anwenden: aus Sicht des Anbieters schreiben, Belege prüfen und Metadaten je URL ausarbeiten.
7. Lokale Einrichtung und eigene Produktionsressourcen nach `docs/setup.md` vornehmen.
8. `npm run check` (Format, ESLint, Typen, Tests, Build) und den lokalen CMS-Ablauf prüfen. Öffentliche Seiten mit `npm run review:visual`, `npm run review:mobile` und `npm run review:links` (jeweils `-- http://localhost:3000`) aufnehmen und nach dem [Qualitätsmaßstab](skills/website-starter/references/quality-bar.md) abnehmen. Neue externe Funktionen separat mit Testdaten überprüfen.
9. Vor der Abnahme `npm run help:capture` ausführen, damit die Hilfe die Website des Kunden zeigt, danach erneut bauen ([Bebilderte Anleitungen](docs/help-guides.md)).
10. Vor Veröffentlichung `docs/launch.md` anwenden und tatsächliche offene Punkte melden.

Für einen neuen Auftritt oder eine zusätzliche Seite [Komposition und interaktive Frontend-Beispiele](skills/website-starter/references/frontend-directions.md) lesen. Die Beispiele lassen sich über `--example` erzeugen. Ihr Briefing, ihre CMS-Inhalte, die Interaktion der Bildbühne und ihr Stylesheet stehen im neutralen Starter unter `examples/frontends/`.

Wichtige Dateien: `AGENTS.md`, `DESIGN.md`, `docs/architecture.md`, `docs/recipes/README.md`.

Das Creator-Profil nur für Creator-Aufträge wählen. [Einrichtung für Creator und Commerce](docs/creator-modules.md).

[Speisen & Getränke und Tischreservierungen](docs/hospitality.md) sind unabhängige Opt-ins. Nutzen Sie `--features restaurant-menu,reservations` für beide Module oder wählen Sie nur das benötigte Modul. Fügen Sie die gewünschten Abschnitte aus der Gruppe **Gastronomie** im Editor ein.

Der [Newsletter](docs/newsletter.md) ist optional. Aktivieren Sie ihn nur auf Wunsch des Kunden, fügen Sie dann den Abschnitt „Newsletter-Anmeldung“ ein und schicken Sie die erste Ausgabe zuerst als Test an die eigene Adresse.

Das [Social-Studio](docs/social-studio.md) ist ein eigenes optionales Modul für alle fünf Profile. Es bleibt auch im Creator-Profil aus, bis es im Briefing, per `--features social-studio` oder im CMS ausdrücklich aktiviert und gespeichert wird.

Das [Design Studio](docs/flyer-studio.md) (Social Posts, Reels und Videos, Präsentationen, Flyer und Plakate) ist ebenfalls optional und standardmäßig aus (`--features flyer-studio`, Briefing `modules.flyerStudio.enabled: true` oder im CMS unter Einstellungen → Funktionen). Ausgeschaltet gibt es weder Route noch Menüeintrag; Schriften und Videos werden nur über die Routen des aktiven Moduls ausgeliefert. Videos und Musik brauchen im Betrieb einen privaten Blob-Store (`PRIVATE_DESIGN_BLOB_READ_WRITE_TOKEN`, sonst `PRIVATE_SOCIAL_BLOB_READ_WRITE_TOKEN`).

Die Standardsprachen für CMS und Website werden getrennt unter **Einstellungen → Allgemein** gesetzt; neue Projekte starten mit einem deutschen CMS, mit `--cms-language en` oder `"cmsLanguage": "en"` im Briefing mit einem englischen. Die [Anleitung für DE und EN](docs/recipes/multilingual.md) zeigt, wie Sprachfassungen miteinander verknüpft werden.

Cookie-Dialog und eigene Webanalyse (im CMS: „Besuche“) gehören zur Standardinstallation. Messung startet erst mit Statistik-Einwilligung. CMS-App, Rundgang und eigene Symbole beschreibt [Installierbare Arbeitsbereiche](docs/workspace-apps.md).

Die [Vereinsverwaltung](docs/club-management.md) ist ein eigenes Opt-in (`--features club-management`). Sie enthält den privaten Mitgliederbereich mit Login, Rollen, Teams, Terminen, Ergebnissen, Nachrichten, Gestaltung und App-Einstellungen. Coach Studio wird dadurch nicht eingeschaltet.

Das [Coach Studio](docs/coach-studio.md) ist eine Taktiktafel für zwölf Sportarten und nur auf ausdrücklichen Wunsch vorgesehen. Verwenden Sie dafür `--features coach-studio`.

Für [filmische Hero-Szenen](docs/recipes/cinematic-hero.md) gelten die Vorgaben zu Kamerafahrt, Material, Bewegungsprobe und responsiver Auslieferung.

[Interaktive 3D-Scroll-Stories](docs/recipes/3d-scroll-story.md) sind ein ausdrückliches Opt-in über `--features scroll-3d` oder im CMS. Die Aktivierung schaltet den Abschnitt in der Bibliothek frei. Das Rezept begleitet die Asset-Produktion, die Scroll- und Kollisionsprüfung und auf Wunsch den Reel-Export.

Neue Abschnitte nach [Visueller Editor](skills/website-starter/references/visual-editor.md) umsetzen und abnehmen. Wie das CMS gedacht ist, steht in [CMS-Gestaltung](docs/cms-design.md).

Der [CMS-Assistent](docs/ai-assistant.md) ist ein weiteres unabhängiges Opt-in (`--features ai-assistant`). Reale Vorschläge benötigen einen eigenen serverseitigen Anbieterzugang. Öffentliche CMS-Beispiele bleiben sichtbar gekennzeichnete lokale Simulationen ohne KI-Verbindung.

Der [Post-Planer](docs/social-publishing.md) ergänzt das Social-Studio nur bei ausdrücklichem Opt-in (`--features social-publishing`). Private Planung ist auch ohne Zugang nutzbar; automatisches Senden an Instagram, Facebook-Seiten, Threads, LinkedIn, Pinterest, YouTube und Bluesky bleibt bis zur eigenen Konto-, Medien- und Queue-Einrichtung gesperrt. TikTok übergibt Videos zur abschließenden Veröffentlichung in der App.

## Optionale Glasästhetik

[Liquid Glass · iOS](docs/recipes/liquid-glass.md) ist eine eigene Auswahl für die vier Standardprofile: `--aesthetic liquid-glass`. Dunkle Glasflächen, Tiefe, ruhige Lichtnebel oder Sterne und Interaktionsfeedback sind im CMS bearbeitbar. Ohne Auswahl bleiben die bisherigen Entwürfe erhalten.
