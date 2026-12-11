import test from "node:test";
import assert from "node:assert/strict";
import type { Metadata } from "next";
import source from "../src/data/content.json";
import { blogIndexPage, blogPostPage, resolvePage } from "../src/lib/blog";
import { pageMetadata } from "../src/lib/metadata";
import { mediaUsage } from "../src/lib/media-usage";
import { publicationChanges } from "../src/lib/publication-changes";
import { applyRouteTemplate } from "../src/lib/route-templates";
import { createSection } from "../src/lib/section-library";
import { shareImage } from "../src/lib/share-metadata";
import { defaultBlog } from "../src/lib/site-config";
import { hasBilingualHomepage, languageForSlug, languageUrls, publishedPagePath } from "../src/lib/site-languages";
import { websiteSchema } from "../src/lib/validation";
import type { BlogPost, PageContent, WebsiteContent } from "../src/lib/types";

const base = "https://www.example.org";

/** `pageMetadata` as it was before own share texts and the default preview image (reference for byte-identical output). */
function previousMetadata(
  page: PageContent,
  content: WebsiteContent,
  base: string,
  pages: readonly PageContent[] = content.pages,
): Metadata {
  const url = base + publishedPagePath(page.slug, hasBilingualHomepage(pages));
  const post = page.id.startsWith("post-") ? content.posts?.find(post => page.id === `post-${post.id}`) : undefined;
  const title = page.seo.title || `${page.title} | ${content.config.name}`;
  const description = page.seo.description;
  const image =
    page.seo.image ||
    page.sections.find(section => section.content.image)?.content.image?.src ||
    "/media/placeholder-landscape.svg";
  const locale = languageForSlug(page.slug) === "en" ? "en_GB" : "de_DE";
  const languages = languageUrls(page, pages, base, content.config.defaultWebsiteLanguage);
  const review = process.env.NEXT_PUBLIC_DESIGN_REVIEW !== "false";
  return {
    title,
    description,
    metadataBase: new URL(base),
    alternates: { canonical: url, languages },
    openGraph: {
      title,
      description,
      url,
      siteName: content.config.name,
      locale,
      alternateLocale: languages ? [locale === "en_GB" ? "de_DE" : "en_GB"] : undefined,
      images: [{ url: image, alt: page.title }],
      ...(post
        ? { type: "article" as const, publishedTime: post.date, modifiedTime: post.updatedAt, authors: [post.author] }
        : { type: "website" as const }),
    },
    twitter: { card: "summary_large_image", title, description, images: [image] },
    robots: page.seo.noindex || review ? { index: false, follow: !review } : undefined,
  };
}

function site() {
  const content = websiteSchema.parse(structuredClone(source)) as WebsiteContent;
  content.config.blog = { ...defaultBlog, enabled: true };
  const body = {
    ...createSection("gallery"),
    content: {
      heading: "Bilder",
      text: "",
      image: { src: "/media/body.jpg", alt: "Werkstatt", position: "50% 50%" as const },
    },
  };
  const post: BlogPost = {
    id: "news",
    slug: "neuigkeit",
    title: "Neuigkeit",
    excerpt: "Kurz erklärt.",
    author: content.config.name,
    date: "2026-11-02",
    updatedAt: "2026-11-02T10:00:00.000Z",
    status: "published",
    cover: { src: "/media/cover.jpg", alt: "Titelbild", position: "50% 50%" },
    sections: [body],
    seo: { title: "", description: "" },
  };
  content.posts = [post, { ...structuredClone(post), id: "plain", slug: "ohne-bild", cover: undefined }];
  return content;
}

/** Every route the metadata is built for, also without the pages' own preview images. */
function routes(content: WebsiteContent) {
  const pages = content.pages.flatMap(page => [page, { ...page, seo: { ...page.seo, image: undefined } }]);
  const posts = (content.posts ?? []).flatMap(post => [
    blogPostPage(post, content),
    blogPostPage({ ...post, seo: { ...post.seo, image: "/media/own.jpg" } }, content),
  ]);
  return [...pages, blogIndexPage(content), ...posts];
}

test("without own share texts and default preview image the head metadata stays byte-identical", () => {
  const content = site();
  const all = routes(content);
  assert.ok(all.length > 20);
  for (const page of all) {
    assert.equal(
      JSON.stringify(pageMetadata(page, content, base)),
      JSON.stringify(previousMetadata(page, content, base)),
      page.slug,
    );
  }
  // An empty share object (own mode with empty fields) uses the search texts: the output is the same.
  const page = { ...content.pages[1], seo: { ...content.pages[1].seo, share: {} } };
  assert.equal(
    JSON.stringify(pageMetadata(page, content, base)),
    JSON.stringify(previousMetadata(page, content, base)),
  );
});

test("own share texts change only og:/twitter: title and description; an empty field keeps the search text", () => {
  const content = site();
  const page = content.pages.find(candidate => candidate.seo.description)!;
  const before = pageMetadata(page, content, base);
  const own = pageMetadata(
    {
      ...page,
      seo: {
        ...page.seo,
        share: { title: "Gemeinsam ans Ziel", description: "Was wir in drei Monaten erreicht haben." },
      },
    },
    content,
    base,
  );
  assert.equal(own.title, before.title);
  assert.equal(own.description, before.description);
  assert.equal(own.openGraph?.title, "Gemeinsam ans Ziel");
  assert.equal(own.openGraph?.description, "Was wir in drei Monaten erreicht haben.");
  assert.equal(own.twitter?.title, "Gemeinsam ans Ziel");
  assert.equal(own.twitter?.description, "Was wir in drei Monaten erreicht haben.");
  const strip = (value: Metadata) =>
    JSON.parse(
      JSON.stringify({
        ...value,
        openGraph: { ...value.openGraph, title: 0, description: 0 },
        twitter: { ...value.twitter, title: 0, description: 0 },
      }),
    );
  assert.deepEqual(strip(own), strip(before), "canonical, robots, image and the rest stay the same");
  const titleOnly = pageMetadata(
    { ...page, seo: { ...page.seo, share: { title: "Nur ein Titel", description: "" } } },
    content,
    base,
  );
  assert.equal(titleOnly.openGraph?.title, "Nur ein Titel");
  assert.equal(titleOnly.openGraph?.description, before.openGraph?.description);
  assert.equal(titleOnly.twitter?.description, before.twitter?.description);
  // Posts take their own share texts along to the public route.
  content.posts![0].seo.share = { description: "Beitrag zum Teilen" };
  const post = pageMetadata(resolvePage(content, "blog/neuigkeit")!, content, base);
  assert.equal(post.openGraph?.description, "Beitrag zum Teilen");
  assert.equal(post.description, "Kurz erklärt.");
  assert.equal(post.openGraph?.title, post.title);
});

test("the preview image follows: own image > post cover > default preview image > automatic choice", () => {
  const content = site();
  const sectionImage = { src: "/media/hero.jpg", alt: "Hero", position: "50% 50%" as const };
  const page: PageContent = {
    ...content.pages[1],
    seo: { ...content.pages[1].seo, image: undefined },
    sections: [{ ...createSection("hero"), content: { heading: "Start", image: sectionImage } }],
  };
  const image = (value: Metadata) => (value.openGraph?.images as { url: string }[])[0].url;
  assert.equal(image(pageMetadata(page, content, base)), "/media/hero.jpg", "without a default the first image stays");
  assert.equal(image(pageMetadata({ ...page, sections: [] }, content, base)), "/media/placeholder-landscape.svg");
  content.config.seo = { shareImage: "/media/standard.jpg" };
  const standard = pageMetadata(page, content, base);
  assert.equal(image(standard), "/media/standard.jpg");
  assert.deepEqual(standard.twitter?.images, ["/media/standard.jpg"]);
  assert.equal(
    image(pageMetadata({ ...page, seo: { ...page.seo, image: "/media/own.jpg" } }, content, base)),
    "/media/own.jpg",
  );
  // Posts: own image, else the cover as before, else the default preview image.
  assert.equal(image(pageMetadata(resolvePage(content, "blog/neuigkeit")!, content, base)), "/media/cover.jpg");
  assert.equal(image(pageMetadata(resolvePage(content, "blog/ohne-bild")!, content, base)), "/media/standard.jpg");
  content.posts![0].seo.image = "/media/own-post.jpg";
  assert.equal(image(pageMetadata(resolvePage(content, "blog/neuigkeit")!, content, base)), "/media/own-post.jpg");
  // No made-up dimensions for a freely chosen image.
  assert.deepEqual(Object.keys((standard.openGraph?.images as object[])[0]).sort(), ["alt", "url"]);
  // The admin preview names the source it shows.
  assert.equal(shareImage(page, content.config).source, "site");
  assert.equal(shareImage(page, {}).source, "automatic");
  assert.equal(shareImage(blogPostPage(content.posts![1], content), content.config, content.posts![1]).source, "site");
  assert.equal(
    shareImage(
      blogPostPage({ ...content.posts![0], seo: { title: "", description: "" } }, content),
      {},
      content.posts![0],
    ).source,
    "cover",
  );
});

test("validation trims share texts and refuses long values and unknown keys", () => {
  const content = site();
  const parse = (change: (draft: WebsiteContent) => void) => {
    const draft = structuredClone(content);
    change(draft);
    return websiteSchema.safeParse(draft);
  };
  const ok = parse(draft => {
    draft.pages[0].seo.share = { title: `  ${"T".repeat(140)}  `, description: " Kurz. " };
    draft.config.seo = { shareImage: "/media/standard.jpg" };
  });
  assert.ok(ok.success);
  assert.deepEqual(ok.data.pages[0].seo.share, { title: "T".repeat(140), description: "Kurz." });
  assert.equal(ok.data.config.seo?.shareImage, "/media/standard.jpg");
  assert.equal(
    parse(draft => {
      draft.pages[0].seo.share = { title: "T".repeat(141) };
    }).success,
    false,
  );
  assert.equal(
    parse(draft => {
      draft.pages[0].seo.share = { description: "D".repeat(401) };
    }).success,
    false,
  );
  assert.equal(
    parse(draft => {
      draft.pages[0].seo.share = { title: "A", image: "/x.jpg" } as never;
    }).success,
    false,
  );
  assert.equal(
    parse(draft => {
      draft.posts![0].seo.share = { description: "D".repeat(401) };
    }).success,
    false,
  );
  assert.equal(
    parse(draft => {
      draft.posts![0].seo.share = { titel: "A" } as never;
    }).success,
    false,
  );
  assert.equal(
    parse(draft => {
      draft.config.seo = { shareImage: "javascript:alert(1)" };
    }).success,
    false,
  );
  assert.equal(
    parse(draft => {
      draft.config.seo = { shareImage: "/a.jpg", alt: "x" } as never;
    }).success,
    false,
  );
  assert.equal(
    parse(draft => {
      draft.templates = {
        "blog-post": {
          seo: { title: "", description: "", share: { title: "T".repeat(141) } },
          sections: [createSection("richtext")],
        },
      };
    }).success,
    false,
  );
});

test("template share texts fill placeholders and leave empty fields to the page", () => {
  const page: PageContent = {
    id: "p",
    slug: "blog/a",
    title: "Ein Titel",
    locale: "de",
    seo: { title: "Suche", description: "Beschreibung", share: { description: "Eigene Beschreibung" } },
    sections: [],
  };
  const layout = {
    seo: { title: "", description: "", share: { title: "{{titel}} – lesenswert", description: "" } },
    sections: [],
  };
  const result = applyRouteTemplate(page, layout, section => [section]);
  assert.deepEqual(result.seo.share, { title: "Ein Titel – lesenswert", description: "Eigene Beschreibung" });
  assert.deepEqual(
    applyRouteTemplate(page, { seo: { title: "", description: "" }, sections: [] }, section => [section]).seo.share,
    page.seo.share,
  );
  assert.equal(
    "share" in
      applyRouteTemplate(
        { ...page, seo: { title: "S", description: "D" } },
        { seo: { title: "", description: "" }, sections: [] },
        section => [section],
      ).seo,
    false,
  );
});

test("the publication review and the media usage know share texts and the default preview image", () => {
  const published = site();
  const draft = structuredClone(published);
  draft.pages[1].seo.share = { title: "Geteilt" };
  draft.config.seo = { shareImage: "/media/standard.jpg" };
  const changes = publicationChanges(published, draft);
  assert.ok(
    changes
      .find(change => change.id === draft.pages[1].id)
      ?.fields.some(field => field.name === "Texte beim Teilen geändert"),
  );
  assert.deepEqual(changes.find(change => change.id === "config")?.fields, [
    { name: "Standard-Vorschaubild geändert" },
  ]);
  draft.posts![0].seo.share = { description: "Neu" };
  assert.ok(
    publicationChanges(published, draft)
      .find(change => change.id === "post:news")
      ?.fields.some(field => field.name === "Texte beim Teilen geändert"),
  );
  assert.deepEqual(mediaUsage("/media/standard.jpg", draft), ["Website-Einstellungen · Standard-Vorschaubild"]);
  assert.deepEqual(mediaUsage("/media/standard.jpg", published, draft), [
    "Website-Einstellungen · Standard-Vorschaubild (veröffentlicht)",
  ]);
  // Switching the own texts off again leaves nothing to publish.
  delete draft.pages[1].seo.share;
  delete draft.config.seo;
  delete draft.posts![0].seo.share;
  assert.deepEqual(publicationChanges(published, draft), []);
});
