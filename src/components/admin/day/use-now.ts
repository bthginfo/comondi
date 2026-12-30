"use client";

import { useEffect, useRef, useState } from "react";

/** The current moment, renewed twice a minute, so "in a moment" and the line of the present stay true. */
export function useNow(every = 30_000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const timer = window.setInterval(tick, every);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [every]);
  return now;
}

/**
 * Asks again when somebody comes back to the workspace after a while (a tablet at the desk that was asleep). Nothing
 * is asked while the view just stands there.
 */
export function useReturn(load: () => void, after = 60_000) {
  const latest = useRef(load);
  useEffect(() => {
    latest.current = load;
  });
  useEffect(() => {
    let left = 0;
    const change = () => {
      if (document.visibilityState === "hidden") left = Date.now();
      else if (left && Date.now() - left > after) latest.current();
    };
    document.addEventListener("visibilitychange", change);
    return () => document.removeEventListener("visibilitychange", change);
  }, [after]);
}
