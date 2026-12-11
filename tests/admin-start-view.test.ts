import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { workspaceHome } from "../src/lib/team/permissions";

// Opening the CMS lands on the overview. The guided intro must not start by itself: its steps open the editor,
// so an automatic start left people in the editor instead of the "Übersicht".
test("the owner workspace opens on the overview", () => {
  assert.equal(workspaceHome("owner"), "dashboard");
});
test("the guided tour only starts on request and returns to where it was started", () => {
  const source = readFileSync("src/components/admin/admin-app.tsx", "utf8");
  assert.doesNotMatch(source, /if\s*\(\s*!complete\s*\)\s*setTourOpen\(true\)/);
  // Two explicit requests open it: „Einführung wiederholen“ (startTour) and „Im CMS zeigen“ of a Help guide (showGuideInCms).
  const openers = [...source.matchAll(/function (\w+)\([^)]*\)\s*\{[^}]*setTourOpen\(true\)/g)].map(match => match[1]);
  assert.deepEqual(openers, ["startTour", "showGuideInCms"]);
  assert.equal((source.match(/setTourOpen\(true\)/g) ?? []).length, 2, "only these two requests open the tour");
  assert.match(source, /function closeTour\(\)\s*\{[^}]*navigate\(tourOrigin\.current\)/);
});
