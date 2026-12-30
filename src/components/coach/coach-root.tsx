"use client";

import { useCallback, useEffect, useSyncExternalStore } from "react";
import type { ComponentPropsWithRef } from "react";
import { useClubScheme } from "@/components/club/club-scheme";
import type { CoachLook } from "@/lib/coach/surface";
import studio from "./studio.module.css";

/** How somebody likes to look at the board. Kept in this browser, never in the play. */
export interface CoachViewSettings {
  look: Extract<CoachLook, "field" | "board">;
  /** From the stand instead of from above. */
  stand: boolean;
  names: boolean;
  /** Left out: the field lies the way the screen does. */
  turned?: boolean;
  /** Whoever watches sees all of the field instead of the part where the play happens. */
  whole?: boolean;
}
const storageKey = "ws-coach-view";
const usual: CoachViewSettings = { look: "field", stand: false, names: true };
let known: { text: string | null; value: CoachViewSettings } = { text: null, value: usual };
const listeners = new Set<() => void>();

function read(): CoachViewSettings {
  let text: string | null = null;
  try {
    text = window.localStorage.getItem(storageKey);
  } catch {
    return known.value;
  }
  if (text === known.text) return known.value;
  let value = usual;
  try {
    const stored = JSON.parse(text ?? "{}") as Partial<CoachViewSettings>;
    value = {
      look: stored.look === "board" ? "board" : "field",
      stand: stored.stand === true,
      names: stored.names !== false,
      ...(typeof stored.turned === "boolean" && { turned: stored.turned }),
      ...(stored.whole === true && { whole: true }),
    };
  } catch {
    /* something else wrote here: the usual view applies */
  }
  known = { text, value };
  return value;
}
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
};

export function useViewSettings() {
  const settings = useSyncExternalStore(subscribe, read, () => usual);
  const change = useCallback((patch: Partial<CoachViewSettings>) => {
    const value = { ...read(), ...patch };
    const text = JSON.stringify(value);
    known = { text, value };
    try {
      window.localStorage.setItem(storageKey, text);
    } catch {
      /* storage blocked: applies to this visit */
    }
    for (const listener of listeners) listener();
  }, []);
  return [settings, change] as const;
}

/** What the notch and the home bar take, in pixels (viewport-fit: cover). */
export function safeArea(root: Element | null) {
  const style = getComputedStyle(root ?? document.documentElement);
  const read = (side: string) => Number.parseFloat(style.getPropertyValue("--cs-safe-" + side)) || 0;
  return { top: read("top"), right: read("right"), bottom: read("bottom"), left: read("left") };
}

/** On a phone held sideways the words stand in a column beside the field: `--column` in the styles. */
export const flatColumn = () => Math.max(150, Math.min(210, window.innerWidth * 0.22));
/** What stays free under the lowest bar there: `--foot` in the styles. */
export const flatFoot = (safeBottom: number) => Math.max(8, safeBottom - 6);

/** Three ways to arrange the studio. The styles read it from `data-layout`. */
export type CoachLayout = "side" | "stacked" | "flat";
export const layoutQueries = {
  flat: "(max-height: 520px) and (orientation: landscape)",
  stacked: "(max-width: 900px) and (orientation: portrait), (max-width: 620px)",
} as const;
function layoutNow(): CoachLayout {
  if (window.matchMedia(layoutQueries.flat).matches) return "flat";
  return window.matchMedia(layoutQueries.stacked).matches ? "stacked" : "side";
}
const watchLayout = (listener: () => void) => {
  const queries = Object.values(layoutQueries).map(query => window.matchMedia(query));
  for (const query of queries) query.addEventListener("change", listener);
  return () => {
    for (const query of queries) query.removeEventListener("change", listener);
  };
};
/** `null` until the browser is known, so nothing jumps after the first picture. */
export const useCoachLayout = () => useSyncExternalStore(watchLayout, layoutNow, () => null);

/** The whole window for the field; `null` where the browser does not offer it (iPhone). */
export function useFullscreen() {
  const active = useSyncExternalStore(
    listener => {
      document.addEventListener("fullscreenchange", listener);
      return () => document.removeEventListener("fullscreenchange", listener);
    },
    () => (document.fullscreenEnabled ? Boolean(document.fullscreenElement) : null),
    () => null,
  );
  const toggle = useCallback(() => {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    else void document.documentElement.requestFullscreen?.().catch(() => {});
  }, []);
  useEffect(
    () => () => {
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    },
    [],
  );
  return { active, toggle };
}

/** Brings colours, type and the light or dark row of the workspace. */
export function CoachRoot({ className, children, ...props }: ComponentPropsWithRef<"div">) {
  const { scheme } = useClubScheme();
  return (
    <div className={[studio.studio, className].filter(Boolean).join(" ")} data-scheme={scheme} {...props}>
      {children}
    </div>
  );
}
