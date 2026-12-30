import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import content from "./fixtures/starter-content.json";
import { comondiSectionGuides } from "../src/lib/comondi-sections";
import { createSection, sectionLibrary } from "../src/lib/section-library";
import type { Section, SectionType, WebsiteContent } from "../src/lib/types";

// The fields import their stylesheets; Node only needs the class names of the modules.
createRequire(import.meta.url).extensions[".css"] = module => {
  module.exports = new Proxy({}, { get: (_, name) => (name === "__esModule" ? false : String(name)) });
};

const source = (file: string) => readFileSync("src/components/admin/" + file, "utf8");
const site = (content as unknown as WebsiteContent).config;
const picture = { src: "/assets/bild.webp", alt: "Ein Bild", position: "50% 50%" as const };

/** A section with something in every common field, so that each of them has to appear. */
function full(type: SectionType): Section {
  const section = createSection(type);
  return {
    ...section,
    content: {
      ...section.content,
      heading: "Überschrift",
      subheading: "Zusatz",
      text: "Text",
      primaryLabel: "Erster",
      primaryHref: "/kontakt",
      secondaryLabel: "Zweiter",
      secondaryHref: "/leistungen",
      items: [
        { id: "eins", title: "Ein langer Name, der nie gekürzt werden darf", text: "Beschreibung", image: picture },
        { id: "zwei", title: "", text: "" },
      ],
    },
  };
}
async function panel(section: Section, extra: Record<string, unknown> = {}) {
  const { SectionInspector } = await import("../src/components/admin/section-inspector");
  const none = () => undefined;
  return renderToStaticMarkup(
    createElement(SectionInspector, {
      section,
      site,
      media: [],
      onChange: none,
      onDuplicate: none,
      onDelete: none,
      onUpload: async () => [],
      ...extra,
    } as unknown as Parameters<typeof SectionInspector>[0]),
  );
}

test("the settings of a section follow the page: picture, texts, buttons, entries, and the rest under “Mehr”", async () => {
  const html = await panel({ ...full("hero"), content: { ...full("hero").content, image: picture } });
  const places = ["Was ist zu sehen?", "Überschrift", "Erster Knopf", "Zweiter Knopf", "Porträts im Einstieg", "Mehr<"];
  const found = places.map(word => html.indexOf(word));
  assert.ok(
    found.every(place => place > 0),
    places.filter((_, index) => found[index] < 0).join(", "),
  );
  assert.deepEqual(
    [...found].sort((a, b) => a - b),
    found,
  );
  // The name of the section stands in the head of the panel, which does not scroll; the tabs stay below it.
  assert.doesNotMatch(html, /<h2/);
  assert.match(source("editor/panel.tsx"), /<div className=\{styles\.head\}>\s*<h2>\{title\}<\/h2>/);
  assert.match(source("editor/inspector.module.css"), /\.tabs \{\s*position: sticky;/);
});

test("every section keeps its fields, and an entry shows its picture and its whole name", async () => {
  for (const type of new Set(sectionLibrary.map(entry => entry.type))) {
    const section = full(type);
    if (type === "announcement") continue;
    const html = await panel(section, { selectedItemId: "eins", clubEnabled: false });
    // The subpage sections of co:mondi show exactly their own fields, under the names of their guide.
    const own = comondiSectionGuides[type]?.section;
    for (const label of [
      own?.heading ?? "Überschrift",
      ...(own?.subheading === null ? [] : [own?.subheading ?? "Zusatzzeile"]),
      "Abschnitt sichtbar",
      "Name im Aufbau",
      "Name für Links hierher",
    ])
      assert.ok(html.includes(label), `${type}: ${label}`);
    if (!html.includes("data-collection-entry")) continue;
    assert.match(
      html,
      /data-collection-toggle=""[^>]*aria-expanded="true"[^>]*><span[^>]*><img src="\/assets\/bild\.webp"/,
      type,
    );
    assert.ok(html.includes("Ein langer Name, der nie gekürzt werden darf</span>"), type);
    // Without a title the entry has a number for its picture and is still named.
    assert.ok(html.includes("Eintrag 2"), type);
    for (const act of ["Eintrag nach oben verschieben", "Eintrag nach unten verschieben", "Eintrag verdoppeln"])
      assert.ok(html.includes(act), `${type}: ${act}`);
  }
  const rows = source("collection-manager.module.css");
  assert.doesNotMatch(rows.replace(/\.status \{[^}]*\}/, ""), /text-overflow|line-clamp|white-space: nowrap/);
});

test("a heading broken by hand keeps its lines, and a second button is offered beside a first one", async () => {
  const plain = full("cards");
  const { primaryLabel: _label, primaryHref: _href, secondaryLabel, secondaryHref, ...rest } = plain.content;
  const none = { ...plain, content: { ...rest, heading: "Raum für\nIhr Unternehmen." } } as Section;
  const html = await panel(none);
  assert.match(html, /<textarea[^>]*>Raum für\nIhr Unternehmen\.<\/textarea>/);
  assert.ok(html.includes("Knopf hinzufügen") && !html.includes("Zweiten Knopf hinzufügen"));
  const one = await panel({ ...none, content: { ...none.content, primaryLabel: "Erster" } });
  assert.ok(one.includes("Erster Knopf") && one.includes("Zweiten Knopf hinzufügen"));
  // Whatever is stored stays reachable, also a second button without a first one.
  const second = await panel({ ...none, content: { ...none.content, secondaryLabel, secondaryHref } });
  assert.ok(second.includes("Knopf hinzufügen") && second.includes("Zweiter Knopf"));
});

test("the settings speak everyday language and show looks as drawings instead of lists of words", () => {
  const files = ["section-inspector.tsx", "section-inspector-controls.tsx", "section-copy-fields.tsx"]
    .map(source)
    .join("");
  for (const word of [
    "Schaltfläche",
    "Sprungmarke",
    "Übersetzungskennung",
    "SEO-Titel",
    "noindex.",
    "Ausgewählter Abschnitt",
    "Textfelder bei Bedarf",
    "Abschnitt-Einstellungen",
  ])
    assert.ok(!files.includes(word), word);
  const looks = source("section-inspector-controls.tsx");
  for (const key of ["heroLayout", "imageSide", "columns", "align", "width", "spacing"])
    assert.match(looks, new RegExp(`onChange=\\{value => design\\("${key}", `), key);
  // The same measures for the field of a link as for every other field, on a phone at least 44 pixels.
  const link = source("link-picker.module.css");
  assert.match(link, /\.trigger \{[^}]*border-radius: var\(--cms-r-sm\);\s*background: var\(--cms-sunken\);/);
  assert.match(link, /@media \(pointer: coarse\) \{\s*\.trigger \{\s*min-height: 46px;/);
  for (const file of [
    "editor/inspector.module.css",
    "editor/panel.module.css",
    "collection-manager.module.css",
    "link-picker.module.css",
    "icon-picker.module.css",
  ])
    assert.doesNotMatch(source(file), /#[0-9a-f]{3,8}\b|\brgba?\(/i, file);
});
