import test from "node:test";
import assert from "node:assert/strict";
import { contrast, deriveCmsAccent } from "../src/lib/cms-accent";
import { CLUB_THEMES } from "../src/lib/club/appearance-model";
import {
  clubPalette,
  clubPaletteFromCms,
  clubPaletteVariables,
  teamPaint,
  type ClubTokens,
} from "../src/lib/club/palette";

// Every pair of colours the member area and the club administration set text in, for each theme, by day and by night.
function check(name: string, tokens: ClubTokens) {
  const pairs: [keyof ClubTokens, (keyof ClubTokens)[], number][] = [
    ["ink", ["paper", "card", "sunken", "tint"], 7],
    ["ink2", ["paper", "card"], 5.5],
    ["muted", ["paper", "card", "sunken"], 4.5],
    ["link", ["paper", "card"], 4.5],
    ["danger", ["paper", "card"], 4.5],
    ["success", ["paper", "card"], 4.5],
    ["warning", ["paper", "card"], 4.5],
    ["onStage", ["stage"], 6],
    ["onStage2", ["stage"], 4.5],
    ["onGround", ["ground", "groundActive"], 7],
    ["onGround2", ["ground"], 4.5],
    ["onAccent", ["accent", "accentHover"], 4.5],
    ["edge", ["paper", "card"], 3],
  ];
  for (const [text, backgrounds, ratio] of pairs)
    for (const background of backgrounds) {
      const value = contrast(tokens[text], tokens[background]);
      assert(value >= ratio, `${name}: ${text} on ${background} ${value.toFixed(2)} < ${ratio}`);
    }
}

test("every theme keeps its contrast by day and by night", () => {
  for (const theme of CLUB_THEMES) {
    const palette = clubPalette(theme);
    check(theme + " light", palette.light);
    check(theme + " dark", palette.dark);
    for (const tokens of [palette.light, palette.dark]) {
      assert(contrast(tokens.accent, tokens.stage) >= 3, theme + ": the answer stands out from the stage");
      assert(contrast(tokens.onAccent2, tokens.accent) >= 4.5, theme + ": second line on the accent");
    }
    assert.notEqual(palette.light.stage, palette.light.ground);
  }
  assert.equal(new Set(CLUB_THEMES.map(theme => clubPalette(theme).light.stage)).size, CLUB_THEMES.length);
});

test("the administration inside the CMS takes the colours of the website", () => {
  for (const brand of [{ primary: "#10241d", accent: "#dbf47e" }, { primary: "#1b2a4a", accent: "#e4572e" }, {}]) {
    const palette = clubPaletteFromCms(deriveCmsAccent(brand));
    check("cms light " + JSON.stringify(brand), palette.light);
    check("cms dark " + JSON.stringify(brand), palette.dark);
  }
});

test("numbers on any shirt can be read, white and yellow shirts included", () => {
  for (const color of ["#ffffff", "#000000", "#ffe600", "#d98200", "#0f7a4a", "#c2314b", "#1f5fbf", "#808080"]) {
    const paint = teamPaint(color);
    assert(contrast(paint.ink, paint.shirt) >= 4.5, color + " number " + contrast(paint.ink, paint.shirt));
    assert(contrast(paint.light, "#ffffff") >= 4.5, color + " text on light paper");
    assert(contrast(paint.dark, "#16211c") >= 4.5, color + " text on dark paper");
  }
  assert.equal(teamPaint("red").shirt, teamPaint(undefined).shirt, "anything but a hex colour takes the default shirt");
});

test("the variables carry both appearances under stable names", () => {
  const variables = clubPaletteVariables(clubPalette("pitch"));
  for (const name of [
    "paper",
    "card",
    "line-strong",
    "ink-2",
    "on-stage",
    "on-stage-2",
    "ground-active",
    "danger-tint",
  ])
    for (const scheme of ["l", "d"]) assert.match(variables[`--club-${scheme}-${name}`] ?? "", /^#[\da-f]{6}$/, name);
});
