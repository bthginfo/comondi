import type { AdminMessage } from "./admin-i18n/locale";
import { designChanges } from "./design-changes";
import { equal } from "./publication-changes";
import { TEMPLATE_LABELS, type RouteTemplateKey } from "./route-template-keys";
import type { ContentItem, ImageValue, PageContent, PageSeo, Section, SiteConfig, WebsiteContent } from "./types";

/**
 * What differs between two states of the website, one everyday sentence per change. The page overview counts them, the
 * editor names the next save and every step of its history with them, and the publication review lists them.
 * `t(message, values)` translates a sentence; `before` and `after` hold short texts for a comparison.
 */
export type ContentChangeKind = "text" | "image" | "link" | "look" | "structure" | "page" | "search" | "site" | "post";
export interface ContentChange extends AdminMessage {
  kind: ContentChangeKind;
  pageId?: string;
  /** Layouts of posts and shop pages. */
  template?: RouteTemplateKey;
  postId?: string;
  sectionId?: string;
  itemId?: string;
  /** A section that is gone: only the version before still shows it. */
  removedId?: string;
  /** Where a change of the whole website is to be seen on every page. */
  part?: "header" | "footer";
  /** Where the workspace keeps what belongs to the whole website: the design view or a page of the settings. */
  area?: "design" | "general" | "contact" | "navigation" | "modules";
  before?: string;
  after?: string;
}

const clean = (value: string | undefined) => (value ?? "").replace(/\s+/gu, " ").trim();
export function excerpt(value: string | undefined, length = 48) {
  const text = clean(value);
  if (text.length <= length) return text;
  const cut = text.slice(0, length);
  return cut.slice(0, Math.max(cut.lastIndexOf(" "), length - 14)).trimEnd() + "…";
}
/** The name of a section as people see it: the name in the outline, which starts out as its heading. */
export const sectionLabel = (section: Section) => excerpt(section.name || section.content.heading || section.type, 44);

type Where = Pick<ContentChange, "pageId" | "postId" | "template">;

const colourKey = /colou?r|background|^theme$/iu;
const typeKey = /typeface|scale$|font|align/iu;
const motionKey = /animation|motion|scroll3d/iu;

function imageChange(before: ImageValue | undefined, after: ImageValue | undefined, name: string) {
  if (equal(before, after)) return undefined;
  const values = { p1: name };
  if (before?.src !== after?.src)
    return {
      kind: "image" as const,
      message: !after?.src
        ? "Bild in „{p1}“ entfernt"
        : before?.src
          ? "Bild in „{p1}“ ausgetauscht"
          : "Bild in „{p1}“ ergänzt",
      values,
    };
  if (before?.position !== after?.position)
    return { kind: "image" as const, message: "Bildausschnitt in „{p1}“ geändert", values };
  return { kind: "image" as const, message: "Bildbeschreibung in „{p1}“ geändert", values };
}

function itemChanges(
  before: ContentItem[] = [],
  after: ContentItem[] = [],
  name: string,
  where: Where & { sectionId: string },
) {
  const changes: ContentChange[] = [];
  const old = new Map(before.map(item => [item.id, item]));
  const now = new Map(after.map(item => [item.id, item]));
  for (const item of after)
    if (!old.has(item.id))
      changes.push({
        ...where,
        itemId: item.id,
        kind: "structure",
        message: item.title.trim() ? "„{p2}“ in „{p1}“ ergänzt" : "Neuer Eintrag in „{p1}“",
        values: { p1: name, p2: excerpt(item.title, 36) },
      });
  for (const item of before)
    if (!now.has(item.id))
      changes.push({
        ...where,
        kind: "structure",
        message: item.title.trim() ? "„{p2}“ aus „{p1}“ entfernt" : "Eintrag aus „{p1}“ entfernt",
        values: { p1: name, p2: excerpt(item.title, 36) },
      });
  for (const item of after) {
    const previous = old.get(item.id);
    if (!previous || equal(previous, item)) continue;
    const image = imageChange(previous.image, item.image, item.title.trim() ? excerpt(item.title, 36) : name);
    if (image) changes.push({ ...where, itemId: item.id, ...image });
    const { image: _before, appearance: lookBefore, ...restBefore } = previous;
    const { image: _after, appearance: lookAfter, ...restAfter } = item;
    if (!equal(restBefore, restAfter)) {
      const field = (["title", "text", "meta", "label", "href"] as const).find(
        key => clean(previous[key]) !== clean(item[key]),
      );
      changes.push({
        ...where,
        itemId: item.id,
        kind: field === "href" ? "link" : "text",
        message: "„{p2}“ in „{p1}“ geändert",
        values: { p1: name, p2: excerpt(item.title || previous.title, 36) || "…" },
        before: field ? excerpt(previous[field], 160) : undefined,
        after: field ? excerpt(item[field], 160) : undefined,
      });
    }
    if (!equal(lookBefore, lookAfter))
      changes.push({
        ...where,
        itemId: item.id,
        kind: "look",
        message: "Aussehen von „{p1}“ geändert",
        values: { p1: excerpt(item.title, 36) || name },
      });
  }
  const shared = (list: ContentItem[]) =>
    list.filter(item => old.has(item.id) && now.has(item.id)).map(item => item.id);
  if (!equal(shared(before), shared(after)))
    changes.push({ ...where, kind: "structure", message: "Einträge in „{p1}“ neu sortiert", values: { p1: name } });
  // More than a handful of entries at once is one step to a person: an imported list, a pasted table.
  return changes.length > 4
    ? [
        {
          ...where,
          kind: "text" as const,
          message: "{p2} Einträge in „{p1}“ geändert",
          values: { p1: name, p2: changes.length },
        },
      ]
    : changes;
}

const buttons = [
  ["primaryLabel", "primaryHref"],
  ["secondaryLabel", "secondaryHref"],
] as const;
const texts = ["subheading", "text", "quote", "attribution", "caption", "detailsLabel"] as const;

/** All differences of one section, most visible first. */
export function sectionChanges(before: Section, after: Section, at: Where = {}): ContentChange[] {
  if (equal(before, after)) return [];
  const where = { ...at, sectionId: after.id };
  const name = sectionLabel(after);
  const values = { p1: name };
  const a = before.content,
    b = after.content;
  const changes: ContentChange[] = [];
  if (before.visible !== after.visible)
    changes.push({
      ...where,
      kind: "structure",
      message: after.visible ? "„{p1}“ eingeblendet" : "„{p1}“ ausgeblendet",
      values,
    });
  if (clean(a.heading) !== clean(b.heading))
    changes.push({
      ...where,
      kind: "text",
      message: b.heading.trim() ? "Überschrift geändert: „{p1}“" : "Überschrift in „{p1}“ entfernt",
      values: { p1: b.heading.trim() ? excerpt(b.heading) : name },
      before: clean(a.heading),
      after: clean(b.heading),
    });
  const text = texts.find(key => clean(a[key]) !== clean(b[key]));
  if (text)
    changes.push({
      ...where,
      kind: "text",
      message: "Text in „{p1}“ geändert",
      values,
      before: excerpt(a[text], 240),
      after: excerpt(b[text], 240),
    });
  for (const [label, href] of buttons)
    if (clean(a[label]) !== clean(b[label]) || clean(a[href]) !== clean(b[href]))
      changes.push({
        ...where,
        kind: "link",
        message: b[label]?.trim() ? "Schaltfläche „{p2}“ geändert" : "Schaltfläche aus „{p1}“ entfernt",
        values: { p1: name, p2: excerpt(b[label], 32) },
        before: clean(clean(a[label]) !== clean(b[label]) ? a[label] : a[href]),
        after: clean(clean(a[label]) !== clean(b[label]) ? b[label] : b[href]),
      });
  const image = imageChange(a.image, b.image, name);
  if (image) changes.push({ ...where, ...image });
  if (!equal(a.images, b.images))
    changes.push({ ...where, kind: "image", message: "Bilder in „{p1}“ geändert", values });
  if (clean(a.videoUrl) !== clean(b.videoUrl) || clean(a.motionModel) !== clean(b.motionModel))
    changes.push({ ...where, kind: "image", message: "Video in „{p1}“ geändert", values });
  if (!equal(a.items, b.items)) changes.push(...itemChanges(a.items, b.items, name, where));
  if (!equal(before.design, after.design)) {
    const x = before.design as unknown as Record<string, unknown>,
      y = after.design as unknown as Record<string, unknown>;
    const keys = [...new Set([...Object.keys(x), ...Object.keys(y)])].filter(key => !equal(x[key], y[key]));
    const only = (pattern: RegExp) => keys.every(key => pattern.test(key));
    changes.push({
      ...where,
      kind: "look",
      message: only(colourKey)
        ? "Farben in „{p1}“ geändert"
        : only(typeKey)
          ? "Schrift in „{p1}“ geändert"
          : only(motionKey)
            ? "Bewegung in „{p1}“ geändert"
            : keys.includes("spacing") && keys.length === 1
              ? "Abstand um „{p1}“ geändert"
              : "Aussehen von „{p1}“ geändert",
      values,
    });
  }
  if (clean(before.anchor) !== clean(after.anchor))
    changes.push({ ...where, kind: "link", message: "Sprungmarke von „{p1}“ geändert", values });
  // Forms, opening hours, feeds and other settings of a section.
  if (!changes.length)
    changes.push({
      ...where,
      kind: "structure",
      message:
        before.name !== after.name && equal(a, b) ? "Abschnitt heißt jetzt „{p1}“" : "Angaben in „{p1}“ geändert",
      values,
    });
  return changes;
}

function sectionListChanges(before: Section[], after: Section[], at: Where): ContentChange[] {
  const old = new Map(before.map(section => [section.id, section]));
  const now = new Map(after.map(section => [section.id, section]));
  const changes: ContentChange[] = [];
  for (const section of after) {
    const previous = old.get(section.id);
    if (previous) changes.push(...sectionChanges(previous, section, at));
    else
      changes.push({
        ...at,
        sectionId: section.id,
        kind: "structure",
        message: "„{p1}“ eingefügt",
        values: { p1: sectionLabel(section) },
      });
  }
  for (const section of before)
    if (!now.has(section.id))
      changes.push({
        ...at,
        removedId: section.id,
        kind: "structure",
        message: "„{p1}“ entfernt",
        values: { p1: sectionLabel(section) },
      });
  const from = before.filter(section => now.has(section.id)).map(section => section.id);
  const to = after.filter(section => old.has(section.id)).map(section => section.id);
  if (!equal(from, to)) {
    // One section taken out of both orders makes them equal: then that one was moved.
    const moved = to.find(id =>
      equal(
        from.filter(other => other !== id),
        to.filter(other => other !== id),
      ),
    );
    changes.push(
      moved
        ? {
            ...at,
            sectionId: moved,
            kind: "structure",
            message: "„{p1}“ verschoben",
            values: { p1: sectionLabel(now.get(moved)!) },
          }
        : { ...at, kind: "structure", message: "Abschnitte neu sortiert" },
    );
  }
  return changes;
}

function seoChanges(before: Partial<PageSeo> | undefined, after: Partial<PageSeo> | undefined, at: Where) {
  const changes: ContentChange[] = [];
  if (clean(before?.title) !== clean(after?.title))
    changes.push({
      ...at,
      kind: "search",
      message: "Titel für Google geändert",
      before: clean(before?.title),
      after: clean(after?.title),
    });
  if (clean(before?.description) !== clean(after?.description))
    changes.push({
      ...at,
      kind: "search",
      message: before?.description?.trim() ? "Text für Google geändert" : "Text für Google ergänzt",
      before: clean(before?.description),
      after: clean(after?.description),
    });
  if (Boolean(before?.noindex) !== Boolean(after?.noindex))
    changes.push({
      ...at,
      kind: "search",
      message: after?.noindex ? "Für Suchmaschinen ausgeblendet" : "Für Suchmaschinen freigegeben",
    });
  if (!equal(before?.share, after?.share) || !equal(before?.image, after?.image))
    changes.push({ ...at, kind: "search", message: "Vorschau beim Teilen geändert" });
  return changes;
}

/** Differences of one page. A page that exists on one side only is one change. */
export function pageChanges(before: PageContent | undefined, after: PageContent | undefined): ContentChange[] {
  if (!before || !after) {
    const page = after ?? before;
    return page
      ? [
          {
            pageId: page.id,
            kind: "page",
            message: after ? "Neue Seite „{p1}“" : "Seite „{p1}“ entfernt",
            values: { p1: excerpt(page.title) },
          },
        ]
      : [];
  }
  if (equal(before, after)) return [];
  const at = { pageId: after.id };
  const changes: ContentChange[] = [];
  if (clean(before.title) !== clean(after.title))
    changes.push({
      ...at,
      kind: "page",
      message: "Seite heißt jetzt „{p1}“",
      values: { p1: excerpt(after.title) },
      before: before.title,
      after: after.title,
    });
  if (before.slug !== after.slug)
    changes.push({
      ...at,
      kind: "page",
      message: "Adresse geändert: {p1}",
      values: { p1: "/" + after.slug },
      before: "/" + before.slug,
      after: "/" + after.slug,
    });
  changes.push(...seoChanges(before.seo, after.seo, at));
  changes.push(...sectionListChanges(before.sections, after.sections, at));
  // Language and the link to the other language version have no text of their own on the page.
  return changes.length ? changes : [{ ...at, kind: "page", message: "Seiteneinstellungen geändert" }];
}

const contact = ["legalName", "phone", "email", "fax", "address", "city", "postalCode"] as const;
/** Differences of everything that belongs to the whole website: look, menu, footer, contact details. */
export function siteChanges(before: SiteConfig, after: SiteConfig): ContentChange[] {
  if (equal(before, after)) return [];
  const changes: ContentChange[] = [];
  const add = (message: string, kind: ContentChangeKind = "site", extra?: Partial<ContentChange>) =>
    changes.push({ kind, message, ...extra });
  const look = designChanges(before, after);
  const looks: Record<string, string> = {
    colors: "Farben geändert",
    fonts: "Schrift geändert",
    scale: "Schriftgröße geändert",
    shape: "Ecken und Schaltflächen geändert",
    density: "Abstände geändert",
    images: "Bildstil geändert",
    logo: "Logo geändert",
    design: "Design gewechselt",
  };
  for (const change of look)
    add(looks[change.key] ?? "Gestaltung geändert", "look", {
      area: "design",
      part: change.key === "logo" ? "header" : undefined,
    });
  if (!look.length && !equal(before.theme, after.theme)) add("Gestaltung geändert", "look", { area: "design" });
  if (clean(before.name) !== clean(after.name))
    add("Name der Website geändert", "site", {
      area: "general",
      part: "header",
      before: before.name,
      after: after.name,
    });
  if (clean(before.tagline) !== clean(after.tagline))
    add("Kurzbeschreibung der Website geändert", "site", {
      area: "general",
      before: before.tagline,
      after: after.tagline,
    });
  const changedContact = contact.find(key => clean(before[key]) !== clean(after[key]));
  if (changedContact)
    add("Kontaktdaten geändert", "site", {
      area: "contact",
      part: "footer",
      before: clean(before[changedContact]),
      after: clean(after[changedContact]),
    });
  const menus = (config: SiteConfig) => [config.navigation, config.locales?.en?.navigation];
  if (!equal(menus(before), menus(after))) add("Menü geändert", "site", { area: "navigation", part: "header" });
  const footers = (config: SiteConfig) => [
    config.footer,
    config.footerText,
    config.locales?.en?.footer,
    config.locales?.en?.footerText,
  ];
  if (!equal(footers(before), footers(after)))
    add("Fußbereich geändert", "site", { area: "navigation", part: "footer" });
  const hours = (config: SiteConfig) => [config.openingHours, config.locales?.en?.openingHours];
  if (!equal(hours(before), hours(after))) add("Öffnungszeiten geändert", "site", { area: "contact" });
  if (!equal(before.modules, after.modules)) add("Funktionen geändert", "site", { area: "modules" });
  if (!equal(before.blog, after.blog)) add("Einstellungen des Blogs geändert");
  if (!equal(before.consent, after.consent) || !equal(before.locales?.en?.consent, after.locales?.en?.consent))
    add("Hinweis zu Cookies geändert");
  if (!equal(before.analytics, after.analytics)) add("Webanalyse geändert");
  if (!equal(before.seo, after.seo)) add("Vorschaubild beim Teilen geändert");
  if (!changes.length) add("Einstellungen der Website geändert");
  return changes;
}

/** Everything that differs between two states of the website: pages in their order, templates, posts, the whole site. */
export function contentChanges(before: WebsiteContent, after: WebsiteContent): ContentChange[] {
  if (before === after) return [];
  const changes: ContentChange[] = [];
  const old = new Map(before.pages.map(page => [page.id, page]));
  const now = new Set(after.pages.map(page => page.id));
  for (const page of after.pages) changes.push(...pageChanges(old.get(page.id), page));
  for (const page of before.pages) if (!now.has(page.id)) changes.push(...pageChanges(page, undefined));
  const order = (pages: PageContent[], other: { has(id: string): boolean }) =>
    pages.filter(page => other.has(page.id)).map(page => page.id);
  if (!equal(order(before.pages, now), order(after.pages, old)))
    changes.push({ kind: "structure", message: "Seiten neu sortiert" });
  for (const key of new Set([
    ...Object.keys(after.templates ?? {}),
    ...Object.keys(before.templates ?? {}),
  ]) as Set<RouteTemplateKey>) {
    const a = before.templates?.[key],
      b = after.templates?.[key];
    if (equal(a, b)) continue;
    const found = [
      ...seoChanges(a?.seo, b?.seo, { template: key }),
      ...sectionListChanges(a?.sections ?? [], b?.sections ?? [], { template: key }),
    ];
    changes.push(
      ...(found.length
        ? found
        : [
            {
              template: key,
              kind: "structure" as const,
              message: "Vorlage „{p1}“ geändert",
              values: { p1: TEMPLATE_LABELS[key] ?? key },
            },
          ]),
    );
  }
  const posts = new Map((before.posts ?? []).map(post => [post.id, post]));
  const live = new Set((after.posts ?? []).map(post => post.id));
  for (const post of after.posts ?? []) {
    const previous = posts.get(post.id);
    if (equal(previous, post)) continue;
    const online = post.status === "published",
      wasOnline = previous?.status === "published";
    changes.push({
      kind: "post",
      postId: post.id,
      message:
        online && !wasOnline
          ? "Beitrag „{p1}“ erscheint"
          : !online && wasOnline
            ? "Beitrag „{p1}“ geht offline"
            : previous
              ? "Beitrag „{p1}“ geändert"
              : "Neuer Beitrag „{p1}“",
      values: { p1: excerpt(post.title) || "…" },
    });
  }
  for (const post of before.posts ?? [])
    if (!live.has(post.id))
      changes.push({
        kind: "post",
        postId: post.id,
        message: "Beitrag „{p1}“ entfernt",
        values: { p1: excerpt(post.title) || "…" },
      });
  changes.push(...siteChanges(before.config, after.config));
  return changes;
}

/**
 * What the next publication puts online. Drafts of posts stay in the workspace, so they do not count; a website that
 * was never published counts as one change.
 */
export function publicationList(published: WebsiteContent, draft: WebsiteContent): ContentChange[] {
  const drafted = new Map((draft.posts ?? []).map(post => [post.id, post]));
  const online = (content: WebsiteContent): WebsiteContent => ({
    ...content,
    posts: content.posts?.filter(post => post.status === "published"),
  });
  return contentChanges(online(published), online(draft)).map(change =>
    // A post that was taken back is still there for those who write it.
    change.message === "Beitrag „{p1}“ entfernt" && change.postId && drafted.has(change.postId)
      ? { ...change, message: "Beitrag „{p1}“ geht offline" }
      : change,
  );
}
