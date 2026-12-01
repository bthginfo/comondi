"use client";

import styles from "./dashboard-clarity.module.css";

import {HelpCards} from "./help-cards";
import { useAdminLanguage } from "./admin-language";
import { useContext, useMemo, useRef, useState } from "react";
import {OperationsCheck} from './operations-check';
import type {OperationAction} from '@/lib/operations/model';
import {CalendarDays} from "lucide-react";
import {CreatorLibraryContext} from "./section-library-dialog";
import { sectionLibrary } from "@/lib/section-library";
import { launchPublicationIssues } from "@/lib/launch-content.mjs";
import { searchReadinessIssues } from "@/lib/search-readiness.mjs";
import { overviewTasks, publicationSummary, type OverviewTarget } from "@/lib/admin-overview";
import type { AdminBootstrap, WebsiteContent } from "@/lib/types";
import { ArrowRight, Button, Check, CircleHelp, Download, ExternalLink, FileText, Image, Layers3, Mail, Notice, SearchField, ShieldCheck, formatDate } from "./admin-ui";
import { SectionDiagram } from "./page-editor";
import type { AdminView } from "./admin-app";
import { contextualHelp } from "./guided-tour";
import { helpGuides, visibleGuides } from "@/lib/help-guides";
import { HelpGuides, matchingGuides, type GuideTarget } from "./help-guide-viewer";

export function Dashboard({ data, content, dirty, onNavigate, onCompleteOnboarding, onStartTour, onOperation, onPublish }: { data: AdminBootstrap; content: WebsiteContent; dirty: boolean; onNavigate: (view: AdminView) => void; onCompleteOnboarding: () => Promise<void>; onStartTour?: () => void; onOperation: (action: OperationAction) => void; onPublish?: () => void }) {
  const { t: adminText, language } = useAdminLanguage();
 const [completing,setCompleting]=useState(false);
 const launch=useRef<HTMLDetailsElement>(null);
 const launchIssues=useMemo(()=>launchPublicationIssues(data.state.published, data.settings.siteUrl, adminText), [data.state.published, data.settings.siteUrl, adminText]);
 const searchIssues=useMemo(()=>searchReadinessIssues(data.state.published, adminText), [data.state.published, adminText]);
 function openLaunchCheck(){
  if(!launch.current)return;
  launch.current.open=true;
  launch.current.querySelector('summary')?.focus();
 }
 const newInquiries=data.inquiries.filter(inquiry=>inquiry.status==="new").length;
 const publication=useMemo(()=>publicationSummary({draft:data.state.draft,published:data.state.published,publishedAt:data.state.publishedAt,unsaved:dirty}),[data.state.draft,data.state.published,data.state.publishedAt,dirty]);
 const differsFromPublished=publication.state==="pending"||publication.state==="first";
 const tasks=overviewTasks({publication,newInquiries,media:data.media,launchIssues:launchIssues.length,smtpReady:data.system.smtp,owner:Boolean(onPublish)}).filter(task=>task.id!=="publish"&&task.id!=="inquiries");
 function openTask(target:OverviewTarget){
  if(target==="publish")onPublish?.();
  else if(target==="settings-email")onOperation("email");
  else if(target==="launch-check")openLaunchCheck();
  else onNavigate(target);
 }
 const studioEnabled=content.config.modules?.socialStudio?.enabled===true;
 const plannerEnabled=studioEnabled&&content.config.modules?.socialPublishing?.enabled===true;
  return (
    <div className={"cms-page cms-dashboard " + styles.overview}>
      <header className={styles.heading}>
        <h1>{adminText("Übersicht")}</h1>
        <a href="/" target="_blank" rel="noopener noreferrer" className="cms-button">
          {adminText("Website ansehen")}
          <ExternalLink size={15} />
        </a>
      </header>
      <div className={styles.work}>
        <section className={styles.publication}>
          <h2>{adminText("Website-Stand")}</h2>
          <div className="cms-publication-status">
            <span
              className={
                "cms-publication-dot" + (dirty || differsFromPublished ? " cms-publication-dot--draft" : "")
              }
            />
            <strong>
              {dirty
                ? adminText("Ungespeicherte Änderungen")
                : publication.state === "first"
                  ? adminText("Erste Veröffentlichung vorbereiten")
                  : differsFromPublished
                    ? adminText("Ein Entwurf wartet auf Veröffentlichung")
                    : adminText("Website ist veröffentlicht")}
            </strong>
          </div>
          <p className={styles.statusDetail}>
            {publication.state === "unsaved"
              ? adminText("Speichern Sie Ihre Änderungen im Editor. Die Website zeigt weiter den veröffentlichten Stand.")
              : differsFromPublished
                ? publication.changes
                  ? adminText(publication.changes === 1 ? "1 Änderung: {p1}" : "{p2} Änderungen: {p1}", { p1: publication.names.join(" · ") + (publication.changes > publication.names.length ? " …" : ""), p2: publication.changes })
                  : adminText("Der gespeicherte Entwurf ist bereit für die erste Veröffentlichung.")
                : data.state.publishedAt
                  ? adminText("Zuletzt veröffentlicht: {p1}", { p1: formatDate(data.state.publishedAt, true, language) })
                  : adminText("Prüfen Sie Inhalte und Kontaktangaben vor dem Start.")}
          </p>
          <div className={styles.actions}>
            {onPublish && differsFromPublished && !dirty && (
              <Button variant="primary" onClick={onPublish}>
                {adminText("Prüfen und veröffentlichen")}
              </Button>
            )}
            <Button variant={onPublish && differsFromPublished && !dirty ? "default" : "primary"} onClick={() => onNavigate(dirty ? "editor" : "pages")}>
              {dirty ? adminText("Weiter bearbeiten") : adminText("Seiten bearbeiten")}
              <ArrowRight size={15} />
            </Button>
          </div>
          <details className={styles.metadata}>
            <summary>{language === "en" ? "Website details" : "Details zur Website"}</summary>
            <dl>
              <div>
                <dt>{adminText("Zuletzt bearbeitet")}</dt>
                <dd>{formatDate(data.state.updatedAt, true, language)}</dd>
              </div>
              <div>
                <dt>{adminText("Zuletzt veröffentlicht")}</dt>
                <dd>{formatDate(data.state.publishedAt, true, language)}</dd>
              </div>
              <div>
                <dt>{adminText("Umfang")}</dt>
                <dd>
                  {content.pages.length} {adminText(content.pages.length === 1 ? "Seite" : "Seiten")} ·{" "}
                  {data.media.length} {adminText(data.media.length === 1 ? "Datei" : "Dateien")}
                </dd>
              </div>
            </dl>
            <Button variant="quiet" onClick={openLaunchCheck}>
              {adminText("Startcheck öffnen")}
            </Button>
          </details>
        </section>
        <section className="cms-dashboard-inquiries">
          <div className="cms-inline-heading">
            <h2>{adminText("Neue Anfragen")}</h2>
            <span className="cms-count">{newInquiries}</span>
          </div>
          {newInquiries ? (
            <div className="cms-recent-inquiries">
              {data.inquiries
                .filter((inquiry) => inquiry.status === "new")
                .slice(0, 3)
                .map((inquiry) => (
                  <button key={inquiry.id} type="button" onClick={() => onNavigate("inquiries")}>
                    <Mail size={17} />
                    <span>
                      <strong>{inquiry.name}</strong>
                      <small>{inquiry.subject || adminText("Allgemeine Anfrage")}</small>
                    </span>
                    <ArrowRight size={15} />
                  </button>
                ))}
            </div>
          ) : (
            <div className="cms-dashboard-inbox-empty">
              <Mail size={28} strokeWidth={1.3} />
              <p>{adminText("Zurzeit gibt es keine neuen Anfragen.")}</p>
            </div>
          )}
          <Button onClick={() => onNavigate("inquiries")}>
            {adminText("Anfragen öffnen")}
            <ArrowRight size={15} />
          </Button>
        </section>
      </div>
      <section className={styles.tasks} aria-labelledby="cms-overview-tasks">
        <h2 id="cms-overview-tasks">{adminText("Zu erledigen")}</h2>
        {tasks.length ? (
          <ul>
            {tasks.map(task => (
              <li key={task.id} className={task.tone === "attention" ? styles.attention : undefined}>
                <span>
                  <strong>{adminText(task.title, task.values)}</strong>
                  <small>{adminText(task.detail)}</small>
                </span>
                <Button onClick={() => openTask(task.target)}>
                  {adminText(task.action)}
                  <ArrowRight size={15} />
                </Button>
              </li>
            ))}
          </ul>
        ) : (
          <p className={styles.allDone}>
            <Check size={17} aria-hidden="true" />
            {adminText("Alles erledigt. Gerade braucht nichts Ihre Aufmerksamkeit.")}
          </p>
        )}
      </section>
      <div className={styles.shortcuts}>
        {studioEnabled && (
          <button type="button" onClick={() => onNavigate(plannerEnabled ? "planner" : "social")}>
            <CalendarDays size={18} aria-hidden="true" />
            <span>{plannerEnabled ? adminText("Social planen") : adminText("Social gestalten")}</span>
            <ArrowRight size={16} aria-hidden="true" />
          </button>
        )}
      </div>
      <details className={styles.disclosure}>
        <summary>
          <CircleHelp size={17} />
          <span>{adminText("Eine Änderung in drei Schritten")}</span>
        </summary>
        <div className={styles.guide}>
          <ol>
            <li>
              <span>1</span>
              <div>
                <strong>{adminText("Seite bearbeiten")}</strong>
                <p>
                  {adminText("Text direkt in der Vorschau anklicken. Bilder und Gestaltung daneben ändern.")}
                </p>
              </div>
            </li>
            <li>
              <span>2</span>
              <div>
                <strong>{adminText("Entwurf speichern")}</strong>
                <p>
                  {adminText(
                    "Ihre Arbeit sichern. Die öffentliche Website bleibt bis zur Freigabe auf dem bisherigen Stand.",
                  )}
                </p>
              </div>
            </li>
            <li>
              <span>3</span>
              <div>
                <strong>{adminText("Veröffentlichen")}</strong>
                <p>
                  {adminText(
                    "Desktop- und Smartphone-Vorschau prüfen und den gespeicherten Entwurf freigeben.",
                  )}
                </p>
              </div>
            </li>
          </ol>
          <div className="cms-tour-launch-actions">
            {onStartTour && (
              <Button onClick={onStartTour}>
                {adminText("Geführte Tour starten")}
                <ArrowRight size={16} />
              </Button>
            )}
            {!data.settings.onboardingComplete && (
              <Button
                disabled={completing}
                onClick={() => {
                  setCompleting(true);
                  void onCompleteOnboarding().finally(() => setCompleting(false));
                }}
              >
                {completing ? adminText("Wird gespeichert …") : adminText("Einführung abschließen")}
                <Check size={14} />
              </Button>
            )}
          </div>
        </div>
      </details>
      <details className={styles.disclosure}>
        <summary>{language === "en" ? "More tools" : "Weitere Werkzeuge"}</summary>
        <section className="cms-dashboard-shortcuts">
          <button type="button" onClick={() => onNavigate("media")}>
            <Image size={21} />
            <div>
              <strong>{adminText("Medien")}</strong>
              <span>{adminText("Bilder hochladen und organisieren.")}</span>
            </div>
            <ArrowRight size={17} />
          </button>
          <button type="button" onClick={() => onNavigate("settings")}>
            <ShieldCheck size={21} />
            <div>
              <strong>{adminText("Einstellungen")}</strong>
              <span>{adminText("Kontakt, Versand und Datenschutz.")}</span>
            </div>
            <ArrowRight size={17} />
          </button>
          <button type="button" onClick={() => onNavigate("help")}>
            <CircleHelp size={21} />
            <div>
              <strong>{adminText("Hilfe")}</strong>
              <span>{adminText("Anleitungen bei Bedarf öffnen.")}</span>
            </div>
            <ArrowRight size={17} />
          </button>
        </section>
      </details>
      <OperationsCheck onAction={onOperation} />
      <details ref={launch} className="cms-system cms-system--optional">
        <summary>{adminText("Startcheck & Verbindungen")}</summary>
        <section className="cms-launch-check">
          <h3>{adminText("Veröffentlichte Inhalte")}</h3>
          {launchIssues.length ? (
            <ul>
              {launchIssues.map((issue) => (
                <li key={issue}>{issue}</li>
              ))}
            </ul>
          ) : (
            <p>{adminText("Die formalen Inhalts- und Domaineinstellungen sind ausgefüllt.")}</p>
          )}
          <details className="cms-details">
            <summary>
              {adminText("Suchergebnis-Titel und Beschreibungen")} · {searchIssues.length}
            </summary>
            {searchIssues.length ? (
              <ul>
                {searchIssues.map((issue) => (
                  <li key={issue}>{issue}</li>
                ))}
              </ul>
            ) : (
              <p>
                {adminText("Die veröffentlichten Seiten und Beiträge haben eigene Titel und Beschreibungen.")}
              </p>
            )}
            <Button onClick={() => onNavigate("editor")}>
              {adminText("Zum Seiteneditor")}
              <ArrowRight size={15} />
            </Button>
          </details>
          <p>{adminText("Prüfen Sie Uploads und Testmails mit den Zugängen dieses Projekts.")}</p>
          <Button onClick={() => onNavigate("settings")}>
            {adminText("Einstellungen öffnen")}
            <ArrowRight size={15} />
          </Button>
        </section>
        <div>
          {[
            {
              label: "Datenbank",
              ready: data.system.database,
              detail: data.system.database ? data.settings.databaseRegion : "Noch nicht verbunden",
            },
            {
              label: "Medienspeicher",
              ready: data.system.blob,
              detail: data.system.blob ? "Zugang hinterlegt" : "Noch nicht verbunden",
            },
            {
              label: "E-Mail-Versand",
              ready: data.system.smtp,
              detail: data.system.smtp ? "SMTP gespeichert · Testmail prüfen" : "In Einstellungen einrichten",
            },
          ].map((item) => (
            <div key={item.label}>
              <span className={"cms-system-dot" + (item.ready ? " cms-system-dot--ready" : "")} />
              <span>
                <strong>{adminText(item.label)}</strong>
                <small>{item.detail ? adminText(item.detail) : adminText("Verbunden")}</small>
              </span>
            </div>
          ))}
        </div>
        {(!data.system.database || !data.system.blob) && (
          <Notice>
            {adminText(
              "Mindestens eine Verbindung fehlt. Prüfen Sie vor der produktiven Nutzung Datenbank und Medienspeicher.",
            )}
          </Notice>
        )}
      </details>
    </div>
  );
}

/**
 * Short text guides. Everyday tasks (editing text, images, sections, new pages, publishing, media, inquiries, the own
 * access) are visual step-by-step guides in src/lib/help-guides.ts; these texts cover the rest. `requires` keeps a guide
 * to the people who may open its area (e.g. the e-mail settings) and, with `owner`, to the owner of the CMS.
 */
type GuideRequirement = { view: AdminView; owner?: true };
const guides: { id: string; title: string; terms: string; paragraphs: string[]; requires: GuideRequirement }[] = [
  { id: "canvas", title: "Karten direkt auf der Seite bearbeiten", terms: "canvas karte card eintrag hinzufügen duplizieren löschen bearbeiten", paragraphs: ["Klicken Sie einen Abschnitt in der Vorschau an. Seine Werkzeugleiste bietet das Einfügen, Verschieben, Duplizieren und Entfernen von Abschnitten.", "Wählen Sie eine Karte oder einen anderen wiederkehrenden Eintrag aus. Über die zugehörige Werkzeugleiste ergänzen Sie weitere Einträge und ändern deren Reihenfolge. Die Inhalte der einzelnen Karten bleiben unabhängig voneinander bearbeitbar.", "Texte ändern Sie durch Anklicken direkt im gestalteten Abschnitt. Für Links, Kontaktdaten und weitere Angaben verwenden Sie die beschrifteten Felder rechts. Änderungen bleiben bis zur Veröffentlichung im Entwurf."], requires: { view: "editor" } },
  { id: "icons", title: "Ein Symbol auswählen", terms: "icon icons symbol bibliothek suche auswählen", paragraphs: ["Klicken Sie ein bearbeitbares Symbol in der Vorschau oder die Symbolauswahl eines Eintrags rechts an. Es öffnet sich eine Übersicht mit sichtbaren Symbolen.", "Suchen Sie zum Beispiel nach „Haus“, „Vertrag“, „Telefon“ oder „Familie“. Klicken Sie das gewünschte Symbol an. Die Vorschau übernimmt es sofort.", "Über „Kein Symbol“ entfernen Sie das Symbol aus dem jeweiligen Eintrag. Alle Änderungen werden erst mit dem Entwurf gespeichert."], requires: { view: "editor" } },
  { id: "navigation-footer", title: "Menü und Fußbereich ändern", terms: "navigation menü footer fußbereich links spalten sortieren", paragraphs: ["Unter „Einstellungen → Navigation & Fußbereich“ bearbeiten Sie Bezeichnungen, Linkziele und Reihenfolge des Hauptmenüs. Klicken Sie auf „Linkziel“, wählen Sie zuerst die Seite und bei Bedarf einen Abschnitt dieser Seite. Mit den Pfeilen verschieben Sie einen Menüpunkt.", "Im Fußbereich lassen sich Kontaktaufruf, Texte und Linkspalten bearbeiten. Ergänzen oder entfernen Sie einzelne Links und entscheiden Sie, ob Anschrift, Kontaktdaten und Bürozeiten angezeigt werden.", "Änderungen an Menü und Fußbereich gelten für alle Seiten. Speichern Sie den Entwurf und veröffentlichen Sie ihn anschließend im Seiteneditor."], requires: { view: "settings" } },
  { id: "blog", title: "Blogbeiträge vorbereiten und einzeln veröffentlichen", terms: "blog beitrag artikel erstellen schreiben entwurf aktivieren cards darstellung", paragraphs: ["Öffnen Sie „Beiträge“ und legen Sie einen Beitrag an. Titel, Text, Bilder und Abschnitte bearbeiten Sie in der Vorschau. Autor, Datum, Adresse und SEO-Angaben haben eigene Felder.", "„Entwurf speichern“ sichert Ihre Arbeit. „Beitrag veröffentlichen“ gibt ausschließlich diesen Beitrag frei. Andere Änderungen an Seiten werden dabei nicht veröffentlicht.", "Der Blog bleibt zunächst ausgeblendet. Unter „Blog-Einstellungen“ aktivieren Sie die Übersicht, bestimmen ihre Adresse und wählen zwischen Bildkarten, redaktioneller Übersicht und kompakter Liste. Dort legen Sie auch fest, ob der Blog im Hauptmenü erscheint.", "Bereits veröffentlichte Beiträge können Sie zurückziehen und als Entwurf weiterbearbeiten. Beim endgültigen Löschen wird ein Beitrag aus Entwurf und öffentlicher Website entfernt."], requires: { view: "blog" } },
  { id: "design", title: "Farben, Schrift und Abstände ändern", terms: "gestaltung design radius rahmen animation typography spalten", paragraphs: ["Wählen Sie im Seitenaufbau einen Abschnitt und wechseln Sie rechts zu „Gestaltung“. Die Farbschemata sorgen für zusammenpassende Vorder- und Hintergründe.", "Eigene Farben, Schriftgröße, Abstände, Spalten, Bildseite und Ecken lassen sich je Abschnitt einstellen. Manche Einstellungen wirken sich nur auf passende Bausteine aus; eine Spaltenzahl betrifft zum Beispiel eine Liste mit mehreren Einträgen.", "Die Grundeinstellungen für die ganze Website finden Sie unter „Einstellungen → Gestaltung“. Achten Sie bei eigenen Farben darauf, dass Text gut lesbar bleibt. Prüfen Sie Ihre Änderungen auch auf einem Smartphone."], requires: { view: "design" } },
  { id: "smtp", title: "E-Mail-Benachrichtigungen einrichten", terms: "smtp host port tls passwort versand test email", paragraphs: ["Öffnen Sie „Einstellungen → E-Mail-Versand“. Die benötigten Zugangsdaten erhalten Sie von Ihrem E-Mail-Anbieter. Häufig wird Port 587 mit STARTTLS oder Port 465 mit direktem TLS verwendet.", "Tragen Sie Server, Port, Benutzername und Passwort ein. Geben Sie eine freigegebene Absender-Adresse und die gewünschte Empfänger-Adresse für Anfragen an. Aktivieren und speichern Sie die Verbindung.", "„Test-E-Mail senden“ schickt ausdrücklich eine Nachricht an die gespeicherte Empfänger-Adresse. Prüfen Sie bei Problemen auch den Spam-Ordner und die Anmeldedaten. Anfragen bleiben unabhängig vom E-Mail-Versand unter „Anfragen“ erhalten."], requires: { view: "settings" } },
  { id: "seo", title: "Seiten für Suchmaschinen vorbereiten", terms: "seo aiseo meta suchmaschinen titel beschreibung indexing vorschau teilen open graph vorschaubild", paragraphs: ["Öffnen Sie im Editor die Seiteneinstellungen über das Zahnrad oder in der Seitenübersicht „SEO & Seiteneinstellungen“ im Menü einer Karte. Geben Sie jeder Seite einen passenden SEO-Titel und eine kurze Beschreibung, die ihren tatsächlichen Inhalt zusammenfasst. Die Karten der Übersicht zeigen, wo Titel oder Beschreibung fehlen oder zu kurz oder zu lang sind.", "Google zeigt einen Titel vollständig, solange er in etwa 580 Pixel passt, meist 55–65 Zeichen. Ohne eigenen SEO-Titel wird der Name der Website nur angehängt, wenn dafür Platz ist. Beschreibungen sind mit 120–155 Zeichen ideal; auf dem Smartphone erscheinen etwa die ersten 120.", "Verwenden Sie verständliche Überschriften und Begriffe, nach denen Kundinnen und Kunden suchen. Ergänzen Sie Inhalte nur dann, wenn sie für die Unternehmen sachlich zutreffen. Keyword-Wiederholungen helfen Ihren Besuchern nicht.", "Die Website erzeugt strukturierte Daten, eine Sitemap und maschinenlesbare Hinweise aus den gespeicherten Inhalten. Korrekte Kontaktdaten und eindeutige Seiteninhalte bilden dafür die Grundlage.", "Mit „Von Suchmaschinen ausschließen“ wird eine Seite auf noindex gesetzt. Dies ersetzt keinen Passwortschutz. Das Vorschaubild wird beim Teilen der Seite verwendet, soweit der jeweilige Dienst es unterstützt.", "Geteilte Links zeigen Titel und Beschreibung aus der Suche; mit „Eigene Texte fürs Teilen“ legen Sie unter „Beim Teilen“ eigene fest. Seiten und Beiträge ohne eigenes Vorschaubild zeigen das Standard-Vorschaubild, das Sie unter Einstellungen › Allgemein wählen."], requires: { view: "editor" } },
  { id: "privacy", title: "Cookie-Hinweis und Statistik verwalten", terms: "cookies consent banner google analytics matomo tracking datenschutz", paragraphs: ["Unter „Einstellungen → Cookies & Statistik“ bearbeiten Sie die Texte des Einwilligungsbanners und hinterlegen bei Bedarf eine Google-Analytics-Mess-ID oder Ihre Matomo-Verbindung.", "Statistikdienste werden erst nach einer entsprechenden Einwilligung der Besucher geladen. Lassen Sie die Felder leer, wenn Sie keine Statistikdienste verwenden.", "Wenn Sie Dienste hinzufügen oder ändern, prüfen Sie auch die Angaben in Ihrer Datenschutzerklärung. Die Texte dieser Seite können Sie im Seiteneditor wie andere Seiten bearbeiten."], requires: { view: "settings" } },
  { id: "revisions", title: "Eine frühere Fassung wiederherstellen", terms: "version sicherung backup undo rückgängig wiederherstellen", paragraphs: ["Unter „Versionen“ im Seiteneditor sehen Sie gespeicherte Fassungen. Wählen Sie „Wiederherstellen“, um eine Fassung als neuen Entwurf zu laden.", "Dabei wird der aktuelle Entwurf ersetzt. Ungespeicherte Änderungen gehen verloren. Prüfen Sie die wiederhergestellte Fassung vor dem Veröffentlichen.", "Eine Inhaltsdatei können Sie unter „Einstellungen → Allgemein“ herunterladen. Diese Sicherung enthält Entwurf und veröffentlichte Inhalte, aber keine Passwörter und keine Kontaktanfragen."], requires: { view: "editor", owner: true } },
];

/**
 * `availableViews` keeps area guides, text guides and visual guides to the areas the person may open; `owner` adds what
 * only the owner may do (publishing, restoring versions, the content backup).
 */
export function HelpPanel({ onNavigate, onStartTour, onShowInCms, owner = true, commerce, appointments, onEmail, availableViews }: { onNavigate: (view: AdminView) => void; onStartTour?: () => void; onShowInCms?: (target: GuideTarget) => void; owner?: boolean; commerce?:boolean; appointments?:boolean; onEmail?:()=>void; availableViews?: readonly AdminView[] }) {
  const { t: adminText } = useAdminLanguage();
  const enabled=useContext(CreatorLibraryContext);const library=sectionLibrary.filter(item=>!item.type.startsWith("creator-")||enabled);
  const mayOpen = (view: AdminView) => !availableViews || availableViews.includes(view);
  // Optional areas the account can open get their own short guide with a direct way into the area.
  const areaGuides: { id: string; title: string; terms: string; paragraphs: string[]; view?: AdminView }[] = contextualHelp
    .filter(topic => mayOpen(topic.view))
    .map(topic => ({ id: "area-" + topic.view, title: topic.area, terms: topic.terms, paragraphs: [topic.title, topic.text, topic.hint], view: topic.view }));
  const visual = visibleGuides(helpGuides, { mayOpen, canPublish: owner });
  const [search, setSearch] = useState(""); const query = search.trim().toLocaleLowerCase("de"); const visualMatches = matchingGuides(visual, query, adminText).length;
  const allGuides: typeof areaGuides = [...guides.filter(guide => mayOpen(guide.requires.view) && (!guide.requires.owner || owner)), ...areaGuides]; const filtered = allGuides.filter(guide => [adminText(guide.title), guide.terms, ...guide.paragraphs.map(paragraph => adminText(paragraph))].join(" ").toLocaleLowerCase("de").includes(query));
  // The cards for pages and inquiries step aside where a visual guide shows the same way in pictures.
  const covered = visual.flatMap(guide => guide.view === "editor" ? ["pages" as const, guide.view] : [guide.view]);
  return <div className="cms-page cms-help-page"><div className="cms-page-heading"><div><h1>{adminText("Wie können wir helfen?")}</h1><p>{adminText("Bebilderte Anleitungen Schritt für Schritt und kurze Erklärungen für die Arbeit mit Ihrer Website.")}</p></div><div className="cms-tour-launch-actions">{onStartTour && <Button variant="primary" onClick={onStartTour}><CircleHelp size={16} />{adminText("Einführung wiederholen")}</Button>}<Button onClick={() => onNavigate("editor")}>{adminText("Zum Seiteneditor")}<ArrowRight size={15} /></Button></div></div><SearchField value={search} onChange={setSearch} placeholder={adminText("Zum Beispiel Bild ändern oder E-Mail einrichten …")} label={adminText("Hilfe durchsuchen")} /><HelpGuides guides={visual} query={query} onShowInCms={target => (onShowInCms ? onShowInCms(target) : onNavigate(target.view))} />{!search&&<HelpCards commerce={commerce} appointments={appointments} onNavigate={onNavigate} onEmail={owner ? onEmail : undefined} available={mayOpen} skip={covered}/>}<div className="cms-help-layout"><section className="cms-help-guides"><h2>{visual.length && (!query || visualMatches) ? adminText("Weitere Anleitungen") : adminText("Anleitungen")}</h2>{filtered.length ? filtered.map((guide, index) => <details key={guide.id} className="cms-help-guide" open={Boolean(search) || index === 0 && undefined}><summary>{adminText(guide.title)}</summary><div>{guide.paragraphs.map(paragraph => <p key={paragraph}>{adminText(paragraph)}</p>)}{guide.view && <Button onClick={() => onNavigate(guide.view!)}>{adminText("Bereich öffnen")}<ArrowRight size={15} /></Button>}</div></details>) : visualMatches ? <p className="cms-hint">{adminText("Zu diesem Suchbegriff passen die bebilderten Anleitungen oben.")}</p> : <Notice>{adminText("Zu diesem Suchbegriff gibt es keine Anleitung. Versuchen Sie es mit „Bild“, „Anfrage“, „E-Mail“ oder „Veröffentlichen“.")}</Notice>}</section><aside className="cms-help-aside"><div><h2>{adminText("Gut zu wissen")}</h2><p>{adminText("Ein Entwurf ist noch nicht öffentlich. Erst „Veröffentlichen“ gibt die gespeicherten Inhalte für alle Besucher frei.")}</p></div><div><h3>{adminText("Tastatur")}</h3><dl><div><dt><kbd>{adminText("Strg")}</kbd> + <kbd>S</kbd></dt><dd>{adminText("Entwurf speichern")}</dd></div><div><dt><kbd>{adminText("Strg")}</kbd> + <kbd>Z</kbd></dt><dd>{adminText("Änderung rückgängig")}</dd></div><div><dt><kbd>Esc</kbd></dt><dd>{adminText("Dialog schließen")}</dd></div><div><dt><kbd>Tab</kbd></dt><dd>{adminText("Zum nächsten Feld")}</dd></div></dl><p className="cms-hint">{adminText("Auf dem Mac verwenden Sie ⌘ statt Strg. In Textfeldern gelten die üblichen Tastaturbefehle des Browsers.")}</p></div>{owner && <a href="/api/admin/export" className="cms-text-link" download><Download size={16} />{adminText("Inhalte sichern")}</a>}</aside></div><section className="cms-help-library"><h2>{adminText("Ihre Abschnittsbibliothek")}</h2><p>{adminText("Alle {count} Bausteine sind im Seiteneditor unter „Abschnitt hinzufügen“ verfügbar.", { count: library.length })}</p><div>{library.filter(item => !search || [adminText(item.name), adminText(item.description)].join(" ").toLowerCase().includes(query)).map(item => <div key={item.type}><SectionDiagram type={item.type} mini /><div><strong>{adminText(item.name)}</strong><span>{adminText(item.description)}</span></div></div>)}</div></section></div>;
}
