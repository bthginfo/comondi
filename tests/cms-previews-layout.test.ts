import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { previewHost } from "../src/lib/preview-host";

// Search and share previews of pages, templates and posts (fixes of the Amélie Lider CMS and the starter): the saved
// website address instead of a fixed host, and one search-result rule for posts.
const read = (file: string) => readFileSync(file, "utf8");

test("search and share previews show the saved website address, else the current host", () => {
  assert.equal(previewHost("https://comondi.de"), "comondi.de");
  assert.equal(previewHost("https://comondi.de/"), "comondi.de");
  assert.equal(previewHost("http://localhost:3000"), "localhost:3000");
  const global = globalThis as { window?: unknown };
  const before = global.window;
  global.window = { location: { host: "comondi.vercel.app" } };
  try {
    assert.equal(previewHost(""), "comondi.vercel.app");
    assert.equal(previewHost(undefined), "comondi.vercel.app");
    assert.equal(previewHost("kein-link"), "comondi.vercel.app");
    assert.equal(previewHost("javascript:alert(1)"), "comondi.vercel.app");
  } finally {
    global.window = before;
  }
  for (const file of ["section-inspector.tsx", "share-fields.tsx", "blog-manager.tsx"]) {
    assert.doesNotMatch(read(`src/components/admin/${file}`), /"ihre-domain\.de"/, `no fixed host in ${file}`);
  }
  const app = read("src/components/admin/admin-app.tsx");
  for (const editor of ["PageEditor", "RouteTemplateEditor", "BlogManager"])
    assert.match(app, new RegExp(`<${editor}\\s[^>]*siteUrl=\\{data\\.settings\\.siteUrl\\}`), editor);
});

test("the post editor rates SEO title and description and cuts its Google preview like the page settings", () => {
  const blog = read("src/components/admin/blog-manager.tsx");
  assert.match(
    blog,
    /hint=\{titleHint\(\s*searchTitle\(selected\.seo\.title, selected\.title, content\.config\.name\),\s*selected\.seo\.title,\s*t,?\s*\)\}/,
  );
  assert.match(blog, /descriptionHint\(selected\.seo\.description, t\)/);
  assert.match(blog, /titleSnippet\(searchTitle\(selected\.seo\.title, selected\.title, content\.config\.name\)\)/);
  assert.match(blog, /descriptionSnippet\(selected\.seo\.description \|\| selected\.excerpt\)/);
});
