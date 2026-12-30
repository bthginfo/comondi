import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { helpGuides, visibleGuides, type GuideView } from "../src/lib/help-guides";
import { settingAreaTerms } from "../src/lib/admin-settings-search";
import { canOpenWorkspace, retiredViews, workspaceHome, workspaceViewVisible } from "../src/lib/team/permissions";
import { queryViews, workspaceViews } from "../src/lib/workspace-views";

const source = (file: string) => readFileSync(file, "utf8");
const app = source("src/components/admin/admin-app.tsx");

// co:mondi uses neither the "Vorlagen" area (business documents, emails, sender) nor the newsletter. Both are gone from
// navigation, "Mehr", search, tour and Help; old addresses open the start; "Seitenvorlagen" (templates) stays and
// nothing that is stored is deleted.
test("the areas Vorlagen and Newsletter are retired in the co:mondi CMS, Seitenvorlagen stay", () => {
  assert.deepEqual([...retiredViews].sort(), ["documents", "newsletter"]);
  for (const role of ["owner", "editor", "shop"] as const)
    for (const view of retiredViews) {
      assert.equal(canOpenWorkspace(role, view), false, `${role}: ${view}`);
      assert.equal(workspaceViewVisible(role, view), false, `${role}: ${view} in the navigation`);
    }
  for (const view of ["templates", "design", "settings", "inquiries", "analytics"])
    assert.equal(canOpenWorkspace("owner", view), true, view);
  // The workspace asks these two for every way into an area: buttons, search, the history of the browser, the tour.
  assert.match(
    app,
    /function navigate\(next: AdminView, after\?: \(\) => void, toolApproved = false\) \{\n    if \(!canOpenWorkspace\(role, next\)\) return false;/,
  );
  assert.match(app, /const visibleNav = nav\s*\.filter\(item => workspaceViewVisible\(role, item\.id,/);
  const views = workspaceViews.filter(view => workspaceViewVisible("owner", view)) as GuideView[];
  assert.equal(
    visibleGuides(helpGuides, { views, owner: true }).some(guide => retiredViews.has(guide.id)),
    false,
    "no guide for a retired area",
  );
});

test("old addresses of the retired areas open the start", () => {
  // /admin?view=documents: the page asks canOpenWorkspace() and falls back to the start of the role.
  assert(queryViews.includes("documents"));
  assert.match(
    source("src/app/admin/page.tsx"),
    /canOpenWorkspace\(role, view\) \? \(view as AdminView\) : workspaceHome/,
  );
  assert.equal(workspaceHome("owner"), "dashboard");
  for (const page of ["vorlagen", "newsletter"])
    assert.match(source(`src/app/admin/${page}/page.tsx`), /redirect\("\/admin"\)/);
});

test("the settings do not promise the retired areas", () => {
  assert.doesNotMatch(settingAreaTerms("email"), /vorlagen|templates/);
  assert.doesNotMatch(settingAreaTerms("modules") + settingAreaTerms("general"), /newsletter/);
  assert.doesNotMatch(source("src/components/admin/area/setting-mail.tsx"), /Vorlagen/);
  // Automatic e-mails keep their stored or default templates: the store and its route stay.
  assert.match(source("src/app/api/admin/business-documents/route.ts"), /saveBusinessSettings|getBusinessSettings/);
});

test("the section library offers no newsletter", async () => {
  const { availableSectionLibrary } = await import("../src/lib/section-library");
  assert.equal(
    availableSectionLibrary().some(item => item.type.startsWith("newsletter-")),
    false,
  );
});
