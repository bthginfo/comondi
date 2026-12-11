import type { Metadata } from "next";
import type { PageContent, WebsiteContent } from "./types";
import { hasBilingualHomepage, languageForSlug, languageUrls, publishedPagePath } from "./site-languages";
import { shareImage, shareTexts } from "./share-metadata";
import { searchTitle } from "./search-readiness.mjs";

export function pageMetadata(
  page: PageContent,
  content: WebsiteContent,
  base: string,
  pages: readonly PageContent[] = content.pages,
): Metadata {
  const url = base + publishedPagePath(page.slug, hasBilingualHomepage(pages));
  const post = page.id.startsWith("post-") ? content.posts?.find(post => page.id === `post-${post.id}`) : undefined;
  // The own SEO title exactly as written; otherwise the page name, with the website's name while the result still appears in
  // full in search results (about 580 px, src/lib/search-readiness.mjs), else without it.
  const title = page.seo.title || searchTitle("", page.title, content.config.name);
  const description = page.seo.description;
  // Shared links use the search texts unless the page has its own share texts; <title> and description stay as they are.
  const share = shareTexts(page.seo.share, { title, description });
  const image = shareImage(page, content.config, post).src;
  const locale = languageForSlug(page.slug) === "en" ? "en_GB" : "de_DE";
  const languages = languageUrls(page, pages, base, content.config.defaultWebsiteLanguage);
  const review = process.env.NEXT_PUBLIC_DESIGN_REVIEW !== "false";
  return {
    title,
    description,
    metadataBase: new URL(base),
    alternates: { canonical: url, languages },
    openGraph: {
      title: share.title,
      description: share.description,
      url,
      siteName: content.config.name,
      locale,
      alternateLocale: languages ? [locale === "en_GB" ? "de_DE" : "en_GB"] : undefined,
      images: [{ url: image, alt: page.title }],
      ...(post
        ? { type: "article" as const, publishedTime: post.date, modifiedTime: post.updatedAt, authors: [post.author] }
        : { type: "website" as const }),
    },
    twitter: { card: "summary_large_image", title: share.title, description: share.description, images: [image] },
    robots: page.seo.noindex || review ? { index: false, follow: !review } : undefined,
  };
}
