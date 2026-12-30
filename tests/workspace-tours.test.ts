import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { cardPosition } from "../src/components/admin/guided-tour";

const sources = (directory: string): string[] =>
  readdirSync(directory, { withFileTypes: true }).flatMap(entry =>
    entry.isDirectory()
      ? sources(path.join(directory, entry.name))
      : /\.tsx?$/.test(entry.name)
        ? [path.join(directory, entry.name)]
        : [],
  );
const files = new Map(sources("src/components").map(file => [file, readFileSync(file, "utf8")]));

/** The tours of the workspace, each with the place where it names what it lights up. */
const tours: Record<string, RegExp> = {
  "src/components/admin/guided-tour.tsx": /selectors: \[([^\n]*)\],?\n/g,
  "src/components/admin/flyers/tour.tsx": /\btarget: ([^\n]*),\n/g,
  "src/components/club/member/member-onboarding.tsx": /^ {2}[a-z]+: ("[.[][^\n]*"),$/gm,
};
/** The single conditions of a selector: `[data-x="y"]`, `[data-x]` and `.class`. */
const conditions = (selector: string) => selector.match(/\[data-[\w-]+(?:="[^"]*")?\]|\.[a-z][\w-]*/g) ?? [];
/** Whether an element with it is written anywhere, as an attribute or as a property handed to a component. */
function written(condition: string, without: string) {
  const attribute = /^\[(data-[\w-]+)(?:="([^"]*)")?\]$/.exec(condition);
  const name = condition.slice(1);
  const pattern = !attribute
    ? new RegExp(`(?<![\\w.-])${name}(?![\\w-])`)
    : attribute[2] === undefined
      ? new RegExp(`(?<!\\[)\\b${attribute[1]}(?![\\w-])(?!\\])`)
      : new RegExp(`(?<!\\[)"?${attribute[1]}"?(?:=|: )"${attribute[2]}"(?!\\])`);
  return [...files].some(([file, text]) => file !== without && pattern.test(text));
}

test("every place a tour lights up exists", () => {
  for (const [file, places] of Object.entries(tours)) {
    const found = [...(files.get(file) ?? "").matchAll(places)].flatMap(match =>
      [...match[1].matchAll(/'([^']*)'|"([^"]*)"/g)].map(text => text[1] ?? text[2]),
    );
    assert.ok(found.length >= 5, `${file}: ${found.length} places`);
    for (const selector of found) {
      const parts = conditions(selector);
      assert.ok(parts.length, `${file}: ${selector}`);
      for (const part of parts) assert.ok(written(part, file), `${file}: nothing has ${part}`);
    }
  }
});

test("what a tour asks of a view is heard there", () => {
  const all = [...files.values()].join("\n");
  const asked = new Set([...all.matchAll(/new CustomEvent(?:<[^>]*>)?\("(hp:tour-[\w-]+)"/g)].map(match => match[1]));
  assert.deepEqual([...asked].sort(), ["hp:tour-editor", "hp:tour-settings"]);
  for (const name of asked) assert.ok(all.includes(`addEventListener("${name}"`), name);
});

test("the card of the tour never stands on the heading of the page it explains", () => {
  const box = (left: number, top: number, right: number, bottom: number) => ({
    left,
    top,
    width: right - left,
    height: bottom - top,
  });
  // Measured in the editor: the window, the card, the lit page and the words of its heading.
  for (const [viewport, card, page, words] of [
    [{ width: 1440, height: 900 }, { width: 380, height: 266 }, box(226, 46, 1432, 892), box(310, 225, 1104, 437)],
    [{ width: 1280, height: 720 }, { width: 380, height: 294 }, box(226, 46, 1272, 712), box(303, 204, 986, 387)],
    [{ width: 390, height: 844 }, { width: 366, height: 280 }, box(8, 46, 382, 836), box(23, 177, 367, 269)],
  ] as const) {
    const { left, top } = cardPosition(page, viewport, card, words);
    const beside =
      left + card.width <= words.left ||
      left >= words.left + words.width ||
      top + card.height <= words.top ||
      top >= words.top + words.height;
    assert.ok(beside, `${viewport.width}: the card stands at ${left}, ${top}`);
    assert.ok(left >= 0 && top >= 0 && left + card.width <= viewport.width && top + card.height <= viewport.height);
  }
  // Where there is room beside a place, the card stands there and not in a corner.
  const { left, top } = cardPosition(
    box(258, 134, 938, 616),
    { width: 1440, height: 900 },
    { width: 380, height: 294 },
  );
  assert.deepEqual([left, top], [956, 228]);
});
