import "./fixtures/server-only";
import test from "node:test";
import assert from "node:assert/strict";
import source from "../src/data/content.json";
import { pageMetadata } from "../src/lib/metadata";
import { resolvePage } from "../src/lib/blog";
import { createSection } from "../src/lib/section-library";
import { defaultBlog } from "../src/lib/site-config";
import { SEARCH_SNIPPET_LIMITS, titleFits } from "../src/lib/search-readiness.mjs";
import { websiteSchema } from "../src/lib/validation";
import type { BlogPost, CmsState, WebsiteContent } from "../src/lib/types";
import {
  SEARCH_TEXTS_LABEL,
  SEARCH_TEXT_CHANGES,
  runSearchTexts,
  shortenSearchTexts,
} from "../scripts/content/comondi-search-texts";

const base = "https://comondi.vercel.app";
const seed = () => websiteSchema.parse(structuredClone(source)) as WebsiteContent;
const page = (content: WebsiteContent, slug: string) => content.pages.find(entry => entry.slug === slug)!;
/** The content as it is online: the seed with the former, too long texts. */
function online() {
  const content = seed();
  for (const change of SEARCH_TEXT_CHANGES) page(content, change.route).seo[change.field] = change.from[0];
  return content;
}
const fits = (field: "title" | "description", text: string) =>
  field === "title"
    ? titleFits(text)
    : text.length >= SEARCH_SNIPPET_LIMITS.description.ideal && text.length <= SEARCH_SNIPPET_LIMITS.description.max;

test("the new search texts appear in full, the former ones did not", () => {
  assert.equal(SEARCH_TEXT_CHANGES.length, 4);
  for (const change of SEARCH_TEXT_CHANGES) {
    assert.ok(fits(change.field, change.to), `/${change.route} ${change.field}: ${change.to}`);
    for (const former of change.from)
      assert.ok(!fits(change.field, former), `/${change.route}: the former text was too long`);
    assert.equal(
      page(seed(), change.route).seo[change.field],
      change.to,
      `the seed carries the new text of /${change.route}`,
    );
  }
});

test("the run shortens exactly the four texts; shared links follow; a second run changes nothing", () => {
  const result = shortenSearchTexts(online(), base);
  assert.equal(result.changes.length, 4);
  assert.deepEqual(result.kept, []);
  assert.deepEqual(result.changedRoutes.sort(), SEARCH_TEXT_CHANGES.map(change => "/" + change.route).sort());
  assert.deepEqual(result.content.pages, seed().pages, "the result equals the seed");
  const contact = resolvePage(result.content, "kontakt")!;
  const head = pageMetadata(contact, result.content, base);
  assert.equal(head.description, contact.seo.description);
  assert.equal(
    head.openGraph?.description,
    contact.seo.description,
    "without own share texts the shared link uses the search text",
  );
  assert.equal(head.twitter?.description, contact.seo.description);
  const again = shortenSearchTexts(result.content, base);
  assert.deepEqual([again.changes, again.kept, again.changedRoutes], [[], [], []]);
});

test("texts written in the CMS and own share texts stay", () => {
  const content = online();
  page(content, "kontakt").seo.description = "Schreibt uns, wir melden uns persönlich bei euch.";
  const hybrid = page(content, "leistungen/hybride-zusammenarbeit");
  hybrid.seo.share = { title: "Hybride Zusammenarbeit mit co:mondi – eigener Titel zum Teilen" };
  const result = shortenSearchTexts(content, base);
  assert.equal(result.changes.length, 3);
  assert.equal(page(result.content, "kontakt").seo.description, "Schreibt uns, wir melden uns persönlich bei euch.");
  assert.match(result.kept.join("\n"), /\/kontakt Beschreibung .*bleibt/);
  assert.equal(
    page(result.content, "leistungen/hybride-zusammenarbeit").seo.share?.title,
    "Hybride Zusammenarbeit mit co:mondi – eigener Titel zum Teilen",
  );
  assert.match(result.changes.join("\n"), /eigener Teilen-Text bleibt/);
  assert.ok(!result.changedRoutes.includes("/kontakt"));
});

test("posts of the blog collection are changed there", () => {
  const content = online();
  const articles = content.pages.filter(entry => entry.slug.startsWith("aktuelles/"));
  // The blog takes the address /aktuelles; its posts live under it.
  content.pages = content.pages.filter(entry => entry.slug !== "aktuelles" && !entry.slug.startsWith("aktuelles/"));
  content.config.blog = { ...defaultBlog, enabled: true, slug: "aktuelles" };
  const text = { ...createSection("richtext"), content: { heading: "Beitrag", text: "Text." } };
  const post = (slug: string, title: string, seo: BlogPost["seo"], excerpt = "Kurz."): BlogPost => ({
    id: slug,
    slug,
    title,
    excerpt,
    author: "co:mondi",
    date: "2026-11-02",
    updatedAt: "2026-11-02T10:00:00.000Z",
    status: "published",
    sections: [text],
    seo,
  });
  const outdoor = articles.find(entry => entry.slug.endsWith("outdoor-agile-survivor"))!,
    closing = articles.find(entry => entry.slug.endsWith("abschluss-und-dann"))!;
  content.posts = [
    post("outdoor-agile-survivor", "Outdoor Agile Survivor", { ...outdoor.seo }),
    // Without its own description a post shows its short text in the results.
    post("abschluss-und-dann", "Abschluss – und dann?", { title: "", description: "" }, closing.seo.description),
  ];
  const result = shortenSearchTexts(websiteSchema.parse(content) as WebsiteContent, base);
  const [first, second] = result.content.posts!;
  assert.equal(
    first.seo.description,
    SEARCH_TEXT_CHANGES.find(change => change.route === "aktuelles/outdoor-agile-survivor")!.to,
  );
  assert.equal(
    second.seo.description,
    SEARCH_TEXT_CHANGES.find(change => change.route === "aktuelles/abschluss-und-dann")!.to,
  );
  assert.equal(second.excerpt, closing.seo.description, "the visible short text stays");
  assert.match(result.changes.join("\n"), /Beitrag „Outdoor Agile Survivor“ \(Blog-Sammlung\)/);
  assert.ok(
    result.changedRoutes.includes("/aktuelles/outdoor-agile-survivor") &&
      result.changedRoutes.includes("/aktuelles/abschluss-und-dann"),
  );
});

test("dry run by default, backup before saving, one history entry", async () => {
  let state: CmsState = {
    draft: online(),
    published: online(),
    revision: 7,
    updatedAt: "2026-11-30T10:00:00.000Z",
    publishedAt: "2026-11-30T10:00:00.000Z",
    revisions: [],
  };
  const saved: string[] = [];
  const store = {
    async getState() {
      return structuredClone(state);
    },
    async saveSnapshots(draft: WebsiteContent, published: WebsiteContent, revision: number, label: string) {
      if (revision !== state.revision) throw new Error("409");
      saved.push(label);
      state = { ...state, draft, published, revision: revision + 1 };
      return structuredClone(state);
    },
  };
  const lines: string[] = [];
  assert.equal((await runSearchTexts(store, { base, log: line => lines.push(line) })).saved, false);
  assert.match(lines.join("\n"), /Trockenlauf/);
  await assert.rejects(runSearchTexts(store, { base, apply: true }), /Sicherung/);
  const backups: number[] = [];
  const result = await runSearchTexts(store, {
    base,
    apply: true,
    backup: async current => {
      backups.push(current.revision);
      return "sicherung.json";
    },
  });
  assert.equal(result.saved, true);
  assert.deepEqual([backups, saved, state.revision], [[7], [SEARCH_TEXTS_LABEL], 8]);
  assert.deepEqual(state.published.pages, seed().pages);
  assert.deepEqual(state.draft.pages, seed().pages);
  assert.equal(
    (await runSearchTexts(store, { base, apply: true, backup: async () => "x" })).saved,
    false,
    "nothing left to do",
  );
});
