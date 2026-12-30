import { missingAltText } from "@/lib/admin-overview";
import type { AdminMessage } from "@/lib/admin-i18n/locale";
import { publicationList, type ContentChange } from "@/lib/content-changes";
import { launchPublicationIssues } from "@/lib/launch-content.mjs";
import { searchReadinessIssues } from "@/lib/search-readiness.mjs";
import type { MediaAsset, PageContent, WebsiteContent } from "@/lib/types";
import type { AdminView } from "../admin-app";
import type { SettingTab } from "../setting-tabs";
import type { RecentPage } from "./recent-pages";

/**
 * What the start view says: where the website stands, the one thing that comes next, and what is missing before it
 * goes live. Plain functions of the content, so every sentence can be tested (tests/start-view.test.ts).
 */

export type StartTarget =
  | { kind: "page"; pageId: string; sectionId?: string }
  | { kind: "settings"; tab: SettingTab }
  | { kind: "view"; view: AdminView }
  | { kind: "tour" };

export type LaunchPoint = {
  id: string;
  /** What has to be there. */
  label: string;
  /** The state while it is open, where the name alone would say the opposite. */
  openLabel?: string;
  /** The same as a step; it completes "Als Nächstes …". */
  step: string;
  why: AdminMessage;
  action: string;
  /** Without a target somebody else does it. */
  target?: StartTarget;
  /** `ready`: right in the draft, visible to everybody with the next publication. */
  state: "done" | "ready" | "open";
};

const sample = /Musterstudio|Musterstadt/i;
const placeholder = /platzhalter/i;

/** The first place in the draft a pattern matches, so a step can lead exactly there. */
function placeOf(content: WebsiteContent, pattern: RegExp): { page: PageContent; sectionId?: string } | undefined {
  for (const page of content.pages) {
    const { sections, ...rest } = page;
    const section = sections.find(
      candidate => candidate.visible !== false && pattern.test(JSON.stringify(candidate.content)),
    );
    if (section) return { page, sectionId: section.id };
    if (pattern.test(JSON.stringify(rest))) return { page };
  }
}

/** Everything the launch check knows, also what is already done, each with the way to its place. */
export function launchPoints(input: {
  draft: WebsiteContent;
  published: WebsiteContent;
  siteUrl?: string;
}): LaunchPoint[] {
  const { draft, published, siteUrl } = input;
  // The check answers with sentences; without a translation they are the names of its points.
  const raw = (message: string, values: Record<string, unknown> = {}) =>
    values.page === undefined ? message : `${message}|${String(values.page)}`;
  const live = new Set(launchPublicationIssues(published, siteUrl, raw));
  const next = new Set(launchPublicationIssues(draft, siteUrl, raw));
  const state = (...issues: string[]): LaunchPoint["state"] =>
    !issues.some(issue => live.has(issue)) ? "done" : issues.some(issue => next.has(issue)) ? "open" : "ready";
  const settings = (tab: SettingTab): StartTarget => ({ kind: "settings", tab });
  const pages: StartTarget = { kind: "view", view: "pages" };
  const legal = (slug: string, title: string) => {
    const page = draft.pages.find(candidate => candidate.slug === slug);
    const shown = published.pages.find(candidate => candidate.slug === slug);
    return {
      state: state(
        `Eine ausgefüllte Seite für {page} fehlt.|${title}`,
        `Die Seite {page} braucht einen öffentlich erreichbaren Link.|${title}`,
        `{page}: Rechtstext ist noch ein Platzhalter.|${page?.title ?? title}`,
        `{page}: Rechtstext ist noch ein Platzhalter.|${shown?.title ?? title}`,
      ),
      target: next.has(`Die Seite {page} braucht einen öffentlich erreichbaren Link.|${title}`)
        ? settings("navigation")
        : page
          ? ({ kind: "page", pageId: page.id } as const)
          : pages,
    };
  };
  const samplePlace = sample.test(JSON.stringify(draft.config)) ? undefined : placeOf(draft, sample);
  const openPlace = placeOf(draft, placeholder);
  const points: LaunchPoint[] = [
    {
      id: "provider",
      label: "Name des Anbieters",
      step: "den Namen des Anbieters eintragen",
      why: { message: "Er steht im Impressum und in der Fußzeile." },
      action: "Eintragen",
      target: settings("general"),
      state: state("Der Name des Anbieters fehlt."),
    },
    {
      id: "email",
      label: "E-Mail-Adresse",
      step: "Ihre E-Mail-Adresse eintragen",
      why: { message: "Dorthin schreiben Ihnen die Besucher der Website." },
      action: "Eintragen",
      target: settings("contact"),
      state: state("Kontaktadresse fehlt oder ist ein Platzhalter."),
    },
    {
      id: "sample",
      label: "Eigene Angaben statt Musterangaben",
      step: "die Musterangaben ersetzen",
      why: { message: "Auf der Website steht noch „Musterstudio“ oder „Musterstadt“." },
      action: "Öffnen",
      target: samplePlace
        ? { kind: "page", pageId: samplePlace.page.id, sectionId: samplePlace.sectionId }
        : settings("general"),
      state: state("Die öffentlichen Inhalte enthalten noch Musterangaben."),
    },
    {
      id: "placeholder",
      label: "Alle Platzhalter ersetzt",
      step: "die letzten Platzhalter ersetzen",
      why: openPlace
        ? { message: "Der nächste steht auf der Seite „{p1}“.", values: { p1: openPlace.page.title } }
        : { message: "Sie zeigen, wo noch ein eigener Text fehlt." },
      action: openPlace ? "Zur Stelle" : "Öffnen",
      target: openPlace
        ? { kind: "page", pageId: openPlace.page.id, sectionId: openPlace.sectionId }
        : settings("general"),
      state: state("Die öffentlichen Inhalte enthalten noch nicht freigegebene Platzhalter."),
    },
    {
      id: "imprint",
      label: "Impressum",
      step: "das Impressum fertigstellen",
      why: { message: "Es ist Pflicht und muss von jeder Seite aus erreichbar sein." },
      action: "Öffnen",
      ...legal("impressum", "Impressum"),
    },
    {
      id: "privacy",
      label: "Datenschutzerklärung",
      step: "die Datenschutzerklärung fertigstellen",
      why: { message: "Sie sagt, welche Daten die Website verarbeitet und warum." },
      action: "Öffnen",
      ...legal("datenschutz", "Datenschutz"),
    },
  ];
  if (published.config.modules?.commerce?.enabled || draft.config.modules?.commerce?.enabled)
    points.push({
      id: "shop",
      label: "Zielgruppe des Shops",
      step: "die Zielgruppe des Shops festlegen",
      why: { message: "Zu Verkäufen an Verbraucher gehört die Widerrufsfunktion." },
      action: "Shop öffnen",
      target: { kind: "view", view: "commerce" },
      state: state(
        "Klären Sie die Zielgruppe des Shops und richten Sie für Verkäufe an Verbraucher die Widerrufsfunktion ein.",
      ),
    });
  const localImages = "Ein Bild stammt aus dem lokalen Testspeicher. Laden Sie es im Live-CMS erneut hoch.";
  if (live.has(localImages) || next.has(localImages))
    points.push({
      id: "images",
      label: "Bilder im Speicher der Website",
      step: "die Bilder aus dem Testspeicher neu hochladen",
      why: { message: "Dort liegen sie nur zur Probe; online wären sie nicht zu sehen." },
      action: "Medien öffnen",
      target: { kind: "view", view: "media" },
      state: state(localImages),
    });
  points.push(
    {
      id: "domain",
      label: "Eigene Adresse",
      step: "die eigene Adresse eintragen",
      why: { message: "Unter ihr finden Besucher und Suchmaschinen Ihre Website." },
      action: "Eintragen",
      target: settings("general"),
      state: state("Die endgültige HTTPS-Domain fehlt."),
    },
    {
      id: "review",
      label: "Für Suchmaschinen freigegeben",
      openLabel: "Suchmaschinen sind noch ausgesperrt",
      step: "den Entwurfsmodus ausschalten lassen",
      why: {
        message:
          "Noch ist der Entwurfsmodus an, deshalb findet Google die Seite nicht. Ausschalten kann ihn, wer Ihre Website technisch betreut.",
      },
      action: "",
      state: state("Der Entwurfsmodus ist noch aktiv."),
    },
  );
  return points;
}

/* ---------- The one thing that comes next ------------------------------------------------------------------------- */

export type NextStep = {
  id: string;
  step: AdminMessage;
  why: AdminMessage;
  action: string;
  target?: StartTarget;
};

export function nextStep(input: {
  points: readonly LaunchPoint[];
  tourComplete: boolean;
  smtpReady: boolean;
  media: readonly MediaAsset[];
  published: WebsiteContent;
}): NextStep | undefined {
  if (!input.tourComplete)
    return {
      id: "tour",
      step: { message: "der kurze Rundgang" },
      why: { message: "In einer Minute: einen Text ändern, sichern und online stellen." },
      action: "Rundgang starten",
      target: { kind: "tour" },
    };
  // Points somebody else has to do never block the ones the reader can do.
  const open = input.points.filter(point => point.state === "open");
  const point = open.find(candidate => candidate.target) ?? open[0];
  if (point)
    return {
      id: point.id,
      step: { message: point.step },
      why: point.why,
      action: point.action,
      target: point.target,
    };
  if (!input.smtpReady)
    return {
      id: "smtp",
      step: { message: "den E-Mail-Versand einrichten" },
      why: { message: "Anfragen kommen sicher hier an. Mit eigenem Versand erfahren Sie auch per E-Mail davon." },
      action: "Einrichten",
      target: { kind: "settings", tab: "email" },
    };
  const alt = missingAltText(input.media);
  if (alt)
    return {
      id: "alt",
      step: alt === 1 ? { message: "ein Bild beschreiben" } : { message: "{n} Bilder beschreiben", values: { n: alt } },
      why: { message: "Ein Satz je Bild, für Menschen, die sich Seiten vorlesen lassen, und für Suchmaschinen." },
      action: "Medien öffnen",
      target: { kind: "view", view: "media" },
    };
  const search = searchReadinessIssues(input.published, (message: string) => message).length;
  if (search)
    return {
      id: "search",
      step: { message: "die Texte für Google ergänzen" },
      why: { message: "Titel und Beschreibung entscheiden, ob jemand Ihr Suchergebnis anklickt." },
      action: "Seiten öffnen",
      target: { kind: "view", view: "pages" },
    };
}

/* ---------- The state as a headline ------------------------------------------------------------------------------- */

export type StartState = "publishing" | "published" | "waiting" | "countdown" | "online";

export function startState(input: {
  status: "online" | "waiting" | "saving" | "publishing" | "published";
  /** False while the website is still a draft for its owner (NEXT_PUBLIC_DESIGN_REVIEW). */
  launched: boolean;
  everPublished: boolean;
  open: number;
}): StartState {
  if (input.status === "publishing" || input.status === "published") return input.status;
  // Before the first publication everything is new; the way there says more than a number of changes.
  if (input.status !== "online" && input.everPublished) return "waiting";
  if ((!input.launched || !input.everPublished) && input.open > 0) return "countdown";
  return input.status === "online" ? "online" : "waiting";
}

/** `number(count)` writes a count as a word: "drei", "three". */
export function startHeadline(
  state: StartState,
  count: { changes: number; open: number },
  number: (count: number) => string,
): AdminMessage {
  const capital = (word: string) => word.slice(0, 1).toLocaleUpperCase("de") + word.slice(1);
  if (state === "publishing") return { message: "Geht online …" };
  if (state === "published") return { message: "Jetzt online." };
  if (state === "countdown")
    return count.open === 1
      ? { message: "Noch ein Punkt bis zum Start." }
      : { message: "Noch {p1} Punkte bis zum Start.", values: { p1: number(count.open) } };
  if (state === "waiting")
    return count.changes === 0
      ? { message: "Ihr Entwurf wartet." }
      : count.changes === 1
        ? { message: "Eine Änderung wartet." }
        : { message: "{p1} Änderungen warten.", values: { p1: capital(number(count.changes)) } };
  return { message: "Alles ist online." };
}

/* ---------- Pages to go on with ----------------------------------------------------------------------------------- */

export type StartPage = { page: PageContent; changes: number; at?: string };

/** Pages with waiting changes first, then the ones opened last, then the ones the navigation leads to. */
export function startPages(input: {
  content: WebsiteContent;
  home?: PageContent;
  waiting: readonly ContentChange[];
  recent: readonly RecentPage[];
  limit: number;
}): StartPage[] {
  const { content, home, waiting, recent, limit } = input;
  const changes = new Map<string, number>();
  for (const change of waiting) if (change.pageId) changes.set(change.pageId, (changes.get(change.pageId) ?? 0) + 1);
  const opened = new Map(recent.map(entry => [entry.id, entry.at]));
  const byAddress = new Map(content.pages.map(page => ["/" + page.slug, page.id]));
  const ids = [
    ...[...changes.keys()].sort((a, b) => (opened.get(b) ?? "").localeCompare(opened.get(a) ?? "")),
    ...recent.map(entry => entry.id),
    ...content.config.navigation.flatMap(link => byAddress.get(link.href.split("#")[0]) ?? []),
    ...content.pages.map(page => page.id),
  ];
  return [...new Set(ids)]
    .filter(id => id !== home?.id)
    .flatMap(id => content.pages.find(page => page.id === id) ?? [])
    .slice(0, limit)
    .map(page => ({ page, changes: changes.get(page.id) ?? 0, at: opened.get(page.id) }));
}

export const waitingChanges = (published: WebsiteContent, content: WebsiteContent) =>
  publicationList(published, content);
