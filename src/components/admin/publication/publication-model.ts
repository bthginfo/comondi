import type { AdminMessage } from "@/lib/admin-i18n/locale";
import { excerpt, publicationList, sectionLabel, type ContentChange } from "@/lib/content-changes";
import { publishIssueMessages } from "@/lib/publish-check";
import { TEMPLATE_LABELS, type RouteTemplateKey } from "@/lib/route-template-keys";
import { routeTemplatePreview } from "@/lib/route-template-preview";
import { templateEditorPages } from "@/lib/route-templates";
import type { PageContent, WebsiteContent } from "@/lib/types";
import { samplesInSection } from "../section-samples";

/** A page as it is drawn, together with the website it belongs to. */
export type ReviewPage = { content: WebsiteContent; page: PageContent };
/** One page before and after: what the publication puts online, and what visitors see until then. */
export type ReviewView = { id: string; pageId?: string; after?: ReviewPage; before?: ReviewPage };
export type ReviewEntry = AdminMessage & { key: string; view: string; change?: ContentChange };
export type ReviewGroup = {
  id: string;
  title: string;
  /** The title comes from the website and is not translated. */
  own: boolean;
  entries: ReviewEntry[];
};
export type Review = {
  groups: ReviewGroup[];
  views: Map<string, ReviewView>;
  count: number;
  /** The view of the start page. */
  home: string;
  /** The view that is shown first. */
  start: string;
};

const pageOf = (content: WebsiteContent, id: string): ReviewPage | undefined => {
  const page = content.pages.find(candidate => candidate.id === id);
  return page && { content, page };
};
/** Posts and the layouts of posts and shop pages are drawn the way visitors get them, with an example inside. */
const layoutOf = (content: WebsiteContent, key: RouteTemplateKey, example = ""): ReviewPage | undefined => {
  const layout = templateEditorPages(content).find(page => page.id === key);
  if (!layout) return undefined;
  const { page, site } = routeTemplatePreview(content, layout, example);
  return { content: { ...content, config: site }, page };
};
const postOf = (content: WebsiteContent, id: string): ReviewPage | undefined =>
  content.posts?.some(post => post.id === id && post.status === "published")
    ? layoutOf(content, "blog-post", id)
    : undefined;
const homeOf = (content: WebsiteContent) => content.pages.find(page => !page.slug) ?? content.pages[0];

/** The list of the review: one group per page in the order of the website, then posts, layouts and the whole site. */
export function publicationReview(published: WebsiteContent, draft: WebsiteContent, first: boolean): Review {
  const views = new Map<string, ReviewView>();
  const view = (id: string, make: () => Omit<ReviewView, "id">) => {
    if (!views.has(id)) views.set(id, { id, ...make() });
    return id;
  };
  const pageView = (id: string) =>
    view(id, () => {
      const after = pageOf(draft, id);
      return { pageId: after?.page.id, after, before: first ? undefined : pageOf(published, id) };
    });
  const home = pageView(homeOf(draft)?.id ?? "");
  if (first) {
    const pages = draft.pages.map(page => ({
      key: page.id,
      view: pageView(page.id),
      message: "{p1}",
      values: { p1: page.title },
    }));
    const groups = [{ id: "pages", title: "Seiten", own: false, entries: pages }];
    return { groups, views, count: pages.length, home, start: home };
  }
  const list = publicationList(published, draft);
  const groups = new Map<string, ReviewGroup>();
  const add = (id: string, title: string, own: boolean, entry: Omit<ReviewEntry, "key">) => {
    if (!groups.has(id)) groups.set(id, { id, title, own, entries: [] });
    const { entries } = groups.get(id)!;
    entries.push({ ...entry, key: `${id}-${entries.length}` });
  };
  for (const change of list) {
    const { message, values, pageId, postId, template } = change;
    if (pageId) {
      const { after, before } = views.get(pageView(pageId))!;
      const whole = change.kind === "page" && (!after || !before);
      add(pageId, (after ?? before)?.page.title ?? "", true, {
        message: whole ? (after ? "Neue Seite" : "Diese Seite geht offline") : message,
        values: whole ? undefined : values,
        view: pageId,
        change,
      });
    } else if (postId) {
      const id = view("post-" + postId, () => ({ after: postOf(draft, postId), before: postOf(published, postId) }));
      add("posts", "Beiträge", false, { message, values, view: id, change });
    } else if (template) {
      const id = view("template-" + template, () => ({
        after: layoutOf(draft, template),
        before: layoutOf(published, template),
      }));
      add("template-" + template, TEMPLATE_LABELS[template], false, { message, values, view: id, change });
    }
  }
  for (const change of list)
    if (!change.pageId && !change.postId && !change.template)
      add("site", "Ganze Website", false, { message: change.message, values: change.values, view: home, change });
  const sorted = [...groups.values()];
  return { groups: sorted, views, count: list.length, home, start: sorted[0]?.entries[0]?.view ?? home };
}

/* ---------- What is still missing ---------------------------------------------------------------------------------- */

export type ReviewArea = NonNullable<ContentChange["area"]>;
export type ReviewNote = AdminMessage & {
  key: string;
  pageId?: string;
  sectionId?: string;
  /** The place in the settings where it is put right. */
  settings?: ReviewArea;
};

/** What has to be put right before anything goes online, with the place where that happens. */
export function publicationBlocks(draft: WebsiteContent): ReviewNote[] {
  return publishIssueMessages(draft).map((issue, index) => {
    // By their ids: the German and the English page may have the same title, and two sections the same name.
    const page = draft.pages.find(entry => entry.id === issue.pageId);
    const section = page?.sections.find(entry => entry.id === issue.sectionId);
    const twin = page && draft.pages.some(entry => entry !== page && entry.title === page.title);
    const values = twin ? { ...issue.values, page: `${page.title} (/${page.slug})` } : issue.values;
    const settings: ReviewArea | undefined = page
      ? undefined
      : /Navigation|Fußbereich/u.test(issue.message)
        ? "navigation"
        : /Shop|Widerruf|Freigabe/u.test(issue.message)
          ? "modules"
          : undefined;
    return { ...issue, values, key: "block-" + index, pageId: page?.id, sectionId: section?.id, settings };
  });
}

const standIn =
  /^\s*(?:muster(?:studio|firma|mann|frau|straße|strasse|weg|stadt|verein|betrieb)|beispiel|sample\b|example\b)/iu;
const reserved = /[@.](?:example|beispiel|muster[\w-]*)\.\w+\s*$|\.(?:invalid|test|example)\s*$/iu;

/** Sample texts and invented details a visitor would see. Nothing here stops the publication. */
export function publicationPlaceholders(draft: WebsiteContent): ReviewNote[] {
  const notes: ReviewNote[] = [];
  const { config } = draft;
  const add = (key: string, message: string, value: string, settings: ReviewArea = "contact") =>
    notes.push({ key, message, values: { p1: excerpt(value) }, settings });
  if (standIn.test(config.name)) add("name", "Name: „{p1}“", config.name, "general");
  if (reserved.test(config.email)) add("email", "E-Mail-Adresse: „{p1}“", config.email);
  if (/^\D*(?:49)?[\s0()/-]{6,}$/u.test(config.phone)) add("phone", "Telefonnummer: „{p1}“", config.phone);
  if (standIn.test(config.address)) add("address", "Anschrift: „{p1}“", config.address);
  for (const page of draft.pages)
    for (const section of page.sections)
      if (section.visible && samplesInSection(section))
        notes.push({
          key: page.id + section.id,
          message: "Beispieltext in „{p1}“ auf „{p2}“",
          values: { p1: sectionLabel(section), p2: page.title },
          pageId: page.id,
          sectionId: section.id,
        });
  return notes;
}
