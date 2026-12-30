import type { WebsiteContent } from "./types";

function contains(value: unknown, needle: string): boolean {
  if (typeof value === "string") return value.includes(needle);
  if (Array.isArray(value)) return value.some(entry => contains(entry, needle));
  if (value && typeof value === "object") return Object.values(value).some(entry => contains(entry, needle));
  return false;
}

/** One place a media file is used at. `detail` names the spot on it, for example the section. */
export interface MediaPlace {
  kind: "page" | "post" | "settings";
  /** Page or post; empty for the settings. */
  id: string;
  title: string;
  detail: string;
  /** The section it stands in, when it is one. */
  sectionId?: string;
  /** Used by the live website only; the draft no longer has it here. */
  publishedOnly?: boolean;
}

const placeLabel = ({ kind, title, detail }: MediaPlace) =>
  kind === "page"
    ? `${title} · ${detail}`
    : kind === "post"
      ? `Beitrag: ${title}`
      : [title, detail].filter(Boolean).join(" · ");

/**
 * The places where a media file is used, first those of the draft. The published version is read as well; a place that
 * exists only there is marked. The server keeps the final check (it also knows retained versions and Social drafts).
 */
export function mediaPlaces(url: string, draft: WebsiteContent, published?: WebsiteContent): MediaPlace[] {
  if (!url) return [];
  const places = new Map<string, MediaPlace>();
  const scan = (content: WebsiteContent, publishedOnly: boolean) => {
    const add = (place: MediaPlace) => {
      const label = placeLabel(place);
      if (!places.has(label)) places.set(label, publishedOnly ? { ...place, publishedOnly } : place);
    };
    for (const page of content.pages) {
      for (const section of page.sections)
        if (contains(section, url))
          add({
            kind: "page",
            id: page.id,
            title: page.title,
            detail: section.name || section.content.heading || section.type,
            sectionId: section.id,
          });
      if (contains(page.seo, url)) add({ kind: "page", id: page.id, title: page.title, detail: "Vorschaubild" });
    }
    for (const post of content.posts ?? [])
      if (contains(post, url)) add({ kind: "post", id: post.id, title: post.title, detail: "" });
    const { seo, ...config } = content.config;
    if (contains(seo, url))
      add({ kind: "settings", id: "", title: "Website-Einstellungen", detail: "Standard-Vorschaubild" });
    if (contains(config, url)) add({ kind: "settings", id: "", title: "Website-Einstellungen", detail: "" });
  };
  scan(draft, false);
  if (published) scan(published, true);
  return [...places.values()];
}

/** The same as readable lines, e.g. "Startseite · Bildbühne" or "Startseite · Bildbühne (veröffentlicht)". */
export function mediaUsage(url: string, draft: WebsiteContent, published?: WebsiteContent): string[] {
  return mediaPlaces(url, draft, published).map(
    place => placeLabel(place) + (place.publishedOnly ? " (veröffentlicht)" : ""),
  );
}

/** The addresses of all files that are used somewhere, for a whole library in one go. */
export function usedMedia(urls: readonly string[], ...contents: (WebsiteContent | undefined)[]): Set<string> {
  const text = contents
    .filter(Boolean)
    .map(content => JSON.stringify(content))
    .join("\n");
  return new Set(urls.filter(url => url && text.includes(url)));
}
