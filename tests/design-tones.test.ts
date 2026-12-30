import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  contrast,
  hintOn,
  inkOn,
  letteringOn,
  lineOn,
  nightTone,
  paperTones,
  smallLineOn,
  windowTones,
} from "../src/lib/design-tones";
import { fitLines } from "../src/lib/display-fit";
import {
  buttonAtNight,
  buttonPairs,
  buttonVariables,
  contrastRatio,
  defaultPalettes,
  inkAndPaper,
  mixColors,
  onAccent,
  paletteFor,
  typeAtNight,
} from "../src/lib/theme";
import { DESIGN_VARIANTS, type ColorPalette, type SiteConfig } from "../src/lib/types";

/** A value that a design hands to its stylesheet. */
const value = (style: object, name: string) => Number((style as Record<string, string>)[name]);

/** Colours as people enter them: whole circle of hues, dark to light, dull to strong, on white, tinted and dark pages. */
function* brands(): Generator<Pick<ColorPalette, "primary" | "accent" | "background">> {
  const colour = (hue: number, saturation: number, light: number) => {
    const chroma = saturation * Math.min(light, 1 - light);
    const channel = (offset: number) => {
      const k = (offset + hue / 30) % 12;
      return Math.round(255 * (light - chroma * Math.max(-1, Math.min(k - 3, 9 - k, 1))))
        .toString(16)
        .padStart(2, "0");
    };
    return `#${channel(0)}${channel(8)}${channel(4)}`;
  };
  for (const palette of Object.values(defaultPalettes)) yield palette;
  // Real cases: a consultancy with two greens, a kindergarten in yellow, a studio in black and white, grey on grey.
  yield { primary: "#0a2e23", accent: "#00794f", background: "#ffffff" };
  yield { primary: "#ffd400", accent: "#ff8a00", background: "#fffdf2" };
  yield { primary: "#000000", accent: "#ffffff", background: "#ffffff" };
  yield { primary: "#777777", accent: "#888888", background: "#999999" };
  yield { primary: "#fff", accent: "#0f0", background: "#111" };
  for (let hue = 0; hue < 360; hue += 24)
    for (const light of [0.14, 0.3, 0.46, 0.6, 0.78])
      for (const background of ["#ffffff", colour(hue + 40, 0.5, 0.93), colour(hue, 0.35, 0.09)])
        yield { primary: colour(hue, 0.7, light), accent: colour(hue + 130, 0.85, 0.94 - light), background };
}
const site = (theme: Pick<ColorPalette, "primary" | "accent" | "background">) => ({ theme }) as unknown as SiteConfig;
const atLeast = (limit: number, a: string, b: string, what: string) =>
  assert(contrast(a, b) >= limit - 0.005, `${what}: ${a} on ${b} is ${contrast(a, b).toFixed(2)}:1`);

test("a filled button stands out from every section at 3:1 and its text reads at 4.5:1, in all eight designs", () => {
  for (const brand of brands()) {
    for (const variant of DESIGN_VARIANTS) {
      const palette = paletteFor(site(brand), variant);
      const name = `design ${variant}, ${brand.primary}/${brand.accent}/${brand.background}`;
      // The veil over a photo is dark in every palette; its type and its button are light.
      const inks = inkAndPaper(variant, palette);
      const veil = nightTone(inks[0]);
      atLeast(4.5, typeAtNight(veil, inks), veil, `${name}, type on a photo`);
      atLeast(4.5, buttonAtNight(veil, inks, palette.accent), veil, `${name}, button on a photo`);
      if (variant <= 5) {
        // Soft sections lie on a fixed tint, or on the surface of a palette that was set for this design.
        for (const surface of ["#e8ece4", palette.surface]) {
          const pairs = buttonPairs(brand, surface);
          const grounds = { light: brand.background, soft: surface, dark: brand.primary, accent: brand.accent };
          for (const [key, ground] of Object.entries(grounds)) {
            const { fill, ink } = pairs[key as keyof typeof pairs];
            atLeast(3, fill, ground, `${name}, button on ${key}`);
            atLeast(4.5, ink, fill, `${name}, text of the button on ${key}`);
          }
        }
        continue;
      }
      // The newer designs turn the surface round: its text colour fills the button, the surface becomes its text.
      const night = nightTone(palette.primary);
      const surfaces: [ground: string, ink: string, what: string][] = [
        [palette.background, palette.text, "page"],
        [night, inkOn(night, { primary: "#ffffff", background: palette.background }), "night"],
        ...(variant === 6
          ? windowTones(palette).map((tone): [string, string, string] => [tone.background, tone.text, "window"])
          : []),
        ...(variant === 8
          ? paperTones(palette).flatMap((paper): [string, string, string][] => [
              [paper.background, paper.text, "paper"],
              [paper.pale, paper.paleText, "pale paper"],
            ])
          : []),
      ];
      for (const [ground, ink, what] of surfaces) atLeast(4.5, ink, ground, `${name}, ${what}`);
    }
  }
});

test("websites whose colours already work keep their buttons", () => {
  const { primary, accent, background, surface } = defaultPalettes[1];
  assert.deepEqual(buttonVariables({ primary, accent, background }, surface), {});
  const greens = buttonPairs({ primary: "#0a2e23", accent: "#00794f", background: "#ffffff" });
  assert.deepEqual(greens.dark, { fill: "#ffffff", ink: "#0a2e23", usual: false });
  assert.deepEqual(greens.light, { fill: "#0a2e23", ink: "#ffffff", usual: true });
});

test("lines, large lettering and example words of design 7 can be read on every surface", () => {
  for (const brand of brands()) {
    const palette = paletteFor(site(brand), 7);
    const line = letteringOn(palette.background, palette.accent, palette.text);
    atLeast(3, line, palette.background, "large lettering");
    const hint = hintOn(palette.background, line);
    atLeast(3, hint, palette.background, "example words in the line to write on");
    atLeast(4.5, smallLineOn(palette.background, line, palette.text), palette.background, "small type");
    const night = nightTone(palette.primary);
    atLeast(4.5, lineOn(night, palette.accent, "#ffffff"), night, "line at night");
  }
  // The example that was too pale before: the green of the consulting profile on white.
  assert(contrast(hintOn("#ffffff", "#00794f"), "#ffffff") >= 3.2);
  assert.notEqual(hintOn("#ffffff", "#00794f"), "#00794f", "paler than what somebody has written");
});

test("one endless word breaks and leaves the list of design 7 large enough to read", async () => {
  const { fitRows, fitEntries, fitMenu } = await import("../src/components/site/variants/directory/fit");
  const endless = "Donaudampfschifffahrtsgesellschaftskapitänskajüte";
  const long = "Gemeindebibliothek am Donauufer mit Lesegarten";
  // On a phone of 320 px the lines have 280 px, entries with their sign 232 px.
  for (const count of [2, 9, 14])
    assert(280 / value(fitRows([...Array(count - 1).fill("Lesesaal"), endless]).list, "--longest-s") >= 22, `${count}`);
  assert(280 / value(fitMenu(["Kontakt", endless]).list, "--longest") >= 22);
  assert(232 / value(fitEntries(["Beratung", endless]).list, "--longest-s") >= 18);
  const rows = fitRows(["Lesesaal", long, endless]);
  assert.deepEqual(
    [0, 1, 2].map(index => rows.row(index)["data-broken"]),
    [undefined, undefined, ""],
    "only the endless word may break, all other titles break at their spaces",
  );
  assert.match(JSON.stringify(rows.row(2).style), /"--to-s":"100%"/, "a broken word does not grow and break anew");
  const office = fitRows(["Lesesaal", "Versicherungsangelegenheiten"]);
  assert(value(office.list, "--longest") > 13, "wide screens have room for a long word");
  assert(value(office.list, "--longest-s") < 13, "phones break it");
  const entries = fitEntries(["Beratung", endless]);
  assert.deepEqual([entries.entry(0)["data-broken"], entries.entry(1)["data-broken"]], [undefined, ""]);
  // Whatever may break needs a rule that breaks it, or it runs out of the page.
  const css = readFileSync(
    new URL("../src/components/site/variants/directory/directory.module.css", import.meta.url),
    "utf8",
  );
  for (const title of [".list li[data-broken] .title", ".entries li[data-broken] .entryTitle", ".menu nav a"])
    assert.match(css.split(`${title} {`)[1]?.split("}")[0] ?? "", /overflow-wrap: anywhere;/, title);
});

test("the papers of design 8 start with the colours of the website and never repeat", () => {
  const palette = paletteFor(site({ primary: "#191414", accent: "#ff5a36", background: "#ffc7d6" }), 8);
  const papers = paperTones(palette);
  assert.equal(papers.length, 5);
  assert.deepEqual([papers[0].background, papers[1].background], ["#ffc7d6", "#ff5a36"]);
  assert.equal(new Set(papers.map(paper => paper.background)).size, 5);
  for (const paper of papers) {
    assert(contrast(paper.pale, "#ffffff") < contrast(paper.background, "#ffffff"), "long texts lie on a paler sheet");
    atLeast(3, inkOn(paper.background, palette), paper.background, "ink");
  }
});

test("text on the accent takes ink or paper; mixed surfaces keep the text readable", () => {
  assert.equal(onAccent("#101010", "#ffffff", "#ffe65a"), "#101010");
  assert.equal(onAccent("#101010", "#ffffff", "#00794f"), "#ffffff");
  for (const brand of brands()) {
    const palette = paletteFor(site(brand), 7);
    assert(contrastRatio(palette.text, mixColors(palette.background, palette.text, 0.055)) >= 3.9);
  }
});

test("titles are broken so that the widest line and the number of lines are known before the page is drawn", () => {
  const two = fitLines("Zwei Hände, eine Scheibe", "issue", 6, 0.02);
  assert.equal(two.lines, 2);
  assert(two.em > 5 && two.em < 6);
  assert.equal(fitLines("Zwei Hände, eine Scheibe", "issue", 40, 0.02).lines, 1);
  const word = fitLines("Donaudampfschifffahrtsgesellschaft", "issue", 6, 0.02);
  assert.equal(word.lines, 1, "a long word keeps its line and makes the type smaller");
  assert(word.em > 12);
  assert.equal(fitLines("Erste Zeile\nZweite Zeile", "issue", 40).lines, 2, "breaks in the text stay");
});

test("the title above all stories makes room for its widest word", async () => {
  const { fitOverview } = await import("../src/components/site/variants/issue/fit");
  for (const [title, widest] of [
    ["Alle Geschichten.", "Geschichten."],
    ["Mitgliederversammlungen und Feste", "Mitgliederversammlungen"],
  ]) {
    const word = fitLines(widest, "issue", 1, 0.02).em;
    for (const name of ["--em", "--em-s"]) assert(value(fitOverview(title), name) >= word, `${title}: ${name}`);
  }
  const css = readFileSync(new URL("../src/components/site/variants/issue/issue.module.css", import.meta.url), "utf8");
  const sizes = css.match(/(?<!,\s*)\.page \.pageTitle \{[^}]*\}/g) ?? [];
  assert.equal(sizes.length, 2, "wide screens and phones");
  for (const rule of sizes) assert.match(rule, /\/ var\(--em(-s)?\)/, "the size follows the title");
});
