import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = (file: string) => readFileSync(new URL(`../src/${file}`, import.meta.url), "utf8");

test("dark appearance: blog, dashboard, settings and notifications use the CMS tokens", () => {
  // Every area is painted with the tokens of the workspace, so there is one set of rules for both schemes. Shadows and
  // the soft edge of a picture have no scheme.
  for (const file of [
    ...["area/area", "area/post-overview", "area/blog-setup", "area/media-view", "media-manager", "link-picker"],
    ...["inquiry-inbox", "area/setting-navigation", "area/setting-parts", "site-settings"],
  ]) {
    const own = css(`components/admin/${file}.module.css`).replace(/(?:box-shadow|mask-image):[^;]*;/g, "");
    assert.match(own, /var\(--(?:a|cms)-/, file);
    assert.doesNotMatch(own, /#[0-9a-f]{3,8}\b|\brgba?\(|\bhsla?\(/i, file);
  }
  const glass = css("styles/cms-glass.css");
  const toast = /\.cms-app--glass \.cms-toast \{([^}]*)\}/.exec(glass)?.[1] ?? "";
  assert.match(toast, /[^-]color: var\(--cms-ink\);/);
  assert.match(toast, /background: var\(--cms-glass\);/);
  assert.match(glass, /\.cms-app--glass \.cms-text-link \{[^}]*color: var\(--cms-[\w-]+\);/);
  // Four names and the search share the bar of a phone. At 320 px each name has 57 px, room for nine letters at 12 px.
  assert.match(
    css("components/admin/workspace-frame.module.css"),
    /@media \(max-width: 340px\) \{\s+\.dock \{\s+grid-template-columns: minmax\(0, 1fr\) 56px;\s+gap: 6px;/,
    "tab bar labels stay whole at 320 px",
  );
  const frame = css("components/admin/admin-app.tsx");
  const bar = frame.slice(frame.indexOf("const dock = ("), frame.indexOf(".slice(0, 3)"));
  const inBar = [...bar.matchAll(/"([a-z-]+)"/g)].map(match => match[1]);
  assert.equal(inBar.length, 9, bar);
  for (const id of inBar) {
    const label = id === "account" ? "Zugang" : new RegExp(`\\{ id: "${id}", label: "([^"]+)"`).exec(frame)?.[1];
    assert(label && label.length <= 9, `${id}: ${label}`);
  }
  assert.match(
    css("components/admin/page-overview.module.css"),
    /\.filters > button\[aria-pressed="true"\] \.count \{\s+color: inherit;\s+\}/,
    "the number on the chosen filter has the colour of its name",
  );
  assert.match(
    css("components/admin/area/post-details.module.css"),
    /\.result > span \{[^}]*color: var\(--cms-muted\);/,
    "the address in the search preview takes the grey that is readable on every sheet",
  );
});
