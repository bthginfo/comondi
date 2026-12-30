import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { adminModuleEnglish } from "../src/lib/admin-i18n/modules.en";
import { adminWorkspaceEnglish } from "../src/lib/admin-i18n/workspace.en";
import { ANIMATION_NAMES, ARTWORK_NAMES, SHAPE_NAMES, TRANSITION_NAMES } from "../src/lib/social/editing";
import { PLATFORM_GUIDES } from "../src/lib/social/publishing/platforms";
import { FORMATS } from "../src/lib/social/model";
import { exportProgressText } from "../src/lib/social/export";
import { PUBLICATION_LABELS, type PublicationRecord } from "../src/lib/social/publishing/model";
import { PLANNER_SCOPES } from "../src/lib/social/publishing/planner-view";
import { stateWords } from "../src/components/social/planner-words";

// The Social Studio and the post planner speak the CMS language: German is the source text, English comes from the
// catalogue. Notices, errors, confirmations and export progress are set as German texts and translated where they are
// shown, so every such text needs an entry.

const english = (key: string) => adminWorkspaceEnglish.some(texts => Object.hasOwn(texts, key));
const read = (file: string) => readFileSync(file, "utf8");
// The two tools and the room they share with the Design Studio.
const components = ["src/components/social", "src/components/admin/studio"].flatMap(folder =>
  readdirSync(folder)
    .filter(name => /\.tsx?$/.test(name))
    .map(name => path.join(folder, name)),
);
// Client code of the studio whose error and progress texts reach the screen.
const library = ["export", "render", "editing", "model", "video-frames", "video-input", "video-model", "video-upload"]
  .map(name => `src/lib/social/${name}.ts`)
  .concat(["model", "reference", "planner-view", "time"].map(name => `src/lib/social/publishing/${name}.ts`));

/** Double-quoted literals that read like German interface text: an umlaut or a sentence with several words. */
function germanTexts(source: string): string[] {
  const found: string[] = [];
  for (const match of source.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/"((?:[^"\\\n]|\\.)*)"/g)) {
    const text = JSON.parse(`"${match[1]}"`) as string;
    if (/^[@./#]|^https?:|[{}<>=]|^\s|\s$/.test(text.replace(/\{\w+\}/g, ""))) continue;
    if (/[äöüÄÖÜß]/.test(text) || /^[A-ZÄÖÜ][a-zäöüß]+ .+[.?!…]$/.test(text)) found.push(text);
  }
  return found;
}
// Starting content of new layers and the name of a first connection are content, written in the website's language.
const CONTENT = new Set([
  "Ihre nächste Idee.",
  "Das macht den Unterschied.",
  "Hier ist Platz für Ihre Botschaft. Kurz, verständlich und persönlich.",
]);

test("every German text of the Social Studio and the planner has an English translation", () => {
  const missing = new Set<string>();
  let count = 0;
  for (const file of [...components, ...library])
    for (const text of germanTexts(read(file))) {
      count++;
      if (!CONTENT.has(text) && !english(text)) missing.add(`${file}: ${text}`);
    }
  assert(count > 400, `${count} texts found`);
  assert.deepEqual([...missing], []);
});

test("names of shapes, artworks, animations, transitions, formats and planning states are translated", () => {
  const names = [
    ...Object.values(SHAPE_NAMES),
    ...Object.values(ARTWORK_NAMES),
    ...Object.values(ANIMATION_NAMES),
    ...Object.values(TRANSITION_NAMES),
    ...FORMATS.map(item => item.label),
    ...Object.values(PUBLICATION_LABELS),
    ...PLANNER_SCOPES.map(item => item.label),
    "Vorlagen",
    "Formen",
    "Medien",
    "Marke",
    "Ebenen",
    "Freigegeben",
    "Ohne Termin",
    // "Hinweise zum Versand": what to do by hand on each channel.
    ...Object.values(PLATFORM_GUIDES).map(guide => guide.manualHint),
  ];
  // Words that are the same in both languages need no entry.
  const same = new Set(["Browser", "Workflow", "Orbit", "Cursor", "Chat", "Ring", "Plus", "Ticket", "Zoom"]);
  assert.deepEqual(
    names.filter(name => !same.has(name) && !/^(Instagram Portrait|Story \/ Reel)$/.test(name) && !english(name)),
    [],
  );
  const library = read("src/components/social/studio-library.tsx");
  assert.match(library, /aria-label=\{t\(SHAPE_NAMES\[shape\]\)\}/);
  assert.match(library, /<span>\{t\(ARTWORK_NAMES\[name\]\)\}<\/span>/);
  const studio = read("src/components/social/social-studio.tsx");
  assert.match(studio, /t\(LIBRARY_TITLES\[library\]\)/, "titles of the library sheets");
  assert.match(studio, /title=\{t\(TRAY_TITLES\[tray\]\)\}/, "titles of the small sheets");
  const bar = read("src/components/social/studio-bar.tsx");
  assert.match(bar, /<strong>\{t\(PLAIN_FORMATS\[item\.id\]\)\}<\/strong>/, "format list");
  for (const source of [bar, read("src/components/social/social-inspector.tsx")]) {
    assert.match(source, /\{t\(ANIMATION_NAMES\[value\]\)\}/);
    assert.match(source, /\{t\(TRANSITION_NAMES\[value\]\)\}/);
  }
  const board = read("src/components/social/planner-board.tsx");
  assert.match(board, /label: t\(item\.label\), count: counts\[item\.key\]/);
  assert.match(board, /t\(stateWords\(item\)\)/);
});

test("the planner says in plain words what happens with a post, for every status and in both languages", () => {
  const said = new Set<string>();
  for (const status of Object.keys(PUBLICATION_LABELS) as PublicationRecord["status"][])
    for (const delivery of ["manual", "automatic"] as const)
      for (const scheduledAt of [null, "2027-01-04T09:00:00.000Z"])
        for (const approval of [undefined, {}]) {
          const words = stateWords({
            status,
            delivery,
            scheduledAt,
            approval,
            process: {},
          } as unknown as PublicationRecord);
          assert.ok(english(words), `${status}: ${words}`);
          said.add(words);
        }
  assert.ok(said.size >= 12, [...said].join(", "));
});

test("notices, errors, confirmations and progress are translated where they are shown", () => {
  for (const file of components) {
    const source = read(file);
    // The box of the browser speaks its own language and looks foreign: questions are dialogs of the CMS.
    if (!file.endsWith("connector-setup.tsx"))
      assert.doesNotMatch(source, /window\.(?:confirm|alert|prompt)\(/, `${file}: question outside the CMS`);
    assert.doesNotMatch(source, /window\.confirm\(\s*["`]/, `${file}: confirm without t(…)`);
    // State that holds a German message is never put into the markup as it is.
    assert.doesNotMatch(source, />\s*\{(?:error|notice|exportError)\}\s*</, `${file}: untranslated message`);
    assert.doesNotMatch(
      source,
      /^\s*\{(?:error|notice|exportError|progress|progress\.label)\}$/m,
      `${file}: untranslated message`,
    );
  }
  const studio = read("src/components/social/social-studio.tsx");
  assert.match(studio, /<p>\{t\(error\)\}<\/p>/);
  assert.match(read("src/components/social/studio-export.tsx"), /label: exportProgressText\(progress\.label, t\)/);
  assert.doesNotMatch(studio, /\?nderungen/, "a broken umlaut in a notice");
  assert.doesNotMatch(read("src/components/social/post-planner.tsx"), /exportieren \?"/, "a broken ellipsis");
  // Progress of the export library comes in parts; each part is translated on its own.
  const t = (message: string, values?: Readonly<Record<string, string | number>>) =>
    (adminModuleEnglish[message] ?? message).replace(/\{(\w+)\}/g, (all, name: string) =>
      values && Object.hasOwn(values, name) ? String(values[name]) : all,
    );
  assert.equal(exportProgressText("2 / 3 · Schriften und Medien laden", t), "2 / 3 · Loading fonts and media");
  assert.equal(exportProgressText("ZIP ist bereit", t), "ZIP is ready");
  assert.equal(exportProgressText("PNG · 40 %", t), "PNG · 40 %");
  assert.equal(exportProgressText("", t), "");
});

test("the planner shows the manual publishing hint and closes its export menu after a choice", () => {
  const planner = read("src/components/social/post-planner.tsx");
  assert.match(planner, /\? t\(selectedGuide\.manualHint\)/);
  // The shared menu closes on every choice unless an entry keeps it open.
  const kit = read("src/components/admin/admin-kit.tsx");
  assert.match(kit, /keepOpen/);
  for (const format of ["csv", "ics", "text"]) {
    const entry = planner.match(new RegExp(`<MenuItem[^<]*?exportPlans\\("${format}"\\)`))?.[0];
    assert.ok(entry, format);
    assert.doesNotMatch(entry, /keepOpen/, format);
  }
});

test("a post reaches another day without dragging", () => {
  // WCAG 2.5.7: the menu of every post offers what dragging does, and the calendar can be undone.
  const board = read("src/components/social/planner-board.tsx");
  assert.match(board, /t\("Verschieben auf …"\)/);
  assert.match(board, /t\("Termin entfernen"\)/);
  assert.match(read("src/components/social/post-planner.tsx"), /undo\.show\(/);
});

test("on touch devices the controls of studio and planner are at least 44 px", () => {
  const coarse = (file: string) =>
    [...read(file).matchAll(/@media \(pointer: coarse\)[^{]*\{([\s\S]*?)\n\}/g)].map(match => match[1]).join("\n");
  const rules = (source: string) =>
    [...source.matchAll(/([^{}]+)\{([^}]*)\}/g)].map(([, selector, body]) => ({
      selectors: selector.split(",").map(part => part.trim()),
      body,
    }));
  const size = (file: string, selector: string, property: string) => {
    const values = rules(coarse(file))
      .filter(rule => rule.selectors.includes(selector))
      .flatMap(rule => [...rule.body.matchAll(new RegExp(`(?:^|\\s)(?:min-)?${property}: (\\d+)px`, "g"))])
      .map(match => Number(match[1]));
    return Math.max(0, ...values);
  };
  const planner = "src/components/social/planner.module.css";
  for (const [selector, property] of [
    [".add", "height"],
    [".add", "width"],
    [".numbers button", "height"],
    [".rest", "height"],
    [".moveDays button", "height"],
    [".accounts footer button", "height"],
  ])
    assert.ok(size(planner, selector, property) >= 44, `${selector} ${property}`);
  // The days above the agenda on a phone are that high on every device.
  assert.match(read(planner), /\.strip button \{[^}]*min-height: 64px;/);
  const studio = "src/components/social/social.module.css";
  for (const selector of [".mini", ".chips button", ".swatch", ".player button", ".fonts button"])
    assert.ok(size(studio, selector, "height") >= 44, selector);
  const channels = "src/styles/connector-setup.css";
  assert.ok(size(channels, ".connector-setup button", "height") >= 44, "channels");
  for (const file of [planner, studio, channels])
    assert.doesNotMatch(coarse(file), /min-(height|width): (3\d|4[0-3])px/, file);
  const room = "src/components/admin/studio/studio.module.css";
  assert.ok(size(room, ".groundButton", "height") >= 44, "head of the workroom");
});
