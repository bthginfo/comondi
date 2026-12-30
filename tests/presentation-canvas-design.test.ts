import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire, registerHooks } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import sharp from "sharp";
import { parseDeck, SLIDE_KEYS } from "../src/lib/presentation-studio/deck-format.mjs";
import { readKit } from "../src/lib/presentation-studio/kit-files.mjs";
import { motifImage } from "../src/lib/motif/images.mjs";
import { enterNeutralProject } from "./fixtures/neutral-project";

// The design "Leinwand" (`design: canvas` in the head block) is what new presentations start with. Every other
// presentation keeps the look it was made with: no style of the design may reach a slide without it, no layout may be
// drawn differently, and a script somebody brings along is stored as it is.

const root = mkdtempSync(path.join(tmpdir(), "ws-presentation-canvas-"));
process.on("exit", () => rmSync(root, { recursive: true, force: true }));
process.env.WS_LOCAL_DATA_DIR = root;
writeFileSync(path.join(root, "empty.cjs"), "");
const empty = pathToFileURL(path.join(root, "empty.cjs")).href;
registerHooks({
  resolve: (specifier, context, next) =>
    specifier === "server-only" ? { url: empty, shortCircuit: true } : next(specifier, context),
});

const kit = "src/lib/presentation-studio/kit";
const theme = { theme: { primary: "#142b27", accent: "#d6f07d" } } as Parameters<
  (typeof import("../src/lib/presentations/deck-pictures"))["dressDeck"]
>[1];

/** Every selector of a stylesheet, one by one, also inside @media and @supports. */
function selectors(css: string): string[] {
  const found: string[] = [];
  const text = css.replace(/\/\*[\s\S]*?\*\//g, "").replace(/"[^"]*"|'[^']*'/g, '""');
  for (const [, head] of text.matchAll(/([^{};]+)\{/g)) {
    const prelude = head.trim();
    if (prelude.startsWith("@")) continue;
    let depth = 0;
    let part = "";
    for (const sign of prelude) {
      if (sign === "(" || sign === "[") depth += 1;
      if (sign === ")" || sign === "]") depth -= 1;
      if (sign === "," && !depth) {
        found.push(part.trim());
        part = "";
      } else part += sign;
    }
    found.push(part.trim());
  }
  return found;
}

test("no style of the design reaches a slide without it", () => {
  const list = selectors(readFileSync(`${kit}/styles/16-design-canvas.css`, "utf8"));
  assert.ok(list.length > 150, `${list.length} selectors`);
  const steps = /^(?:from|to|\d+%)$/;
  const loose = list.filter(selector => !steps.test(selector) && !/kn-canvas-look|\.C-[a-z]/.test(selector));
  assert.deepEqual(loose, [], "each selector names the design (kn-canvas-look) or one of its own parts (C-…)");
});

test("without `design: canvas` every layout is drawn by its normal renderer", () => {
  const source = readFileSync(`${kit}/engine/38-design-canvas.js`, "utf8");
  const names = ["title", "closing", "chapter", "process", "timeline", "stats", "quote", "bullets", "cards"];
  const layouts = Object.fromEntries(names.map(name => [name, { render: () => name }]));
  const renderers = (design: string | undefined) =>
    new Function("DECK", "LAYOUTS", `${source}\nreturn { deck: canvasDeck(), of: layoutRender };`)(
      { meta: design === undefined ? {} : { design } },
      layouts,
    ) as { deck: boolean; of: (name: string) => () => string };
  for (const design of [undefined, "", "classic"]) {
    const { deck, of } = renderers(design);
    assert.equal(deck, false);
    for (const name of names) assert.equal(of(name), layouts[name].render, `${design ?? "no design"}: ${name}`);
  }
  const canvas = renderers("canvas");
  assert.equal(canvas.deck, true);
  assert.notEqual(canvas.of("title"), layouts.title.render);
  assert.equal(canvas.of("cards"), layouts.cards.render, "layouts without a version of their own keep their markup");
  assert.equal(canvas.of("unknown"), layouts.bullets.render);
});

test("a new script gets the design, the light stage and two motifs, a script somebody brings along stays as it is", async t => {
  const { dressDeck } = await import("../src/lib/presentations/deck-pictures");
  const leave = await enterNeutralProject(root);
  t.after(leave);
  const plain =
    "---\ntitle: Probe\nlang: de\n---\nlayout: title\ntitle: Probe\n\n---\nlayout: closing\ntitle: Fragen?\n";
  const imported = await dressDeck(plain, theme, false);
  assert.equal(imported.script, plain);
  assert.deepEqual(imported.pictures, {});

  const fresh = await dressDeck(plain, theme, true);
  const deck = parseDeck(fresh.script);
  assert.deepEqual([deck.meta.design, deck.meta.mode], ["canvas", "light"]);
  const covers = deck.slides.map(slide => [slide.image, slide.imagelight]);
  assert.deepEqual(covers, [
    ["asset:motif", "asset:motif-light"],
    ["asset:motif-end", "asset:motif-end-light"],
  ]);
  const pictures = Object.entries(fresh.pictures);
  assert.deepEqual(pictures.map(([name]) => name).sort(), ["motif", "motif-end", "motif-end-light", "motif-light"]);
  for (const [name, bytes] of pictures) {
    const { width, height, format } = await sharp(bytes).metadata();
    assert.deepEqual([width, height, format], [1920, 1080, "webp"], name);
  }
  assert.equal(new Set(pictures.map(([, bytes]) => bytes.toString("base64"))).size, 4, "no picture twice");
  assert.doesNotMatch(fresh.plain, /asset:/, "the same deck without pictures, should they not be stored");
  assert.ok(SLIDE_KEYS.has("imagelight"), "the format knows the picture for the light stage");
});

test("pictures and modes of the script win over the design's own", async () => {
  const { dressDeck } = await import("../src/lib/presentations/deck-pictures");
  const own = "---\ntitle: Probe\nmode: dark\n---\nlayout: title\ntitle: Probe\nimage: asset:foto\n";
  const { script, pictures } = await dressDeck(own, theme, true);
  assert.match(script, /^mode: dark$/m);
  assert.match(script, /^image: asset:foto$/m);
  assert.deepEqual(pictures, {});
  const chosen = await dressDeck("---\ntitle: Probe\ndesign: classic\n---\nlayout: title\ntitle: Probe\n", theme, true);
  assert.match(chosen.script, /^design: classic$/m);
  assert.deepEqual(chosen.pictures, {});
});

test("templates show no made-up figures and quotes without saying that they are examples", () => {
  const says = /beispiel|platzhalter|annahme|fiktiv|example|muster/i;
  const loud = /\b\d+(?:[.,]\d+)?\s?(?:%|Prozent|€|Mio|Tsd|Kunden|Kundinnen|Nutzer)/;
  const silent = readKit()
    .library.flatMap(category => category.templates)
    .filter(({ script }) => {
      // What the audience reads: percentages of a drawing's CSS and speaker notes are no figures.
      const [slide] = parseDeck(script).slides as Record<string, unknown>[];
      const shown = JSON.stringify({ ...slide, css: "", html: "", js: "", notes: "" });
      return (loud.test(shown) || slide.layout === "quote") && !says.test(shown);
    });
  assert.deepEqual(
    silent.map(({ id }) => id),
    [],
  );
});

test("the decks on the shelf are whole talks: valid, short, with notes on every slide, and nothing promised", async () => {
  const { startDeckOf, START_DECK_IDS } = await import("../src/lib/presentations/start-decks");
  const { validateDeck } = await import("../src/lib/presentations/validate");
  const shelf = readFileSync("src/components/admin/presentations/start-slides.tsx", "utf8");
  for (const lang of ["de", "en"] as const)
    for (const id of START_DECK_IDS) {
      const deck = startDeckOf(id, lang, "Musterstudio");
      const checked = validateDeck(deck.script);
      assert.deepEqual([checked.ok, checked.issues], [true, []], `${lang} ${id}`);
      const { meta, slides } = parseDeck(deck.script);
      assert.equal(meta.lang, lang);
      assert.ok(slides.length >= 6 && slides.length <= 8, `${id}: ${slides.length} slides`);
      assert.deepEqual([slides[0].layout, slides.at(-1)!.layout], ["title", "closing"], id);
      for (const [index, slide] of slides.entries())
        assert.ok(String(slide.notes ?? "").length > 20, `${lang} ${id}: notes on slide ${index + 1}`);
      // Sentences a company would have to keep (a price, "free of charge", a guarantee) do not belong in an example.
      assert.doesNotMatch(deck.script, /kostenlos|kostet nichts|garantier|free of charge|costs nothing|guarantee/i, id);
      // What lies in a stack on the shelf is a slide of this very deck.
      assert.doesNotMatch(deck.script, /@(?:de|en):/, `${id}: one language only`);
      const entry = new RegExp(`id: "${id}"[^}]*slides: \\[(\\d), (\\d), (\\d)\\]`).exec(shelf);
      assert.ok(entry, `${id} stands on the shelf`);
      for (const index of entry.slice(1)) assert.ok(slides[Number(index)], `${id}: slide ${index}`);
    }
  // A website without a name still gets a title one can present with.
  assert.ok(startDeckOf("company", "de", "").title.length > 3);
});

test("the functions that create presentations carry every motif a new one may start with, in the large version only", async () => {
  const { DECK_SOURCES } = await import("../src/lib/presentations/deck-pictures");
  const { default: config } = await import("../next.config");
  // The same tools the build resolves these patterns with.
  const load = createRequire(import.meta.url);
  const glob = load("next/dist/compiled/glob") as { sync: (pattern: string, options: object) => string[] };
  const picomatch = load("next/dist/compiled/picomatch") as (
    pattern: string,
    options: object,
  ) => (route: string) => boolean;
  const addresses = Object.values(DECK_SOURCES)
    .flat()
    .map(name => `./public${motifImage(name).src}`);
  for (const route of ["/api/admin/presentations/[[...operation]]", "/api/mcp"]) {
    const patterns = Object.entries(config.outputFileTracingIncludes ?? {})
      .filter(([key]) => picomatch(key, { dot: true, contains: true })(route))
      .flatMap(([, list]) => list);
    const found = patterns
      .flatMap(pattern => glob.sync(pattern, { cwd: process.cwd(), nodir: true, dot: true }))
      .filter(file => file.startsWith("./public/"));
    assert.deepEqual(
      [...new Set(found)].sort(),
      addresses.filter(address => existsSync(address)).sort(),
      `${route}: these files of public/ and no others`,
    );
    // Another website may have other motifs: the pattern names each of them, also those missing here.
    const named = patterns.filter(pattern => pattern.startsWith("./public/"));
    for (const address of addresses)
      assert.ok(
        named.some(pattern => picomatch(pattern.slice(2), {})(address.slice(2))),
        `${route}: ${address}`,
      );
  }
});

test("a new presentation begins in the look somebody picks, otherwise in the one of the website", async () => {
  const { defaultLook, withLook } = await import("../src/lib/presentations/looks");
  const { dressDeck } = await import("../src/lib/presentations/deck-pictures");
  const plain = "---\ntitle: Probe\nlang: de\n---\nlayout: title\ntitle: Probe\n";
  assert.deepEqual(defaultLook([]), { design: "canvas", mode: "light" });
  const own = defaultLook([{ id: "gipfel" }, { id: "kosmos" }]);
  assert.deepEqual(own, { design: "poster", palette: "gipfel", mode: "light" });

  // "Plakat" draws its covers from the palette: no motif, no stored picture.
  const poster = await dressDeck(plain, theme, true, own);
  const { meta, slides } = parseDeck(poster.script);
  assert.deepEqual([meta.design, meta.palette, meta.mode], ["poster", "gipfel", "light"]);
  assert.equal(slides[0].image, undefined);
  assert.deepEqual(poster.pictures, {});
  assert.equal((await dressDeck(plain, theme, false, own)).script, plain, "a script somebody brings along stays");

  const classic = parseDeck(withLook(poster.script, { design: "classic", mode: "dark" }));
  assert.deepEqual([classic.meta.design, classic.meta.mode, classic.meta.palette], ["classic", "dark", undefined]);
  assert.equal(classic.slides[0].title, "Probe");
});
