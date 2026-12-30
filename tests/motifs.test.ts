import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, globSync, readFileSync } from "node:fs";
import { mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import sharp from "sharp";
import { createSite } from "../scripts/lib/scaffold.mjs";
import { describeMotifs, motifPlan } from "../scripts/lib/starter-motifs.mjs";
import { englishText } from "../src/lib/admin-i18n/catalogue";
import { adminWorkspaceEnglish } from "../src/lib/admin-i18n/workspace.en";
import { isolatedMediaUrl } from "../src/lib/isolated-media";
import { contrastRatio, hexToRgb, luminance, toEncoded, toLinear } from "../src/lib/motif/color.mjs";
import { describeMotif, isMotifText, motifLabel, offeredKinds, offeredVariants } from "../src/lib/motif/describe.mjs";
import {
  motifFiles,
  motifImage,
  motifName,
  motifSizes,
  personImage,
  placeholderFiles,
  placeholderImage,
} from "../src/lib/motif/images.mjs";
import { motifKinds, motifVariants, renderMotif, textRoom } from "../src/lib/motif/index.mjs";
import { motifGrounds, motifPalette } from "../src/lib/motif/palette.mjs";
import { sampleMotive, sampleSize, sampleSource, tintSample } from "../src/lib/motif/samples.mjs";
import { createSection } from "../src/lib/section-library";
import type { WebsiteContent } from "../src/lib/types";

const root = fileURLToPath(new URL("../", import.meta.url));
const generated = existsSync(path.join(root, "project/origin.json"));
const brand = { primary: "#142b27", accent: "#d6f07d", background: "#f6f4ed" };
const places = ["left", "right", "top", "bottom", "none"] as const;
type Place = (typeof places)[number];
type Picture = ReturnType<typeof renderMotif>;

/** Perceived lightness from 0 to 1 of one part of a picture; `part` holds left, top, right and bottom as shares. */
function lightness({ data, width, height }: Picture, [left, top, right, bottom]: number[]) {
  const [x0, y0] = [Math.round(left * width), Math.round(top * height)];
  const [w, h] = [Math.round(right * width) - x0, Math.round(bottom * height) - y0];
  const values = new Float32Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const at = ((y + y0) * width + x + x0) * 4;
      const [r, g, b] = [0, 1, 2].map(channel => toLinear(data[at + channel] / 255));
      const light = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      values[y * w + x] = light > 0.008856 ? 1.16 * Math.cbrt(light) - 0.16 : 9.033 * light;
    }
  return { values, w, h };
}
/** Mean of 3 × 3 points, twice: takes the grain of the material away, as the eye does. */
function withoutGrain({ values, w, h }: ReturnType<typeof lightness>) {
  let from = values;
  for (let round = 0; round < 2; round++) {
    const to = new Float32Array(w * h);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        let sum = 0;
        let count = 0;
        for (let v = Math.max(0, y - 1); v <= Math.min(h - 1, y + 1); v++)
          for (let u = Math.max(0, x - 1); u <= Math.min(w - 1, x + 1); u++, count++) sum += from[v * w + u];
        to[y * w + x] = sum / count;
      }
    from = to;
  }
  return from;
}
const share = (values: Float32Array, part: number) => values.sort()[Math.floor((values.length - 1) * part)];
/** How restless a part is: difference in lightness between points one letter apart (3 % of the shorter side). */
function unrest(picture: Picture, part: number[]) {
  const area = lightness(picture, part);
  const { w, h } = area;
  const calm = withoutGrain(area);
  const step = Math.max(2, Math.round(Math.min(picture.width, picture.height) * 0.03));
  const differences: number[] = [];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      if (x + step < w) differences.push(Math.abs(calm[y * w + x + step] - calm[y * w + x]));
      if (y + step < h) differences.push(Math.abs(calm[(y + step) * w + x] - calm[y * w + x]));
    }
  return {
    letters: share(Float32Array.from(differences), 0.99),
    whole: share(Float32Array.from(calm), 0.99) - share(Float32Array.from(calm), 0.01),
  };
}
const textArea = (place: Exclude<Place, "none">) =>
  ({
    left: [0, 0.06, textRoom.left, 0.94],
    right: [1 - textRoom.right, 0.06, 1, 0.94],
    top: [0.03, 0, 0.97, textRoom.top],
    bottom: [0.03, 1 - textRoom.bottom, 0.97, 1],
  })[place];

const fingerprint = (data: Uint8Array | Uint8ClampedArray) => createHash("sha256").update(data).digest("hex");

test("the dialog offers exactly what the workshop can draw, described in both languages", () => {
  assert.deepEqual(offeredKinds, motifKinds);
  for (const kind of motifKinds) {
    assert.deepEqual([...offeredVariants(kind)].sort(), [...motifVariants(kind)].sort(), kind);
    assert.notEqual(motifLabel(kind), kind);
    for (const variant of motifVariants(kind))
      for (const language of ["de", "en"] as const) {
        const text = describeMotif({ kind, variant, language });
        assert(text.length > 25 && isMotifText(text), `${kind}:${variant} (${language})`);
        assert(isMotifText(describeMotif({ kind, variant, language, zoom: 1.7 })));
      }
  }
  assert(!isMotifText("Unser Team vor der Werkstatt"), "a text by people is never taken for a generated one");
});

test("the same name always draws the same picture, another name or another room for text a different one", () => {
  const options = { colors: brand, width: 96, height: 60, draft: true } as const;
  for (const kind of motifKinds) {
    const [variant] = motifVariants(kind);
    const draw = (seed: string, calm: Place = "left") => {
      const { data, width, height } = renderMotif({ ...options, kind, variant, seed, calm });
      assert.deepEqual([width, height, data.length], [96, 60, 96 * 60 * 4], kind);
      return fingerprint(data);
    };
    const first = draw("Tischlerei Ott");
    assert.equal(draw("Tischlerei Ott"), first, `${kind}: repeatable`);
    assert.notEqual(draw("Atelier Nord"), first, `${kind}: depends on the name`);
    assert.notEqual(draw("Tischlerei Ott", "right"), first, `${kind}: depends on the calm side`);
  }
  assert.throws(() => renderMotif({ ...options, kind: "marble", seed: 1 }), /Unbekannte Motivart/);
});

test("room for text is a promise: every material keeps it calm and readable on every side and in every colour", () => {
  const formats = [
    [320, 200],
    [253, 253],
    [226, 283],
  ];
  const grounds = motifGrounds(brand);
  assert.deepEqual(
    grounds.map(ground => ground.tone),
    ["light", "primary", "accent"],
    "a dark main colour and a dark ground look the same, so only one of them is offered",
  );
  motifKinds.forEach((kind, kindAt) =>
    places.forEach((calm, placeAt) =>
      grounds.forEach((palette, groundAt) => {
        const variants = motifVariants(kind);
        const variant = variants[(placeAt + groundAt) % variants.length];
        const [width, height] = formats[(kindAt + placeAt + groundAt) % formats.length];
        const picture = renderMotif({
          kind,
          variant,
          seed: "Tischlerei Ott",
          colors: palette,
          calm,
          width,
          height,
          light: 0.75,
          draft: true,
        });
        const name = `${kind}:${variant}, ${calm}, ${palette.tone}, ${width} × ${height}`;
        if (calm === "none") {
          const { whole } = unrest(picture, [0.2, 0.2, 0.8, 0.8]);
          assert(whole > 0.12, `${name}: the motif fills the picture`);
          return;
        }
        const area = textArea(calm);
        const { letters, whole } = unrest(picture, area);
        assert(letters < 0.03, `${name}: ${(letters * 100).toFixed(1)} % between neighbouring letters`);
        assert(whole < 0.09, `${name}: ${(whole * 100).toFixed(1)} % across the text area`);
        // White or the darkest colour of the brand must be readable on every point of it.
        const { values } = lightness(picture, area);
        const luminances = [share(values, 0.02), share(values, 0.98)].map(light => ((light + 0.16) / 1.16) ** 3);
        const inks = [1, luminance(hexToRgb(brand.primary))];
        const best = Math.max(...inks.map(ink => Math.min(...luminances.map(ground => contrastRatio(ink, ground)))));
        assert(best >= 4.5, `${name}: contrast ${best.toFixed(1)}`);
      }),
    ),
  );
});

test("a picture can grow out of an area: its calm edge has exactly the colour of the area", () => {
  for (const calm of ["left", "right", "top", "bottom"] as const) {
    const { data, width, height } = renderMotif({
      kind: "glass",
      variant: "duo",
      seed: "Ott",
      colors: brand,
      tone: "primary",
      ground: brand.primary,
      calm,
      width: 120,
      height: 90,
      draft: true,
    });
    const ground = hexToRgb(brand.primary).map(value => Math.round(toEncoded(value) * 255));
    for (let step = 0; step < 90; step += 9) {
      const x = calm === "left" ? 0 : calm === "right" ? width - 1 : step;
      const y = calm === "top" ? 0 : calm === "bottom" ? height - 1 : step;
      for (let channel = 0; channel < 3; channel++)
        assert(Math.abs(data[(y * width + x) * 4 + channel] - ground[channel]) <= 1, `${calm} ${x}/${y}`);
    }
  }
});

test("a preview for the dialog is quick to draw", () => {
  for (const kind of motifKinds) {
    const draw = () => {
      const start = performance.now();
      renderMotif({ kind, seed: "Tempo", colors: brand, width: 320, height: 200, draft: true });
      return performance.now() - start;
    };
    // The best of three: other programs on the machine must not decide this.
    const best = Math.min(draw(), draw(), draw());
    assert(best < 1500, `${kind}: ${Math.round(best)} ms`);
  }
});

test("the delivered samples are tiny and look like the calculated picture in any colours", async () => {
  const other = { primary: "#0c3b45", accent: "#ff7a59", background: "#e8f0ef" };
  const { width, height } = sampleSize;
  for (const kind of motifKinds) {
    const file = path.join(root, "public", sampleSource(kind));
    const packed = await readFile(file);
    assert(packed.length <= 4000, `${kind}: ${packed.length} bytes`);
    const { data, info } = await sharp(packed).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    assert.deepEqual([info.width, info.height], [width, height * 4], kind);
    for (const palette of [motifPalette(brand, "primary"), motifPalette(other, "light")]) {
      const tinted = tintSample(data, palette);
      const drawn = renderMotif({ ...sampleMotive(kind), colors: palette, width, height });
      let sum = 0;
      for (let at = 0; at < drawn.data.length; at++) sum += Math.abs(tinted.data[at] - drawn.data[at]);
      const mean = (sum / drawn.data.length) * (4 / 3);
      assert(mean < 14, `${kind} on ${palette.tone}: ${mean.toFixed(1)} of 255`);
    }
  }
});

test("every text of the dialog exists in English", () => {
  const source = readFileSync(path.join(root, "src/components/admin/motif-studio.tsx"), "utf8");
  const spoken = [...source.matchAll(/(?<![\w.$])t\("((?:[^"\\]|\\.)+)"/g)].map(([, text]) => JSON.parse(`"${text}"`));
  // The names of the grounds and of the places for text stand in two small tables.
  const tables = [...source.matchAll(/^const (?:grounds|places): [^{]+\{([^}]+)\}/gm)].map(([, rows]) => rows).join("");
  const listed = [...tables.matchAll(/: "([^"]+)"/g)].map(([, text]) => text);
  assert(spoken.length > 12 && listed.length === 9, `${spoken.length} / ${listed.length}`);
  for (const text of new Set([...spoken, ...listed]))
    assert.notEqual(englishText(adminWorkspaceEnglish, text), undefined, `no English text for "${text}"`);
});

/** Every picture of a page in the order of its sections, hidden sections included. */
function pictures(page: WebsiteContent["pages"][number]): string[] {
  const found: string[] = [];
  const collect = (node: unknown) => {
    if (!node || typeof node !== "object") return;
    if ("src" in node && typeof node.src === "string") found.push(node.src);
    for (const child of Object.values(node)) collect(child);
  };
  collect(page.sections);
  return found;
}
function onceEach(content: WebsiteContent, name: string) {
  for (const page of content.pages) {
    const all = pictures(page);
    assert.equal(new Set(all).size, all.length, `${name} /${page.slug}: ${all.join(", ")}`);
  }
}

test("the pictures of the starter exist in the promised size, within their budget and once per page", async () => {
  const content: WebsiteContent = JSON.parse(readFileSync(path.join(root, "src/data/content.json"), "utf8"));
  if (!generated) onceEach(content, "Starter");
  const used = new Set(content.pages.flatMap(pictures).map(motifName).filter(Boolean) as string[]);
  if (!generated) assert(used.size >= 10, "the neutral starter shows its own motifs");
  const files = [
    ...[...used].flatMap(name =>
      motifSizes(name).map(({ src, width }) => ({
        src,
        width,
        height: Math.round((motifFiles[name].height / motifFiles[name].width) * width),
      })),
    ),
    ...Object.keys(placeholderFiles).map(
      name => placeholderImage(name) as { src: string; width: number; height: number },
    ),
  ];
  for (const { src, width, height } of files) {
    const file = await readFile(path.join(root, "public", src));
    const info = await sharp(file).metadata();
    assert.equal(info.width, width, src);
    assert(Math.abs(info.height - height) <= 1, `${src}: ${info.height} instead of ${height}`);
    assert(file.length <= (width > 1200 ? 250_000 : 120_000), `${src}: ${file.length} bytes`);
  }
  if (!generated) {
    const library: { url: string; size: number }[] = JSON.parse(
      readFileSync(path.join(root, "src/data/media.json"), "utf8"),
    );
    for (const { url, size } of library.filter(asset => motifName(asset.url)))
      assert.equal(size, (await readFile(path.join(root, "public", url))).length, `${url}: size in the media library`);
  }
  const stage = motifImage("stage");
  assert.match(stage.srcSet!, /stage-640\.webp 640w, .*stage-1080\.webp 1080w, .*stage\.webp 1920w$/);
  assert.equal(stage.position, "72% 50%", "a narrow crop shows the motif, not the free side");
  assert.equal(new Set([0, 1, 2, 3].map(index => personImage(index).src)).size, 4, "four people, four figures");
  assert.throws(() => motifImage("unknown"), /Unbekanntes Motivbild/);
});

test("a headline may run across the whole stage: the coloured house stands below its upper third", async () => {
  if (generated) return;
  const { data, info } = await sharp(path.join(root, "public/media/motifs/stage.webp"))
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const picture = { data: new Uint8ClampedArray(data), width: info.width, height: info.height };
  const brightest = (part: number[]) => share(withoutGrain(lightness(picture, part)), 1);
  // White type on a lightness of 45 % still has a contrast of more than 4.5 : 1.
  assert(brightest([0, 0, 1, 0.36]) < 0.45, "a bright piece lies behind the headline");
  assert(brightest([0, 0.36, 1, 1]) > 0.6, "the coloured house is missing");
});

test("the veil over the stage ends below a short headline; photos and long headlines keep the long one", async () => {
  // Components import their stylesheets; Node only needs the class names of the modules.
  createRequire(import.meta.url).extensions[".css"] = module => {
    module.exports = {};
  };
  const { PanoramaHero } = await import("../src/components/site/variants/panorama");
  const { config: site }: WebsiteContent = JSON.parse(readFileSync(path.join(root, "src/data/content.json"), "utf8"));
  const short = (src: string, heading: string, fontScale = 1) => {
    const section = createSection("hero");
    section.design = { ...section.design, fontScale };
    section.content = { ...section.content, heading, image: { ...motifImage("stage"), src } };
    return renderToStaticMarkup(createElement(PanoramaHero, { section, site })).includes("image-shade--strip");
  };
  const stage = motifImage("stage").src;
  assert(short(stage, "Raum für\nIhr Unternehmen."));
  assert(!short("/media/foto.webp", "Raum für\nIhr Unternehmen."), "a photo may be bright everywhere");
  assert(!short(stage, "Ein Haus\nfür alle Menschen\nin der Stadt"), "a third line lies on the coloured piece");
  assert(!short(stage, "Raum für Ihr großes Unternehmen"), "this line breaks once more");
  assert(!short(stage, "Raum für\nIhr Unternehmen.", 1.4), "large type breaks once more");
});

test("grey placeholders reach existing websites with an update and show in the demo; own motifs stay untouched", async () => {
  const placeholders = Object.keys(placeholderFiles).map(name => placeholderImage(name).src);
  for (const src of placeholders) assert.equal(isolatedMediaUrl(src), src, `${src} is missing in the public demo`);
  const script = path.join(root, "scripts/apply-starter-release.mjs");
  if (!existsSync(script)) return; // Only the starter itself has it.
  const { protectedReason } = (await import(pathToFileURL(script).href)) as {
    protectedReason: (file: string) => string | null;
  };
  for (const src of [...placeholders, ...motifKinds.map(sampleSource)])
    assert.equal(protectedReason("public" + src), null, `${src} belongs to the starter`);
  for (const name of Object.keys(motifFiles))
    assert(protectedReason("public" + motifImage(name).src), `${name} belongs to the website`);
});

test("only the dialog of the CMS loads the drawing code, visitors get names and addresses", () => {
  const light = /motif\/(?:images|color)\.mjs$/;
  for (const file of globSync("src/**/*.{ts,tsx,mjs}", { cwd: root })) {
    if (/^src\/(?:lib\/motif|components\/admin)\//.test(file)) continue;
    const source = readFileSync(path.join(root, file), "utf8");
    for (const [, module] of source.matchAll(/(?:from|import\()\s*"([^"]*\/motif\/[^"]+)"/g))
      assert.match(module, light, `${file} would send the drawing code to visitors`);
  }
});

test("the plan follows the name; wishes are respected and never repeat a composition", () => {
  assert.deepEqual(motifPlan({ name: "Ott" }), motifPlan({ name: "Ott" }));
  for (const name of ["Ott", "Atelier Nord", "Kanzlei Weber", "Praxis am Markt", "Studio 7", "Bäckerei Hahn"])
    for (const profile of ["services", "portfolio", "consulting", "editorial"]) {
      const plan = motifPlan({ name, profile });
      const bands = [plan["band-1"], plan["band-2"], plan["band-3"]] as { kind: string }[];
      assert.notEqual(plan.main.kind, plan.second.kind, `${name}, ${profile}`);
      assert.equal(new Set([plan.main, plan.second, ...bands].map(motif => motif.kind)).size, 5, `${name}, ${profile}`);
    }
  const wished = motifPlan({ name: "Ott", main: "thread:hoop", second: "glass" });
  assert.deepEqual(wished.main, { kind: "thread", variant: "hoop" });
  assert.deepEqual(wished.thread, { kind: "thread", variant: "waist" }, "the inner page shows the other composition");
  assert.equal(wished.second.kind, "glass");
  assert.throws(() => motifPlan({ name: "Ott", main: "thread:star" }), /Unbekanntes Motiv/);
  assert.throws(() => motifPlan({ name: "Ott", second: "marble" }), /Unbekanntes Motiv/);
});

test("alternative texts describe the motif that is drawn; texts by people stay", () => {
  const own = { ...motifImage("relief"), alt: "Unsere Werkstatt am Morgen" };
  const content = {
    pages: [
      { slug: "", locale: "de", sections: [{ content: { image: motifImage("hero-wide"), images: [own] } }] },
      { slug: "en", locale: "en", sections: [{ content: { image: motifImage("detail-1") } }] },
    ],
  };
  const names = describeMotifs(content, motifPlan({ name: "Ott", main: "sand:stone", second: "glass:duo" }));
  assert.equal(content.pages[0].sections[0].content.image.alt, describeMotif({ kind: "sand", variant: "stone" }));
  assert.equal(
    content.pages[1].sections[0].content.image.alt,
    describeMotif({ kind: "sand", variant: "stone", zoom: 1.7, language: "en" }),
  );
  assert.equal(own.alt, "Unsere Werkstatt am Morgen");
  assert(names.includes("relief") && names.includes("hero-wide"));
});

test(
  "create-site draws five different picture sets for five names and shows no picture twice on a page",
  { skip: generated && "only the starter itself creates websites" },
  async () => {
    const directory = await mkdtemp(path.join(tmpdir(), "website-starter-motifs-"));
    try {
      const websites = [
        ["Tischlerei Ott", "services"],
        ["Atelier Nord", "portfolio"],
        ["Kanzlei Weber", "consulting"],
        ["Praxis am Markt", "services"],
        ["Magazin Sieben", "editorial"],
      ];
      const sets: Map<string, string>[] = [];
      for (const [projectName, profile] of websites) {
        const output = path.join(directory, String(sets.length));
        await createSite({ sourceRoot: root, outputDir: output, profile, brief: { projectName } });
        const content: WebsiteContent = JSON.parse(await readFile(path.join(output, "src/data/content.json"), "utf8"));
        onceEach(content, projectName);
        const folder = path.join(output, "public/media/motifs");
        const drawn = new Map<string, string>();
        for (const file of await readdir(folder)) drawn.set(file, fingerprint(await readFile(path.join(folder, file))));
        const needed = content.pages.flatMap(pictures).filter(src => src.startsWith("/media/motifs/"));
        assert(needed.length > 0, `${projectName}: no motif in use`);
        for (const src of needed) assert(drawn.has(path.basename(src)), `${projectName}: ${src} was not drawn`);
        const plan = JSON.parse(await readFile(path.join(output, "project/motifs.json"), "utf8"));
        assert.deepEqual(plan, motifPlan({ name: projectName, profile }), projectName);
        sets.push(drawn);
      }
      for (const file of ["hero-wide.webp", "hero-tall.webp", "detail-1.webp", "detail-2.webp", "share.jpg"])
        assert.equal(new Set(sets.map(drawn => drawn.get(file))).size, 5, `${file} is different on every website`);
      for (const drawn of sets) {
        const large = [...drawn].filter(([file]) => !/-\d{3,4}\.webp$/.test(file)).map(([, print]) => print);
        assert.equal(new Set(large).size, large.length, "no picture of a set exists twice under two names");
      }
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  },
);
