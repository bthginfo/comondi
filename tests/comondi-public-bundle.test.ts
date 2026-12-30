import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

// co:mondi's own guard for what its public pages download (starter 1.58.7 split the editor out of the public bundle).
// The starter's tests/public-bundle-boundaries.test.ts is not part of this website: it describes the starter's designs.
const root = new URL("../", import.meta.url).pathname;
const read = (file: string) => readFileSync(path.join(root, file), "utf8");
const code = (source: string) => source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
/** Specifiers of static imports and re-exports; type-only imports and import() are excluded. */
const staticImports = (source: string) =>
  [...code(source).matchAll(/^\s*(?:import|export)\s+(?!type\b)(?:[^'";]*?\sfrom\s*)?['"]([^'"]+)['"]/gm)].map(
    match => match[1],
  );
const dynamicImports = (source: string) =>
  [...code(source).matchAll(/\bimport\(\s*['"]([^'"]+)['"]\s*\)/g)].map(match => match[1]);
function resolve(from: string, specifier: string): string | null {
  const base = specifier.startsWith("@/")
    ? path.join("src", specifier.slice(2))
    : specifier.startsWith(".")
      ? path.join(path.dirname(from), specifier)
      : null;
  if (!base) return null;
  for (const candidate of [
    base,
    `${base}.ts`,
    `${base}.tsx`,
    `${base}.mjs`,
    `${base}.js`,
    path.join(base, "index.ts"),
    path.join(base, "index.tsx"),
  ]) {
    if (existsSync(path.join(root, candidate)) && statSync(path.join(root, candidate)).isFile()) return candidate;
  }
  return null;
}
/** Every project file reachable from `entry` through static imports, plus the packages they name. */
function staticGraph(entry: string) {
  const files = new Set<string>(),
    packages = new Set<string>(),
    queue = [entry];
  while (queue.length) {
    const file = queue.pop()!;
    if (files.has(file)) continue;
    files.add(file);
    if (file.endsWith(".css")) continue;
    for (const specifier of staticImports(read(file))) {
      const target = resolve(file, specifier);
      if (target) queue.push(target);
      else if (!specifier.startsWith(".") && !specifier.startsWith("@/"))
        packages.add(specifier.startsWith("@") ? specifier.split("/").slice(0, 2).join("/") : specifier.split("/")[0]);
    }
  }
  return { files, packages };
}

test("co:mondi pages never download editor code, the consent dialog up front, the whole icon set or the contact form of another page", () => {
  const { files, packages } = staticGraph("src/components/site/public-site-view.tsx");
  const has = (file: string) => files.has(path.join("src", "components", "site", file));
  assert(has("comondi/comondi-public.tsx") && has("comondi/comondi.tsx") && has("editable.tsx"));
  for (const file of [
    "editing.tsx",
    "editing-fields.tsx",
    "content-icon-full.tsx",
    "content-icon-set.ts",
    "consent.tsx",
    "preview-switcher.tsx",
    "contact-form.tsx",
    "site-view.tsx",
    "content-icon.tsx",
  ])
    assert(!has(file), `${file} must not be a static dependency of the public page`);
  assert(
    ![...files].some(file => file.endsWith("lib/analytics/client.ts")),
    "the statistics client loads with the consent dialog",
  );
  assert(!packages.has("zod"));
  assert(![...files].some(file => file.endsWith("lib/font-preload.ts")), "font preloads are named on the server");
  const editable = read("src/components/site/editable.tsx");
  assert(dynamicImports(editable).includes("./editing"), "callers without the editing module still get it");
  assert.doesNotMatch(
    code(editable),
    /<dialog|contentEditable|\/api\/admin|FormData/,
    "editor markup belongs in editing-fields.tsx",
  );
  // The canvas extras of this website (stand-in for an empty picture, origin of a derived link) are editor code too.
  const fields = read("src/components/site/editing-fields.tsx");
  assert.match(
    fields,
    /registerSiteEditing\(\{ Text: EditableTextEditor, Image: EditableImageEditor, Link: ContentLinkEditor \}\);/,
  );
  assert.match(fields, /standIn \? \(\s*fallback\s*\) :/);
  assert.match(fields, /data-content-link=""\s+\{\.\.\.source\}/);
});

test("the CMS has the editing fields and every on-demand part in its own bundle, so the preview renders at once", () => {
  // The canvas and the miniatures (page overview, library, Design area, posts) are the two places that draw a page.
  for (const editor of ["src/components/admin/page-editor.tsx", "src/components/admin/site-miniature-source.tsx"])
    assert(staticImports(read(editor)).includes("@/components/site/editing"), `${editor} imports the editing module`);
  const registered = read("src/components/site/editing.tsx")
    .match(/registerSectionParts\(\{([^}]+)\}\)/)![1]
    .split(",")
    .map(name => name.trim())
    .filter(Boolean);
  const parts = [
    "src/components/site/site-view.tsx",
    "src/components/site/content-icon.tsx",
    "src/components/site/comondi/contact-part.tsx",
  ].flatMap(file =>
    [...read(file).matchAll(/sectionPart\(\s*"(\w+)",\s*dynamic\(\s*\(\) =>\s*import\(/g)].map(match => match[1]),
  );
  assert(parts.includes("ContactForm") && parts.length >= 12);
  assert.deepEqual([...new Set(parts)].sort(), [...registered].sort());
});

test("the Manrope preload of co:mondi names the address of the stylesheet, so the font is fetched once", async () => {
  const { CMS_FONT_VERSION } = await import("../src/lib/font-preload");
  assert.ok(
    read("src/components/site/comondi/comondi.tsx").includes(
      `const manropeLatin = "/cms-fonts/manrope-latin-wght-normal.woff2?v=${CMS_FONT_VERSION}";`,
    ),
  );
  assert.match(
    read("src/app/globals.css"),
    new RegExp(
      `font-family: "Manrope Variable";\\s+font-style: normal;\\s+font-display: swap;\\s+font-weight: 200 800;\\s+src: url\\(/cms-fonts/manrope-latin-wght-normal\\.woff2\\?v=${CMS_FONT_VERSION}\\)`,
    ),
  );
});

test("client bundles keep zod off eval and ship only the German locale", () => {
  assert.match(read("src/lib/zod-csp.ts"), /config\(\{ jitless: true \}\)/);
  for (const entry of [
    "src/components/admin/admin-app.tsx",
    "src/components/admin/agent-consent.tsx",
    "src/components/assistant/assistant-showcase.tsx",
    "src/components/creator/demo/demo-cms.tsx",
    "src/components/site/newsletter-showcase.tsx",
    "src/components/site/proposal-decision.tsx",
  ]) {
    assert(staticGraph(entry).packages.has("zod"), `${entry} reaches zod`);
    assert.equal(staticImports(read(entry))[0], "@/lib/zod-csp", `${entry} imports zod-csp first`);
  }
  const config = read("src/lib/zod-config.ts");
  assert.match(config, /from "zod\/v4\/locales\/de\.js"/);
  assert.doesNotMatch(code(config), /z\.locales/, "z.locales pulls every language into the browser");
});

test("the creator entry is loaded on demand only and does not contain the page renderer (starter 1.58.8)", () => {
  // Stylesheets that belong to two entries are merged with their neighbours. While the creator entry imported the
  // renderer, a stylesheet imported in or below site-view.tsx could end up in one file with shop, social and commerce styles.
  const creator = staticGraph("src/components/creator/creator-public-site.tsx");
  assert(
    !creator.files.has("src/components/site/site-view.tsx"),
    "creator-public-site.tsx gets the renderer as a prop (View)",
  );
  const walk = (dir: string): string[] =>
    readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap(entry =>
      entry.isDirectory() ? walk(path.join(dir, entry.name)) : [path.join(dir, entry.name)],
    );
  const importers = walk("src")
    .filter(file => /\.(tsx?|mjs)$/.test(file))
    .filter(file =>
      staticImports(read(file)).some(
        specifier => resolve(file, specifier) === "src/components/creator/creator-public-site.tsx",
      ),
    );
  assert.deepEqual(importers, [], "creator-public-site.tsx is loaded with import() only");
  // co:mondi pages render through comondi-public.tsx; the creator styles are not a static dependency of them.
  assert(
    ![...staticGraph("src/components/site/public-site-view.tsx").files].some(file =>
      file.startsWith("src/components/creator/"),
    ),
  );
});
