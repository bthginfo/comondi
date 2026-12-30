"use client";

import { Keyboard, MessageCircleQuestion, Route } from "lucide-react";
import { useMemo, useState } from "react";
import { guideSearchText, helpGuides, visibleGuides } from "@/lib/help-guides";
import type { AdminView } from "./admin-app";
import { useAdminLanguage } from "./admin-language";
import { ArrowRight, Button, Download, SearchField } from "./admin-ui";
import { openAssistant } from "./command/open-assistant";
import { contextualHelp } from "./guided-tour";
import { capturedGuides, HelpGuides, type GuideTarget } from "./help-guide-viewer";
import styles from "./help-panel.module.css";

/**
 * Short text guides for everything the visual step-by-step guides (src/lib/help-guides.ts) do not show: technical
 * settings, SEO, icons and versions. `view` keeps a guide to the people whose navigation contains that area.
 */
const guides: { id: string; view: AdminView; title: string; terms: string; paragraphs: string[] }[] = [
  {
    id: "new-pages",
    view: "pages",
    title: "Eine neue Seite anlegen",
    terms: "neue seite erstellen anlegen adresse url navigation unterseite",
    paragraphs: [
      "Wählen Sie unter „Website“ die Karte „Neue Seite“. Eine Seite unterhalb einer anderen legen Sie im Menü dieser Seite mit „Unterseite anlegen“ an.",
      "Im Menü der Website steht die neue Seite erst, wenn Sie den Link unter „Einstellungen → Navigation & Fußbereich“ ergänzen.",
    ],
  },
  {
    id: "canvas",
    view: "editor",
    title: "Karten und Einträge auf der Seite ändern",
    terms: "canvas karte card eintrag hinzufügen duplizieren verdoppeln löschen bearbeiten sortieren",
    paragraphs: [
      "Klicken Sie auf eine Karte oder einen anderen Eintrag. In der Leiste darüber verdoppeln, verschieben oder löschen Sie ihn; „Eintrag hinzufügen“ steht im Mehr-Menü des Abschnitts.",
      "Kopf- und Fußbereich, Kontaktangaben und Öffnungszeiten kommen aus den Einstellungen und gelten auf jeder Seite. Ein Klick darauf führt dorthin.",
    ],
  },
  {
    id: "icons",
    view: "editor",
    title: "Ein Symbol auswählen",
    terms: "icon icons symbol bibliothek suche auswählen",
    paragraphs: [
      "Klicken Sie das Symbol auf der Seite an und wählen Sie „Ändern“. Suchen Sie dann nach einem Wort, zum Beispiel „Haus“, „Vertrag“ oder „Familie“.",
      "„Ohne Symbol“ entfernt es aus diesem Eintrag.",
    ],
  },
  {
    id: "navigation-footer",
    view: "settings",
    title: "Menü und Fußbereich ändern",
    terms: "navigation menü footer fußbereich links spalten sortieren",
    paragraphs: [
      "Unter „Einstellungen → Navigation & Fußbereich“ ändern Sie Namen, Ziele und Reihenfolge der Menüpunkte. Ein Ziel kann eine Seite sein oder ein einzelner Abschnitt.",
      "Im Fußbereich bestimmen Sie den Aufruf, die Linkspalten und ob Anschrift, Kontakt und Öffnungszeiten dort stehen. Beides gilt auf allen Seiten.",
    ],
  },
  {
    id: "design",
    view: "design",
    title: "Farben, Schrift und Abstände ändern",
    terms: "gestaltung design radius rahmen animation typography spalten farbe schrift",
    paragraphs: [
      "Was für die ganze Website gilt, ändern Sie unter „Design“: Farben, Schriften, Logo und Form.",
      "Einen einzelnen Abschnitt färben Sie im Editor: Abschnitt auswählen, dann „Farbe“. Abstände, Spalten und Bildseite stehen unter „Alle Einstellungen“.",
    ],
  },
  {
    id: "smtp",
    view: "settings",
    title: "E-Mail-Benachrichtigungen einrichten",
    terms: "smtp host port tls passwort versand test email",
    paragraphs: [
      "Unter „Einstellungen → E-Mail-Versand“ tragen Sie die Zugangsdaten Ihres E-Mail-Anbieters ein. Üblich ist Port 587 mit STARTTLS oder Port 465 mit TLS.",
      "„Test-E-Mail senden“ schickt eine Nachricht an Ihre gespeicherte Empfänger-Adresse. Kommt nichts an, sehen Sie im Spam-Ordner nach.",
      "Anfragen gehen nicht verloren: Sie stehen immer auch unter „Anfragen“.",
    ],
  },
  {
    id: "seo",
    view: "editor",
    title: "Seiten für Google und zum Teilen vorbereiten",
    terms:
      "seo aiseo meta suchmaschinen titel beschreibung indexing vorschau teilen share open graph whatsapp linkedin facebook vorschaubild noindex",
    paragraphs: [
      "Titel und Beschreibung einer Seite stehen in ihrem Menü unter „Name, Adresse und Google“, im Editor unter „Seite einrichten“. Dort sehen Sie auch, wie Google sie zeigt.",
      "Gut passen 55 bis 65 Zeichen im Titel und 120 bis 155 in der Beschreibung. Vor dem Veröffentlichen nennt die Prüfung Seiten, bei denen etwas fehlt oder zu lang ist.",
      "Für WhatsApp, LinkedIn oder Facebook können Sie unter „Eigene Texte fürs Teilen“ etwas anderes schreiben.",
      "„Von Suchmaschinen ausschließen“ nimmt eine Seite aus der Suche. Wer die Adresse kennt, kann sie weiter öffnen.",
    ],
  },
  {
    id: "privacy",
    view: "settings",
    title: "Cookie-Hinweis und Statistik verwalten",
    terms: "cookies consent banner google analytics matomo tracking datenschutz",
    paragraphs: [
      "Unter „Einstellungen → Cookies & Statistik“ stehen die Texte des Hinweises. Google Analytics oder Matomo verbinden Sie dort bei Bedarf; geladen werden sie erst nach einer Einwilligung.",
      "Nennen Sie jeden Dienst, den Sie ergänzen, auch in Ihrer Datenschutzerklärung.",
    ],
  },
  {
    id: "revisions",
    view: "editor",
    title: "Eine frühere Fassung zurückholen",
    terms: "version versionen verlauf sicherung backup undo rückgängig wiederherstellen",
    paragraphs: [
      "Unter „Verlauf“ im Editor stehen Ihre Schritte seit dem Öffnen und die früheren Veröffentlichungen, jede mit Bild.",
      "Eine frühere Veröffentlichung kommt als neuer Entwurf zurück. Online ändert sich erst etwas, wenn Sie wieder veröffentlichen.",
      "Eine Datei mit allen Inhalten laden Sie unter „Einstellungen → Daten & Sicherung“ herunter. Passwörter und Anfragen sind nicht darin.",
    ],
  },
];

/**
 * The Help page. `availableViews` are the areas of the person's navigation (role and modules): visual guides, text
 * guides and area guides only cover those. `owner` picks the guides for publishing and the owner's own password.
 */
export function HelpPanel({
  onNavigate,
  onStartTour,
  onShowInCms,
  availableViews,
  owner = true,
}: {
  onNavigate: (view: AdminView) => void;
  onStartTour?: () => void;
  onShowInCms?: (target: GuideTarget) => void;
  availableViews?: readonly AdminView[];
  owner?: boolean;
}) {
  const { t, language } = useAdminLanguage();
  const [search, setSearch] = useState("");
  const query = search.trim().toLocaleLowerCase(language);
  const visual = useMemo(
    () => capturedGuides(visibleGuides(helpGuides, { views: availableViews ?? [], owner }), language),
    [availableViews, owner, language],
  );
  const pictured = query ? visual.filter(guide => guideSearchText(guide, t, language).includes(query)) : visual;
  const may = (view: AdminView) => !availableViews || availableViews.includes(view);
  // Optional areas the account can open get their own short guide with a direct way into the area.
  const written = [
    ...guides.map(guide => ({ ...guide, target: undefined as AdminView | undefined })),
    ...contextualHelp.map(topic => ({
      id: "area-" + topic.view,
      view: topic.view,
      title: topic.area,
      terms: topic.terms,
      paragraphs: [topic.text, topic.hint],
      target: topic.view as AdminView | undefined,
    })),
  ].filter(
    guide =>
      may(guide.view) &&
      [t(guide.title), guide.terms, ...guide.paragraphs.map(paragraph => t(paragraph))]
        .join(" ")
        .toLocaleLowerCase(language)
        .includes(query),
  );
  const keys: [string[], string][] = [
    [["Strg", "K"], "Finden und ändern"],
    [["Strg", "S"], "Entwurf sichern"],
    [["Strg", "Z"], "Einen Schritt zurück"],
    [["Esc"], "Schließen"],
  ];
  return (
    <div className={`cms-page cms-help-page ${styles.page}`}>
      <header className={styles.head}>
        <h1>{t("Wie können wir helfen?")}</h1>
        <SearchField
          value={search}
          onChange={setSearch}
          placeholder={t("Zum Beispiel: Bild austauschen")}
          label={t("Hilfe durchsuchen")}
        />
        <div className={styles.ways}>
          {onStartTour && (
            <Button onClick={onStartTour}>
              <Route size={17} aria-hidden="true" />
              {t("Rundgang starten")}
            </Button>
          )}
          {owner && (
            <Button variant="quiet" onClick={() => openAssistant(search.trim() ? { question: search.trim() } : {})}>
              <MessageCircleQuestion size={17} aria-hidden="true" />
              {t("Den Assistenten fragen")}
            </Button>
          )}
        </div>
      </header>
      <HelpGuides
        guides={visual}
        query={query}
        onShowInCms={target => (onShowInCms ? onShowInCms(target) : onNavigate(target.view))}
      />
      {!written.length && !pictured.length && (
        <p className={styles.none} role="status">
          <strong>{t("Dazu steht hier noch nichts.")}</strong>{" "}
          {owner
            ? t("Fragen Sie den Assistenten, oder suchen Sie nach einem anderen Wort.")
            : t("Suchen Sie nach einem anderen Wort, zum Beispiel „Bild“ oder „Passwort“.")}
        </p>
      )}
      <div className={styles.columns}>
        {written.length > 0 && (
          <section aria-labelledby="cms-help-more">
            <h2 id="cms-help-more">{t("Kurz erklärt")}</h2>
            {written.map(guide => (
              <details key={guide.id} className={styles.guide} open={Boolean(query) || undefined}>
                <summary>{t(guide.title)}</summary>
                <div>
                  {guide.paragraphs.map(paragraph => (
                    <p key={paragraph}>{t(paragraph)}</p>
                  ))}
                  {guide.target && (
                    <Button onClick={() => onNavigate(guide.target!)}>
                      {t("Bereich öffnen")}
                      <ArrowRight size={15} />
                    </Button>
                  )}
                </div>
              </details>
            ))}
          </section>
        )}
        <aside className={styles.beside}>
          <h2>
            <Keyboard size={18} aria-hidden="true" />
            {t("Mit der Tastatur")}
          </h2>
          <dl>
            {keys.map(([combination, meaning]) => (
              <div key={meaning}>
                <dt>
                  {combination.map(key => (
                    <kbd key={key}>{t(key)}</kbd>
                  ))}
                </dt>
                <dd>{t(meaning)}</dd>
              </div>
            ))}
          </dl>
          <p>{t("Auf dem Mac gilt ⌘ statt Strg.")}</p>
          {owner && (
            <a href="/api/admin/export" className="cms-text-link" download>
              <Download size={16} aria-hidden="true" />
              {t("Alle Inhalte als Datei sichern")}
            </a>
          )}
        </aside>
      </div>
    </div>
  );
}
