import { interpolateAdminMessage, type AdminMessage } from "./admin-i18n/locale";
import type { Section, WebsiteContent } from "./types";
import { TEMPLATE_CONTENT_ID, TEMPLATE_INTRO_ID, TEMPLATE_LABELS, type RouteTemplateKey } from "./route-template-keys";
import { PROPOSAL_PATH, PROPOSAL_PATH_EN } from "./proposals/model";
import { WITHDRAWAL_PATH, WITHDRAWAL_PATH_EN } from "./commerce/withdrawal";
import { scroll3dStops } from "./scroll-3d";

export function publicationIssueText({ message, values }: AdminMessage): string {
  return interpolateAdminMessage(message, values);
}

export function blogRouteIssueMessages(content: WebsiteContent): AdminMessage[] {
  const blog = content.config.blog;
  if (!blog?.enabled) return [];
  const addresses = new Set(content.pages.map(page => page.slug));
  const issues: AdminMessage[] = [];
  if (addresses.has(blog.slug)) issues.push({ message: "Die Adresse der Beitragsübersicht ist bereits vergeben." });
  for (const post of content.posts ?? []) {
    if (post.status !== "published") continue;
    const slug = blog.slug + "/" + post.slug;
    if (addresses.has(slug)) issues.push({ message: "Die Adresse /{slug} ist bereits vergeben.", values: { slug } });
    addresses.add(slug);
  }
  return issues;
}

export function blogRouteIssues(content: WebsiteContent): string[] {
  return blogRouteIssueMessages(content).map(publicationIssueText);
}

/** A problem inside a page, a post or a layout also names the place: titles and names can occur twice. */
export type PublishIssue = AdminMessage & { pageId?: string; sectionId?: string };

export function publishIssueMessages(content: WebsiteContent): PublishIssue[] {
  const issues: PublishIssue[] = blogRouteIssueMessages(content);
  const { config } = content;
  if (config.modules?.proposals?.enabled)
    for (const path of [PROPOSAL_PATH, PROPOSAL_PATH_EN])
      if (
        content.pages.some(page => "/" + page.slug === path) ||
        (config.blog?.enabled && "/" + config.blog.slug === path)
      )
        issues.push({
          message: "Bitte wählen Sie eine andere Seitenadresse. {0} wird für persönliche Freigabelinks verwendet.",
          values: { 0: path },
        });
  if (config.modules?.commerce?.consumerSales)
    for (const path of [WITHDRAWAL_PATH, WITHDRAWAL_PATH_EN])
      if (content.pages.some(page => "/" + page.slug === path))
        issues.push({
          message: "Bitte geben Sie der eigenen Seite eine andere Adresse. {0} gehört zur Widerrufsfunktion.",
          values: { 0: path },
        });
  if (config.modules?.commerce?.enabled && !config.modules.commerce.products.some(product => product.active)) {
    issues.push({ message: "Der aktivierte Shop braucht mindestens ein aktives Produkt." });
  }
  if (config.navigation.some(link => !link.label.trim() || !link.href.trim())) {
    issues.push({ message: "Bitte ergänzen Sie den Namen und das Linkziel aller Navigationspunkte." });
  }
  const footer = config.footer;
  if (footer) {
    const links = [...footer.legalLinks, ...footer.columns.flatMap(column => column.links)];
    if (links.some(link => !link.label.trim() || !link.href.trim())) {
      issues.push({ message: "Bitte ergänzen Sie die Bezeichnungen und Linkziele im Fußbereich." });
    }
    if (footer.columns.some(column => !column.title.trim())) {
      issues.push({ message: "Bitte ergänzen Sie die Überschriften Ihrer Linkspalten im Fußbereich." });
    }
    if (footer.ctaLabel.trim() && !footer.ctaHref.trim()) {
      issues.push({ message: "Bitte ergänzen Sie das Linkziel des Kontaktaufrufs im Fußbereich." });
    }
  }
  const listTypes = new Set([
    "services",
    "team",
    "faq",
    "steps",
    "stats",
    "cards",
    "list",
    "downloads",
    "timeline",
    "accordion",
    "comparison",
    "columns",
    "portrait-mosaic",
    "service-explorer",
    "focus-finder",
    "portrait-rail",
    "stacked-panels",
    "case-deck",
    "people-index",
  ]);
  const pages = [
    ...content.pages,
    ...(content.posts ?? []).filter(post => post.status === "published").map(post => ({ ...post, locale: "de" })),
  ];
  for (const [key, template] of Object.entries(content.templates ?? {})) {
    if (
      (key.startsWith("shop-") && !config.modules?.commerce?.enabled) ||
      (key.startsWith("blog-") && !config.blog?.enabled)
    )
      continue;
    pages.push({
      id: key,
      slug: "",
      locale: "de",
      title: TEMPLATE_LABELS[key as RouteTemplateKey],
      seo: template.seo,
      sections: template.sections.filter(
        section => section.id !== TEMPLATE_CONTENT_ID && section.id !== TEMPLATE_INTRO_ID,
      ),
    });
  }
  for (const page of pages) {
    const [opening, second] = page.sections.filter(section => section.visible && section.type !== "divider");
    for (const section of page.sections) {
      if (!section.visible || section.type === "divider") continue;
      if (section.type === "scroll-3d" && !config.modules?.scroll3d?.enabled) continue;
      const values = { page: page.title, section: section.name };
      const place = { pageId: page.id, sectionId: section.id };
      // A text section may start without its own heading (the first paragraph of a new post), but not without content.
      if (section.type === "richtext") {
        if (!section.content.heading.trim() && !section.content.text?.trim())
          issues.push({
            message: "„{page}“, Abschnitt „{section}“: Bitte ergänzen Sie Text oder blenden Sie den Abschnitt aus.",
            values,
            ...place,
          });
      } else if (
        !section.content.heading.trim() &&
        !["quote", "logos"].includes(section.type) &&
        // Pictures between the paragraphs of a post belong to the text around them.
        !(section.type === "gallery" && "excerpt" in page) &&
        // A list right below the opening of its page is named by the title of the page: "Arbeiten" needs no second one.
        !(section === second && opening.content.heading.trim() && NAMED_BY_PAGE.has(section.type))
      ) {
        issues.push({
          message: "„{page}“, Abschnitt „{section}“: Bitte ergänzen Sie eine Überschrift.",
          values,
          ...place,
        });
      }
      if (section.type === "announcement" && !section.content.text?.trim() && !section.content.subheading?.trim()) {
        issues.push({
          message: "„{page}“, Abschnitt „{section}“: Bitte ergänzen Sie den Zeitraum oder einen kurzen Hinweis.",
          values,
          ...place,
        });
      }
      if (section.type === "announcement" && section.content.primaryLabel?.trim() && !section.content.primaryHref) {
        issues.push({
          message: "„{page}“, Abschnitt „{section}“: Bitte ergänzen Sie das Linkziel der Schaltfläche.",
          values,
          ...place,
        });
      }
      if (section.type === "scroll-3d") {
        const chapters = section.content.items ?? [];
        if (!chapters.length) {
          issues.push({
            message: "„{page}“, Abschnitt „{section}“: Bitte ergänzen Sie mindestens ein 3D-Kapitel.",
            values,
            ...place,
          });
        }
        if (!scroll3dStops(chapters)) {
          issues.push({
            message: "„{page}“, Abschnitt „{section}“: Die Startpunkte der 3D-Kapitel müssen aufsteigend sein.",
            values,
            ...place,
          });
        }
        if (section.content.motionModel && (!section.content.image?.src || !section.content.image.alt.trim())) {
          issues.push({
            message:
              "„{page}“, Abschnitt „{section}“: Bitte wählen Sie ein Standbild mit Alternativtext für das 3D-Modell.",
            values,
            ...place,
          });
        }
      }
      const clubFeed =
        config.modules?.clubManagement?.enabled === true && section.type === "timeline" && section.content.clubFixtures;
      if (!clubFeed && listTypes.has(section.type) && !section.content.items?.length) {
        issues.push({
          message:
            "„{page}“, Abschnitt „{section}“: Bitte ergänzen Sie mindestens einen Eintrag oder blenden Sie den Abschnitt aus.",
          values,
          ...place,
        });
      }
      if (!clubFeed && section.content.items?.some(item => !item.title.trim())) {
        issues.push({
          message: "„{page}“, Abschnitt „{section}“: Ein Eintrag hat noch keine Überschrift.",
          values,
          ...place,
        });
      }
      if (section.type === "quote" && !section.content.quote?.trim()) {
        issues.push({
          message:
            "„{page}“, Abschnitt „{section}“: Bitte tragen Sie das Zitat ein oder blenden Sie den Abschnitt aus.",
          values,
          ...place,
        });
      }
      if (section.type === "video" && !section.content.videoUrl?.trim()) {
        issues.push({
          message:
            "„{page}“, Abschnitt „{section}“: Bitte hinterlegen Sie ein Video oder blenden Sie den Abschnitt aus.",
          values,
          ...place,
        });
      }
      if (["gallery", "editorial-gallery", "image-curtain"].includes(section.type) && !section.content.images?.length) {
        issues.push({
          message: "„{page}“, Abschnitt „{section}“: Bitte wählen Sie Bilder für die Galerie aus.",
          values,
          ...place,
        });
      }
    }
  }
  // Two pages of the same title are two places to go to, even if the sentence about them is the same.
  return [
    ...new Map(
      issues.map(issue => [[publicationIssueText(issue), issue.pageId, issue.sectionId].join("|"), issue]),
    ).values(),
  ];
}

/** Lists that may follow the opening of a page without a heading of their own. */
const NAMED_BY_PAGE = new Set<Section["type"]>([
  "project-index",
  "project-stage",
  "editorial-index",
  "gallery",
  "team",
]);
export function publishIssues(content: WebsiteContent): string[] {
  return [...new Set(publishIssueMessages(content).map(publicationIssueText))];
}
