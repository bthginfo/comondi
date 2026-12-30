import { assistantPagePlanSchema, type AssistantPagePlan } from "./model";
import { createSection } from "../section-library";
import { allowedAssistantSectionCatalog, assistantSectionSupportsItems } from "./catalog";
import { isPersonPlaceholder } from "../motif/images.mjs";
import type { ImageValue, PageContent, Section, SectionType, WebsiteContent } from "../types";
import { websiteSchema } from "../validation";

/** Only descriptors are sent to the model; private settings and the document stay in the CMS. */
export function assistantSectionCatalog(content: Pick<WebsiteContent, "config">) {
  return allowedAssistantSectionCatalog(content.config);
}

export function assistantPageAddressIssue(content: WebsiteContent, slug: string): string | null {
  if (
    !/^[a-z0-9-]+(?:\/[a-z0-9-]+)*$/.test(slug) ||
    /^(?:admin|api|_next|demo|checkout|studio-embed)(?:\/|$)/.test(slug)
  )
    return "Diese Seitenadresse ist reserviert oder ungültig. Bitte wählen Sie eine andere.";
  if (content.pages.some(page => page.slug === slug))
    return "Diese Seitenadresse wird bereits verwendet. Bitte ändern Sie die Adresse im Vorschlag.";
  const blog = content.config.blog;
  if (blog?.enabled && (slug === blog.slug || slug.startsWith(blog.slug + "/")))
    return "Diese Adresse gehört zum Blog. Bitte wählen Sie eine andere Seitenadresse.";
  return null;
}

const wordsIn = (text: string) =>
  new Set((text.toLocaleLowerCase("de").match(/\p{L}{4,}/gu) ?? []).map(word => word.slice(0, 6)));
/** The pictures of this website with the words around them. Faces and cut-out figures belong to their own place. */
function websitePictures({ pages }: Pick<WebsiteContent, "pages">) {
  const found = new Map<string, { image: ImageValue; words: Set<string> }>();
  for (const page of pages)
    for (const { content } of page.sections)
      for (const image of [content.image, ...(content.images ?? [])]) {
        if (!image?.src || image.cutout || isPersonPlaceholder(image.src) || image.src.startsWith("/assets/")) continue;
        const words = wordsIn([image.alt, image.caption, content.heading, page.title].join(" "));
        const known = found.get(image.src);
        if (known) for (const word of words) known.words.add(word);
        else found.set(image.src, { image, words });
      }
  return [...found.values()];
}
/**
 * Gives every section that shows a picture the one of this website that fits its words best, with its description.
 * No picture twice; a website without pictures keeps the free places, they are filled in the editor.
 */
function withWebsitePictures(sections: Section[], slots: ReadonlySet<string>, title: string, content: WebsiteContent) {
  const free = websitePictures(content);
  return sections.map(section => {
    if (!slots.has(section.id) || !free.length) return section;
    const wanted = wordsIn([title, section.content.heading, section.content.text].join(" "));
    const fits = free.map(({ words }) => [...words].filter(word => wanted.has(word)).length);
    const [{ image }] = free.splice(fits.indexOf(Math.max(...fits)), 1);
    return { ...section, content: { ...section.content, image: { ...image } } };
  });
}

/** Pure local application: one immutable change, no navigation, persistence, provider or publication. */
export function applyAssistantPagePlan(
  content: WebsiteContent,
  input: AssistantPagePlan,
  capturedToken: string | undefined,
  currentToken: string,
): { content: WebsiteContent; page: PageContent } {
  if (!capturedToken || capturedToken !== currentToken)
    throw new Error("Der Entwurf wurde inzwischen geändert. Bitte erstellen Sie einen neuen Seitenvorschlag.");
  if (content.pages.length >= 100)
    throw new Error(
      "Die Website enthält bereits 100 Seiten. Entfernen Sie zuerst einen nicht mehr benötigten Entwurf.",
    );
  const plan = assistantPagePlanSchema.parse(input),
    addressIssue = assistantPageAddressIssue(content, plan.slug);
  if (addressIssue) throw new Error(addressIssue);
  const allowed = new Set(assistantSectionCatalog(content).map(section => section.type));
  if (plan.sections.some(section => !allowed.has(section.type as SectionType)))
    throw new Error(
      "Ein vorgeschlagener Abschnitt ist für diese Website nicht verfügbar. Bitte einen neuen Vorschlag erstellen.",
    );
  if (plan.sections.some(section => section.items?.length && !assistantSectionSupportsItems(section.type)))
    throw new Error(
      "Ein Abschnitt unterstützt diese Listeneinträge nicht. Bitte einen passenden Abschnitt verwenden oder die Liste entfernen.",
    );
  /** Sections whose design shows a picture. */
  const slots = new Set<string>();
  const page: PageContent = {
    id: crypto.randomUUID(),
    title: plan.title,
    slug: plan.slug,
    locale: "de",
    seo: {
      title: `${plan.title} | ${content.config.name}`.slice(0, 500),
      description: plan.description,
      noindex: false,
    },
    sections: plan.sections.map(item => {
      const section = createSection(item.type as SectionType);
      if (section.content.image) slots.add(section.id);
      // Library artwork, example links and sample lists are not facts supplied by the owner.
      return {
        ...section,
        name: item.heading.slice(0, 180),
        content: {
          heading: item.heading,
          text: item.text,
          items: (item.items ?? []).map(entry => ({ id: crypto.randomUUID(), title: entry.title, text: entry.text })),
        },
      };
    }),
  };
  page.sections = withWebsitePictures(page.sections, slots, plan.title, content);
  const next = { ...content, pages: [...content.pages, page] };
  websiteSchema.parse(next);
  return { content: next, page };
}
