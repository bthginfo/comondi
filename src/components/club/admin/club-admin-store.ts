"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ClubPerson, ClubRsvp, ClubTraining, ClubWorkspace } from "@/lib/club/model";
import { tapGuard } from "@/lib/club/taps";
import {
  clubRequest,
  ClubRequestError,
  isRevisionConflict,
  requestProblem,
  type ClubDialog,
  type Copy,
  type Fields,
  type Invitation,
  type InviteFields,
  type Records,
  type Resource,
} from "./club-admin-data";

type Method = "POST" | "PUT" | "PATCH" | "DELETE";
type Problem = { copy: Copy; reload?: boolean };
type Done = { id?: string; message: Copy };

/** How long a saved entry stays lit, the same as a confirmed button in the CMS. */
const LIT = 1600;

/** The saved entry in its new state, before the server has sent everything again. */
function withRecord<K extends Resource>(
  workspace: ClubWorkspace,
  kind: K,
  fields: Fields[K],
  id: string,
  item?: Records[K],
): ClubWorkspace {
  const list = workspace[kind] as unknown as Records[K][];
  const updatedAt = new Date().toISOString();
  const fresh = kind === "trainings" ? { response: null, attendance: [] } : kind === "teams" ? { managerIds: [] } : {};
  const next = { ...fresh, ...item, ...fields, id, revision: (item?.revision ?? 0) + 1, updatedAt } as Records[K];
  return {
    ...workspace,
    [kind]: item ? list.map(entry => (entry.id === id ? next : entry)) : [...list, next],
  };
}

/** Everything the administration knows and everything it changes. */
export function useClubStore(initial: ClubWorkspace) {
  const { owner } = initial.actor;
  const [workspace, setWorkspace] = useState(initial);
  const [dialog, setDialog] = useState<ClubDialog | null>(null);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState<string>();
  const [spoken, setSpoken] = useState<Copy | null>(null);
  const lock = useRef(false);
  /** A second tap on "Dabei" takes the answer back. The second half of a double tap must not. */
  const [taps] = useState(() => tapGuard());
  /** Counts loading and saving. A state that was asked for before something was saved comes too late to be shown. */
  const turn = useRef(0);
  const loaded = useRef(0);
  const dimmed = useRef(0);

  useEffect(() => {
    loaded.current = Date.now();
    return () => window.clearTimeout(dimmed.current);
  }, []);

  const load = useCallback(async () => {
    const mine = ++turn.current;
    const { workspace: latest } = await clubRequest<{ workspace: ClubWorkspace }>("/workspace?mode=manage", owner);
    if (!latest?.actor) throw new ClubRequestError(502);
    if (mine !== turn.current) return;
    loaded.current = Date.now();
    setWorkspace(current =>
      current.appearance.revision > latest.appearance.revision ? { ...latest, appearance: current.appearance } : latest,
    );
  }, [owner]);

  /** Loads what is older than this many milliseconds, quietly. For opening something and for coming back. */
  const freshen = useCallback(
    (age: number) => {
      if (lock.current || Date.now() - loaded.current < age || document.querySelector("dialog[open]")) return;
      loaded.current = Date.now();
      void load().catch(() => {
        /* offline: the last state stays */
      });
    },
    [load],
  );

  function light(id: string | undefined) {
    window.clearTimeout(dimmed.current);
    setSaved(id);
    if (id) dimmed.current = window.setTimeout(() => setSaved(undefined), LIT);
  }

  async function refresh(closeStale = false) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      await load();
      setProblem(null);
      if (closeStale) setDialog(null);
      setSpoken(["Aktueller Stand geladen.", "Latest version loaded."]);
    } catch (error) {
      setProblem({ copy: requestProblem(error), reload: true });
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  async function mutate<T>(request: () => Promise<T>, committed: (result: T) => Done | undefined) {
    if (lock.current) return;
    lock.current = true;
    turn.current++;
    setBusy(true);
    setProblem(null);
    setSpoken(null);
    try {
      const done = committed(await request());
      if (done) {
        setSpoken(done.message);
        light(done.id);
      }
    } catch (error) {
      setProblem({
        copy: requestProblem(error),
        reload: !(error instanceof ClubRequestError) || isRevisionConflict(error),
      });
      return;
    } finally {
      lock.current = false;
      setBusy(false);
    }
    // The next result can be entered while the page catches up with what others have changed.
    try {
      await load();
    } catch {
      loaded.current = 0;
      if (document.querySelector("dialog[open]")) return;
      setProblem({
        copy: ["Gespeichert. Neu laden zeigt den aktuellen Stand.", "Saved. Refresh to see the latest version."],
        reload: true,
      });
    }
  }

  async function write(path: string, method: Method, body: object) {
    const result = await clubRequest<{ ok: boolean; id?: string }>(path, owner, method, body);
    if (result.ok !== true) throw new ClubRequestError(502);
    return result;
  }

  function save<K extends Resource>(kind: K, fields: Fields[K], item?: Records[K]) {
    const path = "/" + kind + (item ? "/" + encodeURIComponent(item.id) : "");
    const method = kind === "people" ? "PATCH" : item ? "PUT" : "POST";
    void mutate(
      () => write(path, method, item ? { ...fields, revision: item.revision } : fields),
      result => {
        const id = item?.id ?? result.id;
        if (id) setWorkspace(current => withRecord(current, kind, fields, id, item));
        setDialog(null);
        return {
          id,
          message: item ? ["Gespeichert.", "Saved."] : ["Eingetragen.", "Added."],
        };
      },
    );
  }

  async function invitation(path: string, body: object) {
    const result = await clubRequest<Invitation>(path, owner, "POST", body);
    if (typeof result.link !== "string" || !result.invite) throw new ClubRequestError(502);
    return result;
  }
  const invited = (result: Invitation): Done => {
    setDialog({ kind: "invited", result });
    return { message: ["Einladung erstellt.", "Invitation created."] };
  };
  const invite = (fields: InviteFields) => void mutate(() => invitation("/invites", fields), invited);
  /** The old password and all devices stop working; the person gets a new link. */
  const resetAccess = (person: ClubPerson) =>
    void mutate(
      () => invitation("/people/" + encodeURIComponent(person.id) + "/reset", { revision: person.revision }),
      invited,
    );

  function updateMembership(person: ClubPerson, teamIds: string[]) {
    const known = teamIds.filter(id => workspace.teams.some(team => team.id === id));
    void mutate(
      () => write("/people/" + encodeURIComponent(person.id), "PATCH", { teamIds: known, revision: person.revision }),
      () => {
        setWorkspace(current => withRecord(current, "people", { teamIds: known }, person.id, person));
        return { message: ["Kader gespeichert.", "Squad saved."] };
      },
    );
  }

  function respond(training: ClubTraining, response: ClubRsvp | null) {
    if (lock.current || !taps(training.id)) return;
    void mutate(
      () => write("/trainings/" + encodeURIComponent(training.id) + "/rsvp", "POST", { response }),
      () => {
        setWorkspace(current => ({
          ...current,
          trainings: current.trainings.map(item => {
            if (item.id !== training.id) return item;
            const attendance = item.attendance?.filter(entry => entry.personId !== current.actor.id);
            if (response && attendance) attendance.push({ personId: current.actor.id, response });
            return { ...item, response, attendance };
          }),
        }));
        return { message: ["Antwort gespeichert.", "Reply saved."] };
      },
    );
  }

  function remove(path: string, body: object, message: Copy, after?: () => void) {
    void mutate(
      () => write(path, "DELETE", body),
      () => {
        setDialog(null);
        after?.();
        return { message };
      },
    );
  }

  return {
    owner,
    workspace,
    setAppearance: (appearance: ClubWorkspace["appearance"]) => setWorkspace(current => ({ ...current, appearance })),
    dialog,
    problem,
    busy,
    saved,
    spoken,
    /** Something is on its way; nothing else may start. */
    locked: () => lock.current,
    open(next: ClubDialog | null) {
      if (lock.current) return;
      setProblem(null);
      setDialog(next);
    },
    dismiss: () => setProblem(null),
    refresh,
    freshen,
    save,
    invite,
    resetAccess,
    updateMembership,
    respond,
    remove,
  };
}
export type ClubStore = ReturnType<typeof useClubStore>;
