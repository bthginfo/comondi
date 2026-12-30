import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import content from "./fixtures/starter-content.json";
import {
  CMS_FALLBACK_ACCENT,
  brandCandidates,
  cmsAccentVariables,
  cmsBrand,
  contrast,
  deriveCmsAccent,
  hexToOklch,
  oklchToHex,
  type CmsAccentTokens,
} from "../src/lib/cms-accent";
import { cmsTitleType, cmsTitleVariables } from "../src/lib/cms-title";
import { buttonTextFor, checkPalette, dominantColors, fixPalette, paletteProposals } from "../src/lib/brand-palette";
import { FONT_PAIRINGS, currentPairing, siteStyleAttributes } from "../src/lib/site-style";
import { contentChanges } from "../src/lib/content-changes";
import { designChanges } from "../src/lib/design-changes";
import { paletteFor } from "../src/lib/theme";
import { siteStyleSchema } from "../src/lib/site-style-schema";
import { websiteSchema } from "../src/lib/validation";
import type { WebsiteContent } from "../src/lib/types";

const brands = {
  darkBlue: "#1d3a8a",
  orange: "#ff7a00",
  green: "#2e9d4f",
  pink: "#ff4fa3",
  nearWhite: "#f8f8f6",
  nearBlack: "#0b0b0c",
  neon: "#39ff14",
  grey: "#808080",
  starter: "#142b27",
};

/** Real pairs of dark brand colour and accent, from lime to black, and two that no designer would hand in. */
const pairs: Record<string, [string, string]> = {
  starter: ["#142b27", "#d6f07d"],
  club: ["#10241d", "#dbf47e"],
  creator: ["#111525", "#ed8b60"],
  orange: ["#132c40", "#e56835"],
  blue: ["#0f2a4a", "#1d4ed8"],
  turquoise: ["#0b3b3c", "#14b8a6"],
  red: ["#3b0d12", "#c81e2b"],
  yellow: ["#1f1b10", "#facc15"],
  pink: ["#3a1630", "#ec4899"],
  black: ["#111111", "#111111"],
  violet: ["#241447", "#7c3aed"],
  green: ["#1d3b24", "#16a34a"],
  gold: ["#3a2f22", "#b08d57"],
  sky: ["#12303f", "#7dd3fc"],
  palePrimary: ["#8fd3c8", "#f4a261"],
  wine: ["#4a0f1f", "#8a1c36"],
  white: ["#ffffff", "#ffffff"],
  neon: ["#39ff14", "#39ff14"],
};

function floors(tokens: CmsAccentTokens, dark: boolean, name: string) {
  const at = (first: string, second: string, floor: number, what: string) =>
    assert.ok(contrast(first, second) >= floor, `${name}: ${what} ${contrast(first, second).toFixed(2)} < ${floor}`);
  at(tokens.live, tokens.onLive, 4.5, "text on the publish button");
  at(tokens.liveHover, tokens.onLive, 4.5, "text on the publish button under the pointer");
  at(tokens.groundLive, tokens.ground, 3, "publish button on the frame");
  at(tokens.groundLive, tokens.onGroundLive, 4.5, "text on the publish button of the frame");
  at(tokens.onGround, tokens.ground, 7, "text on the frame");
  at(tokens.onGround2, tokens.ground, 4.5, "second text on the frame");
  at(tokens.onGround2, tokens.groundActive, 4.5, "second text on the active entry");
  for (const surface of ["sheet", "sunken", "raised"] as const) {
    at(tokens.accentText, tokens[surface], 4.5, `accent as text on ${surface}`);
    at(tokens.ring, tokens[surface], 3, `focus ring on ${surface}`);
    at(tokens.ink2, tokens[surface], 7, `second ink on ${surface}`);
    at(tokens.ink3, tokens[surface], 4.5, `third ink on ${surface}`);
  }
  at(tokens.onAccent, tokens.accent, 4.5, "text on a selection");
  at(tokens.ink, tokens.tint, 7, "text on a tinted row");
  if (dark) at(tokens.live, tokens.sheet, 3, "publish button on the dark sheet");
}

test("frame, publish button and marks meet the contrast floors for every pair of brand colours", () => {
  for (const [name, [primary, accent]] of Object.entries(pairs)) {
    const palette = deriveCmsAccent({ primary, accent });
    floors(palette.light, false, name + " light");
    floors(palette.dark, true, name + " dark");
  }
  // 300 more pairs from anywhere in the colour space (a fixed sequence, so a failure can be repeated).
  let seed = 7;
  const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const any = () => oklchToHex({ l: next(), c: next() * 0.3, h: next() * 360 });
  for (let index = 0; index < 300; index++) {
    const pair = { primary: any(), accent: any() };
    const palette = deriveCmsAccent(pair);
    floors(palette.light, false, JSON.stringify(pair) + " light");
    floors(palette.dark, true, JSON.stringify(pair) + " dark");
  }
});

/** Rules of a stylesheet that give text a colour, by selector, without those inside @media and @container. */
function textColours(file: string) {
  const css = readFileSync(file, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  const found: [selector: string, colour: string][] = [];
  const scopes: string[] = [];
  let start = 0;
  for (let index = 0; index < css.length; index++) {
    if (css[index] === "{") {
      scopes.push(css.slice(start, index).trim().replace(/\s+/g, " "));
      start = index + 1;
    } else if (css[index] === "}") {
      const colour = /(?:^|[;\s])color:\s*([^;]+)/.exec(css.slice(start, index))?.[1].trim();
      const selector = scopes.pop() ?? "";
      if (colour && !scopes.length) found.push([selector, colour]);
      start = index + 1;
    } else if (css[index] === ";" && !scopes.length) start = index + 1;
  }
  return found;
}

test("every text on the frame takes the frame's own inks, so it stays readable in the colours of any website", () => {
  // The inks themselves are measured above for every pair of colours. A fixed value, or an ink of the sheet, would be
  // unreadable as soon as somebody else's dark tone lies underneath.
  const onFrame = /^(?:inherit|CanvasText|var\(--cms-(?:on-ground(?:-2|-live)?|ground(?:-live)?|online)\))$/;
  const admin = "src/components/admin/";
  const parts: [file: string, selectors: RegExp][] = [
    [admin + "workspace-frame.module.css", /^\.(?:rail|brand|tile|close|foot|state|save|saving|publish)/],
    [admin + "workspace-navigation.module.css", /^\.link/],
    [admin + "draft-recovery-strip.module.css", /^\.strip/],
    [admin + "start/start.module.css", /^(?:\.start )?(?:\.grid > )?\.(?:head|line|primary|secondary|next)\b/],
    [admin + "command/command.module.css", /^\.(?:beside|about|name|entry|edit|problem|quiet|take)\b/],
    [
      admin + "command/talk.module.css",
      /^(?::is\()?\.(?:evidence|index|paper|area|fact|lines|up|recordActions|recordForm)\b/,
    ],
  ];
  // The next step on the start view can stand on the frame's ground or on the accent; its inks are set together.
  const next = readFileSync(admin + "start/start.module.css", "utf8");
  assert.match(next, /--on: var\(--cms-on-ground\);\s+--on-2: var\(--cms-on-ground-2\);/);
  let checked = 0;
  for (const [file, selectors] of parts)
    for (const [selector, colour] of textColours(file)) {
      if (!selectors.test(selector)) continue;
      checked++;
      assert.match(colour.replace(/^var\(--on(-2)?\)$/, "var(--cms-on-ground$1)"), onFrame, `${file}: ${selector}`);
    }
  assert(checked > 50, `only ${checked} rules found`);
  // The website is chosen by its owner: a light brand colour still gives a dark frame.
  for (const primary of ["#ffffff", "#f7e9c8", "#8fd3c8", "#39ff14", "#ffcf33"]) {
    const { ground, onGround, onGround2, groundActive } = deriveCmsAccent({ primary, accent: primary }).light;
    assert(contrast(onGround, ground) >= 7, primary);
    assert(contrast(onGround2, groundActive) >= 4.5, primary);
  }
});

test("the workspace wears the website's colours: its dark tone as the frame, its accent unchanged on one button", () => {
  for (const [name, [primary, accent]] of Object.entries(pairs)) {
    if (["black", "white"].includes(name)) continue;
    const { light, dark, source } = deriveCmsAccent({ primary, accent });
    assert.equal(source, "brand");
    assert.equal(light.live, accent, `${name}: the accent stays what the website shows`);
    const turn = Math.abs(hexToOklch(light.ground).h - hexToOklch(primary).h);
    assert.ok(Math.min(turn, 360 - turn) < 14, `${name}: the frame keeps the hue of the brand`);
    assert.ok(hexToOklch(light.ground).l < 0.32 && hexToOklch(dark.ground).l < 0.17, `${name}: the frame is dark`);
  }
  // An accent too light to read becomes the ink of the brand where it has to be text; it never turns to mud.
  const lime = deriveCmsAccent({ primary: "#142b27", accent: "#d6f07d" });
  assert.equal(lime.light.accentText, "#172e2a");
  assert.equal(lime.dark.accentText, "#d6f07d");
  // A dark accent would vanish on the frame: there the button is paper-white.
  const blue = deriveCmsAccent({ primary: "#0f2a4a", accent: "#1d4ed8" });
  assert.equal(blue.light.groundLive, blue.light.onGround);
  assert.equal(blue.light.onGroundLive, blue.light.ground);
  // Different websites, different workspaces.
  const grounds = Object.values(pairs).map(([primary, accent]) => deriveCmsAccent({ primary, accent }).light.ground);
  assert.ok(new Set(grounds).size >= grounds.length - 1);
});

test("without a website colour the workspace is ink on paper", () => {
  for (const brand of [{}, { primary: "blue", accent: "" }, [], ["not a colour"]]) {
    const accent = deriveCmsAccent(brand);
    assert.equal(accent.source, "fallback");
    assert.equal(accent.from, CMS_FALLBACK_ACCENT);
    floors(accent.light, false, "fallback light");
    floors(accent.dark, true, "fallback dark");
  }
  // One colour serves as both; in a list the first colour with a hue is the brand.
  assert.equal(deriveCmsAccent({ accent: brands.green }).from, brands.green);
  assert.equal(deriveCmsAccent(["#777777", brands.orange]).from, brands.orange);
  const variables = cmsAccentVariables(deriveCmsAccent({ primary: brands.starter, accent: brands.green }));
  for (const name of ["ground", "on-ground", "live", "on-live", "accent-text", "sheet", "sunken", "ink", "stage"])
    for (const scheme of ["l", "d"]) assert.match(variables[`--cms-${scheme}-${name}`], /^#[\da-f]{6}$/, name);
});

test("the workspace follows the design visitors see and sets its titles in the website's heading face", () => {
  const config = structuredClone(content.config) as unknown as WebsiteContent["config"];
  assert.deepEqual(cmsBrand(config), { primary: "#142b27", accent: "#d6f07d" });
  config.designVariant = 5;
  assert.deepEqual(cmsBrand(config), { primary: "#09456e", accent: "#95ceef" });
  config.theme.palettes = { 5: { ...paletteFor(config, 5), primary: "#112233", accent: "#ff8800" } };
  assert.deepEqual(cmsBrand(config), { primary: "#112233", accent: "#ff8800" });
  assert.deepEqual(cmsBrand(undefined), {});
  config.designVariant = 1;
  assert.match(cmsTitleType(config)!.family, /Manrope/);
  config.designVariant = 3;
  assert.equal(cmsTitleVariables(config)["--cms-title-case"], "uppercase");
  config.theme.headingFont = "fraunces";
  assert.match(cmsTitleVariables(config)["--cms-title-family"], /^"CMS Fraunces"/);
  assert.equal(cmsTitleVariables(config)["--cms-title-case"], undefined);
  assert.deepEqual(cmsTitleVariables(undefined), {});
});

test("the chosen brand colour leads the accent candidates", () => {
  const theme = {
    brandColor: brands.pink,
    primary: "#142b27",
    accent: "#d6f478",
    palettes: { 1: { primary: "#000000", accent: "#ffffff" } },
  };
  assert.deepEqual(brandCandidates(theme, 1), [brands.pink, "#000000", "#142b27", "#ffffff", "#d6f478"]);
});

test("palette proposals are readable for every brand and keep the brand colour where possible", () => {
  for (const brand of Object.values(brands)) {
    const proposals = paletteProposals(brand);
    assert.deepEqual(
      proposals.map(proposal => proposal.id),
      ["clear", "soft", "vivid", "dark"],
    );
    for (const proposal of proposals) {
      const check = checkPalette(proposal.palette);
      assert.ok(check.ok, `${brand} ${proposal.id}: ${JSON.stringify(check)}`);
      for (const value of Object.values(proposal.palette)) assert.match(value, /^#[\da-f]{6}$/);
    }
  }
  assert.equal(
    paletteProposals(brands.darkBlue).find(proposal => proposal.id === "clear")?.palette.accent,
    brands.darkBlue,
  );
});

test("an unreadable palette is corrected with a plain-language note", () => {
  const { palette, notes } = fixPalette({
    primary: "#cccccc",
    text: "#cccccc",
    accent: "#9a9a9a",
    background: "#ffffff",
    surface: "#f4f4f4",
    border: "#dddddd",
  });
  assert.ok(checkPalette(palette).ok);
  assert.ok(notes.some(note => note.includes("Textfarbe")));
  assert.equal(buttonTextFor("#ffffff"), "#142b27");
  assert.equal(buttonTextFor("#1d3a8a"), "#ffffff");
});

test("colours from an image skip greys and near-white pixels", () => {
  const pixels: number[] = [];
  const push = (r: number, g: number, b: number, count: number) => {
    for (let index = 0; index < count; index++) pixels.push(r, g, b, 255);
  };
  push(250, 250, 250, 400);
  push(30, 30, 30, 200);
  push(29, 58, 138, 120);
  push(255, 122, 0, 60);
  const colors = dominantColors(pixels);
  assert.equal(colors.length, 2);
  assert.ok(Math.abs(hexToOklch(colors[0]).h - hexToOklch(brands.darkBlue).h) < 10);
});

test("style choices are optional, validated and rendered as data attributes", () => {
  assert.deepEqual(siteStyleAttributes({}), { data: {}, vars: {} });
  const result = siteStyleAttributes({
    headingFont: "fraunces",
    bodyFont: "inter",
    typeScale: "generous",
    buttonShape: "pill",
    density: "airy",
    imageStyle: "framed",
  });
  assert.equal(result.data["data-ws-heading-font"], "fraunces");
  assert.equal(result.data["data-ws-buttons"], "pill");
  assert.match(result.vars["--font-body"], /CMS Inter/);
  assert.equal(
    siteStyleAttributes({ typeScale: "balanced", buttonShape: "rounded", density: "balanced", imageStyle: "natural" })
      .data["data-ws-type-scale"],
    undefined,
  );
  assert.ok(siteStyleSchema.safeParse({ logo: { url: "/api/media/local/logo.png", alt: "Logo" } }).success);
  assert.ok(!siteStyleSchema.safeParse({ logo: { url: "javascript:alert(1)", alt: "" } }).success);
  assert.ok(!siteStyleSchema.safeParse({ headingFont: "comic-sans" }).success);
  assert.equal(currentPairing({}), "design");
  assert.equal(currentPairing({ headingFont: "outfit", bodyFont: "inter" }), "friendly");
  for (const pairing of FONT_PAIRINGS.slice(1)) assert.ok(pairing.heading && pairing.body);
});

test("design changes are named in plain words for the publication review", () => {
  const before = structuredClone(content) as WebsiteContent;
  const after = structuredClone(before);
  after.config.theme = {
    ...after.config.theme,
    headingFont: "playfair-display",
    brandColor: "#1d3a8a",
    palettes: { ...after.config.theme.palettes, 1: paletteProposals("#1d3a8a")[0].palette },
    logo: { url: "/logo.png", alt: "Logo" },
  };
  assert.deepEqual(
    designChanges(before.config, after.config).map(change => change.label),
    ["Farben", "Schrift", "Logo"],
  );
  assert.deepEqual(designChanges(before.config, before.config), []);
  // Existing content without the new fields and content with them both pass validation.
  assert.ok(websiteSchema.safeParse(before).success);
  const parsed = websiteSchema.parse(after);
  assert.equal(parsed.config.theme.headingFont, "playfair-display");
  assert.equal(parsed.config.theme.logo?.url, "/logo.png");
});

test("the admin stylesheet keeps the accessibility switches of the glass material", () => {
  const css = readFileSync(new URL("../src/styles/cms-glass.css", import.meta.url), "utf8");
  for (const query of [
    "prefers-reduced-transparency: reduce",
    "prefers-contrast: more",
    "prefers-reduced-motion: reduce",
    "prefers-color-scheme: dark",
    "forced-colors: active",
  ])
    assert.ok(css.includes(query), query);
  assert.ok(!/font-size:\s*(?:[0-9]|1[01])px/.test(css), "no admin text below 12 px");
});

test("the publication review names only real design changes", () => {
  const before = structuredClone(content) as WebsiteContent;
  // The saved draft comes back in schema order, the published version in database (JSONB) key order.
  const reordered = JSON.parse(JSON.stringify(before.config), (_key, value) =>
    value && typeof value === "object" && !Array.isArray(value)
      ? Object.fromEntries(Object.entries(value).reverse())
      : value,
  );
  assert.deepEqual(designChanges(before.config, reordered), [], "key order is no change");
  const spelled = structuredClone(before.config);
  spelled.theme.primary = spelled.theme.primary.toUpperCase();
  assert.deepEqual(designChanges(before.config, spelled), [], "the spelling of a colour is no change");
  const written = structuredClone(before.config);
  written.theme.palettes = { ...written.theme.palettes, 3: paletteFor(before.config, 3) };
  assert.deepEqual(designChanges(before.config, written), [], "writing out a design's default palette is no change");
  written.theme.palettes = { ...written.theme.palettes, 3: { ...paletteFor(before.config, 3), accent: "#123456" } };
  assert.deepEqual(
    designChanges(before.config, written).map(change => change.label),
    ["Farben"],
  );
  // The public renderer keeps the review code out of its bundle.
  assert.doesNotMatch(
    readFileSync(new URL("../src/lib/site-style.ts", import.meta.url), "utf8"),
    /designChanges|publication-changes/,
  );
  // The review compares sections and design with the same equality, which knows no order of keys.
  const samePages = structuredClone(before);
  samePages.pages = JSON.parse(JSON.stringify(samePages.pages), (_key, value) =>
    value && typeof value === "object" && !Array.isArray(value)
      ? Object.fromEntries(Object.entries(value).reverse())
      : value,
  );
  assert.deepEqual(contentChanges(before, samePages), [], "key order is no change in a section either");
});
