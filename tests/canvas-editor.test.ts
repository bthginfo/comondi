import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ContentLink, EditableImage, EditableText } from "../src/components/site/editable";
import "../src/components/site/editing-fields";
import { derivedFrom } from "../src/components/site/derived";

// Canvas editor (ported from the Hagn CMS): grips in CMS colours, compact image chips, empty optional fields only in
// the selected section, header and footer that name their settings, and derived parts that name their source. None of
// it may reach the website's markup.
const read = (file: string) => readFileSync(file, "utf8");
const image = { src: "/comondi/og.png", alt: "Beispiel", position: "50% 50%" as const };

test("canvas-only markup stays off the website", () => {
  assert.deepEqual(derivedFrom(false, "Aus den Einstellungen", { settings: "contact" }), {});
  assert.deepEqual(derivedFrom(true, "Aus den Einstellungen", { settings: "contact", section: "s1" }), {
    "data-cms-source": "Aus den Einstellungen",
    "data-cms-source-section": "s1",
    "data-cms-source-settings": "contact",
  });
  const link = renderToStaticMarkup(
    createElement(ContentLink, {
      href: "mailto:info@example.org",
      source: derivedFrom(false, "Quelle", { settings: "contact" }),
      children: "info@example.org",
    }),
  );
  assert.equal(link, '<a href="mailto:info@example.org" class="">info@example.org</a>');
  const text = renderToStaticMarkup(createElement(EditableText, { value: "Hallo", as: "p" }));
  assert.equal(text, '<p class="">Hallo</p>');
  assert.equal(renderToStaticMarkup(createElement(EditableText, { value: "", as: "p" })), "");
  const figure = renderToStaticMarkup(createElement(EditableImage, { image }));
  assert.ok(!/compact|data-cms|ws-image-edit-button/.test(figure), figure);
});

test("the canvas marks empty fields and derived links", () => {
  const empty = renderToStaticMarkup(createElement(EditableText, { value: "", as: "span", editable: true }));
  assert.match(empty, /data-placeholder="Beschriftung eingeben"/);
  assert.match(
    renderToStaticMarkup(createElement(EditableText, { value: "", as: "h2", editable: true })),
    /data-placeholder="Überschrift eingeben"/,
  );
  assert.doesNotMatch(
    renderToStaticMarkup(createElement(EditableText, { value: "Text", as: "p", editable: true })),
    /data-placeholder/,
  );
  const link = renderToStaticMarkup(
    createElement(ContentLink, {
      href: "mailto:a@b.de",
      editable: true,
      source: derivedFrom(true, "Quelle", { settings: "contact" }),
      children: "a@b.de",
    }),
  );
  assert.match(link, /data-content-link="" data-cms-source="Quelle" data-cms-source-settings="contact"/);
});

test("grips and chips use the CMS colours; empty optional fields show in the selected section only", () => {
  const refinements = read("src/styles/admin-refinements.css");
  assert.match(
    refinements,
    /\.cms-canvas-link\s*\{\s*[^}]*background:\s*var\(\s*--cms-surface[^}]*color:\s*var\(\s*--cms-accent-text/,
  );
  assert.match(refinements, /\.cms-canvas-link\s+>\s+svg\s*\{\s*[^}]*stroke:\s*currentColor\s*!important/);
  assert.match(
    refinements,
    /\[data-section-id\]:\s*not\(\s*\.ws-section-selected,?\s*\):\s*not\(\s*:\s*hover,?\s*\):\s*not\(\s*:\s*focus-within,?\s*\)\s+\.cms-canvas-link\s*\{\s*visibility:\s*hidden\s*!important\s*;?\s*\}/,
  );
  assert.match(refinements, /\.ws-image-edit-button\s+>\s+svg\s*\{\s*[^}]*color:\s*inherit\s*!important/);
  assert.match(
    read("src/components/site/editing-fields.tsx"),
    /setCompact\(width > 0 && \(width < 170 \|\| height < 90\)\)/,
  );
  const canvas = read("src/styles/canvas-editor.css");
  assert.match(
    canvas,
    /\[data-section-id\]:\s*not\(\s*\.ws-section-selected,?\s*\)\s+:\s*is\(\s*\.ws-editable-text\[data-placeholder\]:\s*not\(\s*:\s*focus,?\s*\),\s*\[data-content-link\]:\s*has\(\s*>\s+\.ws-editable-text\[data-placeholder\]:\s*not\(\s*:\s*focus,?\s*\),?\s*\),\s*\.ws-image-editable:\s*has\(\s*>\s+\.ws-image-empty,?\s*\),?\s*\)\s+\{\s*display:\s*none\s+!important;\s*\}/,
  );
});

test("header, footer and derived parts name where they are edited", () => {
  const tools = read("src/components/admin/canvas-editor-tools.tsx");
  assert.match(tools, /Kopfbereich · aus den Einstellungen/);
  assert.match(tools, /onOpenSettings\("navigation"\)/);
  assert.match(tools, /onOpenSettings\("contact"\)/);
  assert.match(tools, /closest<HTMLElement>\("\[data-cms-source\]"\)/);
  assert.match(
    read("src/components/admin/page-editor.tsx"),
    /(?:\(\s*)?<CanvasEditorTools\s+onOpenSettings=\s*\{\s*embedded\s+\?\s+undefined\s+:\s*onOpenSettings\s*;?\s*\}/,
  );
  assert.match(
    read("src/components/admin/admin-app.tsx"),
    /(?:\(\s*)?<PageEditor\s+onOpenSettings=\s*\{\s*owner\s+\?\s+openSettings\s+:\s*undefined\s*;?\s*\}/,
  );
  const site = read("src/components/site/comondi/comondi.tsx");
  assert.match(
    site,
    /aria-label\s*=\s*"Übergeordnete\s+Seite"\s+className=\s*\{\s*styles\.backNav\s*;?\s*\}\s+\{\s*\.\.\.derivedFrom\(\s*editable,\s*/,
  );
  assert.match(site, /source=\{derivedFrom\(editable, contactSource, \{ settings: "contact" \}\)\}/);
  const pages = read("src/components/site/comondi/comondi-pages.tsx");
  assert.match(
    pages,
    /aria-label\s*=\s*"Kapitel\s+dieses\s+Beitrags"\s+\{\s*\.\.\.derivedFrom\(\s*props\.editable,\s*/,
  );
  assert.match(
    read("src/components/admin/section-inspector-controls.tsx"),
    /!section\.visible\s+&&\s+(?:\(\s*)?<div\s+className\s*=\s*"cms-inspector-canvas-hint"\s+data-section-hidden\s*=\s*"">/,
  );
});

test("without a picture the canvas shows what the website shows, with the chip to add one", () => {
  const initials = createElement("span", { className: "initials" }, "EL");
  const canvas = renderToStaticMarkup(createElement(EditableImage, { editable: true, fallback: initials }));
  assert.match(canvas, /ws-image-editable--stand-in/);
  assert.match(canvas, /<span class="initials">EL<\/span>/);
  assert.doesNotMatch(canvas, /ws-image-empty/);
  assert.match(canvas, /Bild hinzufügen/);
  assert.match(
    renderToStaticMarkup(createElement(EditableImage, { editable: true })),
    /ws-image-empty/,
    "without a stand-in the empty field stays",
  );
  assert.equal(
    renderToStaticMarkup(createElement(EditableImage, { fallback: initials })),
    "",
    "the website renders its own stand-in, not the editor's",
  );
  const css = read("src/styles/admin-refinements.css");
  assert.match(css, /\.ws-section-selected\s*\{\s*outline-color:\s*var\(\s*--cms-accent/);
  assert.match(css, /\.ws-editable-text\s*\{\s*caret-color:\s*currentColor\s*;?\s*\}/);
});

test("on the canvas the website's menu opens inside the preview; the website keeps its modal menu", () => {
  const nav = read("src/components/site/comondi/comondi-navigation.tsx");
  // The website: a modal dialog over the page, which stops scrolling behind it.
  assert.match(nav, /if \(menu\.open\) return;\s*menu\.showModal\(\);\s*setOpen\(true\);/);
  assert.match(nav, /documentStyle\.overflow = "hidden";/);
  // The canvas: a modal dialog would lie over the whole CMS (the top layer ignores the preview), so the menu opens in
  // place and closes beside it, with Escape and when the preview switches to the desktop layout.
  assert.match(
    nav,
    /if\s+\(\s*editable,?\s*\)\s+\{\s*if\s+\(\s*menu\.open,?\s*\)\s+menu\.close\(\s*,?\s*\);\s*else\s+\{\s*menu\.show\(\s*,?\s*\);\s*setOpen\(\s*true,?\s*\);\s*\}\s*return;\s*\}/,
  );
  assert.match(nav, /document\.addEventListener\("pointerdown", closeOutside, true\);/);
  assert.match(nav, /if \(!toggle\.current\?\.offsetWidth\) menu\?\.close\(\);/);
  assert.match(nav, /data-cm-menu=\{editable && open \? "open" : undefined\}/);
  const css = read("src/components/site/comondi/comondi.module.css");
  assert.match(
    css,
    /\.site\[data-cm-editable\s*=\s*"true"\]\s+\.mobileMenu\s+\{\s*position:\s*absolute;\s*z-index:\s*2;\s*/,
  );
  assert.match(
    css,
    /\.site\[data-cm-editable\s*=\s*"true"\]\s+\.header\[data-cm-menu\s*=\s*"open"\]:\s*:\s*after\s+\{\s*content:\s*"";\s*position:\s*absolute;\s*z-index:\s*1;\s*/,
  );
  // The header's toolbar ("Navigation bearbeiten") moves below the open menu; the section tools step aside.
  const tools = read("src/components/admin/canvas-editor-tools.tsx");
  assert.match(tools, /chromeTarget\.querySelector<HTMLElement>\("dialog\[open\]"\)/);
  assert.match(tools, /const next = menuOpen \? \{ chrome: chromeAt \} :/);
  assert.match(tools, /attributes: true,\s+attributeFilter: \["open"\]/);
});

test("canvas toolbars clear the selection capsule and headers over the page; zoom chips stay in the corner", () => {
  const tools = read("src/components/admin/canvas-editor-tools.tsx");
  // The selection capsule floats over the top of the preview: toolbars stop below it.
  assert.match(tools, /querySelector<HTMLElement>\(":scope > \[data-canvas-capsule\]"\)/);
  assert.match(read("src/components/admin/private-canvas-tools.tsx"), /data-canvas-capsule=""/);
  assert.doesNotMatch(
    tools,
    /Math\.max\(\(rect\.top - base\.top\) \/ scale \+ offset, topVisible/,
    "toolbars use the floor below the capsule",
  );
  // The website's sticky header keeps logo and navigation in view: toolbars, notes and name chips move below it.
  assert.match(tools, /\.ws-site header, \.ws-site nav/);
  assert.match(tools, /\^\(sticky\|fixed\)\$/);
  assert.match(tools, /return \{ top: clear\(/);
  assert.match(tools, /\[data-section-id\] > \.ws-section-select/);
  // A derived part without a box of its own (display: contents) gets its note on the box around its children.
  assert.match(tools, /function boxOf\(element: Element\): DOMRect/);
  assert.match(tools, /const rect = boxOf\(derivedTarget\)/);
  assert.match(tools, /ref=\s*\{\s*derivedBar\s*;?\s*\}\s+className\s*=\s*"cms-canvas-derived"/);
  // One more measurement once the selection has settled.
  assert.match(tools, /const\s+late\s+=\s+window\.setTimeout\(\s*schedule,\s*450,?\s*\)/);
  assert.match(tools, /window\.clearTimeout\(late\)/);
  const glass = read("src/styles/cms-glass.css");
  assert.match(glass, /\.cms-preview-scale-tools\s+\{\s*position:\s*sticky;\s*top:\s*calc\(\s*100%\s+\+\s+20px,?\s*\)/);
  assert.match(
    read("src/styles/admin-refinements.css"),
    /@media \(max-width: 1000px\) \{\s+\.cms-app--glass \.cms-editor--glass \.cms-preview-scale-tools \{\s+margin-bottom: -50px;\s+\}/,
  );
  const canvas = read("src/styles/canvas-editor.css");
  assert.match(canvas, /\.cms-canvas-derived \{[^}]*width: max-content;/);
  assert.match(
    canvas,
    /\.cms-inspector-canvas-hint\[data-section-hidden\]\s+\{\s*background:\s*var\(\s*--cms-warning-tint/,
  );
  assert.match(
    canvas,
    /:\s*not\(\s*\.ws-section-selected,?\s*\)\s+\.ws-icon-edit-empty:\s*not\(\s*:\s*focus,?\s*\)\s+\{\s*display:\s*none\s+!important;\s*\}/,
  );
  assert.match(
    read("src/styles/admin-refinements.css"),
    /\[data-placeholder\]:\s*empty:\s*:\s*before\s*\{\s*content:\s*attr\(\s*data-placeholder,?\s*\)\s*!important;\s*display:\s*inline\s*!important/,
  );
});
