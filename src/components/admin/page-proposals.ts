import { isReservedPageSlug } from "@/lib/slug";
import { hasBilingualHomepage, publishedPagePath, languageForSlug } from "@/lib/site-languages";
import type { Section, SectionDesign, SectionType, SiteLanguage, WebsiteContent } from "@/lib/types";
import { sectionBaseType } from "./section-capabilities";
import { sampleSection, websiteFigures, websitePhotos, type SampleOptions } from "./section-samples";

/**
 * Ready-made pages for "Neue Seite". A proposal takes the kinds of sections the website already uses (its own entrance,
 * its own list of services), so a new page looks like the ones that exist and not like a template.
 */
export type PageProposal = {
  id: string;
  /** Names of the proposal in the CMS: German text, translated with t(). */
  name: string;
  hint: string;
  title: Record<SiteLanguage, string>;
  slug: Record<SiteLanguage, string>;
  sections: readonly SectionType[];
  creatorOnly?: boolean;
};

export const PAGE_PROPOSALS: readonly PageProposal[] = [
  {
    id: "services",
    name: "Leistungen",
    hint: "Was es gibt, wie es abläuft und wie man anfragt",
    title: { de: "Leistungen", en: "Services" },
    slug: { de: "leistungen", en: "services" },
    sections: ["hero", "services", "steps", "cta"],
  },
  {
    id: "about",
    name: "Über uns",
    hint: "Wer dahintersteht, mit Bild und Geschichte",
    title: { de: "Über uns", en: "About us" },
    slug: { de: "ueber-uns", en: "about" },
    sections: ["hero", "split", "timeline", "cta"],
  },
  {
    id: "team",
    name: "Team",
    hint: "Gesichter, Aufgaben und Kontakt",
    title: { de: "Team", en: "Team" },
    slug: { de: "team", en: "team" },
    sections: ["hero", "team", "cta"],
  },
  {
    id: "process",
    name: "Ablauf",
    hint: "Schritt für Schritt, mit den häufigsten Fragen",
    title: { de: "So läuft es ab", en: "How it works" },
    slug: { de: "ablauf", en: "how-it-works" },
    sections: ["hero", "steps", "faq", "cta"],
  },
  {
    id: "faq",
    name: "Häufige Fragen",
    hint: "Fragen zum Aufklappen",
    title: { de: "Häufige Fragen", en: "Questions and answers" },
    slug: { de: "fragen", en: "faq" },
    sections: ["hero", "faq", "contact"],
  },
  {
    id: "gallery",
    name: "Einblicke",
    hint: "Bilder in großer Fläche",
    title: { de: "Einblicke", en: "Insights" },
    slug: { de: "einblicke", en: "insights" },
    sections: ["hero", "gallery", "cta"],
  },
  {
    id: "contact",
    name: "Kontakt",
    hint: "Formular, Anschrift und Öffnungszeiten",
    title: { de: "Kontakt", en: "Contact" },
    slug: { de: "kontakt", en: "contact" },
    sections: ["contact", "map"],
  },
  {
    id: "campaign",
    name: "Aktion",
    hint: "Ein Angebot oder ein Termin auf einer Seite",
    title: { de: "Aktion", en: "Offer" },
    slug: { de: "aktion", en: "offer" },
    sections: ["hero", "columns", "faq", "cta"],
  },
  {
    id: "media-kit",
    name: "Media Kit",
    hint: "Für Kooperationen, mit Anfrageformular",
    title: { de: "Media Kit", en: "Media kit" },
    slug: { de: "media-kit", en: "media-kit" },
    sections: ["creator-media-kit"],
    creatorOnly: true,
  },
  {
    id: "blank",
    name: "Nur ein Anfang",
    hint: "Überschrift und Bild, alles Weitere fügen Sie selbst hinzu",
    title: { de: "", en: "" },
    slug: { de: "", en: "" },
    sections: ["hero"],
  },
];

/** The kind and look of section the website uses for a purpose: the most common one, subpages first. */
export function habit(content: WebsiteContent, base: SectionType): { type: SectionType; design?: SectionDesign } {
  const uses = new Map<string, { type: SectionType; design: SectionDesign; count: number }>();
  const pages = [...content.pages].sort((a, b) => Number(a.slug === "") - Number(b.slug === ""));
  for (const page of pages)
    for (const section of base === "hero" ? page.sections.slice(0, 1) : page.sections) {
      if (sectionBaseType(section.type) !== base || !section.visible) continue;
      const home = page.slug === "" || page.slug === "en";
      const { theme, heroLayout, imageSide } = section.design;
      const key = [section.type, theme, heroLayout, imageSide].join();
      const entry = uses.get(key) ?? { type: section.type, design: section.design, count: 0 };
      // The entrance of the homepage is made for the homepage; other pages follow it only when there is no example.
      entry.count += home && base === "hero" ? 0.1 : 1;
      uses.set(key, entry);
    }
  const [first] = [...uses.values()].sort((a, b) => b.count - a.count);
  return first ?? { type: base };
}

function contactHref(content: WebsiteContent, language: SiteLanguage) {
  const page = content.pages.find(
    candidate =>
      languageForSlug(candidate.slug) === language &&
      candidate.slug !== "" &&
      candidate.sections.some(section => sectionBaseType(section.type) === "contact"),
  );
  return page && publishedPagePath(page.slug, hasBilingualHomepage(content.pages));
}

export function sampleOptions(content: WebsiteContent, language: SiteLanguage): SampleOptions {
  return {
    language,
    photos: websitePhotos(content),
    people: websiteFigures(content),
    contactHref: contactHref(content, language),
  };
}

/** The sections of a proposal in the look of this website. */
export function proposalSections(proposal: PageProposal, content: WebsiteContent, language: SiteLanguage): Section[] {
  const options = {
    ...sampleOptions(content, language),
    shift: PAGE_PROPOSALS.findIndex(entry => entry.id === proposal.id) * 3,
  };
  return proposal.sections.map(base => {
    const { type, design } = habit(content, base);
    const section = sampleSection(type, options);
    return design ? { ...section, design: { ...section.design, ...structuredClone(design) } } : section;
  });
}

/** Puts the name of the page where visitors read it first. */
export function withPageTitle(sections: readonly Section[], title: string): Section[] {
  return sections.map((section, index) =>
    index === 0 && title.trim() && section.type !== "creator-media-kit"
      ? { ...section, content: { ...section.content, heading: title.trim() } }
      : section,
  );
}

/** Proposals for this website; those whose address is taken already stand at the end. */
export function pageProposals(
  content: WebsiteContent,
  language: SiteLanguage,
  demo = false,
): (PageProposal & { taken: boolean })[] {
  const slugs = new Set(content.pages.map(page => page.slug));
  const creator = content.config.modules?.creator?.enabled === true && !demo;
  const prefix = language === "en" && slugs.has("en") ? "en/" : "";
  return PAGE_PROPOSALS.filter(proposal => creator || !proposal.creatorOnly)
    .map(proposal => ({
      ...proposal,
      taken: Boolean(proposal.slug[language]) && slugs.has(prefix + proposal.slug[language]),
    }))
    .sort((a, b) => Number(a.taken) - Number(b.taken));
}

export type AddressProblem = "missing" | "invalid" | "taken";
/** Whether a page can live at this address. */
export function addressProblem(slug: string, content: Pick<WebsiteContent, "pages">): AddressProblem | undefined {
  if (!slug) return "missing";
  if (!/^[a-z0-9-]+(?:\/[a-z0-9-]+)*$/u.test(slug) || isReservedPageSlug(slug)) return "invalid";
  return content.pages.some(page => page.slug === slug) ? "taken" : undefined;
}
