import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// Fixes of the other CMSs (Amélie Lider, Hagn & Partner, starter) for the workspace shell and the editor toolbar. CSS is
// checked as text; its rendering is checked in the browser at 1440, 390 and 320 px.
const read = (file: string) => readFileSync(file, "utf8");

test("editor toolbar: the page picker gives way before the draft status, phones keep the picker narrowable", () => {
  const glass = read("src/styles/cms-glass.css");
  assert.match(
    glass,
    /@media\s+\(\s*min-width:\s*761px,?\s*\)\s+\{\s*\.cms-app--glass\s+\.cms-editor--glass\s+\.cms-editor-lead\s+\{\s*flex-shrink:\s*1000;\s*\}\s*\.cms-app--glass\s+\.cms-editor--glass\s+\.cms-editor-subbar\s+\{\s*flex:\s*0\s+1\s+auto;\s*min-width:\s*0;\s*\}\s*\.cms-app--glass\s+\.cms-editor--glass\s+\.cms-editor-subbar\s+>\s+\[role\s*=\s*"status"\]\s+\{\s*flex:\s*0\s+1\s+auto;\s*min-width:\s*34px;\s*max-width:\s*none;\s*overflow:\s*hidden;\s*\}/,
  );
  assert.match(
    glass,
    /@media\s+\(\s*max-width:\s*760px,?\s*\)\s+\{\s*\.cms-app--glass\s+\.cms-editor--glass\s+\.cms-page-choice\s+\.cms-select\s+\{\s*min-width:\s*0;\s*overflow:\s*hidden;\s*\}/,
  );
  // The block comes after the tablet rule that capped the status at 18ch, so it lifts the cap.
  assert.ok(glass.lastIndexOf("max-width: none;\n    overflow: hidden;") > glass.indexOf("max-width: 18ch"));
});

test("workspace shell: readable toast close button, shortened header title, whole tab bar labels at 320 px", () => {
  const glass = read("src/styles/cms-glass.css");
  assert.match(
    glass,
    /\.cms-app--glass\s+\.cms-toast\s+\.cms-icon-button\s+\{\s*color:\s*var\(\s*--cms-ink-2,?\s*\);\s*\}/,
  );
  assert.match(glass, /\.cms-app--glass\s+\.cms-toast\s+>\s+span:\s*first-of-type\s+\{\s*flex:\s*1\s+1\s+auto;\s*\}/);
  assert.match(
    glass,
    /@media\s+\(\s*max-width:\s*360px,?\s*\)\s+\{\s*\.cms-app--glass\s+\.cms-mobile-dock\s+\{\s*inset:\s*auto\s+8px\s+max\(\s*10px,\s*env\(\s*safe-area-inset-bottom,?\s*\),?\s*\);\s*padding:\s*4px;\s*\}/,
  );
  assert.match(
    glass,
    /\.cms-app--glass:\s*not\(\s*\.cms-app--focus,?\s*\)\s+\.cms-blog-editor-panes\s+\{\s*padding-bottom:\s*calc\(\s*92px\s+\+\s+env\(\s*safe-area-inset-bottom,?\s*\),?\s*\);\s*\}/,
  );
  assert.match(glass, /\.cms-app--glass\s+\.cms-settings-search\s+input\s+\{\s*align-self:\s*stretch;\s*\}/);
  assert.match(
    glass,
    /\.cms-app--glass\s+\.cms-inquiry-toolbar\s+\.cms-select-wrap\s+\{\s*width:\s*auto;\s*min-width:\s*160px;\s*\}/,
  );
  const admin = read("src/styles/admin.css");
  assert.match(
    admin,
    /\.cms-app-header\s+>\s+div:\s*first-child\s+>\s+:\s*is\(\s*span,\s*strong,?\s*\)\s+\{\s*min-width:\s*0;\s*overflow:\s*hidden;\s*text-overflow:\s*ellipsis;\s*white-space:\s*nowrap;\s*\}/,
  );
  assert.match(
    admin,
    /@media\s+\(\s*max-width:\s*440px,?\s*\)\s+\{\s*\.cms-app-header\s+>\s+div:\s*first-child\s+>\s+span:\s*first-of-type,\s*\.cms-header-separator\s+\{\s*display:\s*none;\s*\}\s+;?\s*\}/,
  );
});
