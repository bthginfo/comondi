import { File, GalleryVertical, Inbox, Newspaper, TextCursorInput, ToggleRight, type LucideIcon } from "lucide-react";
import type { AdminMessageValues } from "@/lib/admin-i18n/locale";
import { settingFields } from "@/lib/admin-settings-search";
import { inquirySubject } from "@/lib/inquiry-subject";
import { sectionKind } from "@/lib/section-kinds";
import type { BlogPost, Inquiry, PageContent, Section, SiteConfig } from "@/lib/types";
import type { WorkspaceResult } from "@/lib/workspace-search";
import type { AdminView } from "../admin-app";
import type { SettingTab } from "../setting-tabs";

type Translate = (message: string, values?: AdminMessageValues) => string;

/**
 * What the command panel can find and do. Everything is a command with a name, other words for it, a line that says
 * where it is, and `run`. The workspace frame builds the list when the panel opens (admin-app.tsx).
 */
export type WorkspaceCommand = WorkspaceResult & {
  /** The line below the name: where it stands. */
  hint?: string;
  /** What is entered there now. */
  value?: string;
  icon?: LucideIcon;
  /* What stands beside the list: the field itself, the page or section as a picture, or what is written there. */
  field?: CommandField;
  picture?: { pageId: string; sectionId?: string };
  /** A section that is not on the website yet. */
  block?: Section;
  about?: string;
  cover?: string;
  run: () => void;
};

type Entry = "name" | "tagline" | "legalName" | "phone" | "fax" | "email" | "address" | "postalCode" | "city";
/** Details of the website that can be changed in the panel itself, without a way through the settings. */
export type CommandField = (
  | { hours: { day: string; hours: string }[] }
  | {
      inputs: { key: Entry; value: string; label?: string; type?: "tel" | "email"; required?: boolean }[];
    }
) & { save: (values: Partial<SiteConfig>) => void };

export const commandGroups: Record<string, string> = {
  recent: "Zuletzt",
  often: "Oft gebraucht",
  action: "Aktionen",
  field: "Angaben",
  switch: "Funktionen",
  page: "Seiten",
  section: "Auf den Seiten",
  area: "Bereiche",
  settings: "Einstellungen",
  insert: "Neu einfügen",
  post: "Beiträge",
  inquiry: "Anfragen",
};
/** Offered before anything is typed, as far as they exist. */
export const oftenUsed = [
  "field:phone",
  "field:hours",
  "field:email",
  "action:new-page",
  "action:new-post",
  "action:upload",
];

/* ---------- Areas ------------------------------------------------------------------------------------------------- */

/** One sentence on what an area is for, and the other words people use for it (German and English). */
export const areaWords: Record<Exclude<AdminView, "editor">, { about: string; terms: string }> = {
  dashboard: {
    about: "Wo Ihre Website steht und was als Nächstes kommt.",
    terms: "start übersicht anfang dashboard home overview today",
  },
  pages: {
    about: "Alle Seiten Ihrer Website. Ein Klick öffnet die Seite zum Bearbeiten.",
    terms: "seiten bearbeiten editor inhalte texte website homepage pages content",
  },
  design: {
    about: "Farben, Schriften, Logo und Stil der ganzen Website.",
    terms: "aussehen gestaltung farben schrift logo stil layout theme look colours colors fonts",
  },
  templates: {
    about: "Der Aufbau, den alle Beiträge und Shop-Seiten teilen.",
    terms: "vorlage beitragsseite shopseite produktseite aufbau template layout",
  },
  blog: {
    about: "Beiträge schreiben und veröffentlichen.",
    terms: "blog artikel journal news neuigkeiten schreiben posts articles",
  },
  media: {
    about: "Bilder und Dateien für Ihre Website.",
    terms: "bilder fotos videos dateien upload hochladen galerie pictures images photos files",
  },
  "restaurant-menu": {
    about: "Speisen, Getränke und Preise pflegen.",
    terms: "speisekarte gerichte getränke preise allergene menu dishes drinks",
  },
  inquiries: {
    about: "Nachrichten aus Ihrem Kontaktformular.",
    terms: "nachrichten kontaktformular posteingang mails kunden messages inbox enquiries",
  },
  appointments: {
    about: "Zeitfenster freigeben und Buchungen ansehen.",
    terms: "buchung kalender erstgespräch zeitfenster booking calendar appointments",
  },
  reservations: {
    about: "Tischreservierungen annehmen und verwalten.",
    terms: "tisch reservieren gäste table booking",
  },
  commerce: {
    about: "Produkte, Preise und Bestellungen.",
    terms: "produkte bestellungen verkaufen kasse zahlung store products orders",
  },
  newsletter: {
    about: "Ausgaben schreiben und an Ihre Abonnenten senden.",
    terms: "rundbrief abonnenten mailing e-mail subscribers",
  },
  analytics: {
    about: "Wie oft Ihre Website besucht wird und woher die Besuche kommen.",
    terms: "besucher statistik zahlen aufrufe webanalyse analytics visits visitors traffic",
  },
  documents: {
    about: "Rechnungen, Belege und Bestellmails gestalten.",
    terms: "rechnung beleg bestellmail pdf absender invoice receipt templates",
  },
  flyers: {
    about: "Posts, Flyer, Plakate und kurze Videos im Look Ihrer Website.",
    terms: "flyer plakat postkarte social post story grafik druck canva poster print graphics",
  },
  presentations: {
    about: "Folien im Look Ihrer Website, auch gemeinsam bearbeitet.",
    terms: "folien vortrag pitch powerpoint slides deck",
  },
  social: {
    about: "Beiträge für Ihre Kanäle entwerfen.",
    terms: "instagram linkedin facebook tiktok kanäle channels",
  },
  planner: {
    about: "Posts für Ihre Kanäle planen und veröffentlichen.",
    terms: "planen termin kalender kanäle verbinden schedule channels",
  },
  club: {
    about: "Teams, Mitglieder, Trainings und Spiele.",
    terms: "verein mannschaften mitglieder training spiele club members",
  },
  coach: {
    about: "Übungen und Spielzüge zeichnen und zeigen.",
    terms: "taktik spielzug training übung tactics drills",
  },
  settings: {
    about: "Kontaktdaten, Menü, E-Mail-Versand und Funktionen.",
    terms: "optionen konfiguration module preferences options",
  },
  account: {
    about: "Ihr Passwort, die Darstellung und diese App.",
    terms: "profil passwort benutzer profile password account",
  },
  team: {
    about: "Wer mitarbeitet und wer was darf.",
    terms: "mitarbeiter benutzer rollen rechte einladen kollegen users roles invite",
  },
  agents: {
    about: "KI-Assistenten mit dem CMS verbinden.",
    terms: "ki mcp agent assistent verbinden schnittstelle ai connect",
  },
  security: {
    about: "Anmeldungen, Schutz und Prüfungen im Überblick.",
    terms: "schutz protokoll sitzungen zwei faktor prüfung sessions security two factor",
  },
  help: {
    about: "Anleitungen mit Bildern und der kurze Rundgang.",
    terms: "anleitung support erklärung rundgang frage guide manual tour",
  },
};

/* ---------- Fields of the settings --------------------------------------------------------------------------------- */

type Input = { key: Entry; label?: string; type?: "tel" | "email"; required?: boolean };
/**
 * The fields that can be changed right here, and words beside those of the settings' own search
 * (src/lib/admin-settings-search.ts keeps the list of all fields).
 */
const direct: Record<string, { inputs?: Input[]; words?: string }> = {
  name: { inputs: [{ key: "name", required: true }], words: "company" },
  tagline: { inputs: [{ key: "tagline" }], words: "motto" },
  "legal-name": { inputs: [{ key: "legalName" }], words: "gmbh inhaber legal company" },
  phone: { inputs: [{ key: "phone", type: "tel" }], words: "handynummer mobil anrufen festnetz call mobile" },
  fax: { inputs: [{ key: "fax", type: "tel" }] },
  email: { inputs: [{ key: "email", type: "email", required: true }], words: "mailadresse postfach" },
  address: { inputs: [{ key: "address" }], words: "standort umzug" },
  city: {
    inputs: [
      { key: "postalCode", label: "Postleitzahl" },
      { key: "city", label: "Ort" },
    ],
    words: "postleitzahl ort umzug town postcode",
  },
  hours: { words: "urlaub ferien feiertag betriebsferien opening open closed holiday" },
};
export const siteHost = (siteUrl?: string) => siteUrl?.replace(/^https?:\/\//, "").replace(/\/$/, "") ?? "";

export function settingCommands({
  config,
  siteUrl,
  tabs,
  t,
  open,
  change,
}: {
  config: SiteConfig;
  siteUrl?: string;
  /** The areas this person may open. */
  tabs: readonly { id: SettingTab; title: string }[];
  t: Translate;
  /** Opens the area and puts the cursor into the field. */
  open: (tab: SettingTab, field: { id: string; label: string }) => void;
  /** Takes new values into the draft. */
  change: (values: Partial<SiteConfig>, label: string) => void;
}): WorkspaceCommand[] {
  return settingFields.flatMap((entry): WorkspaceCommand[] => {
    const tab = tabs.find(({ id }) => id === entry.tab);
    if (!tab) return [];
    const label = t(entry.label);
    const { inputs, words } = direct[entry.id] ?? {};
    const feature = tab.id === "modules";
    const states = config.modules as Record<string, { enabled?: boolean } | undefined> | undefined;
    const save = (values: Partial<SiteConfig>) => change(values, label);
    const [first, ...more] = config.openingHours;
    const field: CommandField | undefined = inputs
      ? { inputs: inputs.map(input => ({ ...input, value: config[input.key] })), save }
      : entry.id === "hours"
        ? { hours: config.openingHours, save }
        : undefined;
    const value = feature
      ? t(states?.[entry.id]?.enabled ? "An" : "Aus")
      : inputs
        ? inputs
            .map(input => config[input.key])
            .filter(Boolean)
            .join(" ")
        : entry.id === "hours"
          ? first && `${first.day}: ${first.hours}${more.length ? " …" : ""}`
          : entry.id === "site-url" && siteHost(siteUrl);
    return [
      {
        id: "field:" + entry.id,
        group: feature ? "switch" : "field",
        label,
        terms: [entry.words, words, feature && "einschalten ausschalten aktivieren funktion"].filter(Boolean).join(" "),
        hint: `${t("Einstellungen")}, ${t(tab.title)}`,
        value: value || undefined,
        field,
        icon: feature ? ToggleRight : TextCursorInput,
        // Somebody who types the name of a field wants to change exactly that.
        rank: field ? -0.3 : 0.6,
        run: () => open(tab.id, { id: entry.id, label }),
      },
    ];
  });
}

/* ---------- Everything that is written on the website --------------------------------------------------------------- */

/** Keys of a section that hold addresses, names of files and choices instead of words. */
const silent =
  /^(id|src|href|url|icon|position|layout|type|kind|variant|[a-z]+(Href|Url|Id|Model|Layout)|blogFeed|clubFixtures|reservation|restaurantMenu)$/;
/** All words of a section, piece by piece: headings, texts, buttons, entries and the descriptions of its pictures. */
export function writtenIn(value: unknown, key = ""): string[] {
  if (typeof value === "string") {
    const text = value
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    return text && !silent.test(key) ? [text] : [];
  }
  if (Array.isArray(value)) return value.flatMap(entry => writtenIn(entry, key));
  if (value && typeof value === "object" && !silent.test(key))
    return Object.entries(value).flatMap(([name, entry]) => writtenIn(entry, name));
  return [];
}

/** What people call the content of a section, beside its own words and those of the library (library.ts). */
const meant: Partial<Record<Section["type"], string>> = {
  services: "preise preis kosten honorar angebot prices",
  "service-explorer": "preise preis kosten honorar angebot prices",
  "navy-service-tabs": "preise preis kosten honorar angebot prices",
  "case-deck": "preise preis kosten honorar angebot prices",
};
export function sectionCommands(
  pages: readonly PageContent[],
  t: Translate,
  open: (pageId: string, sectionId: string) => void,
): WorkspaceCommand[] {
  return pages.flatMap(page =>
    page.sections.map(section => {
      const texts = writtenIn(section.content);
      const kind = t(sectionKind(section.type));
      return {
        id: `section:${page.id}:${section.id}`,
        group: "section",
        label: section.content.heading?.replace(/\s+/g, " ").trim() || section.name,
        terms: [section.name, sectionKind(section.type), meant[section.type]].filter(Boolean).join(" "),
        hint: kind === page.title ? page.title : `${page.title}, ${kind}`,
        texts,
        icon: GalleryVertical,
        picture: { pageId: page.id, sectionId: section.id },
        rank: section.visible === false ? 0.8 : 0.4,
        run: () => open(page.id, section.id),
      };
    }),
  );
}
export const pageIcon = File;

export function postCommands(
  posts: readonly BlogPost[] | undefined,
  t: Translate,
  open: (id: string) => void,
): WorkspaceCommand[] {
  return (posts ?? []).map(post => ({
    id: "post:" + post.id,
    group: "post",
    label: post.title || t("Ohne Titel"),
    hint: t(post.status === "published" ? "Beitrag, online" : "Beitrag, Entwurf"),
    about: post.excerpt || undefined,
    cover: post.cover?.src,
    texts: [post.excerpt, ...post.sections.flatMap(section => writtenIn(section.content))].filter(Boolean),
    icon: Newspaper,
    rank: 0.4,
    run: () => open(post.id),
  }));
}

export function inquiryCommands(
  inquiries: readonly Inquiry[],
  t: Translate,
  time: (value: string) => string,
  open: (id: string) => void,
): WorkspaceCommand[] {
  return inquiries
    .filter(inquiry => inquiry.status !== "spam")
    .map(inquiry => ({
      id: "inquiry:" + inquiry.id,
      group: "inquiry",
      label: inquiry.name || inquiry.email,
      terms: inquiry.email,
      hint: inquirySubject(inquiry.subject, t),
      about: inquiry.message,
      value: time(inquiry.createdAt),
      texts: [inquiry.message, inquiry.phone].filter((text): text is string => Boolean(text)),
      icon: Inbox,
      rank: 0.5,
      run: () => open(inquiry.id),
    }));
}
