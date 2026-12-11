import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import content from "../src/data/content.json";
import manifestData from "../src/data/help-guides.json";
import {
  guideSearchText,
  guideTexts,
  helpGuides,
  manifestProblems,
  visibleGuides,
  type GuideManifest,
} from "../src/lib/help-guides";
import { adminCoreEnglish } from "../src/lib/admin-i18n/core.en";
import { adminModuleEnglish } from "../src/lib/admin-i18n/modules.en";
import { adminHelpGuideEnglish } from "../src/lib/admin-i18n/help-guides.en";
import { canOpenWorkspace } from "../src/lib/team/permissions";
import type { AdminRole } from "../src/lib/auth-session";

const manifest = manifestData as unknown as GuideManifest;
const publicFile = (src: string) => path.join("public", src);

/** The areas of the navigation for a role (admin-app: visibleNav, the owner has no "Mein Zugang") and the right to publish. */
function accessFor(role: AdminRole, presentationStudio = false) {
  return {
    mayOpen: (view: string) =>
      canOpenWorkspace(role, view) &&
      !(role === "owner" && view === "account") &&
      (view !== "presentations" || presentationStudio),
    canPublish: role === "owner",
  };
}

test("the visual guides cover everyday work in 8 to 10 guides of 3 to 7 steps", async () => {
  const { tourStepIds } = await import("../src/components/admin/guided-tour");
  assert(helpGuides.length >= 8 && helpGuides.length <= 10, `${helpGuides.length} guides`);
  const ids = new Set<string>();
  for (const guide of helpGuides) {
    assert(!ids.has(guide.id), `duplicate guide ${guide.id}`);
    ids.add(guide.id);
    assert.match(guide.id, /^[a-z0-9-]+$/);
    assert(guide.steps.length >= 3 && guide.steps.length <= 7, `${guide.id}: ${guide.steps.length} steps`);
    assert(guide.minutes >= 1 && guide.minutes <= 10, guide.id);
    assert.equal(new Set(guide.steps.map(step => step.id)).size, guide.steps.length, `${guide.id}: duplicate step id`);
    if (guide.cover)
      assert(
        guide.steps.some(step => step.id === guide.cover),
        `${guide.id}: cover step`,
      );
    if (guide.target.tour)
      assert(tourStepIds.includes(guide.target.tour), `${guide.id}: unknown tour step ${guide.target.tour}`);
    for (const step of guide.steps) {
      assert(step.title.length > 3 && step.title.length <= 48, `${guide.id}/${step.id}: title length`);
      // One or two sentences per step, written for people, and a description of the picture for screen readers.
      const sentences = step.text.split(/(?<=[.!?])\s+(?=[A-ZÄÖÜ„])/).length;
      assert(sentences <= 2, `${guide.id}/${step.id}: ${sentences} sentences`);
      assert(step.alt.length >= 20, `${guide.id}/${step.id}: alt text`);
    }
  }
  // The guides of the request: first steps, text, image, sections, publishing, media, own access, plus the inquiries.
  for (const id of [
    "erste-schritte",
    "text-aendern",
    "bild-austauschen",
    "abschnitte",
    "veroeffentlichen",
    "medien",
    "profil",
    "anfragen",
  ])
    assert(ids.has(id), `missing ${id}`);
  // Settings only the administration needs stay out of the visual guides.
  const adminAreas = new Set(["settings", "team", "security", "design", "agents", "analytics", "documents"]);
  for (const guide of helpGuides)
    assert(!adminAreas.has(guide.view) && !adminAreas.has(guide.target.view), `${guide.id} leads into an admin area`);
  const allText = JSON.stringify(helpGuides).toLowerCase();
  for (const word of [
    "smtp",
    "e-mail-versand",
    "sicherheit",
    "team & zugänge",
    "rollen",
    "datensicherung",
    "backup",
    "cookies",
  ])
    assert(!allText.includes(word), `mentions ${word}`);
});

test("every step has its pictures in the language of the CMS, and highlight and pointer lie inside them", () => {
  assert.deepEqual(manifestProblems(manifest), []);
  // co:mondi's CMS speaks German (Einstellungen → Standardsprache des CMS); the pictures show that interface.
  assert.equal(manifest.language, content.config.defaultAdminLanguage ?? "de");
  let total = 0;
  for (const guide of helpGuides) {
    const capture = manifest.guides[guide.id];
    const files = [
      capture.cover,
      ...Object.values(capture.steps).flatMap(shots =>
        [shots.desktop, shots.mobile].filter(shot => shot !== undefined),
      ),
    ];
    for (const shot of files) {
      const file = publicFile(shot.src);
      assert(existsSync(file), `missing ${shot.src}`);
      const bytes = readFileSync(file);
      assert.equal(bytes.subarray(0, 4).toString("ascii"), "RIFF", `${shot.src} is no WebP`);
      assert.equal(bytes.subarray(8, 12).toString("ascii"), "WEBP", `${shot.src} is no WebP`);
      assert.equal(statSync(file).size, shot.bytes, `${shot.src}: size differs from the manifest`);
      total += shot.bytes;
    }
    // Desktop pictures share one viewport, so the guide pictures line up when stepping through.
    for (const shots of Object.values(capture.steps))
      assert.deepEqual([shots.desktop.width, shots.desktop.height], [1440, 900]);
  }
  assert(total < 6 * 1024 * 1024, `all pictures together ${(total / 1024 / 1024).toFixed(2)} MB`);
});

test("the manifest check reports pictures and highlights that do not fit", () => {
  const guide = helpGuides[0];
  const shot = {
    src: `/admin-help/guides/${guide.id}/1.webp`,
    width: 1440,
    height: 900,
    highlight: { x: 1400, y: 10, width: 120, height: 40 },
    cursor: { x: 10, y: 990 },
    bytes: 1,
  };
  const broken: GuideManifest = {
    version: 1,
    capturedAt: "",
    language: "de",
    guides: {
      [guide.id]: {
        cover: { src: shot.src, width: 1440, height: 900, bytes: 1, step: guide.steps[0].id },
        steps: {
          [guide.steps[0].id]: { desktop: shot },
          stray: { desktop: { ...shot, highlight: { x: 0, y: 0, width: 2, height: 2 }, src: "/somewhere/else.png" } },
        },
      },
      unknown: { cover: { src: shot.src, width: 1, height: 1, bytes: 1, step: "x" }, steps: {} },
    },
  };
  const problems = manifestProblems(broken, [guide]).join("\n");
  assert.match(problems, /Hervorhebung liegt außerhalb des Bildes/);
  assert.match(problems, /Mauszeiger liegt außerhalb des Bildes/);
  assert.match(problems, new RegExp(`${guide.id}/${guide.steps[1].id}: kein Bildschirmfoto`));
  assert.match(problems, /stray: Bildschirmfoto ohne Schritt/);
  assert.match(problems, /unknown: Bildschirmfotos ohne Anleitung/);
});

test("guides follow the rights of the role, like the navigation", () => {
  const ids = (role: AdminRole, presentationStudio = false) =>
    visibleGuides(helpGuides, accessFor(role, presentationStudio))
      .map(guide => guide.id)
      .sort();
  // The owner works with everything except "Mein Zugang", which only staff accounts have, and the Presentation Studio
  // guide, which follows the module like the navigation does (admin-app: presentationsEnabled).
  assert.deepEqual(
    ids("owner"),
    helpGuides
      .map(guide => guide.id)
      .filter(id => id !== "profil" && id !== "praesentation")
      .sort(),
  );
  assert.deepEqual(
    ids("owner", true),
    helpGuides
      .map(guide => guide.id)
      .filter(id => id !== "profil")
      .sort(),
  );
  assert.deepEqual(ids("editor", true), [
    "abschnitte",
    "bild-austauschen",
    "medien",
    "neue-seite",
    "praesentation",
    "profil",
    "text-aendern",
  ]);
  assert.deepEqual(ids("shop", true), ["profil"]);
  // The editorial team edits pages and media and keeps its own access; publishing and inquiries stay with the owner.
  assert.deepEqual(ids("editor"), ["abschnitte", "bild-austauschen", "medien", "neue-seite", "profil", "text-aendern"]);
  assert.equal(canOpenWorkspace("editor", "help"), true, "the editorial team reaches Help");
  // The shop team has its own access but no Help page at all.
  assert.deepEqual(ids("shop"), ["profil"]);
  assert.equal(canOpenWorkspace("shop", "help"), false);
  // The Help page gets the areas of the navigation and the owner flag from the workspace.
  const app = readFileSync("src/components/admin/admin-app.tsx", "utf8");
  assert.match(
    app,
    /(?:\(\s*)?<HelpPanel\s+onNavigate=\s*\{\s*navigate\s*;?\s*\}\s+onStartTour=\s*\{\s*startTour\s*;?\s*\}\s+onShowInCms=\s*\{\s*showGuideInCms\s*;?\s*\}\s+owner=\s*\{\s*owner\s*;?\s*\}\s+availableViews=\s*\{\s*availableViews\s*;?\s*\}/,
  );
  assert.match(app, /startAt=\{tourStart\}/);
  // Since starter 1.59 the Help page is its own file.
  const help = readFileSync("src/components/admin/help-panel.tsx", "utf8");
  assert.match(help, /visibleGuides\(helpGuides, \{ mayOpen, canPublish: owner \}\)/);
  // Text guides for technical settings need the area; restoring versions and the backup need the owner.
  for (const id of ["smtp", "privacy", "navigation-footer"])
    assert.match(help, new RegExp(`id: "${id}",(?:(?!\\n  \\},)[\\s\\S])*requires: \\{ view: "settings" \\}`));
  assert.match(help, /id: "revisions",(?:(?!\n  \},)[\s\S])*requires: \{ view: "editor", owner: true \}/);
  assert.match(help, /\{owner && \(\s+<a href="\/api\/admin\/export"/);
});

test("every guide text and every label of the viewer has an English translation", () => {
  // The same order as the language provider: core, modules, help guides.
  const english = (text: string) => adminCoreEnglish[text] ?? adminModuleEnglish[text] ?? adminHelpGuideEnglish[text];
  const missing = guideTexts().filter(text => !english(text));
  assert.deepEqual(missing, []);
  const viewer = readFileSync("src/components/admin/help-guide-viewer.tsx", "utf8");
  const labels = [...viewer.matchAll(/\bt\("([^"]+)"/g)].map(match => match[1]);
  assert(labels.length > 15, `${labels.length} labels`);
  assert.deepEqual(
    labels.filter(label => !english(label)),
    [],
  );
  // Placeholders survive the translation.
  for (const [german, translated] of Object.entries(adminHelpGuideEnglish)) {
    const names = (text: string) =>
      [...text.matchAll(/\{(\w+)\}/g)]
        .map(match => match[1])
        .sort()
        .join();
    assert.equal(names(translated), names(german), german);
  }
  // The Help search finds a guide by its English words as well.
  const guide = helpGuides.find(candidate => candidate.id === "anfragen")!;
  assert.match(
    guideSearchText(guide, text => english(text) ?? text),
    /reply by email/,
  );
});

test("the capture sandbox works on a copy with made-up accounts and leaves the source untouched", async () => {
  const { prepareData, demoAccounts } = await import("../scripts/help-guides/sandbox.mjs");
  const base = mkdtempSync(path.join(tmpdir(), "comondi-help-test-"));
  const source = path.join(base, "source");
  try {
    const records = {
      "sessions:abc": { id: "abc" },
      "limit:login:1": { count: 3 },
      "inquiries:real": { name: "Echte Person" },
      "auth:admin": { hash: "scrypt:v1:real:hash" },
      "media:logo": { id: "logo" },
    };
    const state = {
      draft: content,
      published: content,
      revision: 3,
      updatedAt: "2026-11-26T10:00:00.000Z",
      publishedAt: "2026-11-26T10:00:00.000Z",
      revisions: [],
    };
    await import("node:fs/promises").then(fs => fs.mkdir(source, { recursive: true }));
    writeFileSync(path.join(source, "cms.json"), JSON.stringify({ state, records }));
    const before = createHash("sha256")
      .update(readFileSync(path.join(source, "cms.json")))
      .digest("hex");
    process.env.HELP_SANDBOX_DIR = base;
    const { directory, passwords } = await prepareData(source, {
      records: { "inquiries:demo": { name: "Katrin Albers" } },
    });
    delete process.env.HELP_SANDBOX_DIR;
    const copy = JSON.parse(readFileSync(path.join(directory, ".data", "cms.json"), "utf8"));
    assert.equal(
      createHash("sha256")
        .update(readFileSync(path.join(source, "cms.json")))
        .digest("hex"),
      before,
      "the source stays unchanged",
    );
    assert.ok(directory.startsWith(base) && directory !== source);
    // No sessions, limits, real inquiries or real passwords in the copy; made-up accounts with random passwords instead.
    assert.deepEqual(
      Object.keys(copy.records).sort(),
      [
        "auth:admin",
        "inquiries:demo",
        "media:logo",
        "settings:site",
        `staff-accounts:${demoAccounts.editor.login}`,
      ].sort(),
    );
    assert.notEqual(copy.records["auth:admin"].hash, "scrypt:v1:real:hash");
    assert.match(copy.records["auth:admin"].hash, /^scrypt:v1:/);
    assert.equal(copy.records[`staff-accounts:${demoAccounts.editor.login}`].role, "editor");
    assert.ok(passwords.owner.length >= 20 && passwords.editor.length >= 20 && passwords.owner !== passwords.editor);
    assert.equal(copy.records["settings:site"].smtp.enabled, false, "no mail leaves the sandbox");
    assert.equal(copy.state.draft.pages.length, content.pages.length);
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
});

test("closing a Help guide closes the dialog first, so the focus returns to its card", () => {
  const viewer = readFileSync("src/components/admin/help-guide-viewer.tsx", "utf8");
  assert.match(
    viewer,
    /const\s+close\s+=\s+useCallback\(\s*\(\s*,?\s*\)\s+=>\s+\{\s*const\s+element\s+=\s+dialog\.current;\s*if\s+\(\s*element\?\.open,?\s*\)\s+element\.close\(\s*,?\s*\);\s*onClose\(\s*,?\s*\);\s*\},\s*\[onClose\],?\s*\);\s*/,
  );
  assert.doesNotMatch(viewer, /onClick=\{onClose\}|last \? onClose\(\)|event\.preventDefault\(\); onClose\(\);/);
});
