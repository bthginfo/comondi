import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import test from "node:test";
import { launchPoints, nextStep, startHeadline, startPages, startState } from "../src/components/admin/start/state";
import { countWord } from "../src/components/admin/area/words";
import seed from "../src/data/content.json";
import { adminFrameEnglish } from "../src/lib/admin-i18n/frame.en";
import { publicationList } from "../src/lib/content-changes";
import { somethingToPublish } from "../src/lib/publication-changes";
import type { MediaAsset, WebsiteContent } from "../src/lib/types";

const site = () => structuredClone(seed) as WebsiteContent;
const word = (count: number) => countWord(count, "de").toLocaleLowerCase("de");
const say = ({ message, values }: { message: string; values?: Record<string, string | number> }) =>
  message.replace(/\{(\w+)\}/g, (_, key: string) => String(values?.[key]));
const points = (draft: WebsiteContent, published = draft, siteUrl = "https://www.beispiel-werkstatt.de") =>
  launchPoints({ draft, published, siteUrl });

test("the headline says where the website stands, as one sentence", () => {
  const headline = (state: Parameters<typeof startHeadline>[0], changes = 0, open = 0) =>
    say(startHeadline(state, { changes, open }, word));
  assert.equal(headline("online"), "Alles ist online.");
  assert.equal(headline("waiting", 1), "Eine Änderung wartet.");
  assert.equal(headline("waiting", 3), "Drei Änderungen warten.");
  assert.equal(headline("waiting", 14), "14 Änderungen warten.");
  assert.equal(headline("waiting", 0), "Ihr Entwurf wartet.");
  assert.equal(headline("countdown", 0, 1), "Noch ein Punkt bis zum Start.");
  assert.equal(headline("countdown", 0, 8), "Noch acht Punkte bis zum Start.");
  assert.equal(headline("publishing"), "Geht online …");
  assert.equal(headline("published"), "Jetzt online.");
});

test("the start view never contradicts the button in the frame", () => {
  const at = (status: "online" | "waiting" | "saving" | "publishing" | "published", launched: boolean, open = 4) =>
    startState({ status, launched, everPublished: true, open });
  // Something waits: both say so, before and after the launch.
  assert.equal(at("waiting", false), "waiting");
  assert.equal(at("waiting", true), "waiting");
  assert.equal(at("saving", true), "waiting");
  assert.equal(at("publishing", false), "publishing");
  assert.equal(at("published", false), "published");
  // Nothing waits: before the launch the way there counts, afterwards the website is simply online.
  assert.equal(at("online", false), "countdown");
  assert.equal(at("online", false, 0), "online");
  assert.equal(at("online", true), "online");
  // Before the first publication everything is new.
  assert.equal(startState({ status: "waiting", launched: false, everPublished: false, open: 3 }), "countdown");
});

test("only what visitors would notice waits for publishing", () => {
  const published = site();
  const post = {
    id: "p",
    slug: "beispiel",
    title: "Beispiel",
    excerpt: "",
    author: "",
    date: "2026-12-24",
    updatedAt: "2026-12-24T10:00:00.000Z",
    sections: [],
    seo: published.pages[0].seo,
  };
  const withPost = (status: "draft" | "published"): WebsiteContent => ({ ...site(), posts: [{ ...post, status }] });
  const without: WebsiteContent = { ...site(), posts: [] };
  assert.equal(somethingToPublish(site(), published), false);
  assert.equal(somethingToPublish(withPost("draft"), without), false, "an unfinished post is nothing to publish");
  assert.equal(somethingToPublish(withPost("published"), without), true);
  assert.equal(somethingToPublish(withPost("draft"), withPost("published")), true, "taking a post offline is a change");
  const renamed = site();
  renamed.config.name = "Neuer Name";
  assert.equal(somethingToPublish(renamed, published), true);
});

test("every open point before the launch leads to its place", () => {
  const content = site();
  const list = points(content, content, "");
  assert.ok(list.some(point => point.state === "open"));
  for (const point of list.filter(point => point.state === "open")) {
    if (point.id === "review") assert.equal(point.target, undefined, "the draft mode is switched outside the CMS");
    else {
      assert.ok(point.target, point.id + " has no way to its place");
      assert.ok(point.action, point.id + " has no button");
    }
    if (point.target?.kind === "page") {
      const { pageId, sectionId } = point.target;
      const page = content.pages.find(candidate => candidate.id === pageId);
      assert.ok(page, point.id + " leads to a page that does not exist");
      if (sectionId) assert.ok(page.sections.some(section => section.id === sectionId));
    }
  }
  assert.equal(list.find(point => point.id === "domain")?.state, "open");
  assert.equal(points(content).find(point => point.id === "domain")?.state, "done");
});

test("a point that is right in the draft waits for the next publication", () => {
  const published = site();
  published.config.email = "";
  const draft = structuredClone(published);
  draft.config.email = "post@beispiel-werkstatt.de";
  assert.equal(points(published).find(point => point.id === "email")?.state, "open");
  assert.equal(points(draft, published).find(point => point.id === "email")?.state, "ready");
  assert.equal(points(draft).find(point => point.id === "email")?.state, "done");
});

test("one thing comes next, and never one that only somebody else can do while others are open", () => {
  const content = site();
  const list = points(content, content, "");
  const media: MediaAsset[] = [];
  const next = (options: Partial<Parameters<typeof nextStep>[0]>) =>
    nextStep({ points: list, tourComplete: true, smtpReady: true, media, published: content, ...options });
  assert.equal(next({ tourComplete: false })?.id, "tour");
  const first = next({})!;
  assert.equal(first.id, list.find(point => point.state === "open" && point.target)?.id);
  assert.ok(first.target);
  const onlyReview = list.map(point => ({ ...point, state: point.id === "review" ? point.state : ("done" as const) }));
  assert.equal(
    next({ points: onlyReview })?.id,
    onlyReview.some(point => point.state === "open") ? "review" : undefined,
  );
  const done = list.map(point => ({ ...point, state: "done" as const }));
  assert.equal(next({ points: done, smtpReady: false })?.id, "smtp");
  const image = { id: "a", url: "/media/a.webp", name: "a", alt: "", type: "image/webp", size: 1 } as MediaAsset;
  assert.equal(say(next({ points: done, media: [image] })!.step), "ein Bild beschreiben");
  assert.equal(say(next({ points: done, media: [image, { ...image, id: "b" }] })!.step), "2 Bilder beschreiben");
});

test("pages with waiting changes come first, then the ones opened last, never the home page", () => {
  const published = site();
  const content = structuredClone(published);
  const [home, ...others] = content.pages;
  assert.equal(home.slug, "");
  others[2].sections[0].content.heading = "Neue Überschrift";
  const waiting = publicationList(published, content);
  const recent = [
    { id: home.id, at: "2026-12-24T09:00:00Z" },
    { id: others[1].id, at: "2026-12-24T08:00:00Z" },
    { id: "gone", at: "2026-12-24T07:00:00Z" },
  ];
  const list = startPages({ content, home, waiting, recent, limit: 3 });
  assert.equal(list.length, 3);
  assert.deepEqual([list[0].page.id, list[0].changes], [others[2].id, waiting.length]);
  assert.deepEqual([list[1].page.id, list[1].at], [others[1].id, "2026-12-24T08:00:00Z"]);
  assert.ok(list.every(entry => entry.page.id !== home.id));
  assert.equal(new Set(list.map(entry => entry.page.id)).size, 3);
});

test("the start view offers no second way to publish and polls nothing", () => {
  const folder = new URL("../src/components/admin/start/", import.meta.url);
  const source = readdirSync(folder)
    .filter(file => file.endsWith(".tsx"))
    .map(file => readFileSync(new URL(file, folder), "utf8"))
    .join("\n");
  assert.doesNotMatch(source, /t\("(?:Prüfen und veröffentlichen|Veröffentlichen|Jetzt veröffentlichen)"\)/);
  assert.doesNotMatch(source, /setInterval\(/);
});

test("every sentence of the state module has an English text", () => {
  const source = readFileSync(new URL("../src/components/admin/start/state.ts", import.meta.url), "utf8");
  const texts = [...source.matchAll(/\b(?:label|step|action|message):\s*(?:\{ message: )?"([^"]+)"/g)].map(
    match => match[1],
  );
  assert.ok(texts.length > 40);
  const known = new Set([...Object.keys(adminFrameEnglish), ...shared]);
  assert.deepEqual(
    texts.filter(text => !known.has(text)),
    [],
  );
});
/** Texts the start view shares with other areas; their English stands in the dictionaries of those areas. */
const shared = [
  "E-Mail-Adresse",
  "Impressum",
  "Einrichten",
  "Medien öffnen",
  "Shop öffnen",
  "Rundgang starten",
  "Geht online …",
];
