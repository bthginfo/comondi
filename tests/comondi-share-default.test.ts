import "./fixtures/server-only";
import test from "node:test";
import assert from "node:assert/strict";
import source from "../src/data/content.json";
import { resolvePage, publicPages } from "../src/lib/blog";
import { pageMetadata } from "../src/lib/metadata";
import { createSection } from "../src/lib/section-library";
import { defaultRouteTemplate } from "../src/lib/route-templates";
import { defaultBlog } from "../src/lib/site-config";
import { websiteSchema } from "../src/lib/validation";
import type { BlogPost, CmsState, WebsiteContent } from "../src/lib/types";
import {
  COMONDI_SHARE_IMAGE,
  SHARE_DEFAULT_LABEL,
  migrateSnapshot,
  routeMetadata,
  runShareDefaultMigration,
} from "../scripts/content/comondi-share-default-migration";

const base = "https://comondi.vercel.app";
const seed = () => websiteSchema.parse(structuredClone(source)) as WebsiteContent;

/** The seed plus a blog: a post with cover and the og image, one without cover, and a template with the og image. */
function withBlog() {
  const content = seed();
  content.config.blog = { ...defaultBlog, enabled: true };
  const text = { ...createSection("richtext"), content: { heading: "Ein Gedanke", text: "Text." } };
  const post: BlogPost = {
    id: "cover",
    slug: "mit-bild",
    title: "Mit Titelbild",
    excerpt: "Kurz.",
    author: "co:mondi",
    date: "2026-11-02",
    updatedAt: "2026-11-02T10:00:00.000Z",
    status: "published",
    cover: { src: "/media/cover.jpg", alt: "Titelbild", position: "50% 50%" },
    sections: [text],
    seo: { title: "", description: "", image: COMONDI_SHARE_IMAGE },
  };
  content.posts = [
    post,
    { ...structuredClone(post), id: "plain", slug: "ohne-bild", title: "Ohne Titelbild", cover: undefined },
  ];
  content.templates = {
    "blog-index": {
      ...defaultRouteTemplate("blog-index", content),
      seo: { title: "", description: "", image: COMONDI_SHARE_IMAGE },
    },
  };
  return websiteSchema.parse(content) as WebsiteContent;
}

function state(content: WebsiteContent, draft = content): CmsState {
  return {
    draft: structuredClone(draft),
    published: structuredClone(content),
    revision: 7,
    updatedAt: "2026-11-30T10:00:00.000Z",
    publishedAt: "2026-11-30T10:00:00.000Z",
    revisions: [],
  };
}

test("the seed: og.png becomes the default sharing image and the head metadata of every page stays byte-identical", () => {
  const content = seed();
  assert.ok(content.pages.length >= 15 && content.pages.every(page => page.seo.image === COMONDI_SHARE_IMAGE));
  const result = migrateSnapshot(content, base);
  assert.equal(result.content.config.seo?.shareImage, COMONDI_SHARE_IMAGE);
  assert.ok(
    result.content.pages.every(page => !("image" in page.seo)),
    "no page repeats the default",
  );
  assert.deepEqual(result.changedRoutes, []);
  assert.deepEqual(result.kept, []);
  for (const page of content.pages) {
    const after = result.content.pages.find(entry => entry.id === page.id)!;
    const before = JSON.stringify(pageMetadata(page, content, base));
    assert.equal(JSON.stringify(pageMetadata(after, result.content, base)), before, page.slug);
    const meta = pageMetadata(after, result.content, base);
    assert.deepEqual(
      meta.openGraph?.images,
      [{ url: COMONDI_SHARE_IMAGE, alt: page.title }],
      "same image and alt text, no dimensions",
    );
  }
  assert.deepEqual(routeMetadata(result.content, base), routeMetadata(content, base));
  // Nothing else changes: only config.seo and the repeated images.
  const strip = (value: WebsiteContent) => ({
    ...value,
    config: { ...value.config, seo: undefined },
    pages: value.pages.map(page => ({ ...page, seo: { ...page.seo, image: undefined } })),
  });
  assert.deepEqual(JSON.parse(JSON.stringify(strip(result.content))), JSON.parse(JSON.stringify(strip(content))));
});

test("posts and templates: a removal is kept only when no route changes; running it again changes nothing", () => {
  const content = withBlog();
  const result = migrateSnapshot(content, base);
  assert.deepEqual(result.changedRoutes, []);
  assert.equal(
    result.content.posts!.find(post => post.id === "cover")!.seo.image,
    COMONDI_SHARE_IMAGE,
    "without it the cover would be shown",
  );
  assert.equal(result.content.posts!.find(post => post.id === "plain")!.seo.image, undefined);
  assert.equal(result.content.templates!["blog-index"]!.seo.image, undefined);
  assert.deepEqual(result.kept, ["Beitrag „Mit Titelbild“"]);
  for (const page of publicPages(content)) {
    const before = pageMetadata(resolvePage(content, page.slug)!, content, base);
    assert.equal(
      JSON.stringify(pageMetadata(resolvePage(result.content, page.slug)!, result.content, base)),
      JSON.stringify(before),
      page.slug,
    );
  }
  const again = migrateSnapshot(result.content, base);
  assert.deepEqual(again.changes, []);
  assert.deepEqual(again.content, result.content);
});

test("a page without its own image would show the new default: the run reports it and refuses to save", async () => {
  const content = seed();
  delete content.pages[2].seo.image;
  const result = migrateSnapshot(content, base);
  assert.deepEqual(result.changedRoutes, ["/" + content.pages[2].slug]);
  let saved = false;
  await assert.rejects(
    runShareDefaultMigration(
      {
        getState: async () => state(content),
        saveSnapshots: async () => {
          saved = true;
          throw new Error("not expected");
        },
      },
      { apply: true, base, backup: async () => "backup.json" },
    ),
    /Abbruch: Die Kopfdaten würden sich ändern/,
  );
  assert.equal(saved, false);
});

test("dry run saves nothing; apply writes the backup first and saves draft and published version in one revision", async () => {
  const published = seed();
  const draft = structuredClone(published);
  draft.pages[1].title = "Ein ungespeicherter Titel im Entwurf";
  let current = state(published, draft);
  const calls: string[] = [];
  const store = {
    getState: async () => structuredClone(current),
    saveSnapshots: async (
      nextDraft: WebsiteContent,
      nextPublished: WebsiteContent,
      revision: number,
      label: string,
    ) => {
      calls.push(`save:${revision}:${label}`);
      current = {
        ...current,
        draft: nextDraft,
        published: nextPublished,
        revision: revision + 1,
        revisions: [{ id: "r", label, createdAt: "" }],
      };
      return current;
    },
  };
  const lines: string[] = [];
  const dry = await runShareDefaultMigration(store, { base, log: line => lines.push(line) });
  assert.equal(dry.saved, false);
  assert.equal(calls.length, 0);
  assert.match(lines.join("\n"), /Trockenlauf/);
  assert.match(lines.join("\n"), /byte-gleich/);
  await assert.rejects(runShareDefaultMigration(store, { apply: true, base }), /--backup/);
  const backups: CmsState[] = [];
  const applied = await runShareDefaultMigration(store, {
    apply: true,
    base,
    backup: async value => {
      calls.push("backup");
      backups.push(value);
      return "backup.json";
    },
  });
  assert.equal(applied.saved, true);
  assert.deepEqual(calls, ["backup", `save:7:${SHARE_DEFAULT_LABEL}`]);
  assert.deepEqual(backups[0].draft, draft, "the backup holds the draft as it was");
  assert.deepEqual(backups[0].published, published);
  assert.equal(
    current.draft.pages[1].title,
    "Ein ungespeicherter Titel im Entwurf",
    "other draft changes stay in the draft",
  );
  assert.equal(current.published.pages[1].title, published.pages[1].title, "the draft is not published");
  assert.equal(current.draft.config.seo?.shareImage, COMONDI_SHARE_IMAGE);
  assert.equal(current.published.config.seo?.shareImage, COMONDI_SHARE_IMAGE);
  const rerun = await runShareDefaultMigration(store, {
    apply: true,
    base,
    backup: async () => {
      calls.push("backup");
      return "x";
    },
  });
  assert.equal(rerun.saved, false);
  assert.equal(calls.length, 2, "idempotent: no second backup or save");
});
