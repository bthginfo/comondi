import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire, registerHooks } from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import content from "./fixtures/starter-content.json";
import { firstStep, follow } from "../src/components/admin/editor/trail";
import { publicationBlocks } from "../src/components/admin/publication/publication-model";
import { sessionIn } from "../src/components/admin/use-canvas-text-draft";
import { isSuggestion, writtenText } from "../src/components/site/editing-fields";
import { linkedInSettings, updateDraftAddresses } from "../src/lib/draft-link-addresses";
import { publishIssues } from "../src/lib/publish-check";
import type { WebsiteContent } from "../src/lib/types";

// The dialog imports its stylesheet; Node only needs the class names of the module.
createRequire(import.meta.url).extensions[".css"] = module => {
  module.exports = new Proxy({}, { get: (_, name) => (name === "__esModule" ? false : String(name)) });
};

// The rule for the editorial team is a server module; "server-only" resolves to its empty stand-in as in Next.js.
const serverOnly = pathToFileURL(path.resolve("node_modules/server-only/empty.js")).href;
registerHooks({
  resolve: (specifier, context, next) =>
    specifier === "server-only" ? { url: serverOnly, shortCircuit: true } : next(specifier, context),
});

const source = (file: string) => readFileSync("src/components/" + file, "utf8");
const website = () => structuredClone(content) as unknown as WebsiteContent;
/** The same data the way a database (JSONB) or a schema hands it back: every object with its keys in another order. */
const reordered = <Value>(value: Value): Value =>
  JSON.parse(JSON.stringify(value), (_key, entry) =>
    entry && typeof entry === "object" && !Array.isArray(entry)
      ? Object.fromEntries(Object.entries(entry).reverse())
      : entry,
  );
const heading = (website: WebsiteContent, text: string): WebsiteContent => {
  const next = structuredClone(website);
  next.pages[0].sections[0].content.heading = text;
  return next;
};

test("the answer to saving is no step in the history of the editor, so a jump back lands where it should", () => {
  const opened = website();
  const first = heading(opened, "Erste Fassung");
  const second = heading(first, "Zweite Fassung");
  let trail = follow(firstStep(opened), first, false);
  trail = follow(trail, second, false);
  assert.equal(trail.steps.length, 3);
  const saved = reordered(second);
  assert.notEqual(JSON.stringify(saved), JSON.stringify(second));
  trail = follow(trail, saved, false);
  assert.equal(trail.steps.length, 3, "saving adds no line");
  assert.equal(trail.at, 2);
  assert.ok(trail.steps[2].change, "the step keeps its name");
  // The undo history of the workspace has two steps back as well.
  trail = follow(trail, first, true);
  assert.equal(trail.at, 1);
  trail = follow(trail, saved, true);
  assert.equal(trail.at, 2);
  trail = follow(trail, heading(saved, "Dritte Fassung"), false);
  assert.equal(trail.steps.length, 4);
});

test("the editorial team can save everything the editor offers them", async () => {
  const { editorialDraft } = await import("../src/lib/team/editor-draft");
  const current = website();
  const [linked] = current.pages.filter(page => page.slug && linkedInSettings(current.config, page));
  assert.ok(linked, "the sample website has a page in its menu");
  const rename = (page: (typeof current.pages)[number]) => {
    const next = { ...page, slug: page.slug + "-neu" };
    const pages = current.pages.map(entry => (entry === page ? next : entry));
    return updateDraftAddresses({ ...current, pages }, page, next);
  };
  // The address of a page in the menu is locked for them, because its change would reach into the settings.
  assert.throws(() => editorialDraft(current, rename(linked)), /Einstellungen bleiben dem Inhaber vorbehalten/);
  const lone = { ...structuredClone(linked), id: "lone", slug: "nur-ein-entwurf", title: "Nur ein Entwurf" };
  current.pages.push(lone);
  assert.equal(linkedInSettings(current.config, lone), false);
  assert.doesNotThrow(() => editorialDraft(current, rename(lone)));
  // The same goes for a section the menu leads to.
  const [section, other] = lone.sections;
  const config = {
    ...current.config,
    navigation: [{ label: "Dorthin", href: `/${lone.slug}#${section.anchor || section.id}` }],
  };
  assert.equal(linkedInSettings(config, lone, section), true);
  if (other) assert.equal(linkedInSettings(config, lone, other), false);

  const { NewPageDialog } = await import("../src/components/admin/new-page-dialog");
  const dialog = (editorial: boolean) =>
    renderToStaticMarkup(
      createElement(NewPageDialog, { content: website(), onClose: () => {}, onCreate: () => {}, editorial }),
    );
  assert.match(dialog(false), /type="checkbox"[^>]*>[\s\S]*Im Menü der Website zeigen/);
  assert.doesNotMatch(dialog(true), /type="checkbox"/);
  assert.match(dialog(true), /Ins Menü nimmt sie, wer die Website verwaltet\./);
});

test("a suggestion is taken over as it stands on the page, and only with its button", () => {
  const values = new Map<string, string>([["text-transform", "uppercase"]]);
  const element = {
    style: {
      getPropertyValue: (name: string) => values.get(name) ?? "",
      getPropertyPriority: () => "",
      setProperty: (name: string, value: string) => void values.set(name, value),
      removeProperty: (name: string) => void values.delete(name),
    },
    // What a browser answers depends on the capitals the design asks for.
    get innerText() {
      return values.get("text-transform") === "none" ? " Verbesserter Vorschlag\r\n" : " VERBESSERTER VORSCHLAG";
    },
    hasAttribute: (name: string) => name === "data-canvas-proposal",
  };
  assert.equal(writtenText(element as unknown as HTMLElement), "Verbesserter Vorschlag");
  assert.equal(values.get("text-transform"), "uppercase", "the look of the field stays");
  assert.equal(isSuggestion(element as unknown as Element), true);
  // Leaving a field hands its text over, but never a suggestion that still waits for an answer.
  assert.match(
    source("site/editing-fields.tsx"),
    /if \(isSuggestion\(event\.currentTarget\)\) return;\s+const nextValue/,
  );
  assert.match(
    source("admin/page-editor.tsx"),
    /const text = element && suggestion\?\.text \? writtenText\(element\) : "";/,
  );
});

test("Escape goes back to the text that stood in the field, also after a step back", () => {
  type Fake = { text: string; cloneNode: () => Fake };
  const node = (text: string): Fake => ({ text, cloneNode: () => node(text) });
  const field = { innerHTML: "Neu", childNodes: [node("Neu")] };
  const before = sessionIn(field as unknown as HTMLElement);
  field.innerHTML = "Alt";
  field.childNodes = [node("Alt")];
  const after = sessionIn(field as unknown as HTMLElement);
  assert.equal(before.initialMarkup, "Neu");
  assert.equal(after.initialMarkup, "Alt");
  assert.deepEqual(
    after.initialNodes.map(entry => (entry as unknown as { text: string }).text),
    ["Alt"],
  );
  // The hook takes that text anew with every change of the website, as long as nobody has typed.
  assert.match(
    source("admin/use-canvas-text-draft.ts"),
    /!pending\.current && active\.field\.isConnected\) session\.current = sessionIn\(active\.field\);\s+\}, \[content\]\);/,
  );
  assert.match(source("admin/page-editor.tsx"), /useCanvasTextDraft\(stage, true, dirty, busy, onSave, content\)/);
});

test("what is missing before publishing leads to its own page and section, not to one of the same name", () => {
  const draft = website();
  const german = structuredClone(draft.pages[0]);
  german.sections[0].name = "Einstieg";
  const english = { ...structuredClone(german), id: "english", slug: "en/start", locale: "en-GB" };
  english.sections = english.sections.map((section, index) => ({ ...section, id: "english-" + index }));
  // A second section of the same name further down, without its heading.
  const last = { ...structuredClone(english.sections[0]), id: "english-last", name: "Einstieg" };
  last.content.heading = "";
  english.sections.push(last);
  draft.pages = [german, english];
  const places = () =>
    publicationBlocks(draft)
      .filter(note => note.pageId)
      .map(note => [note.pageId, note.sectionId, note.values?.page]);
  assert.deepEqual(places(), [["english", "english-last", `${english.title} (/en/start)`]]);
  // The same gap on both pages makes two lines, so putting one right does not seem to have been in vain.
  german.sections[0].content.heading = "";
  assert.deepEqual(places(), [
    [german.id, german.sections[0].id, `${german.title} (/${german.slug})`],
    ["english", "english-last", `${english.title} (/en/start)`],
  ]);
  assert.equal(
    publishIssues(draft).filter(issue => issue.includes("Einstieg")).length,
    1,
    "the assistant says it once",
  );
});

test("the design area offers the earlier look only when the look has changed", async () => {
  const { DesignStudio } = await import("../src/components/admin/design-studio");
  const draft = website();
  const studio = (published: WebsiteContent) =>
    renderToStaticMarkup(
      createElement(DesignStudio, {
        content: draft,
        media: [],
        onUpload: async () => {
          throw new Error("no upload in this test");
        },
        onChange: () => {},
        dirty: false,
        busy: null,
        pending: false,
        onSave: async () => {},
        undo: () => {},
        redo: () => {},
        canUndo: false,
        canRedo: false,
        cmsState: { draft, published, publishedAt: "2026-01-01T00:00:00.000Z", revision: 1, revisions: [] },
      } as unknown as Parameters<typeof DesignStudio>[0]),
    );
  assert.doesNotMatch(studio(reordered(draft)), /Bisher online zeigen/, "the database only sorts the keys");
  const other = website();
  other.config.theme.primary = "#7a1f3d";
  assert.match(studio(other), /Bisher online zeigen/);
});
