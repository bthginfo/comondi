import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  backspaceAt,
  enterAt,
  insertBlock,
  insertParts,
  isUntouched,
  isWritten,
  joinBackwards,
  lineShortcut,
  linesAround,
  makeHeading,
  makeQuote,
  makeText,
  partsFromBlocks,
  pictureBlock,
  postWords,
  readPlace,
  setType,
  takeOut,
  tidyText,
  withoutEmptyText,
  writeAfter,
  writePlace,
  type TextChange,
  type TextPlace,
  type WritingTools,
} from "../src/lib/post-writing";
import { createSection } from "../src/lib/section-library";
import { differs } from "../src/components/admin/area/post-state";
import type { BlogPost, Section } from "../src/lib/types";

let count = 0;
const tools: WritingTools = {
  id: () => "neu-" + ++count,
  section: type => ({ ...createSection(type), id: "neu-" + ++count }),
};
const text = (id: string, content: Partial<Section["content"]>): Section => ({
  ...createSection("richtext"),
  id,
  content: { heading: "", text: "", ...content },
});
const main = (section: string): TextPlace => ({ section, field: "text" });
const words = (sections: Section[]) =>
  sections.map(({ type, content }) => [
    type,
    content.heading,
    content.quote ?? content.text ?? "",
    ...(content.items ?? []).map(item => [item.title, item.text]),
  ]);

test("whole lines are found around the caret and around a selection", () => {
  const value = "Erster Absatz.\n\nZwischenruf\n\nLetzter Absatz.";
  assert.deepEqual(linesAround(value, 20, 20), {
    before: "Erster Absatz.",
    lines: "Zwischenruf",
    after: "Letzter Absatz.",
  });
  assert.equal(linesAround(value, 3, 3).before, "");
  // A selection that ends right behind the line break still means the line before it.
  assert.equal(linesAround(value, 16, 28).lines, "Zwischenruf");
});

test("a line becomes a heading in the text, and the heading becomes a line again", () => {
  const start = [text("a", { text: "Vorher.\n\nHolz und Licht\n\nNachher." })];
  const made = makeHeading(start, main("a"), 12, 12, false, tools);
  assert.deepEqual(words(made.sections), [["richtext", "", "Vorher.", ["Holz und Licht", "Nachher."]]]);
  const focus = made.focus as { place: TextPlace; offset: number };
  assert.equal(readPlace(made.sections, focus.place), "Holz und Licht");
  const back = makeText(made.sections, focus.place);
  assert.equal(back.sections[0].content.text, "Vorher.\n\nHolz und Licht\n\nNachher.");
  assert.equal(back.sections[0].content.items?.length, 0);
});

test("a large heading opens a new part and takes the following entries along", () => {
  const start = [
    text("a", {
      heading: "Anfang",
      text: "Eins.\n\n## Zweiter Teil\n\nZwei.",
      items: [{ id: "x", title: "Später", text: "Drei." }],
    }),
  ];
  const { sections } = makeHeading(start, main("a"), 10, 10, true, tools);
  assert.deepEqual(words(sections), [
    ["richtext", "Anfang", "Eins."],
    ["richtext", "Zweiter Teil", "Zwei.", ["Später", "Drei."]],
  ]);
  // The first line of a part without a heading becomes its heading; nothing empty stays behind.
  const top = makeHeading([text("b", { text: "Titel\n\nText." })], main("b"), 0, 0, true, tools);
  assert.deepEqual(words(top.sections), [["richtext", "Titel", "Text."]]);
});

test("a heading with a link keeps its place, because text alone cannot hold the link", () => {
  const start = [text("a", { items: [{ id: "x", title: "Mehr", text: "", href: "/mehr" }] })];
  assert.equal(makeText(start, { section: "a", item: "x", field: "heading" }).sections, start);
});

test("backspace at the beginning joins with the part before, but never swallows a picture", () => {
  const joined = joinBackwards(
    [text("a", { text: "Eins." }), text("b", { text: "Zwei.", items: [{ id: "x", title: "T", text: "Drei." }] })],
    main("b"),
  );
  assert.deepEqual(words(joined.sections), [["richtext", "", "Eins.\n\nZwei.", ["T", "Drei."]]]);
  assert.deepEqual(joined.focus, { place: { section: "a", field: "text" }, offset: 7 });
  const picture = { ...createSection("gallery"), id: "bild" };
  const kept = joinBackwards([picture, text("b", { text: "Zwei." })], main("b"));
  assert.equal(kept.sections.length, 2);
  assert.deepEqual(kept.focus, { section: "bild" });
});

test("a block stands exactly where the caret was", () => {
  const picture = { ...createSection("gallery"), id: "bild" };
  const start = [text("a", { heading: "Kapitel", text: "Vorher.\n\nNachher." })];
  const { sections } = insertBlock(start, main("a"), 9, 9, picture, tools);
  assert.deepEqual(
    sections.map(section => section.id === "bild" || section.content.text),
    ["Vorher.", true, "Nachher."],
  );
  assert.equal(sections[0].content.heading, "Kapitel");
  // In an empty text the block takes its place.
  assert.equal(insertBlock([text("a", {})], main("a"), 0, 0, picture, tools).sections.length, 1);
});

test("chosen words become a quote without their quotation marks", () => {
  const value = "Er sagt: „Holz lebt.“ Und lacht.";
  const { sections } = makeQuote([text("a", { text: value })], main("a"), 9, 21, tools);
  assert.deepEqual(words(sections), [
    ["richtext", "", "Er sagt:"],
    ["quote", "", "Holz lebt."],
    ["richtext", "", "Und lacht."],
  ]);
});

test("headings of a pasted document stay headings", () => {
  const { sections } = insertParts(
    [text("a", { text: "Anfang. Ende." })],
    main("a"),
    7,
    7,
    [
      { text: "Eingefügt." },
      { heading: "Kapitel", large: true, text: "Eins." },
      { heading: "Unterpunkt", text: "Zwei." },
    ],
    tools,
  );
  assert.deepEqual(words(sections), [
    ["richtext", "", "Anfang.\n\nEingefügt."],
    ["richtext", "Kapitel", "Eins.", ["Unterpunkt", "Zwei.\n\nEnde."]],
  ]);
});

test("unknown fields survive every change of the text", () => {
  const section = text("a", { text: "Alt", primaryLabel: "Kontakt", primaryHref: "/kontakt" });
  const [changed] = writePlace([section], main("a"), "Neu");
  assert.equal(changed.content.primaryHref, "/kontakt");
  assert.equal(changed.design, section.design);
  assert.equal(writePlace([section], main("a"), "Alt")[0], section);
});

test("a finished post keeps no empty text, but always a place to write", () => {
  assert.equal(withoutEmptyText([text("a", {}), text("b", { text: "Wort" })]).length, 1);
  assert.equal(withoutEmptyText([text("a", {}), text("b", {})]).length, 1);
  const next = writeAfter([{ ...createSection("gallery"), id: "bild" }], "bild", tools);
  assert.equal(next.sections.length, 2);
  assert.ok(isWritten(next.sections[1]));
});

test("words are counted as a reader sees them", () => {
  const hidden = { ...text("b", { text: "nicht gezählt" }), visible: false };
  assert.equal(
    postWords({ excerpt: "Zwei Wörter", sections: [text("a", { text: "Ein 3-Zimmer-Umbau." }), hidden] }),
    4,
  );
});

const apply = (text: string, change: TextChange | null) =>
  change ? text.slice(0, change.from) + change.insert + text.slice(change.to) : text;

test("Enter begins a paragraph, continues a list and ends it at an empty point", () => {
  assert.equal(apply("Eins zwei", enterAt("Eins zwei", 4)), "Eins\n\nzwei");
  assert.equal(apply("Eins", enterAt("Eins", 4)), "Eins\n\n");
  assert.equal(apply("Eins\n\n", enterAt("Eins\n\n", 6)), "Eins\n\n", "one empty paragraph is enough");
  assert.equal(apply("– Holz", enterAt("– Holz", 6)), "– Holz\n– ");
  assert.equal(apply("9. Holz", enterAt("9. Holz", 7)), "9. Holz\n10. ");
  assert.equal(apply("– Holz\n– ", enterAt("– Holz\n– ", 9)), "– Holz\n\n");
  assert.equal(apply("2020 war gut", enterAt("2020 war gut", 12)), "2020 war gut\n\n", "a year is not a list");
});

test("Backspace joins paragraphs and leaves single characters to the browser", () => {
  assert.equal(apply("Eins\n\nzwei", backspaceAt("Eins\n\nzwei", 6)), "Einszwei");
  assert.equal(backspaceAt("Eins\nzwei", 5), null);
  assert.equal(backspaceAt("Eins", 4), null);
});

test("signs at the beginning of a line name what it is", () => {
  assert.deepEqual(lineShortcut("Text\n\n## ", 9), { kind: "heading", from: 6, to: 9 });
  assert.equal(lineShortcut("### ", 4)?.kind, "subheading");
  assert.equal(lineShortcut("> ", 2)?.kind, "quote");
  assert.equal(lineShortcut("Nummer # ", 9), null);
});

test("quotation marks, dashes and dots are set while typing", () => {
  const typed = (text: string) => apply(text, setType(text, text.length));
  assert.equal(typed('Er sagt: "'), "Er sagt: „");
  assert.equal(typed('Er sagt: „Holz"'), "Er sagt: „Holz“");
  assert.equal(typed("Und dann ..."), "Und dann …");
  assert.equal(typed("Holz - "), "Holz – ");
  assert.equal(typed("- "), "– ");
  assert.equal(typed("3-"), "3-", "a hyphen inside a word stays");
  assert.equal(typed("https://beispiel.de/a"), "https://beispiel.de/a");
});

test("a finished text has no blank ends and no holes", () => {
  assert.equal(tidyText("\n\nEins  \n\n\n\nzwei\n"), "Eins\n\nzwei");
});

test("a pasted document keeps headings, paragraphs and points", () => {
  assert.deepEqual(
    partsFromBlocks([
      { tag: "p", text: "Vorweg." },
      { tag: "h2", text: "Erster\nTeil" },
      { tag: "p", text: "Text." },
      { tag: "li", text: "Eins" },
      { tag: "li", text: "Zwei" },
      { tag: "p", text: "Danach." },
      { tag: "h3", text: "Klein" },
      { tag: "p", text: " " },
    ]),
    [
      { text: "Vorweg." },
      { heading: "Erster Teil", large: true, text: "Text.\n\n– Eins\n– Zwei\n\nDanach." },
      { heading: "Klein", text: "" },
    ],
  );
});

/* ---------- Nothing written gets lost ---------- */

const admin = (file: string) => readFileSync("src/components/admin/" + file, "utf8");
/** Every call of a function in a source, with everything between its brackets. */
const calls = (source: string, name: string) => {
  const found: string[] = [];
  for (let at = source.indexOf(name + "("); at >= 0; at = source.indexOf(name + "(", at + 1)) {
    let end = at + name.length,
      depth = 0;
    do depth += source[end] === "(" ? 1 : source[end] === ")" ? -1 : 0;
    while (++end < source.length && depth);
    found.push(source.slice(at, end));
  }
  return found;
};
const sheet = (parts: Partial<BlogPost> = {}): BlogPost => ({
  id: "beitrag",
  slug: "",
  title: "",
  excerpt: "",
  author: "Beispielbetrieb",
  date: "2026-12-24",
  updatedAt: "2026-12-24T10:00:00.000Z",
  status: "draft",
  sections: [text("a", {})],
  seo: { title: "", description: "" },
  ...parts,
});

test("a new post counts as empty only while nothing at all stands on it: its title alone keeps it", () => {
  assert.equal(isUntouched(sheet()), true);
  assert.equal(isUntouched(sheet({ title: "  ", excerpt: "\n", sections: [] })), true);
  const written: Partial<BlogPost>[] = [
    { title: "Neue Öffnungszeiten" },
    { excerpt: "Ab Januar auch samstags." },
    { cover: { src: "/bild.jpg", alt: "", position: "50% 50%" } },
    { seo: { title: "", description: "Für Google" } },
    { sections: [text("a", { text: "Ein Satz." })] },
    // A picture that is still on its way has its place already.
    { sections: [text("a", {}), pictureBlock([], tools)] },
  ];
  for (const parts of written) assert.equal(isUntouched(sheet(parts)), false, JSON.stringify(parts));
  // Leaving the paper throws an empty sheet away, and the button „Sichern“ is missing on one: both ask the same.
  for (const file of ["blog-manager.tsx", "area/post-writer.tsx"])
    assert.match(admin(file), /\bisUntouched\(post\)/, file);
});

test("a removed part comes back into what was written since, at the place it had", () => {
  const ids = (sections: Section[]) => sections.map(section => section.id).join(" ");
  const part: Section = { ...createSection("cta"), id: "b" };
  const before = [text("a", { text: "Anfang und Schluss" }), part, text("c", { text: "Ende" })];
  const out = takeOut(before, "b")!;
  assert.equal(ids(out.sections), "a c");
  assert.equal(out.before.id, "a");
  // Somebody goes on writing: a quote cuts the text above in two, the text below gets another sentence.
  const quote: Section = { ...createSection("quote"), id: "q" };
  const since = insertBlock(
    writePlace(out.sections, main("c"), "Ende. Und noch ein Satz."),
    main("a"),
    6,
    6,
    quote,
    tools,
  ).sections;
  const back = out.back(since);
  assert.equal(ids(back), ids(since).replace(" c", " b c"));
  assert.equal(back.at(-1)?.content.text, "Ende. Und noch ein Satz.");
  assert.equal(
    back.find(section => section.id === "b"),
    part,
  );
  assert.equal(out.back(back), back, "a second time changes nothing");
  // Its neighbours may be gone as well.
  assert.equal(ids(out.back([since[0], quote])), "a b q");
  assert.equal(ids(out.back([quote, text("d", {})])), "q b d");
  assert.equal(ids(out.back([])), "b");
  assert.equal(
    ids(takeOut(before, "c")!.back([...out.sections.slice(0, 1), quote])),
    "a q c",
    "the last one stays last",
  );
  assert.equal(takeOut(before, "nirgends"), null);
});

test("the way back of a removal changes the post as it stands by then", () => {
  const writer = admin("area/post-writer.tsx"),
    desk = admin("area/writing-desk.tsx");
  // One step back would take the last words instead of the removal, a remembered state everything written since.
  for (const call of calls(writer, "undo.show")) assert.doesNotMatch(call, /desk\.current\?\.undo|update\(/);
  assert.match(writer, /onRemoved=\{\(text, back\) => undo\.show\(text, \(\) => amend\(back\)\)\}/);
  assert.match(writer, /desk\.current \? desk\.current\.amend\(run\) : onChange\(run\(newest\.current\)\)/);
  const removals = calls(desk, "onRemoved");
  assert.equal(removals.length, 2);
  for (const removal of removals) assert.match(removal, /, now => \(\{ \.\.\.now, /);
});

test("words that wait for an answer of the server go to the frame when somebody leaves the posts", () => {
  const manager = admin("blog-manager.tsx");
  const leaving = manager.match(/useEffect\(\s*\(\) => \(\) => \{([\s\S]*?)\n {4}\},\s*\[\],/)?.[1] ?? "";
  // An effect of its own kind: it ends after the paper has handed over its last words (a layout effect).
  assert.match(leaving, /if \(!waiting\.current\.length\) return;/);
  assert.match(leaving, /hand\.current\(latest\.current\);/);
});

test("a post comes back online by itself only as long as it says what stood there", () => {
  const post = sheet({ title: "Holz", status: "published" });
  // What the server changes by taking it down is no change of the post.
  assert.equal(differs({ ...post, status: "draft", updatedAt: "2026-12-24T11:00:00.000Z" }, post), false);
  assert.equal(differs({ ...post, title: "Holz und Leim" }, post), true);
  const manager = admin("blog-manager.tsx");
  const down = manager.slice(manager.indexOf("async function takeDown("), manager.indexOf("async function showBlog("));
  assert.match(down, /!differs\(draft, online\)/);
  assert.ok(down.indexOf("const back = same();") < down.indexOf('act("unpublish"'), "asked before the post goes");
  assert.match(down, /same\(\)\s*\? void act\("publish", id\)/, "and once more when somebody takes the way back");
  // The hint closes before it runs, otherwise it would close the message that explains this.
  assert.match(admin("area/area.tsx"), /onClose\(\);\s*entry\.undo\?\.\(\);/);
  // No other place publishes as a way back.
  assert.equal(manager.match(/act\("publish"/g)?.length, 2);
  for (const call of calls(admin("area/post-writer.tsx"), "undo.show")) assert.doesNotMatch(call, /onPublish/);
});

test("while the blog is switched off nothing about a post says „online“", () => {
  const writer = admin("area/post-writer.tsx"),
    overview = admin("area/post-overview.tsx");
  for (const words of ["Jetzt online", "Online, Änderungen noch nicht"])
    assert.match(writer, new RegExp(`visible \\? t\\("${words}"\\)`), words);
  assert.match(writer, /\) : visible \? \(\s*<StateLine tone="online">/);
  assert.match(
    writer,
    /\{visible && online && post\.status === "published" && \(/,
    "no link to a page that is not there",
  );
  assert.ok(writer.indexOf(") : !visible ? (") < writer.indexOf('t("Online ansehen")'));
  assert.match(overview, /visible \? "\{n\} Beiträge online" : "\{n\} Beiträge fertig"/);
  // What visitors see decides, not a switch in the draft that nobody has applied yet.
  assert.match(admin("blog-manager.tsx"), /site\.published\.config\.blog \?\? defaultBlog/);
});
