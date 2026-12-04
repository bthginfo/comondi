import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// Fixes of the other CMSs (Amélie Lider, Hagn & Partner, starter) for the workspace shell and the editor toolbar. CSS is
// checked as text; its rendering is checked in the browser at 1440, 390 and 320 px.
const read = (file: string) => readFileSync(file, "utf8");

test("editor toolbar: the page picker gives way before the draft status, phones keep the picker narrowable", () => {
  const glass = read("src/styles/cms-glass.css");
  assert.match(glass, /@media \(min-width: 761px\) \{\s*\.cms-app--glass \.cms-editor--glass \.cms-editor-lead \{ flex-shrink: 1000; \}\s*\.cms-app--glass \.cms-editor--glass \.cms-editor-subbar \{ flex: 0 1 auto; min-width: 0; \}\s*\.cms-app--glass \.cms-editor--glass \.cms-editor-subbar > \[role="status"\] \{ flex: 0 1 auto; min-width: 34px; max-width: none; overflow: hidden; \}/);
  assert.match(glass, /@media \(max-width: 760px\) \{\s*\.cms-app--glass \.cms-editor--glass \.cms-page-choice \.cms-select \{ min-width: 0; overflow: hidden; \}/);
  // The block comes after the tablet rule that capped the status at 18ch, so it lifts the cap.
  assert.ok(glass.lastIndexOf("max-width: none; overflow: hidden;") > glass.indexOf("max-width: 18ch"));
});

test("workspace shell: readable toast close button, shortened header title, whole tab bar labels at 320 px", () => {
  const glass = read("src/styles/cms-glass.css");
  assert.match(glass, /\.cms-app--glass \.cms-toast \.cms-icon-button \{ color: var\(--cms-ink-2\); \}/);
  assert.match(glass, /\.cms-app--glass \.cms-toast > span:first-of-type \{ flex: 1 1 auto; \}/);
  assert.match(glass, /@media \(max-width: 360px\) \{\s*\.cms-app--glass \.cms-mobile-dock \{ inset: auto 8px max\(10px, env\(safe-area-inset-bottom\)\); padding: 4px; \}/);
  assert.match(glass, /\.cms-app--glass:not\(\.cms-app--focus\) \.cms-blog-editor-panes \{ padding-bottom: calc\(92px \+ env\(safe-area-inset-bottom\)\); \}/);
  assert.match(glass, /\.cms-app--glass \.cms-settings-search input \{ align-self: stretch; \}/);
  assert.match(glass, /\.cms-app--glass \.cms-inquiry-toolbar \.cms-select-wrap \{ width: auto; min-width: 160px; \}/);
  const admin = read("src/styles/admin.css");
  assert.match(admin, /\.cms-app-header > div:first-child > :is\(span, strong\) \{ min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; \}/);
  assert.match(admin, /@media \(max-width: 440px\) \{ \.cms-app-header > div:first-child > span:first-of-type, \.cms-header-separator \{ display: none; \} \}/);
});
