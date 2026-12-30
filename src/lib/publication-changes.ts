import type { PageContent, PageSeo, Section, WebsiteContent } from "./types";
type FieldChange = { name: string; before?: string; after?: string };
type Change = { id: string; name: string; kind: "added" | "removed" | "changed"; fields: FieldChange[] };
type DisplayValue = string | boolean | number | null | undefined;
type RouteTemplate = Pick<PageContent, "seo" | "sections">;
type Snapshot = WebsiteContent & { templates?: Record<string, RouteTemplate | undefined> };

const templateNames: Record<string, string> = {
  "blog-index": "Blog · Alle Beiträge",
  "blog-post": "Blog · Beitragsdetail",
  "shop-product": "Shop · Produktdetail",
  "shop-category": "Shop · Kategorie",
  "shop-search": "Shop · Suchergebnisse",
};

/**
 * Deep equality for stored content, independent of key order: the database (`jsonb`) returns the keys of an object in
 * an order of its own, so the same content has another JSON text there. A missing key and `undefined` are the same.
 */
export function equal(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (!a || !b || typeof a !== "object" || typeof b !== "object") return false;
  if (Array.isArray(a) || Array.isArray(b))
    return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((value, i) => equal(value, b[i]));
  const first = a as Record<string, unknown>,
    second = b as Record<string, unknown>;
  return (
    Object.keys(first).every(key => equal(first[key], second[key])) &&
    Object.keys(second).every(key => second[key] === undefined || Object.hasOwn(first, key))
  );
}

/**
 * The content of the editor after an answer of the server: the answer itself where both are equal, so every later
 * comparison sees one order of keys; otherwise what was typed meanwhile stays as it is.
 */
export function adoptAnswer(ours: WebsiteContent | null, answer: WebsiteContent): WebsiteContent {
  return !ours || equal(ours, answer) ? structuredClone(answer) : ours;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  Boolean(value) && typeof value === "object" && !Array.isArray(value);
const byId = (value: unknown) =>
  Array.isArray(value) && value.every(item => isRecord(item) && typeof item.id === "string")
    ? new Map((value as Record<string, unknown>[]).map(item => [item.id as string, item]))
    : undefined;

/**
 * The answer of the server with everything on top that was written while it was on its way. Both sides started from
 * `sent`: what only one of them changed comes from there, field by field, and where both did, the written word stays.
 */
export function keepWritten<T>(sent: T, ours: T, answer: T): T {
  if (equal(ours, sent)) return structuredClone(answer);
  if (equal(answer, sent)) return ours;
  const before = byId(sent),
    here = byId(ours),
    there = byId(answer);
  if (before && here && there)
    return [
      ...[...there].filter(([id]) => !before.has(id) && !here.has(id)).map(([, item]) => item),
      // What the server took away stays away; what is new here stays here.
      ...[...here]
        .filter(([id]) => there.has(id) || !before.has(id))
        .map(([id, item]) => (there.has(id) ? keepWritten(before.get(id), item, there.get(id)) : item)),
    ] as T;
  if (!isRecord(sent) || !isRecord(ours) || !isRecord(answer)) return ours;
  const fields = [...new Set([...Object.keys(answer), ...Object.keys(ours)])].map(
    key => [key, keepWritten<unknown>(sent[key], ours[key], answer[key])] as const,
  );
  return Object.fromEntries(fields.filter(([, value]) => value !== undefined)) as T;
}

/** Whether publishing would change the website. Nobody sees an unfinished post there, so a new one is no change. */
export function somethingToPublish(draft: WebsiteContent, published: WebsiteContent): boolean {
  const seen = (content: WebsiteContent) => ({
    ...content,
    posts: (content.posts ?? []).filter(post => post.status === "published"),
  });
  return !equal(seen(draft), seen(published));
}

function scalar(name: string, before: DisplayValue, after: DisplayValue): FieldChange[] {
  return before === after
    ? []
    : [
        {
          name,
          before: typeof before === "string" || typeof before === "number" ? String(before) : undefined,
          after: typeof after === "string" || typeof after === "number" ? String(after) : undefined,
        },
      ];
}

function sectionFields(before: Section[], after: Section[]): FieldChange[] {
  const changes: FieldChange[] = [];
  const previous = new Map(before.map(section => [section.id, section]));
  const next = new Map(after.map(section => [section.id, section]));
  for (const id of new Set([...next.keys(), ...previous.keys()])) {
    const a = previous.get(id),
      b = next.get(id);
    const name = (b ?? a)?.name || (b ?? a)?.content.heading || id;
    if (!a || !b) {
      changes.push({
        name: a ? "Abschnitt entfernt" : "Abschnitt hinzugefügt",
        before: a ? name : undefined,
        after: b ? name : undefined,
      });
      continue;
    }
    if (equal(a, b)) continue;
    changes.push({ name: "Abschnitt geändert", after: name });
    changes.push(
      ...scalar("Überschrift", a.content.heading, b.content.heading),
      ...scalar("Text", a.content.text, b.content.text),
      ...scalar("Sprungmarke", a.anchor, b.anchor),
      ...scalar("Erster Link", a.content.primaryHref, b.content.primaryHref),
      ...scalar("Zweiter Link", a.content.secondaryHref, b.content.secondaryHref),
    );
    if (!equal(a.content.items, b.content.items)) changes.push({ name: "Einträge geändert" });
    if (
      !equal(a.content.image, b.content.image) ||
      !equal(
        a.content.items?.map(item => item.image),
        b.content.items?.map(item => item.image),
      ) ||
      !equal(a.content.videoUrl, b.content.videoUrl)
    )
      changes.push({ name: "Medien geändert" });
    if (!equal(a.design, b.design)) changes.push({ name: "Gestaltung geändert" });
    if (a.visible !== b.visible)
      changes.push({ name: b.visible ? "Abschnitt eingeblendet" : "Abschnitt ausgeblendet" });
  }
  const shared = (sections: Section[]) =>
    sections.filter(section => previous.has(section.id) && next.has(section.id)).map(section => section.id);
  if (!equal(shared(before), shared(after))) changes.push({ name: "Reihenfolge der Abschnitte geändert" });
  return changes;
}

/** Changes of the share texts and the own share picture (pages, posts and templates). */
function shareFields(before: Partial<PageSeo> | undefined, after: Partial<PageSeo> | undefined): FieldChange[] {
  return [
    ...(!equal(before?.share, after?.share) ? [{ name: "Texte beim Teilen geändert" }] : []),
    ...(!equal(before?.image, after?.image) ? [{ name: "Vorschaubild geändert" }] : []),
  ];
}

function pageFields(before: PageContent, after: PageContent, beforePath: string, afterPath: string) {
  return [
    ...scalar("Seitenadresse", beforePath, afterPath),
    ...scalar("Seitentitel", before.title, after.title),
    ...scalar("SEO-Titel", before.seo.title, after.seo.title),
    ...scalar("Meta-Beschreibung", before.seo.description, after.seo.description),
    ...scalar("Sprache", before.locale, after.locale),
    ...shareFields(before.seo, after.seo),
    ...(!equal(Boolean(before.seo.noindex), Boolean(after.seo.noindex)) ? [{ name: "Indexierung geändert" }] : []),
    ...sectionFields(before.sections, after.sections),
  ];
}

export function publicationChanges(
  published: Snapshot,
  draft: Snapshot,
  pathFor: (page: PageContent, snapshot: WebsiteContent) => string = page => "/" + page.slug,
): Change[] {
  const changes: Change[] = [];
  const before = new Map(published.pages.map(page => [page.id, page]));
  const after = new Map(draft.pages.map(page => [page.id, page]));
  for (const id of new Set([...after.keys(), ...before.keys()])) {
    const a = before.get(id),
      b = after.get(id),
      name = (b ?? a)?.title || id;
    const oldPath = a && pathFor(a, published);
    const newPath = b && pathFor(b, draft);
    if (a && b) {
      if (!equal(a, b) || oldPath !== newPath)
        changes.push({
          id,
          name,
          kind: "changed",
          fields: pageFields(a, b, oldPath!, newPath!),
        });
    } else {
      changes.push({ id, name, kind: b ? "added" : "removed", fields: scalar("Seitenadresse", oldPath, newPath) });
    }
  }
  for (const key of new Set([...Object.keys(draft.templates ?? {}), ...Object.keys(published.templates ?? {})])) {
    const a = published.templates?.[key],
      b = draft.templates?.[key];
    if (equal(a, b)) continue;
    changes.push({
      id: "template:" + key,
      name: templateNames[key] ?? key,
      kind: "changed",
      fields: [
        ...scalar("SEO-Titel", a?.seo?.title, b?.seo?.title),
        ...scalar("Meta-Beschreibung", a?.seo?.description, b?.seo?.description),
        ...shareFields(a?.seo, b?.seo),
        ...sectionFields(a?.sections ?? [], b?.sections ?? []),
      ],
    });
  }
  const allConfig = new Set([
    ...Object.keys(published.config),
    ...Object.keys(draft.config),
  ] as (keyof WebsiteContent["config"])[]);
  const changed = [...allConfig].filter(key => !equal(published.config[key], draft.config[key]));
  if (changed.length) {
    const labels: Record<string, string> = {
      navigation: "Navigation",
      footer: "Fußzeile",
      footerText: "Fußzeile",
      theme: "Gestaltung",
      designVariant: "Gestaltung",
      modules: "Module",
      consent: "Einwilligung",
      analytics: "Analyse",
      blog: "Blog",
      locales: "Sprachfassungen",
      defaultAdminLanguage: "Sprache",
      defaultWebsiteLanguage: "Sprache",
      seo: "Standard-Vorschaubild geändert",
    };
    changes.push({
      id: "config",
      name: "Website-Einstellungen",
      kind: "changed",
      fields: [...new Set(changed.map(key => labels[key] ?? "Unternehmensdaten"))].map(name => ({ name })),
    });
  }
  const oldPosts = (published.posts ?? []).filter(post => post.status === "published");
  const nextPosts = (draft.posts ?? []).filter(post => post.status === "published");
  for (const id of new Set([...nextPosts.map(post => post.id), ...oldPosts.map(post => post.id)])) {
    const a = oldPosts.find(post => post.id === id),
      b = nextPosts.find(post => post.id === id);
    if (equal(a, b)) continue;
    changes.push({
      id: "post:" + id,
      name: (b ?? a)!.title,
      kind: !a ? "added" : !b ? "removed" : "changed",
      fields: [
        ...scalar("Seitentitel", a?.title, b?.title),
        ...scalar("Seitenadresse", a?.slug, b?.slug),
        ...(a && b ? shareFields(a.seo, b.seo) : []),
        ...sectionFields(a?.sections ?? [], b?.sections ?? []),
      ],
    });
  }
  return changes;
}
