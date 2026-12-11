import type { BlogPost, PageContent, ShareTexts, SiteConfig } from "./types";

/** Limits of the own texts for shared links: server validation and the input fields use the same numbers. */
export const SHARE_TITLE_MAX = 140;
export const SHARE_DESCRIPTION_MAX = 400;
/** The automatic preview image when a page shows no image and the website has no default preview image. */
export const AUTOMATIC_SHARE_IMAGE = "/media/placeholder-landscape.svg";

/**
 * Title and description for shared links (og:/twitter:). Without `share` they are exactly the search texts, so the
 * head output stays as it was; with `share` each filled field replaces its search text, an empty one keeps it.
 */
export function shareTexts(share: ShareTexts | undefined, search: { title: string; description: string }) {
  return { title: share?.title?.trim() || search.title, description: share?.description?.trim() || search.description };
}

export type ShareImageSource = "page" | "cover" | "site" | "automatic";

/**
 * The preview image for shared links: the page's own image > for posts the cover > the website's default preview
 * image > the automatic choice (the first image on the page, else the placeholder). Without a default preview image
 * the result is the image the website used before there was one.
 */
export function shareImage(
  page: Pick<PageContent, "seo" | "sections">,
  config: Pick<SiteConfig, "seo">,
  post?: Pick<BlogPost, "cover">,
): { src: string; source: ShareImageSource } {
  if (page.seo.image) return { src: page.seo.image, source: "page" };
  const cover = post?.cover?.src;
  const site = config.seo?.shareImage;
  if (site) return cover ? { src: cover, source: "cover" } : { src: site, source: "site" };
  const first = page.sections.find(section => section.content.image)?.content.image?.src;
  return { src: first || AUTOMATIC_SHARE_IMAGE, source: cover && first === cover ? "cover" : "automatic" };
}
