"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { controlName, focusAfterStep } from "@/lib/dialog-focus";
import { transition } from "../cms-motion";

const read = (name: string) => new URLSearchParams(window.location.search).get(name);
function addressWith(name: string, value: string | null) {
  const url = new URL(window.location.href);
  if (value === null) url.searchParams.delete(name);
  else url.searchParams.set(name, value);
  return url.pathname + url.search + url.hash;
}

/** What lies above an area and takes a step back for itself: a dialog, the menu of the frame. */
const ABOVE = "dialog:modal, [data-sheet][aria-modal]";

/**
 * Listens for steps back and forward in the browser history. A layer above takes such a step first: the frame closes
 * it and restores the history, so for the level below it (`covered`) nothing has happened.
 */
export function onHistoryStep(listener: (covered: boolean) => void) {
  let covered = false;
  // Asked before anybody closes something.
  const before = () => {
    covered = Boolean(document.querySelector(ABOVE));
  };
  const after = () => listener(covered);
  window.addEventListener("popstate", before, true);
  window.addEventListener("popstate", after);
  return () => {
    window.removeEventListener("popstate", before, true);
    window.removeEventListener("popstate", after);
  };
}

/**
 * One level inside an area (an opened message, a picture, a post) as a step of the browser history with its own
 * address: the back button and the back gesture lead out of it, a reload or a shared link lead into it.
 *
 *   const [postId, openPost] = useStep("post");   // openPost(id), openPost(null)
 *
 * With `enabled` false the value is kept without an address, for a list and its detail that stand side by side.
 * `initial` is the level somebody was sent to when the address does not name one.
 */
export function useStep(name: string, enabled = true, initial: string | null = null) {
  const [value, setValue] = useState<string | null>(() =>
    typeof window === "undefined" ? null : (read(name) ?? initial),
  );
  const current = useRef(value);
  /** Whether the entry before this one in the history is the area itself, so that going back leads there. */
  const stepped = useRef(false);
  const on = useRef(enabled);
  on.current = enabled;
  /** What led into the level, to come back to it. */
  const opener = useRef("");
  const shown = useRef(value);
  useEffect(() => {
    if (shown.current === value) return;
    shown.current = value;
    const frame = requestAnimationFrame(() => focusAfterStep(value === null ? opener.current : ""));
    return () => cancelAnimationFrame(frame);
  }, [value]);
  const apply = useCallback((next: string | null) => {
    const before = current.current;
    if (before === next) return;
    current.current = next;
    // From one message to the next nothing moves; in and out of a level is a change of the view.
    if (!on.current || (before !== null && next !== null)) setValue(next);
    else transition(next === null ? "cms-close" : "cms-open", () => setValue(next));
  }, []);
  const go = useCallback(
    (next: string | null) => {
      if (next === current.current) return;
      if (!on.current) return apply(next);
      if (next === null && stepped.current) return window.history.back();
      if (next !== null && current.current === null) {
        opener.current = controlName(document.activeElement);
        window.history.pushState(null, "", addressWith(name, next));
        stepped.current = true;
      } else window.history.replaceState(null, "", addressWith(name, next));
      apply(next);
    },
    [name, apply],
  );
  // Sent straight to a level: the area itself is the step behind it.
  useEffect(() => {
    if (!on.current || current.current === null || read(name) !== null) return;
    window.history.pushState(null, "", addressWith(name, current.current));
    stepped.current = true;
  }, [name]);
  useEffect(
    () =>
      onHistoryStep(covered => {
        if (!on.current) return;
        const next = read(name);
        // The frame restores the address it knows; the level of this area belongs to it as well.
        if (covered) {
          if (next !== current.current) window.history.replaceState(null, "", addressWith(name, current.current));
          return;
        }
        stepped.current = next !== null && current.current === null;
        apply(next);
      }),
    [name, apply],
  );
  return [value, go] as const;
}
