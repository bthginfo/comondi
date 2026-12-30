import { creatorMediaKitContent } from "@/lib/creator/media-kit.mjs";
import { isPersonPlaceholder, MOTIF_FOLDER, personImage, placeholderImage } from "@/lib/motif/images.mjs";
import { isComondiSection } from "@/lib/comondi-sections";
import { createSection } from "@/lib/section-library";
import type {
  ContentItem,
  ImageValue,
  Section,
  SectionContent,
  SectionType,
  SiteLanguage,
  WebsiteContent,
} from "@/lib/types";
import { comondiOrdinaryWords, comondiSamples } from "./comondi-library";
import { sectionBaseType } from "./section-capabilities";

/**
 * What a new section shows before anybody has written in it: sentences that say what belongs there, and the photos the
 * website already has. The section library and "Neue Seite" show exactly this, and exactly this is inserted.
 *
 * The sentences are recognised again before publishing (`isSampleText`), so none of them goes online by accident.
 * People, numbers, quotes and partners are never made up: their places say what is missing.
 */

/** Quiet pictures in neutral greys, for websites that have no photos of their own yet. */
const STAND_INS = ["landscape", "detail", "paper", "thread", "sand", "glass", "quarter"];
const standIn = (index: number): ImageValue => placeholderImage(STAND_INS[index % STAND_INS.length]);

type SampleItem = Omit<Partial<ContentItem>, "id">;
type Sample = Partial<Omit<SectionContent, "items" | "images">> & {
  items?: SampleItem[];
  /** How many photos of the website stand in the section or in its entries. */
  photos?: number;
  /** Where the photos go. */
  place?: "image" | "images" | "items";
};

const samples: Record<SiteLanguage, Partial<Record<SectionType, Sample>>> = {
  de: {
    ...comondiSamples,
    hero: {
      heading: "Hier steht, was Sie anbieten.",
      text: "Ein, zwei Sätze genügen: was es gibt, für wen und wo.",
      primaryLabel: "Kontakt aufnehmen",
      secondaryLabel: "Leistungen ansehen",
      place: "image",
    },
    "showcase-hero": { place: "image" },
    statement: {
      heading: "Ein Satz, der hängen bleibt.",
      text: "Danach kommt, was ihn belegt: ein Beispiel, eine Erfahrung, ein Grund.",
    },
    services: {
      heading: "Unsere Leistungen.",
      items: [
        {
          title: "Erste Leistung",
          text: "Was Kundinnen und Kunden davon haben, in zwei kurzen Sätzen.",
          icon: "lightbulb",
        },
        { title: "Zweite Leistung", text: "Für wen sie gedacht ist und was dazugehört.", icon: "listchecks" },
        { title: "Dritte Leistung", text: "Wie es losgeht und wie lange es dauert.", icon: "clock" },
      ],
      photos: 3,
      place: "items",
    },
    cards: {
      heading: "Mehr erfahren.",
      items: [
        { title: "Erstes Thema", text: "Worum es geht und warum es interessant ist." },
        { title: "Zweites Thema", text: "Ein kurzer Satz, der Lust auf mehr macht." },
        { title: "Drittes Thema", text: "Was man hier erfährt oder bekommt." },
      ],
      photos: 3,
      place: "items",
    },
    columns: {
      heading: "Was Sie wissen sollten.",
      items: [
        { title: "Erster Punkt", text: "Zwei, drei Sätze zu einem Gedanken." },
        { title: "Zweiter Punkt", text: "Kurze Absätze lesen sich auf dem Handy am leichtesten." },
        { title: "Dritter Punkt", text: "Das Wichtigste gehört an den Anfang." },
      ],
    },
    team: {
      heading: "Ihre Ansprechpersonen.",
      items: [
        { title: "Vorname Nachname", meta: "Aufgabe im Team", text: "Ein Satz, der diese Person vorstellt." },
        { title: "Vorname Nachname", meta: "Aufgabe im Team", text: "Wobei sie hilft und wie man sie erreicht." },
        { title: "Vorname Nachname", meta: "Aufgabe im Team", text: "Was sie besonders gern macht." },
      ],
    },
    split: {
      heading: "Wer wir sind.",
      text: "Hier ist Platz für ein paar Sätze neben einem Bild: wie alles begann, was wichtig ist, wer dahintersteht.",
      primaryLabel: "Mehr erfahren",
      place: "image",
    },
    richtext: {
      heading: "Wissen und Informationen.",
      text: "Hier ist Platz für einen längeren Text. Ein guter Anfang sagt, worum es geht und warum es wichtig ist.\n\nDanach folgt, was man wissen sollte. Kurze Absätze lesen sich auf dem Handy am leichtesten.",
    },
    faq: {
      heading: "Häufige Fragen.",
      items: [
        {
          title: "Was wird am häufigsten gefragt?",
          text: "Hier steht die Antwort, die Sie auch am Telefon geben würden.",
        },
        { title: "Was kostet es?", text: "Ein ehrlicher Preis oder der Weg zu einem Angebot." },
        { title: "Wie geht es los?", text: "Der erste Schritt, zum Beispiel ein Anruf oder eine Nachricht." },
      ],
    },
    accordion: {
      heading: "Weitere Informationen.",
      items: [
        { title: "Erstes Thema", text: "Was hier steht, erscheint erst nach dem Antippen." },
        { title: "Zweites Thema", text: "Gut für Einzelheiten, die nicht alle brauchen." },
        { title: "Drittes Thema", text: "Die Überschrift sagt, was dahintersteckt." },
      ],
    },
    steps: {
      heading: "So läuft es ab.",
      items: [
        { title: "Kennenlernen", text: "Was beim ersten Gespräch passiert." },
        { title: "Planen", text: "Was Sie gemeinsam festlegen." },
        { title: "Umsetzen", text: "Was danach geschieht und wie lange es dauert." },
      ],
    },
    timeline: {
      heading: "Unsere Geschichte.",
      items: [
        { title: "Der Anfang", meta: "Jahr", text: "Wie alles begonnen hat." },
        { title: "Ein wichtiger Schritt", meta: "Jahr", text: "Was sich dadurch verändert hat." },
        { title: "Heute", meta: "Jahr", text: "Wofür Sie heute stehen." },
      ],
    },
    stats: {
      heading: "In Zahlen.",
      text: "Hier stehen Zahlen, die Sie belegen können.",
      items: [
        { title: "00", text: "Erste Kennzahl" },
        { title: "00", text: "Zweite Kennzahl" },
        { title: "00", text: "Dritte Kennzahl" },
      ],
    },
    comparison: {
      heading: "Möglichkeiten im Überblick.",
      items: [
        {
          title: "Klein",
          meta: "Preis",
          text: "Für alle, die es erst einmal ausprobieren möchten.",
          details: ["Das ist enthalten", "Das auch"],
        },
        {
          title: "Mittel",
          meta: "Preis",
          text: "Für alle, die regelmäßig kommen.",
          details: ["Alles aus Klein", "Das kommt dazu", "Und das"],
        },
        {
          title: "Groß",
          meta: "Preis",
          text: "Für alle, die alles möchten.",
          details: ["Alles aus Mittel", "Das kommt dazu", "Und das"],
        },
      ],
    },
    quote: {
      heading: "",
      quote: "Hier steht ein Satz, den jemand wirklich über die Zusammenarbeit gesagt hat.",
      attribution: "Name, Ort",
    },
    logos: {
      heading: "Mit wem wir zusammenarbeiten.",
      items: [
        { title: "Erster Partner", text: "" },
        { title: "Zweiter Partner", text: "" },
        { title: "Dritter Partner", text: "" },
        { title: "Vierter Partner", text: "" },
      ],
    },
    gallery: { heading: "Einblicke.", photos: 5, place: "images" },
    list: {
      heading: "Auf einen Blick.",
      items: [
        { title: "Erster Punkt", text: "Was dazugehört." },
        { title: "Zweiter Punkt", text: "Was man mitbringen sollte." },
        { title: "Dritter Punkt", text: "Was sonst noch hilft." },
      ],
    },
    downloads: {
      heading: "Zum Mitnehmen.",
      text: "Hier liegen Dateien zum Herunterladen bereit.",
    },
    cta: {
      heading: "Lassen Sie uns sprechen.",
      text: "Ein Satz, der sagt, was als Nächstes passiert.",
      primaryLabel: "Kontakt aufnehmen",
    },
    contact: {
      heading: "So erreichen Sie uns.",
      text: "Schreiben Sie uns oder rufen Sie an. Ein Satz dazu, wann eine Antwort kommt, hilft.",
    },
    notice: { heading: "Gut zu wissen.", text: "Ein Hinweis, den niemand übersehen soll." },
    announcement: {
      heading: "Was es Neues gibt",
      subheading: "Zeitraum",
      text: "Zum Beispiel Betriebsferien, ein neuer Termin oder ein Angebot.",
    },
    video: { heading: "Ein Einblick.", text: "Was im Video zu sehen ist, in einem Satz.", place: "image" },
    "opening-hours": { heading: "Wann wir da sind.", text: "" },
    map: { heading: "So finden Sie zu uns.", text: "Wo man parkt oder aussteigt, in einem Satz." },
    "affiliate-links": {
      heading: "Empfehlungen und Partner",
      items: [
        { title: "Erste Empfehlung", text: "Warum Sie sie empfehlen.", tags: ["affiliate"] },
        { title: "Zweite Empfehlung", text: "Was Sie selbst daran überzeugt.", tags: ["affiliate"] },
        { title: "Dritte Empfehlung", text: "Für wen sie sich lohnt.", tags: ["affiliate"] },
      ],
      photos: 3,
      place: "items",
    },
    "creator-links": {
      heading: "Hier geht es weiter.",
      items: [
        { title: "Erster Link", text: "Was dahinter wartet." },
        { title: "Zweiter Link", text: "Was dahinter wartet." },
        { title: "Dritter Link", text: "Was dahinter wartet." },
      ],
    },
  },
  en: {
    hero: {
      heading: "What you offer goes here.",
      text: "One or two sentences are enough: what there is, for whom and where.",
      primaryLabel: "Get in touch",
      secondaryLabel: "See our services",
      place: "image",
    },
    "showcase-hero": { place: "image" },
    statement: {
      heading: "One sentence people remember.",
      text: "Then comes what supports it: an example, an experience, a reason.",
    },
    services: {
      heading: "Our services.",
      items: [
        { title: "First service", text: "What customers get out of it, in two short sentences.", icon: "lightbulb" },
        { title: "Second service", text: "Who it is for and what it includes.", icon: "listchecks" },
        { title: "Third service", text: "How it starts and how long it takes.", icon: "clock" },
      ],
      photos: 3,
      place: "items",
    },
    cards: {
      heading: "Find out more.",
      items: [
        { title: "First topic", text: "What it is about and why it is interesting." },
        { title: "Second topic", text: "A short sentence that makes people curious." },
        { title: "Third topic", text: "What people learn or get here." },
      ],
      photos: 3,
      place: "items",
    },
    columns: {
      heading: "Good to know.",
      items: [
        { title: "First point", text: "Two or three sentences about one idea." },
        { title: "Second point", text: "Short paragraphs are easiest to read on a phone." },
        { title: "Third point", text: "Put the most important thing first." },
      ],
    },
    team: {
      heading: "People you can talk to.",
      items: [
        { title: "First and last name", meta: "Role in the team", text: "One sentence that introduces this person." },
        { title: "First and last name", meta: "Role in the team", text: "What they help with and how to reach them." },
        { title: "First and last name", meta: "Role in the team", text: "What they enjoy most." },
      ],
    },
    split: {
      heading: "Who we are.",
      text: "Room for a few sentences next to a picture: how it all began, what matters, who is behind it.",
      primaryLabel: "Find out more",
      place: "image",
    },
    richtext: {
      heading: "Knowledge and information.",
      text: "Room for a longer text. A good opening says what it is about and why it matters.\n\nThen comes what people should know. Short paragraphs are easiest to read on a phone.",
    },
    faq: {
      heading: "Frequently asked questions.",
      items: [
        { title: "What do people ask most often?", text: "The answer you would give on the phone goes here." },
        { title: "What does it cost?", text: "An honest price, or the way to a quote." },
        { title: "How do we start?", text: "The first step, for example a call or a message." },
      ],
    },
    accordion: {
      heading: "More information.",
      items: [
        { title: "First topic", text: "What stands here appears after a tap." },
        { title: "Second topic", text: "Good for details not everybody needs." },
        { title: "Third topic", text: "The heading says what is behind it." },
      ],
    },
    steps: {
      heading: "How it works.",
      items: [
        { title: "Getting to know each other", text: "What happens in the first conversation." },
        { title: "Planning", text: "What you decide together." },
        { title: "Getting it done", text: "What happens next and how long it takes." },
      ],
    },
    timeline: {
      heading: "Our story.",
      items: [
        { title: "The beginning", meta: "Year", text: "How it all started." },
        { title: "An important step", meta: "Year", text: "What changed because of it." },
        { title: "Today", meta: "Year", text: "What you stand for today." },
      ],
    },
    stats: {
      heading: "In numbers.",
      text: "Numbers you can back up go here.",
      items: [
        { title: "00", text: "First figure" },
        { title: "00", text: "Second figure" },
        { title: "00", text: "Third figure" },
      ],
    },
    comparison: {
      heading: "Your options at a glance.",
      items: [
        {
          title: "Small",
          meta: "Price",
          text: "For everybody who wants to try it first.",
          details: ["This is included", "This too"],
        },
        {
          title: "Medium",
          meta: "Price",
          text: "For everybody who comes regularly.",
          details: ["Everything in Small", "This comes on top", "And this"],
        },
        {
          title: "Large",
          meta: "Price",
          text: "For everybody who wants it all.",
          details: ["Everything in Medium", "This comes on top", "And this"],
        },
      ],
    },
    quote: {
      heading: "",
      quote: "A sentence somebody really said about working with you goes here.",
      attribution: "Name, place",
    },
    logos: {
      heading: "Who we work with.",
      items: [
        { title: "First partner", text: "" },
        { title: "Second partner", text: "" },
        { title: "Third partner", text: "" },
        { title: "Fourth partner", text: "" },
      ],
    },
    gallery: { heading: "Insights.", photos: 5, place: "images" },
    list: {
      heading: "At a glance.",
      items: [
        { title: "First point", text: "What it includes." },
        { title: "Second point", text: "What people should bring." },
        { title: "Third point", text: "What else helps." },
      ],
    },
    downloads: { heading: "To take away.", text: "Files to download are ready here." },
    cta: {
      heading: "Let us talk.",
      text: "One sentence that says what happens next.",
      primaryLabel: "Get in touch",
    },
    contact: {
      heading: "How to reach us.",
      text: "Write to us or call. A sentence about when to expect an answer helps.",
    },
    notice: { heading: "Good to know.", text: "A note nobody should miss." },
    announcement: {
      heading: "What is new",
      subheading: "Period",
      text: "For example holidays, a new date or an offer.",
    },
    video: { heading: "A look inside.", text: "What the video shows, in one sentence.", place: "image" },
    "opening-hours": { heading: "When we are here.", text: "" },
    map: { heading: "How to find us.", text: "Where to park or get off, in one sentence." },
    "affiliate-links": {
      heading: "Recommendations and partners",
      items: [
        { title: "First recommendation", text: "Why you recommend it.", tags: ["affiliate"] },
        { title: "Second recommendation", text: "What convinces you about it.", tags: ["affiliate"] },
        { title: "Third recommendation", text: "Who it is worth it for.", tags: ["affiliate"] },
      ],
      photos: 3,
      place: "items",
    },
    "creator-links": {
      heading: "Where to go next.",
      items: [
        { title: "First link", text: "What waits behind it." },
        { title: "Second link", text: "What waits behind it." },
        { title: "Third link", text: "What waits behind it." },
      ],
    },
  },
};

const isPhoto = (image: ImageValue | undefined): image is ImageValue =>
  Boolean(image?.src) &&
  !/\.svg(?:$|\?)/iu.test(image!.src) &&
  !/placeholder/iu.test(image!.src) &&
  !isPersonPlaceholder(image!.src);

/** The photos the pages already show, in their order. Drawings, logos and placeholders are left out. */
export function websitePhotos(content: Pick<WebsiteContent, "pages" | "posts">, extra: readonly ImageValue[] = []) {
  const found = new Map<string, ImageValue>();
  const add = (image: ImageValue | undefined) => {
    if (isPhoto(image) && !found.has(image.src)) {
      // The caption belongs to the place the photo comes from.
      const { caption: _caption, ...photo } = image;
      found.set(image.src, photo);
    }
  };
  for (const page of content.pages)
    for (const section of page.sections) {
      add(section.content.image);
      if (sectionBaseType(section.type) !== "logos") section.content.images?.forEach(add);
      // Portraits show people: they never stand in for a service or a topic.
      if (sectionBaseType(section.type) !== "team") section.content.items?.forEach(item => add(item.image));
    }
  for (const post of content.posts ?? []) add(post.cover);
  extra.forEach(add);
  return [...found.values()];
}

/** The neutral figures in the colours of this website. Never the portrait of a real person. */
export function websiteFigures(content: Pick<WebsiteContent, "pages">): ImageValue[] {
  const found = new Map<string, ImageValue>();
  const add = (image: ImageValue | undefined) => {
    if (!image?.src) return;
    if (isPersonPlaceholder(image.src) && !/\.svg(?:$|\?)/iu.test(image.src)) found.set(image.src, image);
    // A website with motifs of its own always has the first figure in the same colours.
    else if (image.src.startsWith(MOTIF_FOLDER) && !found.size) found.set(personImage(0).src, personImage(0));
  };
  for (const page of content.pages)
    for (const { content: section } of page.sections)
      [section.image, ...(section.images ?? []), ...(section.items ?? []).map(item => item.image)].forEach(add);
  return [...found.values()];
}

const seedOf = (text: string) => [...text].reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) >>> 0, 7);

export type SampleOptions = {
  language?: SiteLanguage;
  /** Photos of the website (`websitePhotos`); without any, a quiet placeholder stands in. */
  photos?: readonly ImageValue[];
  /** Figures of the website that stand in for people (`websiteFigures`); without any, a neutral one. */
  people?: readonly ImageValue[];
  /** Target of "Kontakt aufnehmen", when the website has such a page. */
  contactHref?: string;
  /** Moves the choice of photos on, so several samples side by side do not start with the same one. */
  shift?: number;
};

/** A new section with sentences that say what belongs there. */
export function sampleSection(
  type: SectionType,
  { language = "de", photos = [], people = [], contactHref, shift = 0 }: SampleOptions = {},
): Section {
  const section = createSection(type);
  // Two demonstrations bring texts of their own.
  if (type === "assistant-showcase" || type === "newsletter-showcase") return section;
  const sample = samples[language][type] ?? samples[language][sectionBaseType(type)];
  if (type === "creator-media-kit") return { ...section, content: creatorMediaKitContent() as SectionContent };
  if (!sample) return section;
  const { items, photos: wanted = 1, place, ...texts } = sample;
  // Different sections start at different photos, so a page of samples does not repeat one of them.
  const start = seedOf(type) + shift;
  const photo = (index: number) => (photos.length ? photos[(start + index) % photos.length] : undefined);
  const content: SectionContent = { ...section.content, ...texts };
  if (items)
    content.items = items.map(item => ({ title: "", text: "", ...structuredClone(item), id: crypto.randomUUID() }));
  if (place === "image") content.image = photo(0) ? { ...photo(0)! } : standIn(start);
  if (place === "images")
    content.images = photos.length
      ? Array.from({ length: Math.min(wanted, photos.length) }, (_, index) => ({ ...photo(index)! }))
      : Array.from({ length: wanted }, (_, index) => standIn(index));
  if (place === "items" && photos.length >= wanted)
    content.items?.forEach((item, index) => (item.image = { ...photo(index)! }));
  // co:mondi shows the initials of a person without a portrait.
  if (sectionBaseType(type) === "team" && !isComondiSection(type))
    content.items?.forEach(
      (item, index) =>
        (item.image = people.length ? { ...people[index % people.length] } : placeholderImage("portrait")),
    );
  if (contactHref && content.primaryLabel && ["hero", "cta"].includes(sectionBaseType(type)))
    content.primaryHref = contactHref;
  return { ...section, content };
}

/** Sentences of earlier versions that ask to be replaced. */
const formerSamples = [
  "Raum für Ihr Angebot.",
  "Beschreiben Sie hier, was Ihr Unternehmen anbietet und für wen.",
  "Eine klare Aussage.",
  "Ersetzen Sie diesen Platzhalter durch eine belegbare Aussage über Ihr Unternehmen.",
  "Ihre erste Frage",
  "Ergänzen Sie eine zutreffende und hilfreiche Antwort.",
  "Ihre zweite Frage",
  "Beantworten Sie eine tatsächliche Frage Ihrer Zielgruppe.",
  "Legen Sie die nächsten Schritte fest.",
  "Beschreiben Sie den tatsächlichen Ablauf.",
  "Beschreiben Sie den nächsten sinnvollen Schritt.",
  "Ergänzen Sie hier eigene Informationen und ein freigegebenes Bild.",
  "Hier verlinken Sie eigene freigegebene Dateien.",
  "Beispieldatei",
  "Diese Datei ist ein Platzhalter.",
  "Ihr erster Punkt",
  "Ihr zweiter Punkt",
  "Ihr dritter Punkt",
  "Ergänzen Sie hier einen tatsächlichen Hinweis.",
  "Ergänzen Sie die tatsächlichen Zeiten Ihres Betriebs.",
  "Nur belegbare Angaben veröffentlichen.",
];
/** Short words of the samples that are just as good as real texts. */
const ordinary = new Set([
  ...comondiOrdinaryWords,
  "Heute",
  "Today",
  "Planen",
  "Planning",
  "Umsetzen",
  "Kennenlernen",
  "Klein",
  "Mittel",
  "Groß",
  "Small",
  "Medium",
  "Large",
]);
const clean = (text: string) => text.replace(/\s+/gu, " ").trim();
let sampleTexts: Set<string> | undefined;

function allSampleTexts() {
  if (sampleTexts) return sampleTexts;
  sampleTexts = new Set(formerSamples.map(clean));
  const add = (text: string | undefined) => {
    if (text && !ordinary.has(text)) sampleTexts!.add(clean(text));
  };
  for (const language of ["de", "en"] as const)
    for (const [type, sample] of Object.entries(samples[language])) {
      add(sample.text);
      add(sample.quote);
      add(sample.attribution);
      add(sample.subheading);
      if (type === "hero" || type === "statement") add(sample.heading);
      for (const item of sample.items ?? []) {
        add(item.title);
        add(item.text);
        add(item.meta);
        item.details?.forEach(add);
      }
    }
  return sampleTexts;
}

/** Whether a text is still one of the sentences a new section comes with. */
export function isSampleText(text: string | undefined) {
  return Boolean(text) && allSampleTexts().has(clean(text!));
}

/** How many places of a section still hold a sample text. */
export function samplesInSection(section: Section) {
  const { content } = section;
  return [
    content.heading,
    content.subheading,
    content.text,
    content.quote,
    content.attribution,
    ...(content.items ?? []).flatMap(item => [item.title, item.text, item.meta, ...(item.details ?? [])]),
  ].filter(isSampleText).length;
}
