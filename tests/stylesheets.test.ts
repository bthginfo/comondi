import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import postcss from "postcss";
import { windowQueries } from "../src/components/site/window-queries";

const stylesheets = (directory: string): string[] =>
  readdirSync(directory, { withFileTypes: true }).flatMap(entry =>
    entry.isDirectory()
      ? stylesheets(path.join(directory, entry.name))
      : entry.name.endsWith(".css")
        ? [path.join(directory, entry.name)]
        : [],
  );

test("blurred surfaces stay blurred: the prefixed property never follows the standard one", () => {
  // The build keeps the last of the two. With `-webkit-backdrop-filter` behind it, the standard property is dropped and
  // Chrome and Firefox show no blur at all. Writing only `backdrop-filter` is enough, the build adds the prefix.
  const files = stylesheets("src");
  assert.ok(files.length > 100, `only ${files.length} stylesheets found`);
  const wrong: string[] = [];
  for (const file of files)
    postcss.parse(readFileSync(file, "utf8"), { from: file }).walkDecls("-webkit-backdrop-filter", prefixed => {
      const own = (prefixed.parent?.nodes ?? []).filter(node => node.type === "decl");
      const standard = own.findIndex(node => node.prop === "backdrop-filter");
      if (standard < own.indexOf(prefixed)) wrong.push(`${file}:${prefixed.source?.start?.line}`);
    });
  assert.deepEqual(wrong, []);
});

test("the shared stylesheets of the CMS name no class that no component has", () => {
  const sources = (directory: string): string[] =>
    readdirSync(directory, { withFileTypes: true }).flatMap(entry =>
      entry.isDirectory()
        ? sources(path.join(directory, entry.name))
        : /\.(?:tsx?|mjs|js)$/.test(entry.name)
          ? [readFileSync(path.join(directory, entry.name), "utf8")]
          : [],
    );
  const code = sources("src").join("\n");
  /** Written out, or put together: `cms-notice--${tone}` stands for every tone. */
  const exists = (name: string) =>
    code.includes(name) ||
    [...name.matchAll(/-/g)].some(({ index }) =>
      ["${", '" +', "' +"].some(rest => code.includes(name.slice(0, index + 1) + rest)),
    );
  const unused = new Set<string>();
  for (const file of ["admin", "admin-refinements", "blog-admin", "cms-glass", "cms-saas"])
    postcss.parse(readFileSync(`src/styles/${file}.css`, "utf8")).walkRules(rule => {
      for (const [, name] of rule.selector.matchAll(/\.((?:cms|ws)-[\w-]+)/g))
        if (!exists(name)) unused.add(`${file}.css: .${name}`);
    });
  assert.deepEqual([...unused], []);
});

/** Every container query of the public website and of the examples, which only the starter itself carries. */
const siteQueries = () =>
  ["src/styles", "src/components/site", "src/components/creator", "examples/frontends"]
    .filter(directory => existsSync(directory))
    .flatMap(stylesheets)
    .flatMap(file => {
      const queries: { file: string; params: string; rule: postcss.AtRule; own: boolean }[] = [];
      const css = postcss.parse(readFileSync(file, "utf8"), { from: file });
      let own = false;
      css.walkDecls(/^container(-type)?$/, declaration => {
        if (/size/.test(declaration.value) && !declaration.value.startsWith("ws-site")) own = true;
      });
      css.walkAtRules("container", rule => void queries.push({ file, params: rule.params, rule, own }));
      return queries;
    });

test("container queries of the website also hold as window queries, which older iPhones get (window-queries.ts)", () => {
  const queries = siteQueries();
  assert.ok(queries.filter(({ params }) => params.startsWith("ws-site ")).length > 80, `only ${queries.length} found`);
  const wrong: string[] = [];
  for (const { file, params, rule, own } of queries) {
    const place = `${file}:${rule.source?.start?.line} @container ${params}`;
    // Without a name the query would ask whatever container is left, and there is none any more.
    if (params.startsWith("(") && !own) wrong.push(`${place} needs the name ws-site`);
    if (!params.startsWith("ws-site ")) continue;
    // The website is as wide as its window, but not as high.
    if (/height|block-size|aspect-ratio|orientation|style\(/.test(params))
      wrong.push(`${place} asks for more than the width`);
    // A container never answers for itself: such a rule has no effect until it becomes a window query.
    rule.walkRules(({ selectors }) => {
      for (const selector of selectors)
        if (/(^|[\s>+~])(\.ws-site[^\s>+~]*|html|body|:root)$/.test(selector)) wrong.push(`${place} { ${selector} }`);
    });
  }
  assert.deepEqual(wrong, []);
});

test("a stylesheet with window queries keeps other containers and finds its files", () => {
  const address = "https://example.org/_next/static/chunks/a.css";
  assert.equal(
    windowQueries(
      "@container ws-site (max-width:700px){a{color:red}}@container ws-site not (max-width:9px){b{top:0}}",
      address,
    ),
    "@media (max-width:700px){a{color:red}}@media not (max-width:9px){b{top:0}}",
  );
  const own =
    "@container hero (max-width:500px){a{top:0}}@container (max-width:9px){a{top:0}}@container ws-site-nav (width>1px){}";
  assert.equal(windowQueries(own, address), own);
  assert.equal(
    windowQueries('a{src:url(../media/f.woff2);b:url("/m.svg");c:url(data:x);d:url(#e)}', address),
    'a{src:url(https://example.org/_next/static/media/f.woff2);b:url("https://example.org/m.svg");c:url(data:x);d:url(#e)}',
  );
});

test("only the public website brings the remedy for held fixed parts, never the CMS", () => {
  assert.match(readFileSync("src/components/site/public-site-client.tsx", "utf8"), /<FixedParts \/>/);
  assert.doesNotMatch(readFileSync("src/components/site/site-view.tsx", "utf8"), /FixedParts/);
  // Everyone else goes without it: it is loaded only after the measurement.
  assert.match(
    readFileSync("src/components/site/fixed-parts.tsx", "utf8"),
    /if \(!held\(\)\) return;[\s\S]+import\("\.\/window-queries"\)/,
  );
  assert.match(
    readFileSync("src/styles/site.css", "utf8"),
    /html\[data-ws-window\] \.ws-site:not\(\.ws-site-editable\) \{\s+container: none;\s+display: flow-root;/,
  );
});
