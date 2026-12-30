import test from "node:test";
import assert from "node:assert/strict";
// Starter features are tested against the frozen neutral starter content, so the cases also hold in a website with its own.
import content from "./fixtures/starter-content.json";
import { websiteSchema } from "../src/lib/validation";
import { keepWritten, publicationChanges } from "../src/lib/publication-changes";
import { createSection } from "../src/lib/section-library";

test("review resolves a renamed page and reordered sections by identity", () => {
  const published = websiteSchema.parse(content);
  const draft = structuredClone(published);
  const page = draft.pages.find(page => page.slug === "leistungen")!;
  const first = page.sections[0];
  const title = first.content.heading;
  page.slug = "angebot";
  first.content.heading = "Ein neuer Titel";
  page.sections.reverse();
  page.sections.push(createSection("statement"));
  const changes = publicationChanges(published, draft);
  assert.equal(changes.length, 1);
  assert.equal(changes[0].id, page.id);
  assert.deepEqual(
    changes[0].fields.find(field => field.name === "Seitenadresse"),
    { name: "Seitenadresse", before: "/leistungen", after: "/angebot" },
  );
  assert.deepEqual(
    changes[0].fields.find(field => field.name === "Überschrift"),
    { name: "Überschrift", before: title, after: "Ein neuer Titel" },
  );
  assert.ok(changes[0].fields.some(field => field.name === "Abschnitt hinzugefügt"));
  assert.ok(changes[0].fields.some(field => field.name === "Reihenfolge der Abschnitte geändert"));
});

test("a private post and a different JSON key order create no public changes", () => {
  const published = websiteSchema.parse(content);
  const draft = structuredClone(published);
  draft.config = Object.fromEntries(Object.entries(draft.config).reverse()) as typeof draft.config;
  draft.posts = [
    {
      id: "private-post",
      title: "Privater Beitrag",
      slug: "privat",
      status: "draft",
      excerpt: "",
      author: "",
      date: "2026-11-13",
      updatedAt: "2026-11-13T12:00:00.000Z",
      sections: [],
      seo: { title: "", description: "" },
    },
  ];
  assert.deepEqual(publicationChanges(published, draft), []);
});

test("what is written while the server publishes a post stays on top of its answer", () => {
  const sent = websiteSchema.parse(content);
  const post = (id: string) => ({
    ...{ id, title: id, slug: id, status: "draft" as const, excerpt: "", author: "", date: "2026-11-13" },
    ...{ updatedAt: "2026-11-13T12:00:00.000Z", sections: [], seo: { title: "", description: "" } },
  });
  sent.posts = [post("eins"), post("zwei"), post("drei")];
  // The server publishes the first post and has removed the third one.
  const answer = structuredClone(sent);
  answer.posts = [{ ...answer.posts![0], status: "published" }, answer.posts![1]];
  assert.deepEqual(keepWritten(sent, structuredClone(sent), answer), answer);
  // Meanwhile a picture arrives in that post, a new post is started and somebody writes on a page.
  const ours = structuredClone(sent);
  ours.posts![0].cover = { src: "/media/neu.webp", alt: "Neues Bild", position: "50% 50%" };
  ours.posts!.unshift(post("neu"));
  ours.pages[0].title = "Weitergeschrieben";
  const next = keepWritten(sent, ours, answer);
  assert.deepEqual(
    next.posts!.map(entry => [entry.id, entry.status]),
    [
      ["neu", "draft"],
      ["eins", "published"],
      ["zwei", "draft"],
    ],
  );
  assert.equal(next.posts![1].cover?.src, "/media/neu.webp");
  assert.equal(next.pages[0].title, "Weitergeschrieben");
  assert.deepEqual(next.config, sent.config);
});
