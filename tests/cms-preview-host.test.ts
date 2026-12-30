import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { previewHost } from "../src/lib/preview-host";

test("search and share previews show the saved website address, else the current host", () => {
  assert.equal(previewHost("https://www.example.org"), "www.example.org");
  assert.equal(previewHost("https://www.example.org/"), "www.example.org");
  assert.equal(previewHost("http://localhost:3000"), "localhost:3000");
  const global = globalThis as { window?: unknown };
  const before = global.window;
  global.window = { location: { host: "cms.example.net" } };
  try {
    assert.equal(previewHost(""), "cms.example.net");
    assert.equal(previewHost(undefined), "cms.example.net");
    assert.equal(previewHost("keine-adresse"), "cms.example.net");
    assert.equal(previewHost("javascript:alert(1)"), "cms.example.net");
  } finally {
    global.window = before;
  }
  const inspector = readFileSync("src/components/admin/section-inspector.tsx", "utf8"),
    blog = readFileSync("src/components/admin/area/post-details.tsx", "utf8");
  for (const source of [inspector, blog])
    assert.doesNotMatch(source, /ihre-domain\.de/, "no placeholder host in the previews");
  assert.match(inspector, /<span>\s*\{host\}\s*\{page\.id === "home" \? "" : `\/\$\{page\.slug\}`\}\s*<\/span>/);
  assert.match(blog, /<span>\{`\$\{previewHost\(siteUrl\)\}\/\$\{blog\.slug\}\/\$\{selected\.slug\}`\}<\/span>/);
  const app = readFileSync("src/components/admin/admin-app.tsx", "utf8");
  assert.equal(
    app.match(/siteUrl=\{data\.settings\?\.siteUrl\}/g)?.length,
    4,
    "review before publishing, page editor, template editor and blog",
  );
});

test("the bar of the editor: page and publishing keep their words, the tools in the middle give way", () => {
  const css = readFileSync("src/components/admin/editor/editor.module.css", "utf8");
  assert.match(
    css,
    /\.head \{[^}]*grid-template-columns: minmax\(max-content, 1fr\) minmax\(0, auto\) minmax\(max-content, 1fr\);/,
  );
  assert.doesNotMatch(css, /max-width: 18ch;/, "no fixed cap for the state at tablet widths");
});
