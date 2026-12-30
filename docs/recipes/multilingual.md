# Deutsch und Englisch

Unter **Einstellungen → Allgemein → Sprache** gibt es getrennte Vorgaben für CMS und Website. Neue Projekte starten mit einem deutschen CMS. Für ein englisches CMS beim Anlegen `--cms-language en` angeben oder im Briefing `"cmsLanguage": "en"` setzen; bestehende Projekte behalten ihre gespeicherte Vorgabe. Die CMS-Vorgabe gilt nach **Sichern** für Browser ohne eigene Sprachwahl. Die eigene Sprache steht im Menü unter dem Namen der Website und wirkt sofort im jeweiligen Browser. Ein offener Entwurf bleibt dabei erhalten. In den Einstellungen lässt sich die persönliche Wahl zurücksetzen.

Für die Website zu jeder Übersetzung eine eigene Seite anlegen. Deutsche Adressen liegen am Ursprung, englische unter `/en`. Unter **Seite einrichten** in beiden Seiten dieselbe „Übersetzungskennung“ hinterlegen. Texte, Abschnitte, SEO-Daten und Rechtstexte je Sprachfassung redaktionell pflegen. Englische Navigation und Footer sind unter **Einstellungen → Navigation & Fußbereich** bearbeitbar.

Sobald die deutsche und die englische Startseite veröffentlicht sind, leitet `/` auf die veröffentlichte Vorgabe weiter. Standardmäßig ist das `/en`. `/de` dient als stabile Adresse für die deutsche Startseite, sofern der Pfad frei ist. Ohne zweite Startseite bleibt die bestehende Startseite unter `/` erreichbar.

Der öffentliche Sprachwechsel öffnet die verknüpfte Übersetzung oder die verfügbare Startseite der Zielsprache. Canonical, `hreflang`, Sitemap und strukturierte Daten verwenden veröffentlichte Inhalte. Blogbeiträge und zusätzliche Sprachen brauchen eine eigene inhaltliche und technische Planung.
