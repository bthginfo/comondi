"use client";

import { HelpCards } from "./help-cards";
import { useAdminLanguage } from "./admin-language";
import { useContext, useState } from "react";
import { CreatorLibraryContext } from "./section-library-context";
import { sectionLibrary } from "@/lib/section-library";
import { ArrowRight, Button, CircleHelp, Download, Notice, SearchField } from "./admin-ui";
import { SectionPreview as SectionDiagram } from "./section-preview";
import type { AdminView } from "./admin-app";
import { contextualHelp } from "./guided-tour";
import { helpGuides, visibleGuides } from "@/lib/help-guides";
import { HelpGuides, matchingGuides, type GuideTarget } from "./help-guide-viewer";

/**
 * Short text guides. Everyday tasks (editing text, images, sections, new pages, publishing, media, inquiries, the own
 * access) are visual step-by-step guides in src/lib/help-guides.ts; these texts cover the rest. `requires` keeps a guide
 * to the people who may open its area (e.g. the e-mail settings) and, with `owner`, to the owner of the CMS.
 */
type GuideRequirement = { view: AdminView; owner?: true };
const guides: { id: string; title: string; terms: string; paragraphs: string[]; requires: GuideRequirement }[] = [
  {
    id: "canvas",
    title: "Karten direkt auf der Seite bearbeiten",
    terms: "canvas karte card eintrag hinzufügen duplizieren löschen bearbeiten",
    paragraphs: [
      "Klicken Sie einen Abschnitt in der Vorschau an. Seine Werkzeugleiste bietet das Einfügen, Verschieben, Duplizieren und Entfernen von Abschnitten.",
      "Wählen Sie eine Karte oder einen anderen wiederkehrenden Eintrag aus. Über die zugehörige Werkzeugleiste ergänzen Sie weitere Einträge und ändern deren Reihenfolge. Die Inhalte der einzelnen Karten bleiben unabhängig voneinander bearbeitbar.",
      "Texte ändern Sie durch Anklicken direkt im gestalteten Abschnitt. Für Links, Kontaktdaten und weitere Angaben verwenden Sie die beschrifteten Felder rechts. Änderungen bleiben bis zur Veröffentlichung im Entwurf.",
    ],
    requires: { view: "editor" },
  },
  {
    id: "icons",
    title: "Ein Symbol auswählen",
    terms: "icon icons symbol bibliothek suche auswählen",
    paragraphs: [
      "Klicken Sie ein bearbeitbares Symbol in der Vorschau oder die Symbolauswahl eines Eintrags rechts an. Es öffnet sich eine Übersicht mit sichtbaren Symbolen.",
      "Suchen Sie zum Beispiel nach „Haus“, „Vertrag“, „Telefon“ oder „Familie“. Klicken Sie das gewünschte Symbol an. Die Vorschau übernimmt es sofort.",
      "Über „Kein Symbol“ entfernen Sie das Symbol aus dem jeweiligen Eintrag. Alle Änderungen werden erst mit dem Entwurf gespeichert.",
    ],
    requires: { view: "editor" },
  },
  {
    id: "navigation-footer",
    title: "Menü und Fußbereich ändern",
    terms: "navigation menü footer fußbereich links spalten sortieren",
    paragraphs: [
      "Unter „Einstellungen → Navigation & Fußbereich“ bearbeiten Sie Bezeichnungen, Linkziele und Reihenfolge des Hauptmenüs. Klicken Sie auf „Linkziel“, wählen Sie zuerst die Seite und bei Bedarf einen Abschnitt dieser Seite. Mit den Pfeilen verschieben Sie einen Menüpunkt.",
      "Im Fußbereich lassen sich Kontaktaufruf, Texte und Linkspalten bearbeiten. Ergänzen oder entfernen Sie einzelne Links und entscheiden Sie, ob Anschrift, Kontaktdaten und Bürozeiten angezeigt werden.",
      "Änderungen an Menü und Fußbereich gelten für alle Seiten. Speichern Sie den Entwurf und veröffentlichen Sie ihn anschließend im Seiteneditor.",
    ],
    requires: { view: "settings" },
  },
  {
    id: "blog",
    title: "Blogbeiträge vorbereiten und einzeln veröffentlichen",
    terms: "blog beitrag artikel erstellen schreiben entwurf aktivieren cards darstellung",
    paragraphs: [
      "Öffnen Sie „Beiträge“ und legen Sie einen Beitrag an. Titel, Text, Bilder und Abschnitte bearbeiten Sie in der Vorschau. Autor, Datum, Adresse und SEO-Angaben haben eigene Felder.",
      "„Entwurf speichern“ sichert Ihre Arbeit. „Beitrag veröffentlichen“ gibt ausschließlich diesen Beitrag frei. Andere Änderungen an Seiten werden dabei nicht veröffentlicht.",
      "Der Blog bleibt zunächst ausgeblendet. Unter „Blog-Einstellungen“ aktivieren Sie die Übersicht, bestimmen ihre Adresse und wählen zwischen Bildkarten, redaktioneller Übersicht und kompakter Liste. Dort legen Sie auch fest, ob der Blog im Hauptmenü erscheint.",
      "Bereits veröffentlichte Beiträge können Sie zurückziehen und als Entwurf weiterbearbeiten. Beim endgültigen Löschen wird ein Beitrag aus Entwurf und öffentlicher Website entfernt.",
    ],
    requires: { view: "blog" },
  },
  {
    id: "design",
    title: "Farben, Schrift und Abstände ändern",
    terms: "gestaltung design radius rahmen animation typography spalten",
    paragraphs: [
      "Wählen Sie im Seitenaufbau einen Abschnitt und wechseln Sie rechts zu „Gestaltung“. Die Farbschemata sorgen für zusammenpassende Vorder- und Hintergründe.",
      "Eigene Farben, Schriftgröße, Abstände, Spalten, Bildseite und Ecken lassen sich je Abschnitt einstellen. Manche Einstellungen wirken sich nur auf passende Bausteine aus; eine Spaltenzahl betrifft zum Beispiel eine Liste mit mehreren Einträgen.",
      "Die Grundeinstellungen für die ganze Website finden Sie unter „Einstellungen → Gestaltung“. Achten Sie bei eigenen Farben darauf, dass Text gut lesbar bleibt. Prüfen Sie Ihre Änderungen auch auf einem Smartphone.",
    ],
    requires: { view: "design" },
  },
  {
    id: "smtp",
    title: "E-Mail-Benachrichtigungen einrichten",
    terms: "smtp host port tls passwort versand test email",
    paragraphs: [
      "Öffnen Sie „Einstellungen → E-Mail-Versand“. Die benötigten Zugangsdaten erhalten Sie von Ihrem E-Mail-Anbieter. Häufig wird Port 587 mit STARTTLS oder Port 465 mit direktem TLS verwendet.",
      "Tragen Sie Server, Port, Benutzername und Passwort ein. Geben Sie eine freigegebene Absender-Adresse und die gewünschte Empfänger-Adresse für Anfragen an. Aktivieren und speichern Sie die Verbindung.",
      "„Test-E-Mail senden“ schickt ausdrücklich eine Nachricht an die gespeicherte Empfänger-Adresse. Prüfen Sie bei Problemen auch den Spam-Ordner und die Anmeldedaten. Anfragen bleiben unabhängig vom E-Mail-Versand unter „Anfragen“ erhalten.",
    ],
    requires: { view: "settings" },
  },
  {
    id: "seo",
    title: "Seiten für Suchmaschinen vorbereiten",
    terms: "seo aiseo meta suchmaschinen titel beschreibung indexing vorschau teilen open graph vorschaubild",
    paragraphs: [
      "Öffnen Sie im Editor die Seiteneinstellungen über das Zahnrad oder in der Seitenübersicht „SEO & Seiteneinstellungen“ im Menü einer Karte. Geben Sie jeder Seite einen passenden SEO-Titel und eine kurze Beschreibung, die ihren tatsächlichen Inhalt zusammenfasst. Die Karten der Übersicht zeigen, wo Titel oder Beschreibung fehlen oder zu kurz oder zu lang sind.",
      "Google zeigt einen Titel vollständig, solange er in etwa 580 Pixel passt, meist 55–65 Zeichen. Ohne eigenen SEO-Titel wird der Name der Website nur angehängt, wenn dafür Platz ist. Beschreibungen sind mit 120–155 Zeichen ideal; auf dem Smartphone erscheinen etwa die ersten 120.",
      "Verwenden Sie verständliche Überschriften und Begriffe, nach denen Kundinnen und Kunden suchen. Ergänzen Sie Inhalte nur dann, wenn sie für die Unternehmen sachlich zutreffen. Keyword-Wiederholungen helfen Ihren Besuchern nicht.",
      "Die Website erzeugt strukturierte Daten, eine Sitemap und maschinenlesbare Hinweise aus den gespeicherten Inhalten. Korrekte Kontaktdaten und eindeutige Seiteninhalte bilden dafür die Grundlage.",
      "Mit „Von Suchmaschinen ausschließen“ wird eine Seite auf noindex gesetzt. Dies ersetzt keinen Passwortschutz. Das Vorschaubild wird beim Teilen der Seite verwendet, soweit der jeweilige Dienst es unterstützt.",
      "Geteilte Links zeigen Titel und Beschreibung aus der Suche; mit „Eigene Texte fürs Teilen“ legen Sie unter „Beim Teilen“ eigene fest. Seiten und Beiträge ohne eigenes Vorschaubild zeigen das Standard-Vorschaubild, das Sie unter Einstellungen › Allgemein wählen.",
    ],
    requires: { view: "editor" },
  },
  {
    id: "privacy",
    title: "Cookie-Hinweis und Statistik verwalten",
    terms: "cookies consent banner google analytics matomo tracking datenschutz",
    paragraphs: [
      "Unter „Einstellungen → Cookies & Statistik“ bearbeiten Sie die Texte des Einwilligungsbanners und hinterlegen bei Bedarf eine Google-Analytics-Mess-ID oder Ihre Matomo-Verbindung.",
      "Statistikdienste werden erst nach einer entsprechenden Einwilligung der Besucher geladen. Lassen Sie die Felder leer, wenn Sie keine Statistikdienste verwenden.",
      "Wenn Sie Dienste hinzufügen oder ändern, prüfen Sie auch die Angaben in Ihrer Datenschutzerklärung. Die Texte dieser Seite können Sie im Seiteneditor wie andere Seiten bearbeiten.",
    ],
    requires: { view: "settings" },
  },
  {
    id: "revisions",
    title: "Eine frühere Fassung wiederherstellen",
    terms: "version sicherung backup undo rückgängig wiederherstellen",
    paragraphs: [
      "Unter „Versionen“ im Seiteneditor sehen Sie gespeicherte Fassungen. Wählen Sie „Wiederherstellen“, um eine Fassung als neuen Entwurf zu laden.",
      "Dabei wird der aktuelle Entwurf ersetzt. Ungespeicherte Änderungen gehen verloren. Prüfen Sie die wiederhergestellte Fassung vor dem Veröffentlichen.",
      "Eine Inhaltsdatei können Sie unter „Einstellungen → Allgemein“ herunterladen. Diese Sicherung enthält Entwurf und veröffentlichte Inhalte, aber keine Passwörter und keine Kontaktanfragen.",
    ],
    requires: { view: "editor", owner: true },
  },
];

/**
 * `availableViews` keeps area guides, text guides and visual guides to the areas the person may open; `owner` adds what
 * only the owner may do (publishing, restoring versions, the content backup).
 */
export function HelpPanel({
  onNavigate,
  onStartTour,
  onShowInCms,
  owner = true,
  commerce,
  appointments,
  onEmail,
  availableViews,
}: {
  onNavigate: (view: AdminView) => void;
  onStartTour?: () => void;
  onShowInCms?: (target: GuideTarget) => void;
  owner?: boolean;
  commerce?: boolean;
  appointments?: boolean;
  onEmail?: () => void;
  availableViews?: readonly AdminView[];
}) {
  const { t: adminText } = useAdminLanguage();
  const enabled = useContext(CreatorLibraryContext);
  const library = sectionLibrary.filter(item => !item.type.startsWith("creator-") || enabled);
  const mayOpen = (view: AdminView) => !availableViews || availableViews.includes(view);
  // Optional areas the account can open get their own short guide with a direct way into the area.
  const areaGuides: { id: string; title: string; terms: string; paragraphs: string[]; view?: AdminView }[] =
    contextualHelp
      .filter(topic => mayOpen(topic.view))
      .map(topic => ({
        id: "area-" + topic.view,
        title: topic.area,
        terms: topic.terms,
        paragraphs: [topic.title, topic.text, topic.hint],
        view: topic.view,
      }));
  const visual = visibleGuides(helpGuides, { mayOpen, canPublish: owner });
  const [search, setSearch] = useState("");
  const query = search.trim().toLocaleLowerCase("de");
  const visualMatches = matchingGuides(visual, query, adminText).length;
  const allGuides: typeof areaGuides = [
    ...guides.filter(guide => mayOpen(guide.requires.view) && (!guide.requires.owner || owner)),
    ...areaGuides,
  ];
  const filtered = allGuides.filter(guide =>
    [adminText(guide.title), guide.terms, ...guide.paragraphs.map(paragraph => adminText(paragraph))]
      .join(" ")
      .toLocaleLowerCase("de")
      .includes(query),
  );
  // The cards for pages and inquiries step aside where a visual guide shows the same way in pictures.
  const covered = visual.flatMap(guide => (guide.view === "editor" ? ["pages" as const, guide.view] : [guide.view]));
  return (
    <div className="cms-page cms-help-page">
      <div className="cms-page-heading">
        <div>
          <h1>{adminText("Wie können wir helfen?")}</h1>
          <p>
            {adminText(
              "Bebilderte Anleitungen Schritt für Schritt und kurze Erklärungen für die Arbeit mit Ihrer Website.",
            )}
          </p>
        </div>
        <div className="cms-tour-launch-actions">
          {onStartTour && (
            <Button variant="primary" onClick={onStartTour}>
              <CircleHelp size={16} />
              {adminText("Einführung wiederholen")}
            </Button>
          )}
          <Button onClick={() => onNavigate("editor")}>
            {adminText("Zum Seiteneditor")}
            <ArrowRight size={15} />
          </Button>
        </div>
      </div>
      <SearchField
        value={search}
        onChange={setSearch}
        placeholder={adminText("Zum Beispiel Bild ändern oder E-Mail einrichten …")}
        label={adminText("Hilfe durchsuchen")}
      />
      <HelpGuides
        guides={visual}
        query={query}
        onShowInCms={target => (onShowInCms ? onShowInCms(target) : onNavigate(target.view))}
      />
      {!search && (
        <HelpCards
          commerce={commerce}
          appointments={appointments}
          onNavigate={onNavigate}
          onEmail={owner ? onEmail : undefined}
          available={mayOpen}
          skip={covered}
        />
      )}
      <div className="cms-help-layout">
        <section className="cms-help-guides">
          <h2>
            {visual.length && (!query || visualMatches) ? adminText("Weitere Anleitungen") : adminText("Anleitungen")}
          </h2>
          {filtered.length ? (
            filtered.map((guide, index) => (
              <details key={guide.id} className="cms-help-guide" open={Boolean(search) || (index === 0 && undefined)}>
                <summary>{adminText(guide.title)}</summary>
                <div>
                  {guide.paragraphs.map(paragraph => (
                    <p key={paragraph}>{adminText(paragraph)}</p>
                  ))}
                  {guide.view && (
                    <Button onClick={() => onNavigate(guide.view!)}>
                      {adminText("Bereich öffnen")}
                      <ArrowRight size={15} />
                    </Button>
                  )}
                </div>
              </details>
            ))
          ) : visualMatches ? (
            <p className="cms-hint">{adminText("Zu diesem Suchbegriff passen die bebilderten Anleitungen oben.")}</p>
          ) : (
            <Notice>
              {adminText(
                "Zu diesem Suchbegriff gibt es keine Anleitung. Versuchen Sie es mit „Bild“, „Anfrage“, „E-Mail“ oder „Veröffentlichen“.",
              )}
            </Notice>
          )}
        </section>
        <aside className="cms-help-aside">
          <div>
            <h2>{adminText("Gut zu wissen")}</h2>
            <p>
              {adminText(
                "Ein Entwurf ist noch nicht öffentlich. Erst „Veröffentlichen“ gibt die gespeicherten Inhalte für alle Besucher frei.",
              )}
            </p>
          </div>
          <div>
            <h3>{adminText("Tastatur")}</h3>
            <dl>
              <div>
                <dt>
                  <kbd>{adminText("Strg")}</kbd> + <kbd>S</kbd>
                </dt>
                <dd>{adminText("Entwurf speichern")}</dd>
              </div>
              <div>
                <dt>
                  <kbd>{adminText("Strg")}</kbd> + <kbd>Z</kbd>
                </dt>
                <dd>{adminText("Änderung rückgängig")}</dd>
              </div>
              <div>
                <dt>
                  <kbd>Esc</kbd>
                </dt>
                <dd>{adminText("Dialog schließen")}</dd>
              </div>
              <div>
                <dt>
                  <kbd>Tab</kbd>
                </dt>
                <dd>{adminText("Zum nächsten Feld")}</dd>
              </div>
            </dl>
            <p className="cms-hint">
              {adminText(
                "Auf dem Mac verwenden Sie ⌘ statt Strg. In Textfeldern gelten die üblichen Tastaturbefehle des Browsers.",
              )}
            </p>
          </div>
          {owner && (
            <a href="/api/admin/export" className="cms-text-link" download>
              <Download size={16} />
              {adminText("Inhalte sichern")}
            </a>
          )}
        </aside>
      </div>
      <section className="cms-help-library">
        <h2>{adminText("Ihre Abschnittsbibliothek")}</h2>
        <p>
          {adminText("Alle {count} Bausteine sind im Seiteneditor unter „Abschnitt hinzufügen“ verfügbar.", {
            count: library.length,
          })}
        </p>
        <div>
          {library
            .filter(
              item =>
                !search || [adminText(item.name), adminText(item.description)].join(" ").toLowerCase().includes(query),
            )
            .map(item => (
              <div key={item.type}>
                <SectionDiagram type={item.type} mini />
                <div>
                  <strong>{adminText(item.name)}</strong>
                  <span>{adminText(item.description)}</span>
                </div>
              </div>
            ))}
        </div>
      </section>
    </div>
  );
}
