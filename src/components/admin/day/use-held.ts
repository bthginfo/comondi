"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { announce, CMS_ANNOUNCE_EVENT } from "../admin-kit";

/** How long a decision waits before it leaves the house. */
export const HOLD_MS = 6000;

export type Held<Decision> = { decision: Decision; state: "waiting" | "sending" };
/**
 * Sends a decision. With `leaving` the page may be gone in the next moment, so the request has to outlive it
 * (`keepalive`). It resolves with nothing, or with a sentence for somebody who has left the view meanwhile: whom the
 * decision did not reach, and why.
 */
export type SendHeld<Decision> = (id: string, decision: Decision, leaving: boolean) => Promise<string | void>;

/** What did not reach its guest after the view was left, by area. */
const missed = new Map<string, string>();
/** Hands it over once, to whoever comes back to the area. */
export function missedIn(area: string) {
  const text = missed.get(area);
  missed.delete(area);
  return text;
}

/** The decisions of one open view that still wait, without anything of React. */
export function holding<Decision>(
  area: string,
  send: SendHeld<Decision>,
  change: (id: string, entry: Held<Decision> | null) => void,
) {
  const waiting = new Map<string, { decision: Decision; timer: ReturnType<typeof setTimeout> }>();
  let open = true;
  async function commit(id: string, leaving: boolean) {
    const entry = waiting.get(id);
    if (!entry) return;
    clearTimeout(entry.timer);
    waiting.delete(id);
    change(id, { decision: entry.decision, state: "sending" });
    try {
      const lost = await send(id, entry.decision, leaving);
      if (!lost || open) return;
      missed.set(area, [missed.get(area), lost].filter(Boolean).join(" "));
      announce(lost);
    } finally {
      change(id, null);
    }
  }
  const flush = (leaving: boolean) => {
    for (const id of [...waiting.keys()]) void commit(id, leaving);
  };
  return {
    decide(id: string, decision: Decision) {
      clearTimeout(waiting.get(id)?.timer);
      waiting.set(id, { decision, timer: setTimeout(() => void commit(id, false), HOLD_MS) });
      change(id, { decision, state: "waiting" });
    },
    undo(id: string) {
      const entry = waiting.get(id);
      if (!entry) return;
      clearTimeout(entry.timer);
      waiting.delete(id);
      change(id, null);
    },
    /** Sends everything that still waits. */
    flush,
    /** The view is left: whoever does that has decided. */
    close() {
      open = false;
      flush(false);
    },
  };
}

/**
 * Calls `leave` when this page may be gone in the next moment. A phone that is locked or shows another app reports
 * "hidden" and nothing after it: its timers stand still, and it may drop the page without "pagehide".
 */
export function onLeaving(leave: () => void) {
  const change = () => {
    if (document.visibilityState === "hidden") leave();
  };
  document.addEventListener("visibilitychange", change);
  window.addEventListener("pagehide", leave);
  return () => {
    document.removeEventListener("visibilitychange", change);
    window.removeEventListener("pagehide", leave);
  };
}

/**
 * A decision that sends a message to a guest waits for six seconds in this browser: until then "Rückgängig" simply
 * drops it, afterwards it goes to the server as usual. Whoever leaves the view, locks the phone or closes the window
 * has decided, so everything that still waits is sent at once. If that fails, `missed` says so in the area.
 */
export function useHeld<Decision>(area: string, send: SendHeld<Decision>) {
  const [held, setHeld] = useState<ReadonlyMap<string, Held<Decision>>>(new Map());
  const [lost, setLost] = useState<string>();
  const latest = useRef(send);
  useEffect(() => {
    latest.current = send;
  });
  const hold = useRef<ReturnType<typeof holding<Decision>> | null>(null);
  useEffect(() => {
    const own = holding<Decision>(
      area,
      (...decision) => latest.current(...decision),
      (id, entry) =>
        setHeld(now => {
          const next = new Map(now);
          if (entry) next.set(id, entry);
          else next.delete(id);
          return next;
        }),
    );
    hold.current = own;
    const stop = onLeaving(() => own.flush(true));
    return () => {
      stop();
      own.close();
    };
  }, [area]);
  // The answer may come only after somebody is back already.
  useEffect(() => {
    const look = () => {
      const text = missedIn(area);
      if (text) setLost(text);
    };
    look();
    window.addEventListener(CMS_ANNOUNCE_EVENT, look);
    return () => window.removeEventListener(CMS_ANNOUNCE_EVENT, look);
  }, [area]);
  const decide = useCallback((id: string, decision: Decision) => {
    setLost(undefined);
    hold.current?.decide(id, decision);
  }, []);
  const undo = useCallback((id: string) => hold.current?.undo(id), []);
  return { held, decide, undo, missed: lost };
}
