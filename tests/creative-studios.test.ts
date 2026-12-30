import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { deckLanguage } from "../src/components/admin/presentations/deck-language";
import { needsTools, nearby } from "../src/components/admin/studio/overview";
import { NEW_TITLES, givenTitle } from "../src/components/social/design-title";
import { postTime, withDay, withHour } from "../src/components/social/planner-words";
import { adminFlyerEnglish } from "../src/lib/admin-i18n/flyers.en";
import { adminWorkspaceEnglish } from "../src/lib/admin-i18n/workspace.en";
import { startDeckOf } from "../src/lib/presentations/start-decks";
import { studioLanguage } from "../src/lib/site-languages";

// Design Studio, Social Studio, post planner and presentations: what a person has made, named or chosen does not get
// lost on the way.

const read = (file: string) => readFileSync(file, "utf8");
const english = (text: string) => adminWorkspaceEnglish.find(texts => Object.hasOwn(texts, text))?.[text];
/** Every source of the four tools. */
const sources = ["admin/flyers", "admin/presentations", "admin/studio", "social"].flatMap(folder =>
  readdirSync(`src/components/${folder}`, { recursive: true, encoding: "utf8" })
    .filter(file => /\.tsx?$/.test(file))
    .map(file => `src/components/${folder}/${file}`),
);

test("an own template goes only after the same question as a design, and the question says what stays", () => {
  const start = read("src/components/admin/flyers/new-design.tsx");
  // The menu asks; the request sits in what the question runs, and nowhere else.
  assert.match(start, /onDelete=\{\s*isFileTemplate\(template\) && template\.mine \? \(\) => setDeleting\(template\)/);
  assert.equal(start.match(/method: "DELETE"/g)?.length, 1);
  const question = start.slice(start.indexOf("<DeleteDialog"));
  assert.match(question, /onDelete=\{\(\) => removeTemplate\(deleting\)\}/);
  assert.equal(start.match(/removeTemplate\(/g)?.length, 2, "its definition and the question");
  // One dialog for both, so both ask in the same way and stay open when deleting fails.
  const overview = read("src/components/admin/flyers/flyer-studio.tsx");
  for (const source of [start, overview]) assert.match(source, /import \{ DeleteDialog \} from "\.\/delete-dialog"/);
  const dialog = read("src/components/admin/flyers/delete-dialog.tsx");
  assert.match(dialog, /catch \(problem\) \{\s*setError\(errorMessage\(problem, t\)\);/);
  const stays =
    "„{name}“ wird endgültig gelöscht und lässt sich nicht zurückholen. Designs, die Sie damit begonnen haben, bleiben.";
  assert(start.includes(stays));
  for (const text of [stays, "Vorlage löschen?"]) assert(Object.hasOwn(adminFlyerEnglish, text), text);
});

test("search and filter stay within reach as long as one of them is set, however few works are left", () => {
  assert.equal(needsTools(6, "", false), false, "few works need no search");
  assert.equal(needsTools(7, "", false), true);
  assert.equal(needsTools(1, "", true), true, "the last work left the archive: the filter is the way back");
  assert.equal(needsTools(0, "Angebot", false), true);
  assert.equal(needsTools(3, "   ", false), false);
  const uses = {
    "src/components/admin/flyers/flyer-studio.tsx": /needsTools\(flyers\.length, query, filter !== "alle"\)/,
    "src/components/admin/presentations/presentation-studio.tsx":
      /needsTools\(presentations\.length, query, filter !== "all"\)/,
    "src/components/social/studio-start.tsx": /needsTools\(projects\.length, query, kind !== "all"\)/,
  };
  for (const [file, use] of Object.entries(uses)) assert.match(read(file), use, file);
  // A chosen filter keeps its button when nothing is left in it.
  assert.match(read("src/components/admin/flyers/flyer-studio.tsx"), /entry === filter \|\| counts\(entry\) > 0/);
});

test("a design that has just been renamed is fetched again, not opened from what the pointer had fetched", async () => {
  let name = "Alt";
  let asked = 0;
  const designs = nearby(async id => {
    asked += 1;
    return { id, name };
  });
  assert.equal((await designs.get("a")).name, "Alt");
  assert.equal((await designs.get("a")).name, "Alt");
  assert.equal(asked, 1, "the click finds what the pointer has fetched");
  name = "Neu";
  designs.forget("a");
  assert.equal((await designs.get("a")).name, "Neu");
  assert.equal(asked, 2);
  assert.match(
    read("src/components/admin/flyers/flyer-studio.tsx"),
    /onRenamed=\{next => \{\s*designs\.forget\(next\.id\);/,
  );
});

test("a failed fetch is forgotten, but never takes a newer one with it", async () => {
  const waiting: { resolve: (value: string) => void; reject: (reason: Error) => void }[] = [];
  const designs = nearby(() => new Promise<string>((resolve, reject) => waiting.push({ resolve, reject })));
  const first = designs.get("a");
  designs.forget("a");
  const second = designs.get("a");
  waiting[0].reject(new Error("offline"));
  await assert.rejects(first);
  waiting[1].resolve("da");
  assert.equal(await second, "da");
  assert.equal(await designs.get("a"), "da");
  assert.equal(waiting.length, 2, "the newer answer is still there");
  designs.forget("a");
  const third = designs.get("a");
  waiting[2].reject(new Error("offline"));
  await assert.rejects(third);
  void designs.get("a");
  assert.equal(waiting.length, 4, "after a failure the next look asks again");
});

test("a template gives its name only to a design that has none of its own", () => {
  const templates = [{ title: "Neu im Angebot" }, { title: "Drei Tipps" }];
  const inEnglish = (text: string) => ({ "Neuer Beitrag": "New post", "Drei Tipps": "Three tips" })[text] ?? text;
  for (const title of [...Object.values(NEW_TITLES), "Ohne Namen", "Drei Tipps", "New post", "Three tips"])
    assert.equal(givenTitle(title, templates, inEnglish), true, title);
  for (const title of ["Sommerfest 2027", "Neuer Beitrag für Mai", "Drei Tipps, Kopie", ""])
    assert.equal(givenTitle(title, templates, inEnglish), false, title);
  for (const title of new Set(Object.values(NEW_TITLES))) assert(english(title), `${title} has an English text`);
  const studio = read("src/components/social/social-studio.tsx");
  assert.match(studio, /next\.title = t\(NEW_TITLES\[type\]\);/);
  assert.match(studio, /givenTitle\(draft\.title, templates, t\)\)\s+draft\.title = t\(template\.title\);/);
  assert.equal(studio.match(/draft\.title = t\(template\.title\)/g)?.length, 1);
});

test("a day that is empty for a moment does not change the hour", () => {
  let when = postTime("2027-01-07T14:30");
  // Date fields report an empty value while somebody types.
  when = withDay(when, "");
  assert.deepEqual(when, { wall: "", hour: "14:30" });
  when = withDay(when, "2027-01-15");
  assert.deepEqual(when, { wall: "2027-01-15T14:30", hour: "14:30" });
  when = withHour(when, "18:05");
  assert.equal(when.wall, "2027-01-15T18:05");
  assert.equal(withHour(when, "").wall, "2027-01-15T18:05", "an hour that is empty for a moment changes nothing");
  // Without a date from the start, and after "Termin entfernen", a post begins at ten.
  assert.equal(withDay(postTime(""), "2027-01-15").wall, "2027-01-15T10:00");
  const planner = read("src/components/social/post-planner.tsx");
  assert.match(planner, /changeTime\(withDay\(when, event\.target\.value\)\)/);
  assert.match(planner, /onClick=\{\(\) => changeTime\(postTime\(""\)\)\}/);
});

test("nothing on the start page reaches beyond the screen: a phone would widen the room behind the open design", () => {
  // A line of 200vw was cut off for the eye only (clip-path); once the workroom lifts the frame's clipping, it counted
  // for the width of the page, and everything fixed to the window became three screens wide.
  const css = read("src/components/admin/studio/start.module.css").replace(/\/\*[\s\S]*?\*\//g, "");
  assert.doesNotMatch(css, /\d+(?:vw|vi)\b/);
  assert.match(css, /\.works > li\[data-last\]::before \{\s*right: calc\(-1 \* var\(--rest\)\);/);
});

test("the tools ask in their own dialog, never in the browser's box, and the button says what happens", () => {
  assert(sources.length > 60);
  for (const file of sources) assert.doesNotMatch(read(file), /window\s*\.\s*(?:confirm|alert|prompt)\(/, file);
  const dialog = read("src/components/admin/studio/question.tsx");
  assert.match(dialog, /onClose=\{\(\) => open\.answer\(false\)\}/, "Escape and the cross keep everything");
  // Deleting a comment, revoking a link, going back to a version, cutting a connection, closing without saving,
  // dropping entries: each waits for the answer before anything is sent or closed.
  const waits: [string, RegExp][] = [
    ["admin/presentations/panels.tsx", /if \(yes\) await change\(comment, \{\}, "DELETE"\);/],
    ["admin/presentations/panels.tsx", /if \(!yes\) return;\s*setBusy\(version\.id\);/],
    [
      "admin/presentations/panels.tsx",
      /if \(!yes\) return;\s*try \{\s*await api\(`\$\{base\}\/links`, \{ method: "DELETE"/,
    ],
    ["admin/presentations/presentation-editor.tsx", /!saved &&\s*!\(await ask\(\{[\s\S]{0,400}?\}\)\)\s*\)\s*return;/],
    [
      "admin/flyers/flyer-editor.tsx",
      /!\(await saveNow\(\)\) &&\s*!\(await ask\(\{[\s\S]{0,400}?\}\)\)\s*\)\s*return;/,
    ],
    ["social/connector-setup.tsx", /action === "disconnect" &&\s*!\(await ask\(\{[\s\S]{0,400}?\}\)\)\s*\)\s*return;/],
  ];
  for (const [file, pattern] of waits) assert.match(read(`src/components/${file}`), pattern, file);
  assert.equal(read("src/components/social/connector-setup.tsx").match(/await mayDrop\(/g)?.length, 2);
});

test("the tools speak in sentences: no emoji and no facts strung together with dots", () => {
  const files = [...sources, ...["flyers", "presentations", "studio"].map(name => `src/lib/admin-i18n/${name}.en.ts`)];
  for (const file of files) {
    const text = read(file);
    assert.doesNotMatch(text, /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}]/u, file);
    assert.doesNotMatch(text, / · /, file);
  }
});

test("the finished slides speak the website's language from the first picture on", () => {
  // A German website whose seed names English first: only an English copy of its texts makes it an English one.
  type Site = NonNullable<Parameters<typeof deckLanguage>[0]>;
  const german: Site = { defaultWebsiteLanguage: "en" };
  const english = { defaultWebsiteLanguage: "en", locales: { en: {} } } as Site;
  for (const [site, expected] of [
    [german, "de"],
    [english, "en"],
  ] as const) {
    // Before the list of presentations is there and after: the same answer, and it is the server's.
    assert.equal(deckLanguage(site, undefined, "en"), expected);
    assert.equal(deckLanguage(site, studioLanguage(site), "en"), expected);
  }
  assert.equal(startDeckOf("project", deckLanguage(german, undefined, "en"), "").title, "Ein neuer Auftritt");
  // The shelf, a click on it and the dialog take this one answer.
  const studio = read("src/components/admin/presentations/presentation-studio.tsx");
  assert.equal(studio.match(/slideLanguage\b/g)?.length, 4);
  assert.equal(studio.match(/directory\?\.language/g)?.length, 1);
});

test("a preview that is not there yet is a calm place, not a white sheet", () => {
  const studio = read("src/components/admin/presentations/presentation-studio.tsx");
  const styles = read("src/components/admin/presentations/presentations.module.css");
  assert.match(studio, /data-waiting=\{drawn \? undefined : ""\}/);
  assert.match(studio, /onError=\{\(\) => setLost\(entry\.thumbnail\)\}/, "then the title stands on the slide");
  assert.match(styles, /\.coverPlace\[data-waiting\] \{\s*background: var\(--cms-sunken\)/);
});
