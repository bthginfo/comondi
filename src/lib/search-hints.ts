import type { AdminMessage } from "./admin-i18n/locale";
import type { PageContent, WebsiteContent } from "./types";
import { equal } from "./publication-changes";
import { defaultBlog } from "./site-config";
import { SEARCH_SNIPPET_LIMITS, searchSnippetCheck, searchTitle } from "./search-readiness.mjs";

/**
 * Notes on the search texts of the pages a publication adds or changes, for the publication review. They never block
 * the publication. The rule is the one of the SEO fields, the page overview and the visual review
 * (src/lib/search-readiness.mjs): titles in full up to about 580 px, descriptions ideal at 120–155 characters.
 */
export function searchHints(
  changed: readonly PageContent[],
  pages: readonly PageContent[],
): (AdminMessage & { pageId: string })[] {
  const { title, description } = SEARCH_SNIPPET_LIMITS;
  const hints: (AdminMessage & { pageId: string })[] = [];
  for (const page of changed) {
    const { issues } = searchSnippetCheck(page, pages);
    for (const issue of issues) {
      const values = {
        page: page.title.trim() || "/" + page.slug,
        length: issue.length ?? 0,
        width: issue.width ?? 0,
        max: title.maxWidth,
        ideal: description.ideal,
        limit: description.max,
        other: issue.other ?? "",
      };
      const message =
        issue.field === "title"
          ? {
              missing: "„{page}“: kein eigener SEO-Titel.",
              short: "„{page}“: SEO-Titel sehr kurz ({length} Zeichen).",
              long: "„{page}“: SEO-Titel zu lang ({length} Zeichen, etwa {width} von {max} Pixeln) – Google kürzt ihn.",
              duplicate: "„{page}“: derselbe SEO-Titel steht auch auf {other}.",
            }[issue.kind]
          : {
              missing: "„{page}“: keine Seitenbeschreibung.",
              short: "„{page}“: Beschreibung zu kurz ({length} Zeichen, ideal {ideal}–{limit}).",
              long: "„{page}“: Beschreibung zu lang ({length} Zeichen, ideal {ideal}–{limit}) – Google kürzt sie.",
              duplicate: "„{page}“: dieselbe Beschreibung steht auch auf {other}.",
            }[issue.kind];
      hints.push({ pageId: page.id, message, values });
    }
  }
  return hints;
}

/**
 * The published posts of a draft as their search results show them, for searchHints: the own SEO title or the post
 * title (with the website's name while it fits, as blogPostPage writes it) and the own description or the short text.
 * With `published`, only the posts this publication adds or changes. Empty while the posts are switched off.
 */
export function postSearchPages(draft: WebsiteContent, published?: WebsiteContent): PageContent[] {
  const blog = draft.config.blog ?? defaultBlog;
  if (!blog.enabled) return [];
  const before = new Map((published?.posts ?? []).map(post => [post.id, post]));
  return (draft.posts ?? [])
    .filter(post => post.status === "published" && (!published || !equal(before.get(post.id), post)))
    .map(post => ({
      id: post.id,
      slug: `${blog.slug}/${post.slug}`,
      title: post.title,
      locale: "de",
      sections: [],
      seo: {
        ...post.seo,
        title: searchTitle(post.seo.title, post.title, draft.config.name),
        description: post.seo.description || post.excerpt,
      },
    }));
}
