import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import seed from "../src/data/content.json";
import { DIALOG_FIELDS, DIALOG_SEARCH, DIALOG_WISH, dialogReturn, dialogStart } from "../src/lib/dialog-focus";
import { parseRecovery, recoveryDecision, recoveryRecord, restoreRecovery } from "../src/lib/draft-recovery";
import { signDraft } from "../src/lib/draft-merge";
import { DEFAULT_INQUIRY_SUBJECT, inquirySubject } from "../src/lib/inquiry-subject";
import { MCP_CAPABILITIES } from "../src/lib/agents/model";
import { adminWorkspaceEnglish } from "../src/lib/admin-i18n/workspace.en";
import { SHEET_TAP_SLOP, sheetDragOutcome } from "../src/components/admin/sheet-gesture";
import type { WebsiteContent } from "../src/lib/types";

// Styles are read as text below; a component only needs its class names.
createRequire(import.meta.url).extensions[".css"] = module => {
  module.exports = new Proxy({}, { get: (_, name) => (name === "__esModule" ? false : String(name)) });
};

// Usability of the workspace core: where a dialog starts and what its focus returns to, finger-sized controls on
// phones, the assistant in the command field, the recovery copy after a save elsewhere and texts of the English
// workspace.

const source = (file: string) => readFileSync(file, "utf8");
// The first dictionary that knows a text wins, as in the workspace.
const english: Record<string, string> = Object.assign({}, ...[...adminWorkspaceEnglish].reverse());

/* ---------- Dialogs --------------------------------------------------------------------------------------------- */

interface Fake {
  name: string;
  shown?: boolean;
  top?: number;
  bottom?: number;
}
const element = ({ name, shown = true, top = 100, bottom = 140 }: Fake) => ({
  name,
  getClientRects: () => ({ length: shown ? 1 : 0 }),
  getBoundingClientRect: () => ({ top, bottom }),
});
function dialog(parts: { search?: Fake; wish?: Fake; fields?: Fake[] }) {
  return {
    ...element({ name: "dialog", top: 0, bottom: 600 }),
    querySelector: (selector: string) =>
      selector === DIALOG_SEARCH && parts.search
        ? element(parts.search)
        : selector === DIALOG_WISH && parts.wish
          ? element(parts.wish)
          : null,
    querySelectorAll: (selector: string) => (selector === DIALOG_FIELDS ? (parts.fields ?? []).map(element) : []),
  };
}

test("a dialog starts at the field its content names, a search field or the first field in view", () => {
  const fields = [{ name: "first" }, { name: "second" }];
  assert.equal(
    dialogStart(dialog({ search: { name: "search" }, wish: { name: "wish" }, fields }), false)?.name,
    "wish",
  );
  assert.equal(dialogStart(dialog({ search: { name: "search" }, fields }), false)?.name, "search");
  assert.equal(dialogStart(dialog({ fields }), false)?.name, "first");
  assert.equal(
    dialogStart(dialog({ fields: [{ name: "hidden", shown: false }, { name: "second" }] }), false)?.name,
    "second",
    "a field that is not rendered is skipped",
  );
});

test("a dialog without a sensible start takes the focus itself instead of its close button", () => {
  assert.equal(dialogStart(dialog({}), false), null, "only buttons");
  assert.equal(
    dialogStart(dialog({ fields: [{ name: "below", top: 700, bottom: 740 }, { name: "second" }] }), false),
    null,
    "a first field below the fold would scroll the introduction away",
  );
  assert.equal(
    dialogStart(dialog({ wish: { name: "wish", shown: false }, fields: [] }), false),
    null,
    "a hidden wish does not count",
  );
});

test("on a phone a dialog only focuses a field the content asks for, so the keyboard does not cover the sheet", () => {
  const fields = [{ name: "first" }];
  assert.equal(dialogStart(dialog({ fields }), true), null);
  assert.equal(dialogStart(dialog({ search: { name: "search" }, fields }), true), null, "a library to choose from");
  assert.equal(dialogStart(dialog({ wish: { name: "wish" }, search: { name: "search" }, fields }), true)?.name, "wish");
  // The command field is opened to type, so it takes the focus in the step of the tap; the section library does not.
  assert.match(
    source("src/components/admin/admin-ui.tsx"),
    /type="search"[\s\S]{0,80}data-autofocus=\{autoFocus \|\| undefined\}/,
  );
  assert.match(
    source("src/components/admin/command/command-panel.tsx"),
    /useLayoutEffect\(\(\) => \{[\s\S]{0,240}element\.showModal\(\);\s*input\.current\?\.focus\(\{ preventScroll: true \}\);/,
  );
  assert.doesNotMatch(source("src/components/admin/section-library-dialog.tsx"), /autoFocus/);
});

test("closing a dialog returns the focus to its trigger, or to the main area when the trigger is gone", () => {
  const node = (isConnected: boolean, off = false) => ({
    isConnected,
    // Stands for the body, a disabled control or one inside an inert part of the page.
    matches: (selector: string) => off && selector === "body, :disabled, [inert], [inert] *",
  });
  const opener = node(true);
  const main = node(true);
  assert.equal(dialogReturn(opener, main), opener);
  assert.equal(dialogReturn(node(false), main), main, "removed trigger");
  assert.equal(dialogReturn(node(true, true), main), main, "disabled or inert trigger, or no trigger but the body");
  assert.equal(dialogReturn(null, main), main);
  assert.equal(dialogReturn(null, node(false)), null);
  assert.equal(dialogReturn(null, null), null);
});

test("the shared dialog uses these rules and can hold the focus itself", () => {
  const ui = source("src/components/admin/admin-ui.tsx");
  assert.match(
    ui,
    /dialog\.showModal\(\);[\s\S]{0,200}dialogStart<HTMLElement>\(dialog, window\.matchMedia\("\(pointer: coarse\)"\)\.matches\)/,
  );
  assert.match(ui, /\(start \?\? dialog\)\.focus\(\{ preventScroll: true \}\)/);
  assert.match(ui, /dialogReturn\(returnTo, document\.getElementById\("cms-main"\)\)\?\.focus/);
  assert.match(ui, /<dialog[^>]*tabIndex=\{-1\}/);
  assert.match(source("src/styles/admin.css"), /\.cms-modal:focus,\s*\.cms-modal:focus-visible \{\s*outline: none;/);
  // The workspace's general focus ring is more specific than that rule.
  assert.match(source("src/styles/cms-glass.css"), /\.cms-app--glass \.cms-modal:focus-visible \{\s*outline: none;/);
  // Dialogs whose first field is the point of the dialog say so; React's autoFocus does nothing in a closed dialog.
  assert.match(source("src/components/admin/new-page-dialog.tsx"), /data-autofocus/);
  // A picture opened to be described starts in the field for its description.
  assert.match(source("src/components/admin/area/media-view.tsx"), /data-autofocus=\{describing \|\| undefined\}/);
  const session = source("src/components/admin/session-dialog.tsx");
  assert.match(session, /data-autofocus=\{staffLogin === "" \|\| undefined\}/);
  assert.match(session, /data-autofocus=\{staffLogin !== "" \|\| undefined\}/);
});

test("signing in again sends the user name that was typed into the dialog", () => {
  const session = source("src/components/admin/session-dialog.tsx");
  // An empty remembered name shows the field; the typed name must not be dropped for being falsy.
  assert.match(session, /login: staffLogin !== undefined \? login\.trim\(\) : undefined/);
  assert.doesNotMatch(session, /login: staffLogin \? login/);
});

test("a failed sign-in puts the focus back into the field that has to be typed again", () => {
  for (const file of ["src/components/admin/admin-login.tsx", "src/components/admin/session-dialog.tsx"]) {
    const code = source(file);
    assert.match(
      code,
      /const field = event\.currentTarget\.elements\.namedItem\(needCode \? "code" : "password"\);\s*setBusy\(true\);/,
      file,
    );
    assert.match(
      code,
      /setBusy\(false\);[\s\S]{0,560}if \(field instanceof HTMLInputElement\) \{\s*field\.focus\(\);\s*field\.select\(\);/,
      file,
    );
    assert.match(code, /name="password"/, file);
    assert.match(code, /<SignInCode\b/, file);
  }
  assert.match(source("src/components/admin/sign-in-code.tsx"), /name="code"/);
});

/* ---------- Phone sheets and touch targets ---------------------------------------------------------------------- */

test("a sheet's header drag closes, shrinks or enlarges; small movements stay taps", () => {
  assert.equal(sheetDragOutcome(120, "medium"), "close");
  assert.equal(sheetDragOutcome(120, "large"), "medium");
  assert.equal(sheetDragOutcome(-60, "medium"), "large");
  assert.equal(sheetDragOutcome(-60, "large"), "large");
  assert.equal(sheetDragOutcome(40, "medium"), null);
  assert.equal(sheetDragOutcome(-20, "large"), null);
  assert(SHEET_TAP_SLOP > 0 && SHEET_TAP_SLOP < 40);
  const gesture = source("src/components/admin/sheet-gesture.ts");
  assert.match(gesture, /control\?\.matches\("\.cms-sheet-grabber"\)/, "a drag may start on the grabber");
  assert.match(gesture, /if \(control && !grabber\) return;/);
  assert.match(gesture, /if \(!grabber\) event\.currentTarget\.setPointerCapture/, "the grabber keeps its tap");
  assert.match(gesture, /Math\.abs\(current\.dy\) < SHEET_TAP_SLOP/);
});

test("the page outline on phones takes the focus and gives it back", () => {
  const editor = source("src/components/admin/page-editor.tsx");
  // It lies over the whole editor: the page and its tools wait below it.
  assert.match(editor, /const covering = phone && phoneOutline;/);
  assert.match(editor, /<header className=\{styles\.head\} inert=\{covering\}>/);
  assert.match(editor, /<div ref=\{stage\} className=\{styles\.stage\} inert=\{covering\}/);
  assert.match(
    editor,
    /move\("\[data-outline-done\]"\);[^}]*return \(\) => move\('\[data-help="editor-outline-toggle"\]'\);/,
  );
  const outline = source("src/components/admin/editor/outline.tsx");
  assert.match(outline, /className=\{styles\.done\} data-outline-done="" onClick=\{onClose\}/);
  // The back button of the phone closes it as well.
  assert.match(outline, /useCloseRequest\(phone, onClose\);/);
  assert.match(
    source("src/components/admin/editor/context-bar.tsx"),
    /label=\{t\("Aufbau"\)\} help="editor-outline-toggle" onSelect=\{commands\.openOutline\}/,
  );
});

test("controls of the workspace give a finger 44 px", () => {
  const glass = source("src/styles/cms-glass.css");
  const block = glass.slice(glass.indexOf("/* 1.59 · Touch"), glass.indexOf("/* 1.61"));
  assert(block.includes("@media (pointer: coarse)"));
  for (const selector of [".cms-segmented", ".cms-design-tabs > button"]) assert(block.includes(selector), selector);
  // The areas bring their own: the tools of the editor, the parts every area shares, the addresses of a message.
  for (const file of ["editor/editor", "editor/canvas", "editor/outline", "editor/library", "area/area"])
    assert.match(source(`src/components/admin/${file}.module.css`), /[^-]height: 44px;/, file);
  assert.match(
    source("src/components/admin/inquiry-inbox.module.css"),
    /@media \(pointer: coarse\) \{[^@]*\.address > a \{\s*padding-block: 12px;[^}]*line-height: 20px;[^@]*\.address > button::after \{[^}]*height: 44px;/,
  );
  // The frame brings its own styles: rail, state and publishing, tabs, the bar and the sheet of a phone.
  const frame = source("src/components/admin/workspace-frame.module.css");
  assert.match(
    frame,
    /@media \(pointer: coarse\) \{\s*\.footLink,\s*\.state,\s*\.save,\s*\.publishButton,\s*\.tabs > button \{\s*min-height: 44px;/,
  );
  assert.match(frame, /\.close \{\s*width: 44px;\s*height: 44px;/);
  assert.match(frame, /\.topbar \.brand \{\s*min-height: 44px;/);
  assert.match(frame, /\.dock \{[^}]*height: 62px;/);
  // In the bar at the top the coloured button stays 38 px high; three more above and below make 44.
  assert.match(
    frame,
    /\.topbar \.publishButton::after,\s*\.topbar \.save::after \{\s*content: "";\s*position: absolute;\s*inset: -4px 0;/,
  );
  const navigation = source("src/components/admin/workspace-navigation.module.css");
  assert.match(navigation, /@media \(pointer: coarse\) and \(min-width: 761px\) \{\s*\.link \{\s*min-height: 44px;/);
  assert.match(source("src/components/admin/command/command.module.css"), /\.row \{[^}]*min-height: 54px;/);
  // The guided tour is attached to the document, outside the workspace frame: its rule cannot hang on the frame.
  assert.doesNotMatch(block, /\.cms-app--glass \.cms-tour-skip/);
  assert.match(
    source("src/styles/guided-tour.css"),
    /@media \(pointer: coarse\) \{\s*\.cms-tour-skip \{\s*min-height: 44px;/,
  );
  // Controls that stay small get a hit area that reaches beyond them.
  for (const selector of [".ws-section-select::after", ".ws-image-edit-button::after"])
    assert(block.includes(selector), selector);
  // The name chip of a section stays positioned over its section: only its hit area grows.
  assert.doesNotMatch(block, /\.ws-section-select \{\s*position: relative;/);
  assert.doesNotMatch(block, /\.ws-section-select,?\s[^{]*\{\s*position: relative;/);
  assert.match(block, /\.cms-sheet-grabber \{\s*height: 44px;/);
  const admin = source("src/styles/admin.css");
  assert.match(admin, /@media \(pointer: coarse\) \{\s*\.cms-language-switch button \{\s*position: relative;/);
  assert.match(admin, /\.cms-language-switch button::after \{\s*content: "";\s*position: absolute;\s*inset: -8px 0;/);
  assert.match(admin, /\.cms-search button::after \{\s*content: "";\s*position: absolute;\s*inset: -11px;/);
  // The bar with the tools of a page on a phone, and the menu on the picture of a page.
  assert.match(
    source("src/components/admin/editor/context-bar.module.css"),
    /\.phone > button,\s*\.phone > span > button \{\s*height: 44px;/,
  );
  assert.match(
    source("src/components/admin/page-overview.module.css"),
    /@media \(pointer: coarse\) \{\s*\.menu > :global\(button\) \{\s*width: 44px;\s*height: 44px;/,
  );
  // The visitor statistics: rows of the lists, and the small pictures on the curve reach beyond themselves.
  assert.match(
    source("src/components/admin/area/visits.module.css"),
    /@media \(pointer: coarse\) \{\s*\.bars > li > \*,\s*\.devices > li > \* \{\s*min-height: 48px;/,
  );
  assert.match(
    source("src/components/admin/area/visit-curve.module.css"),
    /\.event::before \{\s*content: "";\s*position: absolute;\s*inset: -7px;/,
  );
  // The AI connections: the small copy buttons beside addresses and commands.
  assert.match(
    source("src/components/admin/connections/connections.module.css"),
    /@media \(pointer: coarse\) \{\s*\.snippet > :global\(\.cms-button\),\s*\.copyLine > :global\(\.cms-icon-button\) \{\s*min-height: 44px;/,
  );
  assert.match(
    source("src/components/workspace-app/workspace-app-settings.module.css"),
    /@media \(pointer: coarse\) \{\s*\.secondary,\s*\.primary \{\s*min-height: 44px;/,
  );
  // The sign-in page carries the language switch and its own link; its style sheet is generated from the CMS styles.
  const login = source("src/styles/admin-login.css");
  assert.match(login, /\.cms-language-switch button::after/);
  assert.match(login, /\.cms-login-panel \.cms-text-link \{[^}]*display: inline-flex;[^}]*min-height: 44px;/);
});

test("a click on the hero heading reaches the heading, also on the lines that lie over the picture", () => {
  // The decorative white copy carries the heading's class as well, and the site's rule for that class (two classes)
  // outweighs the copy's own pointer-events: none (one class). The canvas restores it with a stronger rule.
  assert.match(
    source("src/components/site/variants/panorama.tsx"),
    /className="ws-panorama-heading ws-panorama-heading-cut" aria-hidden="true"/,
  );
  assert.match(
    source("src/styles/cms-glass.css"),
    /\.cms-app \.ws-site \.ws-panorama-heading-cut \{\s*pointer-events: none;/,
  );
});

test("an empty heading on the canvas has a name for screen readers", () => {
  const fields = source("src/components/site/editing-fields.tsx");
  assert.match(fields, /data-placeholder=\{placeholder\}/);
  assert.match(
    fields,
    /aria-label=\{editable \? \(nativeHeading \? placeholder : t\(label \?\? "Text direkt bearbeiten"\)\) : undefined\}/,
  );
});

test("the inbox and the inquiries on the overview take their colours from the scheme", () => {
  // No fixed white under the light text of the dark scheme, no fixed dark green on its dark cards.
  for (const file of ["inquiry-inbox", "area/inquiry-empty"]) {
    const css = source(`src/components/admin/${file}.module.css`);
    assert.match(css, /var\(--(?:a|cms)-/, file);
    assert.doesNotMatch(css.replace(/box-shadow:[^;]*;/g, ""), /#[0-9a-f]{3,8}\b|\brgba?\(|\bhsla?\(/i, file);
  }
  // The rules of the earlier inbox are gone, no older layer paints over the new one.
  for (const file of ["admin", "admin-refinements", "cms-saas", "cms-glass"])
    assert.doesNotMatch(source(`src/styles/${file}.css`), /\.cms-(?:inbox|inquiry|recent-inquiries)/, file);
});

/* ---------- The assistant in the command field ------------------------------------------------------------------ */

test("nothing floats over the workspace: the assistant is reached through the command field, also on a phone", () => {
  for (const gone of ["src/components/admin/cms-assistant-loader.tsx", "src/lib/launcher-tuck.ts"])
    assert(!existsSync(gone), gone);
  const app = source("src/components/admin/admin-app.tsx");
  assert.doesNotMatch(app, /assistant-launcher|CmsAssistantLoader|cmsFab/);
  assert.doesNotMatch(source("src/styles/cms-glass.css"), /data-cms-fab/);
  // Its last row takes the question along; Escape leads back to the search, and a second one closes.
  const panel = source("src/components/admin/command/command-panel.tsx");
  assert.match(panel, /if \(command\.id === ASK\) return converse\(typed\);/);
  assert.match(
    panel,
    /function escape\(\) \{\s*if \(talk\) search\(\);\s*else if \(edited\) back\(\);\s*else onClose\(\);/,
  );
  // Another area asks for it by an event and hands over the text that is selected there.
  assert.match(source("src/components/admin/workspace-search.tsx"), /ASSISTANT_EVENT/);
  // The bar of a phone has a button of its own for the field.
  assert.match(
    source("src/components/admin/workspace-frame.tsx"),
    /data-help="workspace-search-button-phone"\s*onClick=\{onSearch\}/,
  );
});

test("the command field names its keyboard shortcut only where there is a keyboard", () => {
  assert.match(
    source("src/styles/cms-glass.css"),
    /@media \([^{]*(?:hover: none|pointer: coarse)[^{]*\) \{\s*\.cms-app--glass \.cms-kbd \{\s*display: none;/,
  );
});

/* ---------- Recovery copy ---------------------------------------------------------------------------------------- */

const start = () => structuredClone(seed) as unknown as WebsiteContent;
const now = new Date("2026-12-11T10:00:00Z");

test("a recovery copy with its starting point is merged into a draft saved elsewhere since", () => {
  const stored = start();
  const mine = structuredClone(stored);
  mine.pages[0].title = "Meine Startseite";
  const record = parseRecovery(JSON.stringify(recoveryRecord(mine, 7, now, signDraft(stored)))) as ReturnType<
    typeof recoveryRecord<WebsiteContent>
  >;
  assert(record?.base, "the starting point survives storage");
  const theirs = structuredClone(stored);
  theirs.pages[1].title = "Andere Seite, an anderer Stelle geändert";
  assert.equal(recoveryDecision(record, 7, stored, now.getTime()), "restore");
  assert.equal(recoveryDecision(record, 8, theirs, now.getTime()), "merge");
  const merged = restoreRecovery(record, theirs);
  assert.deepEqual(merged.conflicts, []);
  assert.equal(merged.content.pages[0].title, "Meine Startseite", "the copy's change");
  assert.equal(merged.content.pages[1].title, "Andere Seite, an anderer Stelle geändert", "the change saved elsewhere");
  assert(merged.base, "the next save starts from the merged state");
  // Unchanged draft: restoring gives exactly the copy.
  assert.deepEqual(restoreRecovery(record, stored).content, mine);
});

test("a part changed in the copy and elsewhere is named instead of replaced silently", () => {
  const stored = start();
  const mine = structuredClone(stored);
  mine.pages[0].title = "Meine Startseite";
  const theirs = structuredClone(stored);
  theirs.pages[0].title = "Deren Startseite";
  const record = recoveryRecord(mine, 7, now, signDraft(stored));
  const merged = restoreRecovery(record, theirs);
  assert.equal(merged.conflicts.length, 1);
  assert.equal(merged.conflicts[0].kind, "page");
  assert.equal(merged.content.pages[0].title, "Meine Startseite", "the copy's version stays until the person chooses");
});

test("a recovery copy without a usable starting point is never merged", () => {
  const stored = start();
  const mine = structuredClone(stored);
  mine.pages[0].title = "Meine Startseite";
  const legacy = recoveryRecord(mine, 7, now);
  assert.equal("base" in legacy, false);
  assert.equal(recoveryDecision(legacy, 8, stored, now.getTime()), "outdated");
  assert.deepEqual(restoreRecovery(legacy, stored), { content: mine, conflicts: [], base: undefined });
  for (const base of [
    null,
    "x",
    { v: 2 },
    { v: 1, config: {}, modules: {}, templates: {}, pages: [["a"]], posts: [] },
  ]) {
    const parsed = parseRecovery(JSON.stringify({ ...legacy, base }));
    assert(parsed, "the copy itself stays usable");
    assert.equal("base" in parsed, false, JSON.stringify(base));
    assert.equal(recoveryDecision(parsed, 8, stored, now.getTime()), "outdated");
  }
});

test("the workspace stores the starting point with the copy and restores through the merge", async () => {
  const app = source("src/components/admin/admin-app.tsx");
  assert.match(app, /recoveryRecord\(content, data\.state\.revision, new Date\(\), base\)/);
  assert.match(
    app,
    /store\(baseRef\.current\);\s*\} catch \{\s*store\(null\);/,
    "a full storage keeps at least the plain copy",
  );
  assert.match(app, /const restored = restoreRecovery\(recovery\.record, data\.state\.draft\);/);
  assert.match(app, /if \(restored\.base\) baseRef\.current = restored\.base;/);
  assert.match(app, /if \(restored\.conflicts\.length\) showCollisions\(restored\.conflicts\);/);
  // A copy that can no longer be merged only offers the file; every other one goes on where it stopped.
  const { DraftRecoveryStrip } = await import("../src/components/admin/draft-recovery-strip");
  const strip = (kind: "restore" | "merge" | "outdated", savedAt: string) =>
    renderToStaticMarkup(
      createElement(DraftRecoveryStrip, {
        kind,
        savedAt,
        now: new Date("2027-01-12T12:00:00Z"),
        onContinue() {},
        onExport() {},
        onDiscard() {},
      }),
    );
  assert.match(strip("restore", "2027-01-12T11:04:00Z"), /ein neuerer Stand von 12:04 Uhr\..*Weitermachen.*Verwerfen/s);
  assert.match(strip("merge", "2027-01-11T11:04:00Z"), /noch Änderungen von gestern, 12:04 Uhr\..*Weitermachen/s);
  const outdated = strip("outdated", "2027-01-08T11:04:00Z");
  assert.match(outdated, /noch Änderungen vom 8\. Januar, 12:04 Uhr\. .*Als Datei sichern.*Verwerfen/s);
  assert.doesNotMatch(outdated, /Weitermachen/);
  for (const [, text] of source("src/components/admin/draft-recovery-strip.tsx").matchAll(/\bt\(\s*"([^"]+)"/g))
    assert(english[text], text);
});

/* ---------- Texts of the English workspace ---------------------------------------------------------------------- */

test("the default subject of an inquiry is shown in the language of the workspace", () => {
  const t = (message: string) => english[message] ?? message;
  assert.equal(inquirySubject(DEFAULT_INQUIRY_SUBJECT, t), english[DEFAULT_INQUIRY_SUBJECT]);
  assert.notEqual(english[DEFAULT_INQUIRY_SUBJECT], DEFAULT_INQUIRY_SUBJECT);
  assert.equal(inquirySubject(undefined, t), english[DEFAULT_INQUIRY_SUBJECT]);
  assert.equal(
    inquirySubject("Angebot für März", t),
    "Angebot für März",
    "a visitor's own subject is never translated",
  );
  assert.match(source("src/lib/validation.ts"), new RegExp(`"${DEFAULT_INQUIRY_SUBJECT}"`));
  assert.match(source("src/components/admin/inquiry-inbox.tsx"), /inquirySubject\(selected\.subject, t\)/);
  // The command field names the subject; the start says what the person wrote instead of the form's own subject.
  assert.match(source("src/components/admin/command/commands.ts"), /hint: inquirySubject\(inquiry\.subject, t\)/);
  assert.match(
    source("src/components/admin/start/start-view.tsx"),
    /inquiry\.subject && inquiry\.subject !== DEFAULT_INQUIRY_SUBJECT \? inquiry\.subject : inquiry\.message/,
  );
});

test("the inbox, the security overview and the agent panel have no German leftovers in English", () => {
  const inbox = source("src/components/admin/inquiry-inbox.tsx");
  // The note saves itself when the field is left; only a note that could not be saved says so, next to a way to retry.
  assert.doesNotMatch(inbox, /window\.confirm/);
  assert.match(
    inbox,
    /setError\] = useState\(waiting === undefined \? "" : t\("Diese Notiz ist noch nicht gespeichert\."\)\)/,
  );
  assert.match(inbox, /t\("Erneut speichern"\)/);
  assert.match(inbox, /t\("Eingangsbestätigung"\)/);
  assert.doesNotMatch(inbox, /`Eingangsbestätigung/);
  // The time of the last check is spoken in the language of the workspace.
  const security = source("src/components/admin/safety/safety-view.tsx");
  assert.match(security, /t\("Zuletzt geprüft \{time\}\.", \{ time: spokenTime\(report\.checkedAt, language\) \}\)/);
  assert.match(security, /toLocaleString\(localeOf\(language\)\)/);
  for (const text of [
    "Diese Notiz ist noch nicht gespeichert.",
    "Erneut speichern",
    "Eingangsbestätigung",
    "Zuletzt geprüft {time}.",
    "Speichern und veröffentlichen. Freie Zeitfenster und Buchungen finden Sie unter Termine.",
    "Partner und Affiliate-Links",
    "Empfehlungen, Beispiele und gekennzeichnete Werbung mit eigenen Links.",
    ...MCP_CAPABILITIES,
  ])
    assert(english[text] && english[text] !== text, text);
});

test("a user name that does not fit says next to the field what is allowed", () => {
  const team = source("src/components/admin/people/new-access.tsx");
  const rule = "Buchstaben, Ziffern, Punkt, Bindestrich oder Unterstrich, 3 bis 64 Zeichen, ohne Leerzeichen";
  assert.match(team, new RegExp(`title=\\{t\\(\\s*"${rule}",?\\s*\\)\\}`));
  assert(english[rule]);
  // The text describes the pattern the field checks.
  const pattern = /pattern="([^"]+)"/.exec(team)?.[1];
  assert(pattern);
  const allowed = new RegExp(`^(?:${pattern})$`);
  for (const name of ["anna.redaktion", "a-b", "x_1", "A".repeat(64)]) assert(allowed.test(name), name);
  for (const name of ["ab", "A b", ".anna", "A".repeat(65), "änna"]) assert(!allowed.test(name), name);
});

test("opening an inquiry on a phone moves the focus to it and back to its row", () => {
  const inbox = source("src/components/admin/inquiry-inbox.tsx");
  assert.match(
    inbox,
    /useLayoutEffect\(\(\) => \{\s*if \(!single\) return;/,
    "only where the list gives way to the detail",
  );
  assert.match(inbox, /detail\?\.querySelector<HTMLElement>\("h2"\)\?\.focus\(\{ preventScroll: true \}\)/);
  assert.match(inbox, /\[data-inquiry-id="\$\{CSS\.escape\(lastOpened\.current\)\}"\]/);
  assert.match(inbox, /<h2 tabIndex=\{-1\}/);
  // The message covers the screen and starts at its top; the way back shows the row somebody came from.
  assert.match(inbox, /pane\.current\?\.querySelector\("\[data-scroll\]"\)\?\.scrollTo\(\{ top: 0 \}\);/);
  assert.match(inbox, /row\?\.focus\(\{ preventScroll: true \}\);\s*row\?\.scrollIntoView\(\{ block: "nearest" \}\);/);
});

/* ---------- Dark scheme ------------------------------------------------------------------------------------------ */

test("panels of a post, the link picker and removed text in the review follow the scheme", () => {
  // The panels around a post are painted with the tokens of the workspace, so there is one set of rules for both
  // schemes. A shadow and the soft edge of a picture have no scheme; the post itself wears the colours of the website.
  for (const name of ["side-panel", "post-details", "post-outlines", "post-overview", "blog-setup", "../link-picker"]) {
    const css = source(`src/components/admin/area/${name}.module.css`).replace(/(?:box-shadow|mask-image):[^;]*;/g, "");
    assert.match(css, /var\(--(?:a|cms)-/, name);
    assert.doesNotMatch(css, /#[0-9a-f]{3,8}\b|\brgba?\(|\bhsla?\(/i, name);
  }
  // The chosen view of a post is marked with aria-pressed; the rule hangs on that state.
  assert.match(source("src/components/admin/area/post-writer.tsx"), /aria-pressed=\{/);
  assert.match(source("src/components/admin/area/post-writer.module.css"), /\.text\[aria-pressed="true"\] \{/);
  const glass = source("src/styles/cms-glass.css");
  const block = glass.slice(glass.indexOf("1.61 · Dark scheme"));
  assert(block.length > 200, "the block exists");
  assert.match(block, /\.cms-palette-contrast \{\s*color: var\(--cms-accent-text\) !important;/);
  // No fixed colour: the same rules serve the light scheme.
  assert.doesNotMatch(block, /#[0-9a-f]{3,8}\b/i);
});

test("the app settings and the public icons are readable in the dark scheme, the install heading in both", () => {
  const app = source("src/components/workspace-app/workspace-app-settings.module.css");
  for (const scheme of ["dark", "auto"]) {
    assert.match(
      app,
      new RegExp(
        `:global\\(\\.cms-app--glass\\[data-scheme="${scheme}"\\]\\) \\.settings \\{\\s*--app-ink: var\\(--cms-ink\\);\\s*--app-muted: var\\(--cms-muted\\);\\s*--app-card: var\\(--cms-surface\\);`,
      ),
    );
  }
  // "auto" only follows the device inside the media query.
  assert.match(
    app,
    /@media \(prefers-color-scheme: dark\) \{\s*:global\(\.cms-app--glass\[data-scheme="auto"\]\) \.settings/,
  );
  // In the workspace the card has no dark ground of its own any more, so its heading takes the ink of the sheet. A
  // white heading left over from the old card was invisible in the light scheme.
  assert.match(app, /\.settings\[data-scope="cms"\] > section \{[^}]*background: none;[^}]*color: var\(--app-ink\);/);
  assert.match(app, /\.settings\[data-scope="cms"\] h2 \{\s*color: var\(--app-ink\);/);
  assert.doesNotMatch(app, /\.cms-app--glass[^{]*\bh2 \{\s*color: #fff/);
  // The rows of the public icons lie on the sheet and take every colour from the tokens, in both schemes alike.
  const icons = source("src/components/admin/brand-icon-settings.module.css");
  assert.match(icons, /\.item \{[^}]*border-top: 1px solid var\(--cms-line\);/);
  assert.match(icons, /\.section\.section h3 \{[^}]*color: var\(--cms-ink\);/);
  assert.doesNotMatch(
    icons,
    /(?:^|[;{\s])(?:color|background|border(?:-color)?): [^;]*(?:#[0-9a-f]{3,8}\b|\brgba?\()/i,
  );
});
