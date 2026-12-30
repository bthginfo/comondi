import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { EditableImage, EditableText } from "../src/components/site/editable";
import "../src/components/site/editing-fields";
import { OpeningStatus } from "../src/components/site/opening-status";
import { derivedFrom } from "../src/components/site/derived";

const css = (file: string) => readFileSync(`src/styles/${file}`, "utf8");

test("empty text fields carry a placeholder in the editor only", () => {
  assert.equal(renderToStaticMarkup(createElement(EditableText, { value: "", editable: false })), "");
  const empty = renderToStaticMarkup(createElement(EditableText, { as: "span", value: "", editable: true }));
  assert.match(empty, /data-placeholder="Beschriftung eingeben"/);
  assert.match(
    renderToStaticMarkup(createElement(EditableText, { as: "h2", value: "", editable: true })),
    /data-placeholder="Überschrift eingeben"/,
  );
  assert.doesNotMatch(
    renderToStaticMarkup(createElement(EditableText, { value: "Text", editable: true })),
    /data-placeholder/,
  );
  assert.doesNotMatch(
    renderToStaticMarkup(createElement(EditableText, { value: "Text" })),
    /data-placeholder|ws-editable-text/,
  );
});

test("the website markup of pictures and opening status has no editor attributes", () => {
  const image = { src: "/placeholders/a.webp", alt: "Werkstatt", position: "50% 50%" as const };
  const site = renderToStaticMarkup(createElement(EditableImage, { image }));
  assert.doesNotMatch(site, /data-canvas|role=|tabindex|aria-label/);
  // On the canvas the picture itself is what can be selected, named by what it shows. Nothing lies on top of it.
  const editor = renderToStaticMarkup(createElement(EditableImage, { image, editable: true }));
  assert.match(
    editor,
    /^<figure class="ws-image " data-canvas-image="" role="button" tabindex="0" aria-label="Bild: Werkstatt">/,
  );
  assert.doesNotMatch(editor, /<button|<dialog/);
  const rows = [{ day: "Termine", hours: "Nach Vereinbarung" }];
  assert.doesNotMatch(renderToStaticMarkup(createElement(OpeningStatus, { rows })), /data-cms-source/);
  assert.match(
    renderToStaticMarkup(createElement(OpeningStatus, { rows, editable: true })),
    /data-cms-source="Der Status wird aus den Öffnungszeiten in den Einstellungen berechnet\." data-cms-source-settings="contact"/,
  );
});

test("derived parts name their source in the editor and add nothing to the website", () => {
  assert.deepEqual(derivedFrom(false, "Aus den Einstellungen", { settings: "contact" }), {});
  assert.deepEqual(derivedFrom(true, "Aus den Einstellungen", { settings: "contact" }), {
    "data-cms-source": "Aus den Einstellungen",
    "data-cms-source-settings": "contact",
  });
  assert.deepEqual(derivedFrom(true, "Aus „Leistungen“", { section: "s1" }), {
    "data-cms-source": "Aus „Leistungen“",
    "data-cms-source-section": "s1",
  });
  const english = readFileSync("src/lib/admin-i18n/core.en.ts", "utf8");
  for (const file of [
    "src/components/site/site-view.tsx",
    "src/components/site/opening-status.tsx",
    "src/components/site/variants/navy.tsx",
    "src/components/site/variants/noir.tsx",
    "src/components/site/variants/editorial.tsx",
    "src/components/site/variants/immersive.tsx",
  ]) {
    const labels = [...readFileSync(file, "utf8").matchAll(/derivedFrom\(editable, "([^"]+)"/g)].map(match => match[1]);
    assert.ok(labels.length, file);
    for (const label of labels)
      assert.ok(english.includes(JSON.stringify(label) + ":"), `${label} needs an English text`);
  }
});

test("nothing but the content stands on the canvas; the bar of the editor changes what is selected", () => {
  // The fields carry no tools of their own: a grip on every link and a button on every picture covered the page.
  const fields = readFileSync("src/components/site/editing-fields.tsx", "utf8");
  assert.doesNotMatch(fields, /<button|<dialog|<input|fetch\(/);
  assert.match(fields, /if \(fields && field && element\.current\) fields\.set\(element\.current, field\);/);
  assert.match(fields, /data-canvas-link=\{canEdit \? editField : undefined\}/);
  assert.match(readFileSync("src/components/admin/editor/canvas.tsx", "utf8"), /<CanvasFieldsContext\.Provider value=/);
  // One bar with the tools of whatever is selected. The frame around it lies over the page and takes no pointer, so
  // nothing on the page moves or is covered because of a selection.
  const bar = readFileSync("src/components/admin/editor/context-bar.tsx", "utf8");
  for (const command of ["replaceImage", "cropImage", "chooseLink", "chooseIcon", "moveSection", "removeSection"])
    assert.match(bar, new RegExp(`commands\\.${command}\\b`), command);
  const canvas = readFileSync("src/components/admin/editor/canvas.module.css", "utf8");
  assert.match(canvas, /\.marks \{\s+position: absolute;\s+inset: 0;\s+z-index: 3;\s+pointer-events: none;\s+\}/);
  // Optional fields that are empty are not on the website, so the canvas leaves them out as well. A field somebody just
  // asked for stays open until it is filled in.
  assert.match(
    css("canvas-editor.css"),
    /\.ws-site\.ws-site-editable\s+:is\(\s+\.ws-editable-text\[data-placeholder\]:not\(:focus\),\s+\[data-content-link\]:has\(> \.ws-editable-text\[data-placeholder\]:not\(:focus\)\),\s+\[data-canvas-image\]:has\(> \.ws-image-empty\)\s+\):not\(\[data-canvas-open\], \[data-canvas-open\] \*\) \{\s+display: none !important;\s+\}/,
  );
  // Editor-only stylesheets: never part of the public pages.
  for (const file of ["src/app/layout.tsx", "src/app/(site)/layout.tsx"]) {
    try {
      assert.doesNotMatch(readFileSync(file, "utf8"), /canvas-editor\.css|admin-refinements\.css/);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    }
  }
});

test("header, footer and derived parts open the settings area they come from", () => {
  const model = readFileSync("src/components/admin/editor/canvas-model.ts", "utf8");
  assert.match(model, /if \(element\.closest\("\.ws-site footer"\)\) return \{ kind: "footer" \};/);
  assert.match(model, /contains\(element\.closest\(HEADER\)\)\) return \{ kind: "header" \};/);
  assert.match(model, /label: element\.dataset\.cmsSource \?\? "",\s+source: element\.dataset\.cmsSourceSection,/);
  // The bar names the way: the menu, the name and contact details, the end of the page. Each opens its own place.
  const bar = readFileSync("src/components/admin/editor/context-bar.tsx", "utf8");
  assert.match(bar, /open\("navigation", "navigation"\)/);
  assert.match(bar, /open\("navigation", "footer"\)/);
  assert.match(bar, /open\("contact"\)/);
  assert.match(bar, /onSelect=\{\(\) => open\(target\.settings!\)\}/);
  const editor = readFileSync("src/components/admin/page-editor.tsx", "utf8");
  assert.match(
    editor,
    /embedded \|\| !onOpenSettings\s+\? undefined\s+: \(area, place\) => \{\s+onOpenSettings\(area\);\s+if \(place\) reachField\(\{ id: place, label: "" \}\);/,
  );
  // The list of setting areas is a file of its own, so the workspace frame can name them without loading the settings.
  const settings = readFileSync("src/components/admin/setting-tabs.ts", "utf8");
  assert.match(
    readFileSync("src/components/admin/site-settings.tsx", "utf8"),
    /import \{[^}]*settingTabs[^}]*\} from "\.\/setting-tabs";/,
  );
  assert.match(settings, /\{ id: "contact", title: "Kontakt & Öffnungszeiten" \}/);
  assert.match(settings, /\{ id: "navigation", title: "Navigation & Fußbereich" \}/);
  assert.match(
    readFileSync("src/components/admin/admin-app.tsx", "utf8"),
    /onOpenSettings=\{\s+owner\s+\? area => \{\s+setSettingsEntry\(area\)/,
  );
  assert.match(
    readFileSync("src/components/admin/section-inspector-controls.tsx", "utf8"),
    /!section\.visible && \(\s+<div className="cms-inspector-canvas-hint cms-inspector-canvas-hint--hidden"/,
  );
});

test("on the canvas the website's menu opens inside the preview; the website keeps its modal menu", () => {
  const hook = readFileSync("src/components/site/site-menu.ts", "utf8");
  // The website: a modal dialog over the page. The canvas: a modal dialog would lie over the whole CMS (the top layer
  // ignores the preview), so the menu opens in place and closes beside it, with Escape and when its button disappears.
  assert.match(
    hook,
    /if \(open && menu && !menu\.open\) \{\s+if \(editable\) menu\.show\(\);\s+else menu\.showModal\(\);\s+\}/,
  );
  assert.match(hook, /document\.addEventListener\("pointerdown", closeOutside, true\);/);
  assert.match(hook, /if \(!toggle\.current\?\.offsetWidth\) setOpen\(false\);/);
  for (const design of ["immersive", "navy", "noir"]) {
    const source = readFileSync(`src/components/site/variants/${design}.tsx`, "utf8");
    assert.match(source, /useSiteMenu\(\{ open, setOpen, editable,/, design);
    assert.match(source, /<dialog\s+ref=\{\w+\}\s+id=\{id\}\s+className="[\w-]+"\s+data-site-menu=""/, design);
    assert.doesNotMatch(source, /showModal\(\)/, `${design} opens its menu through useSiteMenu`);
  }
  assert.match(
    css("canvas-editor.css"),
    /\.ws-site\.ws-site-editable dialog\[data-site-menu\]\[open\] \{\s+position: absolute;\s+z-index: 60;\s+inset: 0 0 auto;/,
  );
  // The open menu belongs to the header: a press on it selects the header instead of the section it lies over.
  const model = readFileSync("src/components/admin/editor/canvas-model.ts", "utf8");
  assert.match(model, /const HEADER = "header, nav, dialog\[data-site-menu\]";/);
});

test("the tools never lie on the page, and the frame follows it until everything has settled", () => {
  // The bar has its place in the line of controls: no header that lies over the page can cover it.
  const editor = readFileSync("src/components/admin/page-editor.tsx", "utf8");
  assert.match(editor, /<header className=\{styles\.head\}[^>]*>[\s\S]*?<ContextBar[\s\S]*?<\/header>/);
  // The selected thing of header and footer is the visible part, and derived parts with display: contents have a box.
  const model = readFileSync("src/components/admin/editor/canvas-model.ts", "utf8");
  assert.match(model, /parts\.find\(part => !part\.closest\("\[data-section-id\]"\) && visible\(part\)\)/);
  const canvas = readFileSync("src/components/admin/editor/canvas.tsx", "utf8");
  assert.match(canvas, /const box = element && boxFor\(element, wanted\);/);
  // Pictures and fonts arrive late, sections fade in: it is measured again, also when the page changes its size.
  assert.match(
    canvas,
    /const timers = \[120, 320, 700, 1200\]\.map\(delay => window\.setTimeout\(schedule, delay\)\);/,
  );
  assert.match(canvas, /timers\.forEach\(timer => window\.clearTimeout\(timer\)\);\s+observer\.disconnect\(\);/);
});

test("canvas links keep the designs' look and the canvas follows the CMS accent", () => {
  assert.match(css("admin-refinements.css"), /:where\(\.cms-root \.ws-site\) \{\s+letter-spacing: normal;\s+\}/);
  // The page looks as it does online, also while somebody writes in it. What is selected says a frame in the colour of
  // the CMS, with a light ring around it that shows on every photo.
  const canvas = readFileSync("src/components/admin/editor/canvas.module.css", "utf8");
  assert.match(
    canvas,
    /\.frame \{\s+box-shadow:\s+0 0 0 2px var\(--cms-accent\),\s+0 0 0 3\.5px rgb\(255 255 255 \/ 0\.94\)/,
  );
  assert.match(canvas, /\.page :global\(\.ws-site \.ws-editable-text\) \{\s+caret-color: auto;/);
  assert.match(canvas, /\.page :global\(\.ws-site \.ws-section-select\) \{\s+display: none;\s+\}/);
  // Links are <div data-content-link> blocks in the canvas: design rules name both, never a bare "a".
  const bare = (source: string) => {
    const masked = source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(["'])(?:\\.|(?!\1).)*\1/g, "x");
    return masked
      .split(/[{}]/)
      .filter((_, index) => index % 2 === 0)
      .map(prelude => prelude.trim())
      .filter(prelude => prelude && !prelude.startsWith("@") && !prelude.includes(";"))
      .filter(prelude =>
        /(^|[\s,>+~(])a(?=[.:[\s,>+~)#]|$)/.test(
          prelude
            .replaceAll(":where([data-content-link])", "[data-content-link]")
            .replace(/:is\([^()]*data-content-link[^()]*\)/g, ""),
        ),
      );
  };
  for (const file of [
    "variant-cinematic-inner.css",
    "variant-immersive.css",
    "variant-navy.css",
    "variant-noir.css",
    "variant-editorial.css",
    "visual-sections.css",
  ])
    assert.deepEqual(bare(css(file)), [], file);
});

test("the section list on phones closes over the page and hands the focus to the chosen section", () => {
  const editor = readFileSync("src/components/admin/page-editor.tsx", "utf8");
  assert.match(
    editor,
    /select\(\{ kind: "section", sectionId: id \}\);\s+arrival\.current = undefined;\s+if \(phone\) setPhoneOutline\(false\);\s+requestAnimationFrame\(\(\) => \{\s+canvas\.current\?\.reveal\(id\);[^}]*if \(keyboard \|\| phone\) canvas\.current\?\.focusFrame\(\);\s+\}\);/,
  );
  // The frame names what is selected and can be reached with the keyboard; the way there never scrolls the page.
  const canvas = readFileSync("src/components/admin/editor/canvas.tsx", "utf8");
  assert.match(canvas, /t\("\{p1\} ausgewählt", \{/);
  assert.match(canvas, /viewAt\(\)\?\.frame\?\.focus\(\{ preventScroll: true \}\);/);
});
