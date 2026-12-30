import assert from "node:assert/strict";
import { test } from "node:test";
import { DRAFT_RECOVERY_MAX_AGE } from "../src/lib/draft-recovery";
import {
  coachBackupDecision,
  coachBackupKey,
  coachBackupRecord,
  parseCoachBackup,
} from "../src/lib/coach/draft-backup";
import { coachTemplates } from "../src/lib/coach/presets";

const saved = coachTemplates("de", "football")[0];
const edited = {
  ...saved,
  title: saved.title + " · neue Variante",
  frames: saved.frames.map((frame, index) => (index === 0 ? { ...frame, notes: "Erst den Blick heben." } : frame)),
};

test("an unsaved play is kept in the browser and offered again for the same saved revision", () => {
  const now = new Date("2026-11-26T15:00:00Z");
  const raw = JSON.stringify(coachBackupRecord(edited, 7, now));
  const backup = parseCoachBackup(raw);
  assert.ok(backup);
  assert.equal(backup.content.title, edited.title);
  assert.equal(coachBackupDecision(backup, 7, saved, now.getTime() + 60_000), "restore");
  // The play was saved elsewhere since: never restore over newer work.
  assert.equal(coachBackupDecision(backup, 8, saved, now.getTime() + 60_000), "outdated");
  // Nothing to offer once the copy equals the saved play or has expired.
  assert.equal(
    coachBackupDecision(parseCoachBackup(JSON.stringify(coachBackupRecord(saved, 7, now))), 7, saved, now.getTime()),
    "none",
  );
  assert.equal(coachBackupDecision(backup, 7, saved, now.getTime() + DRAFT_RECOVERY_MAX_AGE + 1), "none");
});

test("broken or foreign browser data is ignored instead of breaking the editor", () => {
  assert.equal(parseCoachBackup(null), null);
  assert.equal(parseCoachBackup("{"), null);
  assert.equal(
    parseCoachBackup(
      JSON.stringify({
        format: "ws-draft-recovery-v1",
        revision: 1,
        savedAt: "2026-11-26T15:00:00Z",
        content: { title: "kein Spielzug" },
      }),
    ),
    null,
  );
  assert.equal(parseCoachBackup(JSON.stringify({ ...coachBackupRecord(edited, 2), revision: "zwei" })), null);
  assert.notEqual(
    coachBackupKey("a"),
    coachBackupKey("a", "member"),
    "member and CMS copies of the same play stay apart",
  );
  assert.notEqual(coachBackupKey("a", "collaborator"), coachBackupKey("a"));
});
