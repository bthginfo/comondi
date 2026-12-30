import { comondiSectionKinds } from "./comondi-sections";
import type { Section, SectionType } from "./types";

/**
 * What a section is, in one word: "Einstieg", "Leistungen", "Ablauf". The library names its templates in full
 * ("Editorial · Bildcollage"); where somebody works on a page the word says enough and always fits.
 */
const kinds: Record<SectionType, string> = {
  ...comondiSectionKinds,
  hero: "Einstieg",
  "showcase-hero": "Bildbühne",
  "editorial-hero": "Einstieg",
  "cinematic-hero": "Einstieg",
  "noir-hero": "Einstieg",
  "navy-hero": "Einstieg",
  "creator-hero": "Einstieg",
  "motion-story": "Einstieg",
  "scroll-3d": "3D-Geschichte",
  statement: "Aussage",
  "editorial-statement": "Aussage",
  "kinetic-statement": "Aussage",
  "noir-manifesto": "Aussage",
  services: "Leistungen",
  "service-explorer": "Leistungen",
  "focus-finder": "Leistungen",
  "case-deck": "Leistungen",
  "navy-service-tabs": "Leistungen",
  team: "Team",
  "portrait-mosaic": "Team",
  "portrait-rail": "Team",
  "people-index": "Team",
  "navy-people": "Team",
  "face-row": "Gesichter",
  split: "Bild und Text",
  contact: "Kontakt",
  "navy-contact": "Kontakt",
  cta: "Aufruf",
  "contact-poster": "Aufruf",
  "contact-dock": "Aufruf",
  "noir-contact": "Aufruf",
  "newsletter-signup": "Newsletter",
  "newsletter-showcase": "Newsletter",
  "assistant-showcase": "Assistent",
  "restaurant-menu": "Speisekarte",
  reservation: "Reservierung",
  faq: "Fragen",
  steps: "Ablauf",
  "stacked-panels": "Ablauf",
  "navy-process": "Ablauf",
  "workflow-demo": "Ablauf",
  timeline: "Zeitverlauf",
  stats: "Kennzahlen",
  gallery: "Galerie",
  "editorial-gallery": "Galerie",
  "image-curtain": "Galerie",
  "project-stage": "Projekte",
  "project-index": "Projekte",
  "scroll-story": "Fotogeschichte",
  "creator-scroll-story": "Fotogeschichte",
  "scene-sequence": "Szenen",
  richtext: "Text",
  columns: "Spalten",
  accordion: "Aufklapptexte",
  list: "Liste",
  cards: "Karten",
  "navy-bento": "Karten",
  "affiliate-links": "Partner",
  "topic-search": "Suche",
  "editorial-index": "Themen",
  downloads: "Downloads",
  quote: "Zitat",
  logos: "Logos",
  video: "Video",
  map: "Anfahrt",
  divider: "Trennfläche",
  notice: "Hinweis",
  announcement: "Ankündigung",
  comparison: "Vergleich",
  "opening-hours": "Öffnungszeiten",
  "blog-cards": "Beiträge",
  "blog-editorial": "Beiträge",
  "blog-list": "Beiträge",
  "creator-journey": "Wege",
  "creator-engagement": "Geräteansicht",
  "creator-lens": "Perspektiven",
  "creator-orbit": "Orbit",
  "creator-remix": "Remix",
  "creator-demo": "Browser",
  "creator-social": "Plattformen",
  "creator-shop": "Shop",
  "creator-tools": "Werkzeuge",
  "creator-hero-stack": "Designgalerie",
  "creator-media-kit": "Media-Kit",
  "creator-links": "Links",
};
export const sectionKind = (type: SectionType) => kinds[type] ?? "Abschnitt";

const LINE = 19;
/** Whether a text takes two lines beside a picture in the outline; long words may be divided. */
function twoLines(text: string) {
  let lines = 1;
  let room = LINE;
  for (const word of text.split(/\s+/u)) {
    const space = room === LINE ? 0 : 1;
    if (word.length + space <= room) room -= word.length + space;
    else if (word.length > 8 && room > 5) {
      lines++;
      room = LINE - Math.max(3, word.length - (room - space - 2));
    } else {
      lines++;
      room = LINE - word.length;
    }
  }
  return lines <= 2;
}

/** The words a section is known by in a narrow list: its heading, the first sentence of it, or what it is. */
export function sectionShortName(section: Section): { text: string; own: boolean } {
  const whole = (section.name || section.content.heading || "").replace(/\s+/gu, " ").trim();
  if (!whole) return { text: sectionKind(section.type), own: false };
  if (twoLines(whole)) return { text: whole, own: true };
  const sentence = /^.{6,}?[.!?](?=\s)/u.exec(whole)?.[0].replace(/\.$/u, "");
  return sentence && twoLines(sentence)
    ? { text: sentence, own: true }
    : { text: sectionKind(section.type), own: false };
}
