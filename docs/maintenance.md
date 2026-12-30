# Den Starter weiterentwickeln

Der Starter wird zentral gepflegt; erzeugte Kundenprojekte bleiben eigenständig. Verbesserungen gelten direkt für neue Projekte. Bestehende Websites erhalten gezielte Updates anhand ihrer verwendeten Starter-Version.

## Änderungen an der Vorlage

Neutrale Inhalte und eigenständige Infrastruktur als Standard erhalten. Wiederverwendbare Funktionen gehören in den Kern; betriebsspezifische Erweiterungen bekommen eigene Module oder eine klar bezeichnete Bauanleitung. Keine laufenden Kundeninhalte in die Vorlage zurückkopieren.

Bei einer funktionalen Änderung Typprüfung, passende Tests, Build und den CMS-Ablauf in GitHub Actions prüfen. Nach Abhängigkeitsänderungen zusätzlich den Lockfile-Audit ausführen. Kompatibilität von Entwurf/Veröffentlichung, bestehenden Inhaltsverträgen und Migrationen berücksichtigen.

Der ganze Quelltext ist mit Prettier formatiert und wird mit ESLint geprüft; beide sind Projektabhängigkeiten. `npm run format` formatiert, `npm run format:check` und `npm run lint` sind Teil von `npm run check`. Das Update-Skript (`scripts/apply-starter-release.mjs`) formatiert bei einem Konflikt beide Seiten, bevor es sie zusammenführt; reine Formatunterschiede in einer Website führen deshalb nicht zu Konflikten.

Bei einer neuen Starter-Version `template.manifest.json` und die Paketversion aktualisieren. Funktionskatalog, Einrichtung und Skill nur dort ändern, wo sich der tatsächliche Arbeitsablauf ändert. Für neue Rechner den enthaltenen Skill installieren; vorhandene lokale Skill-Anpassungen vor einem Austausch prüfen.

## Bestehende Website aktualisieren

`project/origin.json` nennt die verwendete Starter-Version und bei einer Erzeugung aus einem sauberen Git-Stand auch den Basis-Commit. Für ältere Projekte den passenden Commit aus der Starter-Historie ermitteln. Beide Projektordner brauchen einen sauberen Git-Stand.

Den Vergleich im Checkout der neuen neutralen Starter-Version starten.

```sh
npm run upgrade:site -- --project ../kundenprojekt
npm run upgrade:site -- --project ../kundenprojekt --out ../kundenprojekt-update
```

Bei älteren Projekten `--from <ursprünglicher Starter-Commit>` ergänzen. Der Vergleich erhält die kundenspezifische Paketidentität, Seed-Inhalte, Projektbriefing und Infrastrukturangaben. Änderungen an gemeinsamen Dateien werden zusammengeführt. Bei Überschneidungen zeigt der Befehl die betroffenen Dateien an und wartet auf manuelle Übernahme. In den Vorschauordner gelangen ausschließlich gespeicherte Git-Dateien.

In der Vorschau `git diff --cached`, `npm ci` und `npm run check` ausführen. Mit einer eigenen Testumgebung und synthetischen Anfragen prüfen. Anschließend einen Update-Branch anlegen und die geprüften Änderungen committen. Bei Bedarf kann der Commit wie jede Git-Änderung zurückgenommen werden. Datenbankmigrationen und Freigabe gesondert durchführen.

Für das Übernehmen einzelner Versionen direkt im Repository der Website siehe [Starter-Version übernehmen](starter-update.md).

## Sicherung und Wiederherstellung

Im sauber gespeicherten Kundenprojekt eine Passphrase mit mindestens 16 Zeichen über eine geschützte Umgebungsvariable `WS_BACKUP_PASSPHRASE` bereitstellen. Archiv und Passphrase getrennt aufbewahren.

```sh
npm run backup:create -- --out ../kundenprojekt.ws-backup
npm run backup:restore -- --in ../kundenprojekt.ws-backup --out ../kundenprojekt-recovery
# Im neuen Wiederherstellungsordner
npm ci
npm run recovery:preview
```

Die Erstellung liest standardmäßig den lokalen Datenstand. `--remote` wählt ausdrücklich die konfigurierte Neon-Datenbank. `--cloud-media` liest zusätzlich Medien aus den eigenen, verknüpften Blob-Speichern. Lokale Sicherungen können damit auch Bibliotheksdateien sichern, die aus dem eigenen Blob stammen. Das Archiv enthält Entwurf, Veröffentlichung, Inhaltsversionen, Medienbibliothek, Anfragen, Tischreservierungen, Shop-Bestellungen, Dokumente, Newsletter mit bestätigten Empfängern, Terminbuchungen, Flyer und eigene Vorlagen samt Videos und Musik, Präsentationen mit Versionen, Kommentaren, Bildern und Videos, Social-Studio und Post-Planer mit Entwürfen, Marke und Medien, Teamzugänge ohne Passwort, die Statistik (pseudonyme Besuche innerhalb der eingestellten Aufbewahrungsdauer), Taktiken, Vereinsdaten und freigegebene Einstellungen. Bilder einer lokalen Installation werden aus `.data/media` gelesen (oder aus dem mit `WS_LOCAL_DATA_DIR` gewählten Ordner). Private Dateien der Studios kommen aus `.data`, aus der Datenbank oder mit `--cloud-media` aus dem privaten Blob-Speicher (`PRIVATE_PRESENTATION_BLOB_READ_WRITE_TOKEN`, `PRIVATE_DESIGN_BLOB_READ_WRITE_TOKEN`, `PRIVATE_SOCIAL_BLOB_READ_WRITE_TOKEN`); liegen Studio-Dateien dort, bricht die Sicherung ohne `--cloud-media` mit einem Hinweis ab. Nach der Sicherung nennt der Befehl Studio-Dateien, die nicht mehr vorhanden sind oder nicht mehr ins Archiv passen, und alle Sammlungen mit Daten, die nicht enthalten sind: Passwörter, Anmeldungen in zwei Schritten, Sitzungen, Zugriffsschlüssel von Social-Konten und Entwickler-Apps, KI-Zugänge, Push-Geräte und Protokolle. Geschützte Produktdateien werden separat im Archiv erfasst. Ein Archiv fasst bis zu 96 MB Inhalte und 512 MB Dateien, davon bis zu 12 MB pro Datei der Medienbibliothek und des Shops und 200 MB pro Studio-Datei. Für größere Bestände die Infrastruktur-Sicherungen des jeweiligen Projekts verwenden.

Das Archiv enthält personenbezogene Daten: Anfragen, Reservierungen, Bestellungen, Newsletter-Empfänger, Terminbuchungen, Vereinsmitglieder, Namen und Benutzernamen des Teams sowie Besuchsdaten der Statistik. Es ist verschlüsselt und gehört an einen Ort, auf den nur berechtigte Personen Zugriff haben. Löschen Sie alte Archive nach der Aufbewahrungsvorgabe des Projekts.

Die Wiederherstellung öffnet den im Archiv genannten Code-Stand im neuen Ordner. Die Vorschau läuft lokal mit einem frischen Zugang, abgeschaltetem Versand und separatem Dateispeicher. Private Produktdateien liegen unter `.data/recovered-private`. Für einen späteren Produktivwechsel werden sie über den Shop in den neuen privaten Speicher übernommen. Zugangsdaten, Sitzungen, Live-Freigabelinks, Social-Verbindungen und geplante Sendungen werden beim Wiederaufbau neu eingerichtet. Teamzugänge behalten Name, Rolle und Sperre, haben aber kein Passwort und keine Anmeldung in zwei Schritten: Die Anmeldung geht erst wieder, wenn der Inhaber unter **Team & Zugänge** ein neues Passwort erzeugt. Social-Konten sind getrennt, und freigegebene Posts stehen auf „Prüfung nötig“; nichts wird von selbst gesendet. Dateien der Studios liegen wieder privat unter `.data`. Die Statistik erhält einen neuen Schlüssel, Besuche außerhalb der Aufbewahrungsdauer entfallen. Vereinsmitglieder behalten ihr Profil und erhalten eine neue Einladung. Der Newsletter ist nach der Wiederherstellung ausgeschaltet, wartende Sendungen sind gestoppt, und Abmeldelinks sowie persönliche Terminlinks aus früheren E-Mails gelten nicht mehr. Ältere Archive lassen sich weiterhin wiederherstellen.

Beim Wiederherstellungstest die öffentliche Seite und einen Entwurf vergleichen, ein Bild öffnen, im Postfach eine Anfrage finden und einen bestehenden Bestellbeleg öffnen. Danach den lokalen Testzugang und den Wiederherstellungsordner gemäß der Aufbewahrungsvorgabe des Projekts entfernen.
