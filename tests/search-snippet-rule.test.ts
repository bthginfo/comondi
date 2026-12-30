import "./fixtures/server-only";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  SEARCH_SNIPPET_LIMITS,
  descriptionAdvice,
  descriptionSnippet,
  searchTitle,
  textWidth,
  titleAdvice,
  titleFits,
  titleSnippet,
} from "../src/lib/search-readiness.mjs";
import { searchHints } from "../src/lib/publish-hints";
import { pageMetadata } from "../src/lib/metadata";
import source from "../src/data/content.json";
import type { PageContent, WebsiteContent } from "../src/lib/types";

// The search-result rule of the starter (1.53) in co:mondi: titles measured by width (580 px in Arial 20 px),
// descriptions ideal at 120–155 characters. One rule for the website, the SEO fields with their Google preview, the
// page overview, the publication review, the help and the visual review.
const read = (file: string) => readFileSync(file, "utf8");

test("titles are measured by their width, descriptions by 120–155 characters", () => {
  assert.equal(SEARCH_SNIPPET_LIMITS.title.maxWidth, 580);
  assert.ok(textWidth("iiiiiiiiii") * 3 < textWidth("mmmmmmmmmm"));
  assert.ok(titleFits("Agile Unternehmensberatung München & Stuttgart | co:mondi"));
  assert.ok(!titleFits("Hybride Zusammenarbeit und Organisationsentwicklung in München und Stuttgart"));
  assert.deepEqual(["", "Kurz", "Kontakt | co:mondi", "x".repeat(90)].map(titleAdvice), [
    "empty",
    "short",
    "good",
    "long",
  ]);
  assert.deepEqual(
    [0, 40, 100, 140, 156].map(length => descriptionAdvice("x".repeat(length))),
    ["empty", "short", "ok", "ideal", "long"],
  );
  const cut = titleSnippet("Hybride Zusammenarbeit und Organisationsentwicklung in München und Stuttgart | co:mondi");
  assert.ok(cut.endsWith(" …") && textWidth(cut) <= 580, cut);
  assert.ok(descriptionSnippet("Wort ".repeat(40)).length <= 157);
});

test("the website name is added only while the title still appears in full; own titles stay as written", () => {
  assert.equal(searchTitle("", "Kontakt", "co:mondi"), "Kontakt | co:mondi");
  const long = "Hybride Zusammenarbeit und Organisationsentwicklung für Teams";
  assert.equal(searchTitle("", long, "co:mondi Unternehmensberatung"), long);
  const content = structuredClone(source) as unknown as WebsiteContent;
  const page = content.pages.find(candidate => candidate.slug === "kontakt") ?? content.pages[0];
  const own = {
    ...page,
    seo: { ...page.seo, title: "Agile Unternehmensberatung in München und Stuttgart für Teams | co:mondi" },
  };
  assert.equal(
    pageMetadata(own, content, "https://example.org").title,
    "Agile Unternehmensberatung in München und Stuttgart für Teams | co:mondi",
    "an SEO title of one's own stays as written, even where Google cuts it",
  );
  for (const candidate of content.pages.filter(entry => entry.seo.title))
    assert.equal(pageMetadata(candidate, content, "https://example.org").title, candidate.seo.title, candidate.slug);
  const none = { ...page, title: "Kontakt", seo: { ...page.seo, title: "" } };
  assert.equal(pageMetadata(none, content, "https://example.org").title, `Kontakt | ${content.config.name}`);
  const wide = { ...page, title: long, seo: { ...page.seo, title: "" } };
  assert.equal(
    pageMetadata(
      wide,
      { ...content, config: { ...content.config, name: "co:mondi Unternehmensberatung" } },
      "https://example.org",
    ).title,
    long,
  );
});

test("the publication review notes search texts of changed pages without blocking", () => {
  const page = (id: string, seo: Partial<PageContent["seo"]>) =>
    ({
      id,
      slug: id,
      title: id,
      locale: "de",
      sections: [],
      seo: {
        title: `Ein passender Titel für die Seite ${id} | co:mondi`,
        description: `${id}: ${"x".repeat(130)}`,
        noindex: false,
        ...seo,
      },
    }) as unknown as PageContent;
  const pages = [
    page("gut", {}),
    page("breit", { title: "W".repeat(40) }),
    page("lang", { description: "y".repeat(222) }),
    page("privat", { title: "", description: "", noindex: true }),
  ];
  const site = structuredClone(source) as unknown as WebsiteContent;
  const hints = searchHints({ ...site, pages, posts: [] }, { ...site, pages: [], posts: [] });
  assert.deepEqual(
    hints.map(hint => hint.pageId),
    ["breit", "lang"],
  );
  assert.match(hints[0].items[0].message, /zu breit/);
  assert.equal(hints[0].items[0].values?.width, Math.round(textWidth("W".repeat(40))));
  assert.match(hints[1].items[0].message, /Beschreibung zu lang/);
  assert.equal(hints[1].items[0].values?.length, 222);
  assert.match(read("src/components/admin/publication-review.tsx"), /searchHints\(draft, published\)/);
});

test("the SEO fields, the Google preview and the visual review follow the same rule", () => {
  const inspector = read("src/components/admin/section-inspector.tsx");
  assert.match(inspector, /titleHint\(/);
  assert.match(inspector, /titleSnippet\(/);
  assert.match(inspector, /descriptionSnippet\(/);
  assert.match(inspector, /const state = titleAdvice\(resultTitle\);/);
  assert.match(inspector, /switch \(descriptionAdvice\(description\)\)/);
  assert.match(read("scripts/visual-review.mjs"), /!titleFits\(v\.findings\.meta\.title\)/);
});
