import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { lookPage } from "../src/components/admin/site-miniature-tree";
import { StructuredData } from "../src/components/structured-data";
import { createSection } from "../src/lib/section-library";
import content from "../src/data/content.json";
import type { WebsiteContent } from "../src/lib/types";

// What co:mondi's own pages do on the canvas of the CMS and for their typeface; the starter's tests cover its designs.
const read = (file: string) => readFileSync(file, "utf8");

test("on the canvas the menu of co:mondi opens inside the preview; the website keeps its modal menu", () => {
  const nav = read("src/components/site/comondi/comondi-navigation.tsx");
  assert.match(nav, /if \(menu\.open\) return;\s*menu\.showModal\(\);\s*setOpen\(true\);/);
  assert.match(nav, /documentStyle\.overflow = "hidden";/);
  // A modal dialog would lie over the whole CMS, so on the canvas the menu opens in place and closes beside it.
  assert.match(
    nav,
    /if \(editable\) \{\s*if \(menu\.open\) menu\.close\(\);\s*else \{\s*menu\.show\(\);\s*setOpen\(true\);\s*\}\s*return;\s*\}/,
  );
  assert.match(nav, /document\.addEventListener\("pointerdown", closeOutside, true\);/);
  const css = read("src/components/site/comondi/comondi.module.css");
  assert.match(css, /\.site\[data-cm-editable="true"\] \.mobileMenu \{\s*position: absolute;\s*z-index: 2;/);
});

test("parts of co:mondi pages that come from elsewhere say where they are changed", () => {
  const site = read("src/components/site/comondi/comondi.tsx");
  assert.match(
    site,
    /aria-label="Übergeordnete Seite"\s+className=\{styles\.backNav\}\s+\{\.\.\.derivedFrom\(\s*editable,/,
  );
  assert.match(site, /source=\{derivedFrom\(editable, contactSource, \{ settings: "contact" \}\)\}/);
  assert.match(
    read("src/components/site/comondi/comondi-pages.tsx"),
    /aria-label="Kapitel dieses Beitrags"\s+\{\.\.\.derivedFrom\(\s*props\.editable,/,
  );
});

test("co:mondi pages preload their own typeface, not the ones of the starter's designs", () => {
  assert.match(
    read("src/components/site/published-page.tsx"),
    /if \(!sections\.some\(section => section\.type\.startsWith\("comondi-"\)\)\) preloadSiteFonts\(content\.config\);/,
  );
});

test("the questions of co:mondi pages stand in the structured data as an FAQ", () => {
  const site = structuredClone(content) as unknown as WebsiteContent;
  const faq = createSection("comondi-faq");
  faq.content.items = [{ id: "a", title: "Wie beginnt ihr?", text: "Mit einem Gespräch." }];
  const page = { ...site.pages[0], sections: [{ ...faq, visible: true }] };
  const html = renderToStaticMarkup(
    createElement(StructuredData, { page, site: site.config, base: "https://example.org" }),
  );
  assert.match(html, /"@type":"FAQPage"/);
  assert.match(html, /"name":"Wie beginnt ihr\?"/);
});

test("the pictures of the design area read their colours from a page in the frame of co:mondi", () => {
  // SiteView chooses the frame by the sections of a page. An empty page would answer for one of the starter's designs,
  // whose colours a picture of co:mondi does not take over.
  const home = (content as unknown as WebsiteContent).pages[0];
  const framed = (page: WebsiteContent["pages"][number]) =>
    page.sections.some(section => section.type.startsWith("comondi-"));
  assert.equal(framed(lookPage(home)), true);
  assert.equal(lookPage(home), lookPage({ ...home }));
  assert.equal(framed(lookPage({ ...home, sections: [createSection("columns")] })), false);
  assert.match(
    read("src/components/admin/site-miniature.tsx"),
    /<Look\s+config=\{content\.config\}\s+page=\{lookPage\(page\)\}/,
  );
});
