"use client";

import { useEffect, useSyncExternalStore } from "react";

/** The width at which rail and sheet stand next to each other, the same as in the styles. */
const WIDE = "(min-width: 900px)";
const watchWide = (changed: () => void) => {
  const query = matchMedia(WIDE);
  query.addEventListener("change", changed);
  return () => query.removeEventListener("change", changed);
};
export const useWideClub = () =>
  useSyncExternalStore(
    watchWide,
    () => matchMedia(WIDE).matches,
    () => false,
  );

let users = 0;
const names = ["--club-view", "--club-view-top", "--club-keys"] as const;

/**
 * What is left of the screen while a keyboard is open. Most phones make the page smaller themselves
 * (`interactiveWidget`); the iPhone lays the keyboard over it, so whatever has to stay above the keys reads
 * `--club-view` (height), `--club-view-top` (how far the page was pushed up) and `--club-keys` (covered from below).
 */
export function useVisibleArea(active: boolean) {
  useEffect(() => {
    const view = window.visualViewport;
    if (!active || !view) return;
    const root = document.documentElement.style;
    const clear = () => names.forEach(name => root.removeProperty(name));
    const measure = () => {
      // Somebody who zooms in wants to read, not to write: the layout stays as it is.
      if (view.scale > 1.05) return clear();
      root.setProperty("--club-view", Math.round(view.height) + "px");
      root.setProperty("--club-view-top", Math.max(0, Math.round(view.offsetTop)) + "px");
      root.setProperty(
        "--club-keys",
        Math.max(0, Math.round(window.innerHeight - view.height - view.offsetTop)) + "px",
      );
    };
    users++;
    measure();
    view.addEventListener("resize", measure);
    view.addEventListener("scroll", measure);
    return () => {
      view.removeEventListener("resize", measure);
      view.removeEventListener("scroll", measure);
      if (!--users) clear();
    };
  }, [active]);
}
