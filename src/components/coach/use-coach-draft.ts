"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAdminLanguage } from "@/components/admin/admin-language";
import {
  clearCoachBackup,
  coachBackupDecision,
  coachBackupKey,
  readCoachBackup,
  writeCoachBackup,
} from "@/lib/coach/draft-backup";
import type { CoachPlay, CoachRecord } from "@/lib/coach/model";
import { localizeCoachPreset, playSignature } from "@/lib/coach/presets";
import { coachPlaySchema } from "@/lib/coach/validation";
import type { DraftRecovery } from "@/lib/draft-recovery";
import { CoachApiError, coachError, coachRequest, coachText } from "./coach-ui";
import type { CoachLocale } from "./coach-ui";

type History = { past: CoachPlay[]; present: CoachPlay; future: CoachPlay[]; group?: string };
/** What keeps a play from being saved. */
export type DraftProblem = { at: "title" } | { at: "phase"; id: string };
const historyLimit = 60;
export const studioPath = "/admin/coach";

/** The server no longer knows who is saving. Nothing is lost as long as the page stays open, so it says what helps. */
const shutOut = (locale: CoachLocale, account: boolean) =>
  account
    ? coachText(
        locale,
        "Das ließ sich nicht sichern: Du bist abgemeldet, oder diese Taktik gibt es für dich nicht mehr. Lass die Seite offen, melde dich in einem neuen Tab an und versuche es noch einmal.",
        "This could not be saved: you are signed out, or this play is no longer there for you. Keep this page open, sign in in a new tab and try again.",
      )
    : coachText(
        locale,
        "Das ließ sich nicht sichern: Dein Link gilt nicht mehr. Lass die Seite offen, öffne in einem neuen Tab einen neuen Link zu dieser Taktik und versuche es noch einmal.",
        "This could not be saved: your link no longer works. Keep this page open, open a new link to this play in a new tab and try again.",
      );

/**
 * Everything a play goes through while somebody works on it: undo and redo, saving against the revision of the server,
 * and a copy in this browser for the moment the phone locks or the connection is gone.
 */
export function useCoachDraft({
  initial,
  mode,
  member,
  onProblem,
}: {
  initial: CoachRecord;
  mode: "owner" | "collaborator";
  member: boolean;
  onProblem: (problem: DraftProblem) => void;
}) {
  const [history, setHistory] = useState<History>({ past: [], present: initial.play, future: [] });
  const [saved, setSaved] = useState(initial);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [conflict, setConflict] = useState(false);
  // A failed save that can simply be sent again (network, server, expired rate limit).
  const [retry, setRetry] = useState(false);
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  // The browser refuses to keep a copy (private window, storage full).
  const [unkept, setUnkept] = useState(false);
  const [recovery, setRecovery] = useState<{ backup: DraftRecovery<CoachPlay>; kind: "restore" | "outdated" } | null>(
    null,
  );
  const pendingRecovery = useRef(false);
  const skippingGuard = useRef(false);
  const saving = useRef(false);
  const problem = useRef(onProblem);
  const owner = mode === "owner";
  const draft = history.present;
  const { language } = useAdminLanguage(draft.locale);
  const play = useMemo(
    () => (owner ? localizeCoachPreset(saved, language, draft) : draft),
    [draft, language, owner, saved],
  );
  const current = useRef(play);
  const dirty = draft !== saved.play;
  const api = (member ? "/api/club/plays/" : "/api/coach/plays/") + encodeURIComponent(saved.id);
  const backupKey = coachBackupKey(saved.id, member ? "member" : mode);

  useEffect(() => {
    current.current = play;
    problem.current = onProblem;
  });

  useEffect(() => {
    if (!dirty) return;
    const guard = (event: BeforeUnloadEvent) => {
      if (skippingGuard.current) return;
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", guard);
    return () => window.removeEventListener("beforeunload", guard);
  }, [dirty]);

  // Offer unsaved changes from an earlier visit in this browser (phone locked, tab reloaded, connection lost).
  useEffect(() => {
    const backup = readCoachBackup(backupKey);
    if (!backup) return;
    // The database may hand the fields back in another order; the copy has the one of the schema.
    const stored = coachPlaySchema.safeParse(initial.play);
    const kind = coachBackupDecision(
      backup,
      initial.revision,
      stored.success ? (stored.data as CoachPlay) : initial.play,
    );
    if (kind !== "none") {
      pendingRecovery.current = true;
      setRecovery({ backup, kind });
    }
    // Only the first visit of this play decides.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // A play without a name could not be read back: the stored name stands in for one that was just cleared.
  const keep = useCallback(
    () => writeCoachBackup(backupKey, play.title.trim() ? play : { ...play, title: saved.play.title }, saved.revision),
    [backupKey, play, saved.play.title, saved.revision],
  );
  // Keep a browser copy while the play has unsaved changes; drop it once nothing is left to recover.
  useEffect(() => {
    if (!dirty) {
      setUnkept(false);
      if (!pendingRecovery.current) clearCoachBackup(backupKey);
      return;
    }
    let waiting = true;
    const write = () => {
      if (!waiting || skippingGuard.current) return;
      waiting = false;
      setUnkept(!keep());
    };
    const timer = window.setTimeout(write, 400);
    // The phone locks or the tab goes away: at once instead of in a moment.
    const hide = () => {
      if (document.visibilityState === "hidden") write();
    };
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("pagehide", write);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", hide);
      window.removeEventListener("pagehide", write);
    };
  }, [backupKey, dirty, keep]);

  const resolveRecovery = useCallback(() => {
    pendingRecovery.current = false;
    setRecovery(null);
  }, []);

  const change = useCallback(
    (apply: (current: CoachPlay) => CoachPlay, group?: string) => {
      setHistory(state => {
        // Start the first edit from the visible preset while keeping the saved baseline for Undo.
        const source = state.present === draft ? play : state.present;
        const present = apply(source);
        if (present === source) return state;
        const past =
          group && state.group === group ? state.past : [...state.past.slice(-(historyLimit - 1)), state.present];
        return { past, present, future: [], group };
      });
    },
    [draft, play],
  );
  const finishEdit = useCallback(() => {
    setHistory(state => (state.group ? { ...state, group: undefined } : state));
  }, []);
  const undo = useCallback(() => {
    setHistory(state => {
      const previous = state.past.at(-1);
      return previous
        ? { past: state.past.slice(0, -1), present: previous, future: [state.present, ...state.future] }
        : state;
    });
  }, []);
  const redo = useCallback(() => {
    setHistory(state => {
      const next = state.future[0];
      return next ? { past: [...state.past, state.present], present: next, future: state.future.slice(1) } : state;
    });
  }, []);

  const validate = useCallback(() => {
    if (!play.title.trim()) {
      setError(coachText(language, "Gib der Taktik einen Namen.", "Give this play a name."));
      problem.current({ at: "title" });
      return false;
    }
    const untitled = play.frames.find(frame => !frame.title.trim());
    if (untitled) {
      setError(coachText(language, "Gib jeder Phase einen Namen.", "Give each phase a name."));
      problem.current({ at: "phase", id: untitled.id });
      return false;
    }
    return true;
  }, [language, play]);

  const save = useCallback(async () => {
    if (!dirty || saving.current || conflict || !validate()) return false;
    saving.current = true;
    setPending(true);
    setError("");
    setRetry(false);
    finishEdit();
    const done = (record: CoachRecord) => {
      setSaved({ ...record, play });
      setSavedAt(new Date());
      if (pendingRecovery.current) resolveRecovery();
      clearCoachBackup(backupKey);
      return true;
    };
    try {
      const { record } = await coachRequest<{ record: CoachRecord }>(api, "PUT", { play, revision: saved.revision });
      return done(record);
    } catch (caught) {
      const failure = caught instanceof CoachApiError ? caught : null;
      const status = failure?.status ?? 0;
      const stored = status === 409 ? (failure?.payload.record as CoachRecord | undefined) : undefined;
      // An earlier attempt had arrived and only its answer got lost: what is stored is exactly this play.
      if (stored?.play && playSignature(stored.play) === playSignature({ ...play, title: play.title.trim() }))
        return done(stored);
      const out = [401, 403, 404, 410].includes(status);
      // Without a newer play only something around it changed at the same moment: the next attempt gets through.
      const crossed = status === 409 && !stored;
      if (stored) setConflict(true);
      setRetry(out || crossed || !status || status === 429 || status >= 500);
      setError(out ? shutOut(language, owner || member) : coachError(crossed ? null : caught, language));
      return false;
    } finally {
      saving.current = false;
      setPending(false);
    }
  }, [
    api,
    backupKey,
    conflict,
    dirty,
    finishEdit,
    language,
    member,
    owner,
    play,
    resolveRecovery,
    saved.revision,
    validate,
  ]);

  /** Drops the local changes and continues with what somebody else saved. */
  async function reload() {
    if (saving.current) return null;
    saving.current = true;
    setPending(true);
    setError("");
    try {
      const { record } = await coachRequest<{ record: CoachRecord }>(api);
      setSaved(record);
      setHistory({ present: record.play, past: [], future: [] });
      setConflict(false);
      setRetry(false);
      clearCoachBackup(backupKey);
      return record.play;
    } catch (caught) {
      setError(coachError(caught, language));
      return null;
    } finally {
      saving.current = false;
      setPending(false);
    }
  }

  async function saveCopy(source: CoachPlay = play) {
    if (!owner || saving.current || (source === play && !validate())) return;
    saving.current = true;
    setPending(true);
    setError("");
    try {
      const title =
        (source.title.trim() || coachText(language, "Neue Taktik", "New play")).slice(0, 92) +
        coachText(source.locale, " – Kopie", " – copy");
      const { record } = await coachRequest<{ record: CoachRecord }>("/api/coach/plays", "POST", {
        play: { ...source, title },
      });
      skippingGuard.current = true;
      // Changes that are not part of this copy are offered again on the next visit.
      if (source !== play && dirty) keep();
      else clearCoachBackup(backupKey);
      window.location.assign(studioPath + "/" + encodeURIComponent(record.id));
    } catch (caught) {
      setError(coachError(caught, language));
      saving.current = false;
      setPending(false);
    }
  }

  function restoreBackup() {
    if (!recovery) return null;
    const restored = recovery.backup.content;
    setHistory(state => ({ past: [...state.past, state.present], present: restored, future: [] }));
    resolveRecovery();
    return restored;
  }
  function discardBackup() {
    clearCoachBackup(backupKey);
    resolveRecovery();
  }

  /** Takes a suggestion of the assistant, unless the play has moved on since it was asked for. */
  function adopt(next: CoachPlay, captured?: CoachPlay) {
    const previous = current.current;
    if (captured !== previous || !next.frames[0]) return false;
    current.current = next;
    change(state => (state === previous ? next : state));
    return true;
  }

  function leave(href: string) {
    skippingGuard.current = true;
    clearCoachBackup(backupKey);
    window.location.assign(href);
  }

  return {
    language,
    play,
    saved,
    owner,
    dirty,
    change,
    finishEdit,
    undo,
    redo,
    canUndo: history.past.length > 0,
    canRedo: history.future.length > 0,
    validate,
    save,
    pending,
    error,
    setError,
    conflict,
    retry,
    savedAt,
    unkept,
    recovery,
    restoreBackup,
    discardBackup,
    reload,
    saveCopy,
    adopt,
    leave,
  };
}
export type CoachDraft = ReturnType<typeof useCoachDraft>;
