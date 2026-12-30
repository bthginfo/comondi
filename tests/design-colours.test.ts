import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import {
  designs,
  isGlass,
  moods,
  nights,
  paletteOf,
  reading,
  variantOf,
  wishBrand,
  wishColour,
  type PaletteColour,
} from "../src/components/admin/design/design-model";
import content from "./fixtures/starter-content.json";
import { oklchToHex } from "../src/lib/cms-accent";
import { inkOn, nightTone, paperTones } from "../src/lib/design-tones";
import { contrastRatio, inkAndPaper, onAccent, typeAtNight } from "../src/lib/theme";
import type { SiteConfig } from "../src/lib/types";

const website = content.config as unknown as SiteConfig;
/** Every hue in three strengths, then the greys. */
const brands = [
  ...Array.from({ length: 12 }, (_, step) => step * 30).flatMap(h =>
    [
      { l: 0.32, c: 0.1 },
      { l: 0.58, c: 0.16 },
      { l: 0.84, c: 0.12 },
    ].map(shade => oklchToHex({ ...shade, h })),
  ),
  "#000000",
  "#6b7280",
  "#ffffff",
];

/** Where a heading of the opening stands in each design: what it is written in, and what lies behind it. */
function headings(config: SiteConfig): [place: string, type: string, ground: string][] {
  const palette = paletteOf(config);
  const variant = variantOf(config);
  const inks = inkAndPaper(variant, palette);
  const night = nightTone(inks[0]);
  const onPhoto: [string, string, string] = ["veil over the photo", typeAtNight(night, inks), night];
  const onPage: [string, string, string] = ["page", palette.text, palette.background];
  if (variant === 6)
    return [
      onPage,
      ["wall", inkOn(palette.primary, { primary: palette.text, background: palette.background }), palette.primary],
      ["window", "#ffffff", nightTone(palette.primary)],
    ];
  if (variant === 7)
    return [onPage, ["photo", inkOn(night, { primary: "#ffffff", background: palette.background }), night]];
  if (variant === 8)
    return paperTones(palette).flatMap(paper => [
      ["sheet", paper.text, paper.background] as [string, string, string],
      ["pale sheet", paper.paleText, paper.pale] as [string, string, string],
    ]);
  if (variant === 1 && !isGlass(config)) return [onPage, onPhoto, ["white half", "#ffffff", night]];
  const dark = nights[variant];
  if (!dark) return [onPage, onPhoto];
  return [
    onPage,
    onPhoto,
    ["dark panel", palette[dark.letters], palette[dark.ground]],
    ["small line in the accent", palette.accent, palette[dark.ground]],
  ];
}
function check(config: SiteConfig, what: string) {
  for (const [place, type, ground] of headings(config)) {
    const reached = contrastRatio(type, ground);
    assert.ok(reached >= 4.5, `${what}, ${place}: ${type} on ${ground} reaches ${reached.toFixed(2)}`);
  }
  const palette = paletteOf(config);
  const [ink, paper] = inkAndPaper(variantOf(config), palette);
  if (variantOf(config) > 5) return;
  const button = contrastRatio(onAccent(ink, paper, palette.accent), palette.accent);
  assert.ok(button >= 4.5, `${what}, type on the accent: ${button.toFixed(2)}`);
}

test("headings can be read in all nine designs, whatever the colour and the mood", () => {
  const offered = new Map<string, Set<string>>();
  for (const brand of brands) {
    const start = wishBrand(website, brand).config;
    for (const design of designs(start)) {
      check(design.config, `${design.name}, ${brand}`);
      // Liquid Glass keeps the night of its own until somebody chooses a mood for it.
      for (const mood of moods(design.config)) {
        check(mood.config, `${design.name}, ${brand}, ${mood.name}`);
        offered.set(design.key, (offered.get(design.key) ?? new Set()).add(mood.key));
      }
    }
  }
  // Fotobühne, Noir and Navy live on dark ground with light letters; a mood that would turn that round is not on offer.
  assert.deepEqual(
    [...offered].map(([key, keys]) => [key, keys.size]),
    [
      ["design-1", 4],
      ["design-2", 4],
      ["design-3", 3],
      ["design-4", 1],
      ["design-5", 1],
      ["design-6", 4],
      ["design-7", 4],
      ["design-8", 4],
      ["design-glass", 4],
    ],
  );
});

test("a single colour never costs a dark design its readable type", () => {
  for (const { config, name } of designs(website))
    for (const part of ["primary", "accent", "background", "text"] satisfies PaletteColour[])
      for (const brand of brands) {
        const wish = wishColour(config, part, brand);
        assert.ok(!reading(wish.config).repair, `${name}: ${part} in ${brand}`);
        if (nights[variantOf(config)]) check(wish.config, `${name}, ${part} in ${brand}`);
      }
});

test("type on a photo is the light one of the two colours, on a dark veil", () => {
  const css = (file: string) => readFileSync(new URL("../src/styles/" + file, import.meta.url), "utf8");
  const immersive = css("variant-immersive.css");
  const rule = (sheet: string, selector: string) => {
    const start = sheet.indexOf("\n" + selector + " {");
    assert.ok(start >= 0, selector);
    return sheet.slice(start, sheet.indexOf("\n}", start));
  };
  assert.match(rule(immersive, ".ws-site .iv-cinema-heading"), /color: var\(--ws-night-type/);
  assert.match(rule(immersive, ".ws-site .iv-cinema-vignette"), /--shade: color-mix\(in srgb, var\(--ws-night/);
  const site = css("site.css");
  assert.match(rule(site, ".ws-site .hc-shade"), /var\(--ws-night/);
  assert.match(
    readFileSync(new URL("../src/components/site/variants/hero-compositions.tsx", import.meta.url), "utf8"),
    /"--hc-photo-text": d\.textColor \|\| "var\(--ws-night-type\)"/,
  );
  assert.equal(typeAtNight("#101418", ["#f4f4f8", "#14141c"]), "#f4f4f8");
  assert.equal(typeAtNight("#101418", ["#101418", "#fdf9f2"]), "#fdf9f2");
});
