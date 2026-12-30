"use client";

import { useCallback, useEffect, useRef, type RefObject } from "react";

/**
 * A decision takes its own buttons away. If the focus went with them, it moves to the entry itself, or to the first
 * one that is left, so keyboard and screen reader do not start again at the top of the page.
 *
 *   const refocus = useRefocus(place, "data-reservation");   // refocus(booking.id)
 */
export function useRefocus(place: RefObject<HTMLElement | null>, attribute: string) {
  const target = useRef<string | undefined>(undefined);
  useEffect(() => {
    const id = target.current;
    if (id === undefined) return;
    target.current = undefined;
    const active = document.activeElement;
    if (active && active !== document.body && active.isConnected) return;
    const entry =
      place.current?.querySelector<HTMLElement>(`[${attribute}="${CSS.escape(id)}"]`) ??
      place.current?.querySelector<HTMLElement>(`[${attribute}]`);
    entry?.focus({ preventScroll: true });
  });
  return useCallback((id: string) => {
    target.current = id;
  }, []);
}
