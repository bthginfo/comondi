import { recoveryDecision, recoveryRecord, type DraftRecovery, type RecoveryDecision } from "@/lib/draft-recovery";
import type { CoachPlay } from "./model";
import { coachPlaySchema } from "./validation";

/**
 * Browser-local copy of an unsaved play, so a coach at the pitch does not lose a phase when the phone
 * locks, the tab reloads or the connection drops. It follows the CMS draft recovery rules: the copy is
 * written only while the play has unsaved changes, removed after saving, and offered for restoring only
 * when the saved play still has the same revision. A newer saved play is never replaced silently.
 */
export const COACH_BACKUP_PREFIX = "ws-coach-unsaved-v1:";

/** CMS owner, share-link collaborator and member editing keep separate copies of the same play. */
export function coachBackupKey(id: string, scope: "owner" | "collaborator" | "member" = "owner") {
  return COACH_BACKUP_PREFIX + scope + ":" + id;
}

export function coachBackupRecord(play: CoachPlay, revision: number, now = new Date()): DraftRecovery<CoachPlay> {
  return recoveryRecord(play, revision, now);
}

export function parseCoachBackup(raw: string | null | undefined): DraftRecovery<CoachPlay> | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<DraftRecovery<unknown>>;
    if (
      value?.format !== "ws-draft-recovery-v1" ||
      !Number.isInteger(value.revision) ||
      typeof value.savedAt !== "string" ||
      Number.isNaN(Date.parse(value.savedAt))
    )
      return null;
    const play = coachPlaySchema.safeParse(value.content);
    return play.success
      ? {
          format: value.format,
          revision: value.revision as number,
          savedAt: value.savedAt,
          content: play.data as CoachPlay,
        }
      : null;
  } catch {
    return null;
  }
}

/** "restore": same revision as the saved play; "outdated": the play was saved elsewhere since; "none": nothing to offer. */
export function coachBackupDecision(
  backup: DraftRecovery<CoachPlay> | null,
  revision: number,
  saved: CoachPlay,
  now = Date.now(),
): Exclude<RecoveryDecision, "merge"> {
  // Starter 1.59 merges website drafts part by part ("merge"). A play copy carries no fingerprints for that, so a play
  // saved elsewhere stays "outdated" and is offered as a copy only.
  const decision = recoveryDecision(backup, revision, saved, now);
  return decision === "merge" ? "outdated" : decision;
}

export function readCoachBackup(key: string) {
  try {
    return parseCoachBackup(window.localStorage.getItem(key));
  } catch {
    return null;
  }
}

/** Returns false when the browser blocks storage (private mode, full quota). */
export function writeCoachBackup(key: string, play: CoachPlay, revision: number) {
  try {
    window.localStorage.setItem(key, JSON.stringify(coachBackupRecord(play, revision)));
    return true;
  } catch {
    return false;
  }
}

export function clearCoachBackup(key: string) {
  try {
    window.localStorage.removeItem(key);
  } catch {
    /* storage blocked */
  }
}
