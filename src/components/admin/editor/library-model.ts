import type { sectionLibrary } from "@/lib/section-library";
import { sectionKind, sectionShortName } from "@/lib/section-kinds";
import type { PageContent, Section, SectionType, WebsiteContent } from "@/lib/types";
import { clone, newId } from "../admin-ui";
import { COMONDI_GROUP, comondiWords } from "../comondi-library";
import { habit, sampleOptions } from "../page-proposals";
import { sectionBaseType } from "../section-capabilities";
import { sampleSection } from "../section-samples";

/**
 * What the section library offers, ordered by what somebody wants to say and not by the style a form comes from. The
 * German texts are the keys of the translation.
 */
type Words = {
  group: string;
  name: string;
  /** One sentence: what it is good for. */
  use: string;
  /** What people type when they look for it. */
  find: string;
  /** Width to height at the size of a computer, so the wall stands still while its pictures arrive. */
  ratio: number;
};

const GROUPS = [
  COMONDI_GROUP,
  "Einstieg",
  "Angebot",
  "Ablauf und Zahlen",
  "Menschen",
  "Bilder",
  "Texte",
  "Fragen und Hinweise",
  "Kontakt",
  "Beiträge",
  "Shop",
  "Gastronomie",
  "Creator",
  "Vorführungen",
] as const;
type Group = (typeof GROUPS)[number];

const entry = (group: Group, name: string, use: string, find: string, ratio = 1.8): Words => ({
  group,
  name,
  use,
  find,
  ratio,
});

const own = Object.fromEntries(
  Object.entries(comondiWords).map(([type, text]) => [type, { ...text, group: COMONDI_GROUP }]),
) as Record<keyof typeof comondiWords, Words>;
const words: Record<SectionType, Words> = {
  ...own,
  hero: entry(
    "Einstieg",
    "Großer Auftakt",
    "Überschrift, ein Satz und der nächste Schritt, mit einem großen Bild.",
    "start kopf titelbild hero anfang willkommen",
    1.35,
  ),
  "showcase-hero": entry(
    "Einstieg",
    "Bildbühne",
    "Mehrere große Bilder mit eigener Aussage, zum Durchblättern.",
    "start hero slider karussell diashow",
    1.4,
  ),
  "editorial-hero": entry(
    "Einstieg",
    "Bildcollage",
    "Auftakt aus mehreren Bildern, wie in einem Magazin.",
    "start hero magazin collage",
    1.45,
  ),
  "cinematic-hero": entry(
    "Einstieg",
    "Bild über die ganze Breite",
    "Ein Bild füllt den Bildschirm, die Schrift steht darauf.",
    "start hero kino vollbild",
    1.6,
  ),
  "noir-hero": entry(
    "Einstieg",
    "Räumlicher Auftakt",
    "Eine dunkle Bühne mit viel Tiefe.",
    "start hero dunkel schwarz",
    1.55,
  ),
  "navy-hero": entry(
    "Einstieg",
    "Auftakt aus Feldern",
    "Überschrift, Bild und Angaben in klaren Flächen.",
    "start hero modular kacheln",
    1.5,
  ),
  "motion-story": entry(
    "Einstieg",
    "Auftakt in Bewegung",
    "Ein Film oder ein bewegtes Bild hinter der Überschrift.",
    "start hero video film animation",
    1.6,
  ),
  "scroll-3d": entry(
    "Einstieg",
    "3D-Geschichte",
    "Ein Modell, das sich beim Scrollen bewegt und dabei erklärt wird.",
    "3d modell scrollen",
    1.5,
  ),

  services: entry(
    "Angebot",
    "Leistungen",
    "Was Sie anbieten, jede Leistung mit ein, zwei Sätzen.",
    "leistungen angebote services angebot kacheln",
    1.5,
  ),
  "navy-service-tabs": entry(
    "Angebot",
    "Leistungen mit Reitern",
    "Für wenige, klar getrennte Bereiche: einer ist offen, die anderen warten.",
    "leistungen tabs reiter themenauswahl",
    1.7,
  ),
  "service-explorer": entry(
    "Angebot",
    "Themenfinder",
    "Links die Themen, daneben jeweils das passende Bild.",
    "leistungen themen finder",
    1.8,
  ),
  "focus-finder": entry(
    "Angebot",
    "Anliegenfinder",
    "Besucher wählen ihr Anliegen und sehen, was Sie dafür tun.",
    "leistungen anliegen finder auswahl",
    1.8,
  ),
  "case-deck": entry(
    "Angebot",
    "Leistungen als Karten",
    "Ein Stapel großer Karten, eine je Thema.",
    "leistungen karten themenkarten",
    1.8,
  ),
  cards: entry(
    "Angebot",
    "Themenkarten",
    "Kurze Einstiege mit Bild, die zu weiteren Seiten führen.",
    "karten kacheln themen teaser cards",
    1.6,
  ),
  "navy-bento": entry(
    "Angebot",
    "Felder in verschiedenen Größen",
    "Wichtiges bekommt viel Platz, Kleines steht daneben.",
    "karten kacheln bento raster",
    1.6,
  ),
  comparison: entry(
    "Angebot",
    "Preise und Pakete",
    "Möglichkeiten nebeneinander, mit Preis und dem, was enthalten ist.",
    "preise preisliste preis tarife pakete kosten vergleich gegenüberstellung pricing abo mitgliedschaft",
    1.9,
  ),
  "affiliate-links": entry(
    "Angebot",
    "Empfehlungen",
    "Produkte und Partner, die Sie empfehlen, als Anzeige gekennzeichnet.",
    "partner affiliate empfehlung anzeige werbung",
    1.8,
  ),

  steps: entry(
    "Ablauf und Zahlen",
    "Ablauf",
    "Was nacheinander passiert, vom ersten Kontakt bis zum Ergebnis.",
    "schritte schritt prozess ablauf anleitung steps",
    2,
  ),
  "stacked-panels": entry(
    "Ablauf und Zahlen",
    "Schritte als große Karten",
    "Jeder Schritt bekommt eine eigene Fläche.",
    "schritte prozess karten",
    1.7,
  ),
  "navy-process": entry(
    "Ablauf und Zahlen",
    "Schritte nebeneinander",
    "Der ganze Ablauf auf einen Blick.",
    "schritte prozess spalten",
    2,
  ),
  "workflow-demo": entry(
    "Ablauf und Zahlen",
    "Ablauf in Bewegung",
    "Die Schritte spielen sich selbst ab, mit Bild und Fortschritt.",
    "animation schritte prozess",
    1.7,
  ),
  timeline: entry(
    "Ablauf und Zahlen",
    "Zeitlicher Verlauf",
    "Ihre Geschichte in Jahren oder Etappen.",
    "geschichte jahre zeitstrahl historie chronik timeline",
    1.8,
  ),
  stats: entry(
    "Ablauf und Zahlen",
    "Kennzahlen",
    "Wenige Zahlen, die Sie belegen können.",
    "zahlen fakten statistik",
    2.4,
  ),

  team: entry(
    "Menschen",
    "Team",
    "Gesichter, Aufgaben und wie man sie erreicht.",
    "team mitarbeiter mitarbeiterinnen ansprechpartner personen menschen vorstand trainer",
    1.7,
  ),
  "portrait-mosaic": entry(
    "Menschen",
    "Porträts als Mosaik",
    "Verschieden große Porträts, gut für kleine Teams.",
    "team personen porträt",
    1.6,
  ),
  "portrait-rail": entry(
    "Menschen",
    "Porträts zum Durchblättern",
    "Große Porträts in einer Reihe, seitlich zu bewegen.",
    "team personen porträt",
    1.7,
  ),
  "people-index": entry(
    "Menschen",
    "Personen als Liste",
    "Viele Namen, das passende Gesicht erscheint daneben.",
    "team personen verzeichnis",
    1.8,
  ),
  "navy-people": entry(
    "Menschen",
    "Ansprechpartner",
    "Zuständigkeiten mit Bild und direktem Kontakt.",
    "team personen kontakt",
    1.8,
  ),
  "face-row": entry(
    "Menschen",
    "Gesichterreihe",
    "Eine Zeile kleiner Porträts aus Ihrem Team, passend unter den Auftakt.",
    "team personen gesichter",
    2.5,
  ),
  quote: entry(
    "Menschen",
    "Zitat",
    "Ein Satz, den jemand wirklich über Sie gesagt hat.",
    "kundenstimme stimmen bewertung referenz testimonial empfehlung meinung",
    2.4,
  ),

  split: entry("Bilder", "Bild und Text", "Ein Bild, daneben ein paar Sätze.", "foto text über uns vorstellung", 1.8),
  gallery: entry(
    "Bilder",
    "Bildergalerie",
    "Mehrere Fotos in einer Fläche, zum Vergrößern.",
    "fotos galerie bilder portfolio gallery",
    1.5,
  ),
  "editorial-gallery": entry(
    "Bilder",
    "Bilderstrecke",
    "Große und kleine Fotos im Wechsel, wie in einem Magazin.",
    "fotos galerie magazin",
    1.5,
  ),
  "image-curtain": entry("Bilder", "Bildvorhang", "Schmale Bildstreifen, die sich öffnen.", "fotos galerie", 1.7),
  "project-stage": entry(
    "Bilder",
    "Projekte in groß",
    "Ein Projekt füllt die Bühne, die nächsten warten daneben.",
    "projekte referenzen arbeiten portfolio",
    1.5,
  ),
  "project-index": entry(
    "Bilder",
    "Projekte zum Filtern",
    "Alle Projekte mit Bild, nach Thema sortierbar.",
    "projekte referenzen arbeiten portfolio filter",
    1.5,
  ),
  "scroll-story": entry(
    "Bilder",
    "Fotogeschichte",
    "Die Bilder wechseln, während der Text vorbeizieht.",
    "fotos geschichte scrollen",
    1.7,
  ),
  "scene-sequence": entry(
    "Bilder",
    "Szenenwechsel",
    "Vollflächige Bilder, die beim Scrollen ineinander übergehen.",
    "fotos szenen kino scrollen",
    1.7,
  ),
  video: entry("Bilder", "Video", "Ein Film mit Vorschaubild, der erst auf Klick startet.", "film youtube vimeo", 1.7),
  logos: entry(
    "Bilder",
    "Logos",
    "Partner, Verbände oder Marken in einer Zeile.",
    "partner sponsoren kunden marken",
    3,
  ),

  statement: entry(
    "Texte",
    "Große Aussage",
    "Ein Satz, der hängen bleibt, mit viel Raum.",
    "zitat motto leitsatz statement",
    2.2,
  ),
  "editorial-statement": entry(
    "Texte",
    "Aussage wie im Magazin",
    "Große Schrift, daneben die Begründung.",
    "motto leitsatz statement",
    2,
  ),
  "kinetic-statement": entry(
    "Texte",
    "Aussage in riesiger Schrift",
    "Wenige Wörter füllen die ganze Breite.",
    "motto typografie statement",
    2,
  ),
  "noir-manifesto": entry(
    "Texte",
    "Aussage auf dunklem Grund",
    "Ein ruhiger, dunkler Moment zwischen hellen Abschnitten.",
    "motto dunkel manifest statement",
    2,
  ),
  richtext: entry(
    "Texte",
    "Fließtext",
    "Für längere Texte mit Zwischenüberschriften.",
    "text absatz artikel inhalt richtext",
    1.8,
  ),
  columns: entry("Texte", "Textspalten", "Zwei bis vier kurze Gedanken nebeneinander.", "text spalten", 2.2),
  accordion: entry(
    "Texte",
    "Texte zum Aufklappen",
    "Einzelheiten, die nicht alle brauchen.",
    "akkordeon details klappen",
    2,
  ),
  list: entry("Texte", "Liste", "Punkte zum Abhaken oder Nachlesen.", "checkliste aufzählung vorteile", 2),
  "editorial-index": entry(
    "Texte",
    "Themenverzeichnis",
    "Alle Themen untereinander, jedes mit einem Bild beim Darüberfahren.",
    "themen verzeichnis inhalt",
    1.8,
  ),
  divider: entry("Texte", "Trennfläche", "Luft oder eine Linie zwischen zwei Abschnitten.", "abstand linie", 3),

  faq: entry(
    "Fragen und Hinweise",
    "Häufige Fragen",
    "Fragen zum Aufklappen, mit den Antworten vom Telefon.",
    "faq fragen antworten hilfe",
    2,
  ),
  notice: entry("Fragen und Hinweise", "Hinweis", "Ein Satz, den niemand übersehen soll.", "achtung info wichtig", 3),
  announcement: entry(
    "Fragen und Hinweise",
    "Ankündigung",
    "Betriebsferien, ein Termin oder eine Aktion.",
    "termin urlaub ferien neuigkeit aktion event veranstaltung",
    2.6,
  ),
  downloads: entry(
    "Fragen und Hinweise",
    "Dateien zum Herunterladen",
    "Formulare, Preislisten oder Broschüren als Datei.",
    "download pdf formulare dateien",
    2.2,
  ),
  "topic-search": entry(
    "Fragen und Hinweise",
    "Suche nach Themen",
    "Ein Suchfeld, das durch Ihre Seiten und Beiträge führt.",
    "suche finden",
    2,
  ),

  contact: entry(
    "Kontakt",
    "Kontaktformular",
    "Nachricht, Telefon, Anschrift und Öffnungszeiten an einem Ort.",
    "kontakt formular anfrage nachricht telefon mail",
    1.5,
  ),
  "navy-contact": entry(
    "Kontakt",
    "Kontakt in zwei Feldern",
    "Links die Angaben, rechts das Formular.",
    "kontakt formular anfrage",
    1.6,
  ),
  cta: entry(
    "Kontakt",
    "Aufruf mit Schaltfläche",
    "Eine klare Einladung mit einem nächsten Schritt.",
    "kontaktaufruf button knopf cta termin anfrage",
    2.6,
  ),
  "contact-poster": entry(
    "Kontakt",
    "Aufruf als Plakat",
    "Große Schrift und eine Schaltfläche, gut als Abschluss.",
    "kontaktaufruf cta plakat",
    2,
  ),
  "contact-dock": entry(
    "Kontakt",
    "Aufruf mit Kontaktdaten",
    "Einladung, Telefon und E-Mail nebeneinander.",
    "kontaktaufruf cta",
    2.2,
  ),
  "noir-contact": entry(
    "Kontakt",
    "Aufruf auf dunklem Grund",
    "Ein dunkler, ruhiger Abschluss der Seite.",
    "kontaktaufruf cta dunkel",
    2,
  ),
  map: entry(
    "Kontakt",
    "Anfahrt mit Karte",
    "Karte, Anschrift und Route. Google Maps lädt erst nach Einwilligung.",
    "karte landkarte anfahrt standort weg route maps adresse parken",
    1.9,
  ),
  "opening-hours": entry(
    "Kontakt",
    "Öffnungszeiten",
    "Wann jemand da ist, aus Ihren Kontaktdaten.",
    "öffnungszeiten bürozeiten sprechzeiten uhrzeit geöffnet",
    2.2,
  ),
  "newsletter-signup": entry(
    "Kontakt",
    "Newsletter-Anmeldung",
    "E-Mail-Feld mit Einwilligung und Bestätigung.",
    "newsletter abonnieren mail",
    2.6,
  ),

  "blog-cards": entry(
    "Beiträge",
    "Neueste Beiträge mit Bild",
    "Die letzten Beiträge als Karten, immer aktuell.",
    "blog news aktuelles artikel",
    1.8,
  ),
  "blog-editorial": entry(
    "Beiträge",
    "Beiträge wie ein Magazin",
    "Ein Beitrag groß, die anderen daneben.",
    "blog news aktuelles artikel",
    1.7,
  ),
  "blog-list": entry(
    "Beiträge",
    "Beiträge als Liste",
    "Titel und Datum untereinander, ohne Bilder.",
    "blog news aktuelles artikel",
    2.2,
  ),

  "creator-shop": entry(
    "Shop",
    "Produkte und Warenkorb",
    "Ihr eingerichtetes Sortiment mit Kasse.",
    "shop produkte sortiment warenkorb kaufen",
    1.6,
  ),
  "restaurant-menu": entry(
    "Gastronomie",
    "Speisekarte",
    "Speisen und Getränke mit Preisen, aus der gemeinsamen Karte.",
    "speisekarte karte menü essen getränke preise",
    1.6,
  ),
  reservation: entry(
    "Gastronomie",
    "Tischreservierung",
    "Datum, Uhrzeit und Personen, direkt zum Buchen.",
    "tisch reservieren buchen",
    1.7,
  ),

  "creator-hero": entry("Creator", "Creator-Auftakt", "Ein Auftritt in zehn Kompositionen.", "start hero", 1.4),
  "creator-hero-stack": entry("Creator", "Designgalerie", "Zehn Einstiege zum Durchblättern.", "designs", 1.5),
  "creator-journey": entry("Creator", "Content-Wege", "Vom Beitrag zur eigenen Website.", "wege weg", 1.6),
  "creator-engagement": entry("Creator", "Geräteansicht", "Vom Ausschnitt zum ganzen Gerät.", "handy gerät", 1.6),
  "creator-scroll-story": entry("Creator", "Bildmomente", "Drei Bilder, die sich beim Scrollen ablösen.", "fotos", 1.6),
  "creator-lens": entry("Creator", "Perspektivwechsel", "Ein Bild mit einem zweiten Blick darin.", "lupe bild", 1.6),
  "creator-orbit": entry("Creator", "Content-Orbit", "Inhalte wählen und zusammenbringen.", "auswahl", 1.6),
  "creator-remix": entry("Creator", "Website-Remix", "Bausteine kombinieren und anfragen.", "auswahl anfrage", 1.6),
  "creator-demo": entry("Creator", "Website im Browserfenster", "Eine Beispielwebsite zum Bedienen.", "demo", 1.5),
  "creator-social": entry("Creator", "Plattformen", "Ihre Kanäle mit eigenen Medien.", "instagram tiktok youtube", 1.7),
  "creator-tools": entry("Creator", "Werkzeuge", "Kleine Helfer zum Ausprobieren.", "tools", 1.6),
  "creator-media-kit": entry("Creator", "Media Kit", "Leistungen und Angaben für Kooperationen.", "kooperation", 1.4),
  "creator-links": entry("Creator", "Links", "Alle Links an einem Ort.", "linktree bio", 1.8),

  "assistant-showcase": entry(
    "Vorführungen",
    "KI-Assistent zum Ausprobieren",
    "Zeigt Besuchern die Hilfe im CMS, mit Beispielen.",
    "ki assistent demo beispiel",
    1.7,
  ),
  "newsletter-showcase": entry(
    "Vorführungen",
    "Newsletter und Webanalyse zum Ausprobieren",
    "Zeigt Besuchern beide Werkzeuge, mit erfundenen Beispielzahlen.",
    "newsletter analyse demo beispiel",
    1.7,
  ),
};

export type LibraryEntry = {
  id: string;
  type: SectionType;
  /** German; translated where it is shown. A section of the website keeps its own words. */
  name: string;
  own?: boolean;
  use: string;
  group: string;
  ratio: number;
  /** Filled the way it would arrive on the page. */
  section: Section;
  search: { name: string; find: string; rest: string };
};
export type LibraryGroup = { name: string; own?: boolean; entries: LibraryEntry[] };
type Definition = (typeof sectionLibrary)[number];

const normalize = (value: string) =>
  value
    .toLocaleLowerCase("de-DE")
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .replace(/ß/g, "ss")
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

/** Every form this website can use; the ones it already uses stand first in their group. */
export function libraryEntries(
  definitions: readonly Definition[],
  content: WebsiteContent,
  language: "de" | "en",
  t: (text: string) => string,
): LibraryEntry[] {
  const options = sampleOptions(content, language);
  const used = new Set(content.pages.flatMap(page => page.sections.map(section => section.type)));
  return definitions
    .map((definition, index) => {
      const { group, name, use, find, ratio } = words[definition.type];
      return {
        id: definition.type,
        type: definition.type,
        name,
        use,
        group,
        ratio,
        section: {
          ...sampleSection(definition.type, { ...options, shift: index }),
          id: "library-" + definition.type,
          name: t(name),
        },
        search: {
          name: normalize(name + " " + t(name)),
          find: normalize(language === "en" ? find + " " + t(find) : find),
          // The names and drawers of earlier versions still find what they used to.
          rest: normalize(
            [definition.type, definition.name, definition.category, t(use), definition.description, t(group)].join(" "),
          ),
        },
      };
    })
    .sort(
      (a, b) =>
        GROUPS.indexOf(a.group as Group) - GROUPS.indexOf(b.group as Group) ||
        Number(used.has(b.type)) - Number(used.has(a.type)),
    );
}

/** The sections that already stand on the website, with everything that is in them. */
export function ownEntries(content: WebsiteContent): LibraryEntry[] {
  return content.pages.flatMap(page =>
    page.sections
      .filter(section => section.visible)
      .map(section => {
        const short = sectionShortName(section);
        const heading = section.name + " " + section.content.heading;
        return {
          id: page.id + ":" + section.id,
          type: section.type,
          name: short.text,
          own: short.own,
          use: "Mit allen Texten und Bildern, so wie er dort steht.",
          group: page.title,
          ratio: words[section.type]?.ratio ?? 1.8,
          section,
          search: {
            name: normalize(heading),
            find: normalize(sectionKind(section.type) + " " + words[section.type]?.find),
            rest: normalize(page.title + " " + (section.content.text ?? "")),
          },
        };
      }),
  );
}

/** Best match first: the exact word people use for a purpose counts most ("Karte" is a map before it is a card). */
export function findEntries(entries: readonly LibraryEntry[], query: string): LibraryEntry[] {
  const terms = normalize(query).split(" ").filter(Boolean).slice(0, 8);
  if (!terms.length) return [...entries];
  const score = (entry: LibraryEntry, term: string) => {
    const { name, find, rest } = entry.search;
    const own = name.split(" "),
      meant = find.split(" ");
    if (own.includes(term)) return 8;
    if (meant.includes(term)) return 7;
    if (own.some(word => word.startsWith(term))) return 6;
    if (meant.some(word => word.startsWith(term))) return 5;
    if (term.length > 3 && meant.some(word => word.length > 4 && term.startsWith(word))) return 4;
    if (name.includes(term)) return 3;
    return (" " + rest).includes(" " + term) ? 2 : rest.includes(term) && term.length > 3 ? 1 : 0;
  };
  return entries
    .map((entry, index) => ({ entry, index, points: terms.map(term => score(entry, term)) }))
    .filter(({ points }) => points.every(Boolean))
    .sort((a, b) => sum(b.points) - sum(a.points) || a.index - b.index)
    .map(({ entry }) => entry);
}
const sum = (list: readonly number[]) => list.reduce((total, value) => total + value, 0);

export function grouped(entries: readonly LibraryEntry[], own = false): LibraryGroup[] {
  const groups = new Map<string, LibraryEntry[]>();
  for (const entry of entries) groups.set(entry.group, [...(groups.get(entry.group) ?? []), entry]);
  return Array.from(groups, ([name, list]) => ({ name, own, entries: list }));
}

/** What people like to set beside a section; everything else goes with its own group. */
const companions: Partial<Record<SectionType, SectionType[]>> = {
  services: ["comparison", "steps", "cta"],
  comparison: ["services", "faq", "cta"],
  cards: ["services", "gallery", "split"],
  "affiliate-links": ["cards", "richtext", "notice"],
  steps: ["timeline", "faq", "cta"],
  timeline: ["steps", "stats", "split"],
  stats: ["logos", "quote", "statement"],
  team: ["quote", "contact", "face-row"],
  "face-row": ["team", "quote", "logos"],
  quote: ["logos", "team", "stats"],
  logos: ["quote", "stats", "cards"],
  gallery: ["project-index", "split", "video"],
  video: ["gallery", "split", "motion-story"],
  split: ["services", "gallery", "statement"],
  faq: ["contact", "accordion", "downloads"],
  downloads: ["faq", "notice", "contact"],
  notice: ["announcement", "opening-hours", "faq"],
  announcement: ["notice", "newsletter-signup", "opening-hours"],
  contact: ["map", "opening-hours", "faq"],
  map: ["opening-hours", "contact", "cta"],
  "opening-hours": ["map", "contact", "announcement"],
  cta: ["contact", "newsletter-signup", "faq"],
  "newsletter-signup": ["cta", "blog-cards", "announcement"],
  "restaurant-menu": ["reservation", "opening-hours", "gallery"],
  reservation: ["restaurant-menu", "opening-hours", "map"],
};
/** Two or three sections that go with the only ones a search has found. */
export function relatedEntries(entries: readonly LibraryEntry[], found: readonly LibraryEntry[]): LibraryEntry[] {
  const [best] = found;
  if (!best || found.length > 3) return [];
  const base = sectionBaseType(best.type);
  // Beside a section of co:mondi stand further ones of co:mondi.
  const wished = (best.group === COMONDI_GROUP ? [] : (companions[best.type] ?? companions[base] ?? [])).map(type =>
    entries.find(other => other.type === type),
  );
  const near = entries.filter(other => other.group === best.group);
  return [...new Set([...wished, ...near])]
    .filter((other): other is LibraryEntry => Boolean(other) && !found.includes(other!))
    .slice(0, 3);
}

/** What most pages profit from and this one does not have yet, in the form the website uses elsewhere. */
export function missingEntries(
  entries: readonly LibraryEntry[],
  content: WebsiteContent,
  page: PageContent,
  index: number,
): LibraryEntry[] {
  const there = new Set(page.sections.map(section => sectionBaseType(section.type)));
  const any = (...types: SectionType[]) => types.some(type => there.has(type));
  const last = index >= page.sections.length;
  const contactPage = any("contact", "map");
  const wishes: (SectionType | false)[] = [
    !page.sections.length && "hero",
    last && !any("cta", "contact") && "cta",
    !any("services", "cards", "comparison") && "services",
    contactPage && !any("map") && Boolean(content.config.address.trim()) && "map",
    contactPage && !any("opening-hours") && "opening-hours",
    !any("faq", "accordion") && "faq",
    !any("team", "face-row") && "team",
    !any("steps", "timeline", "workflow-demo") && "steps",
    !any("gallery", "project-stage", "project-index") && "gallery",
    !any("split", "scroll-story") && "split",
    !any("statement") && "statement",
    "comparison",
    "cards",
  ];
  const chosen = new Map<string, LibraryEntry>();
  for (const base of wishes) {
    if (!base || chosen.size >= 4) continue;
    const { type } = habit(content, base);
    const found = entries.find(entry => entry.type === type) ?? entries.find(entry => entry.type === base);
    if (found && !page.sections.some(section => section.type === found.type)) chosen.set(found.id, found);
  }
  return [...chosen.values()];
}

/** A copy for the page: the same words and pictures, with places of its own. */
export function forPage(entry: LibraryEntry): Section {
  const copy = clone(entry.section);
  copy.id = newId();
  copy.visible = true;
  delete copy.anchor;
  if (copy.content.items) copy.content.items = copy.content.items.map(item => ({ ...item, id: newId() }));
  return copy;
}
