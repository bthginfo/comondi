import test from "node:test";
import assert from "node:assert/strict";
import source from "../src/data/content.json";
import { websiteSchema } from "../src/lib/validation";
import type { CmsState, WebsiteContent } from "../src/lib/types";
import {
  PRESENTATION_STUDIO_LABEL,
  enablePresentationStudio,
  publicOutput,
  runPresentationStudioActivation,
} from "../scripts/content/comondi-presentation-studio-migration";

const seed = () => websiteSchema.parse(structuredClone(source)) as WebsiteContent;
function state(published: WebsiteContent, draft = published, revision = 7): CmsState {
  return {
    draft: structuredClone(draft),
    published: structuredClone(published),
    revision,
    updatedAt: "2026-12-02T10:00:00.000Z",
    publishedAt: "2026-12-02T10:00:00.000Z",
    revisions: [],
  };
}
function memoryStore(initial: CmsState) {
  let current = structuredClone(initial);
  const saves: { label: string; revision: number }[] = [];
  return {
    saves,
    get current() {
      return current;
    },
    getState: async () => structuredClone(current),
    saveSnapshots: async (draft: WebsiteContent, published: WebsiteContent, revision: number, label: string) => {
      if (revision !== current.revision) throw new Error("409");
      saves.push({ label, revision });
      current = {
        ...current,
        draft: structuredClone(draft),
        published: structuredClone(published),
        revision: current.revision + 1,
      };
      return structuredClone(current);
    },
  };
}

test("switching the Presentation Studio on changes only the module switch, never the public output", () => {
  const content = seed();
  assert.notEqual(content.config.modules?.presentationStudio?.enabled, true, "the seed starts without the module");
  const result = enablePresentationStudio(content);
  assert.equal(result.changed, true);
  assert.deepEqual(result.content.config.modules?.presentationStudio, { enabled: true });
  assert.equal(publicOutput(result.content), publicOutput(content), "public pages stay byte-identical");
  const { presentationStudio, ...modules } = result.content.config.modules!;
  assert.ok(presentationStudio);
  assert.deepEqual(
    { ...result.content, config: { ...result.content.config, modules } },
    { ...content, config: { ...content.config, modules: content.config.modules ?? {} } },
  );
  assert.equal(enablePresentationStudio(result.content).changed, false, "running it again changes nothing");
});

test("dry run writes nothing; apply needs a backup, checks the revision and keeps pending draft changes unpublished", async () => {
  const published = seed();
  const draft = structuredClone(published);
  draft.pages[0].title = "Noch nicht veröffentlicht";
  const store = memoryStore(state(published, draft));
  const lines: string[] = [];
  const dry = await runPresentationStudioActivation(store, { log: line => lines.push(line) });
  assert.equal(dry.saved, false);
  assert.equal(store.saves.length, 0);
  assert.match(lines.join("\n"), /Trockenlauf/);
  assert.match(lines.join("\n"), /--revision 7/);
  await assert.rejects(runPresentationStudioActivation(store, { apply: true }), /Ohne Sicherung/);
  await assert.rejects(
    runPresentationStudioActivation(store, { apply: true, revision: 6, backup: async () => "x" }),
    /Revision 7, erwartet war 6/,
  );
  const backups: CmsState[] = [];
  const run = await runPresentationStudioActivation(store, {
    apply: true,
    revision: 7,
    backup: async saved => {
      backups.push(saved);
      return "/tmp/backup.json";
    },
  });
  assert.equal(run.saved, true);
  assert.equal(backups.length, 1);
  assert.equal(backups[0].revision, 7);
  assert.deepEqual(store.saves, [{ label: PRESENTATION_STUDIO_LABEL, revision: 7 }]);
  assert.equal(store.current.draft.config.modules?.presentationStudio?.enabled, true);
  assert.equal(store.current.published.config.modules?.presentationStudio?.enabled, true);
  assert.equal(store.current.draft.pages[0].title, "Noch nicht veröffentlicht");
  assert.equal(
    store.current.published.pages[0].title,
    published.pages[0].title,
    "pending draft changes stay unpublished",
  );
  const again = await runPresentationStudioActivation(store, {
    apply: true,
    backup: async () => assert.fail("no backup when nothing changes"),
  });
  assert.equal(again.saved, false);
});

test("the co:mondi brand package: the start deck tells the four worlds, without figures, and new presentations use it", async () => {
  const { readBrand } = await import("../src/lib/presentation-studio/kit-files.mjs");
  const { parseDeck } = await import("../src/lib/presentation-studio/deck-format.mjs");
  const { readFileSync } = await import("node:fs");
  const brand = readBrand("src/lib/presentation-studio/brands/site") as {
    lang?: string;
    deck: string;
    css: string;
    claims: string[];
    assets: Record<string, string>;
    palettes: { id: string }[];
  };
  assert.equal(brand.lang, "de");
  const deck = parseDeck(brand.deck) as {
    meta: { lang?: string; design?: string; palette?: string };
    slides: { layout: string; title?: string; eyebrow?: string }[];
  };
  assert.equal(deck.meta.lang, "de");
  // It begins in the first palette of the package, like every other new presentation.
  assert.deepEqual([deck.meta.design, deck.meta.palette], ["poster", brand.palettes[0].id]);
  const chapters = deck.slides.filter(slide => slide.layout === "chapter");
  assert.deepEqual(
    chapters.map(slide => slide.title),
    ["Projekte & Prozesse.", "Agile Transformation.", "Hybride Zusammenarbeit.", "KI im Arbeitsalltag."],
  );
  assert.deepEqual(
    chapters.map(slide => slide.eyebrow),
    ["Bewährte Welt", "Moderne Welt", "Hybride Welt", "Nächste Welt"],
  );
  assert.equal(deck.slides[0].layout, "title");
  assert.equal(deck.slides.at(-1)!.layout, "closing");
  // No made-up figures, references or results: no numbers apart from the steps of the notes and the address.
  const visible = brand.deck
    .split("\n")
    .filter(line => !/^\s*(notes:|  [A-ZÄÖÜ])/.test(line))
    .join("\n");
  assert.doesNotMatch(visible, /\d+\s*(%|Prozent|Kund|Projekte\b|Jahre)/);
  // Planets, star field and ringed planet come from the package.
  for (const motif of ["--cm-jupiter", "--cm-neptune", "--cm-saturn", "--cm-moon", "--cm-stars", "is-rings"])
    assert.match(brand.css, new RegExp(motif));
  assert.ok(brand.claims.includes("Wir verbinden Welten. Damit Wandel wirkt."));
  // "Startfolge" in the CMS takes the package's deck for presentations in its language.
  const store = readFileSync("src/lib/presentations/store.ts", "utf8");
  assert.match(
    store,
    /const own = \(!input\.deck \|\| input\.deck === "own"\) && siteStartDeck\(lang\);[\s\S]{0,120}script = own \? rewriteTitle\(own, title\) : startDeckOf\(/,
  );
});
