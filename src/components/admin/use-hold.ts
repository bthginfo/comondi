"use client";

import { useRef, type PointerEvent } from "react";

/**
 * A button that shows the other version for as long as it is held down. A short press leaves it there until the next
 * one, which is also how the keyboard and a screen reader use it.
 */
export function useHold(shown: boolean, onShow: (shown: boolean) => void) {
  const press = useRef<{ at: number; from: boolean } | null>(null);
  const release = () => {
    const held = press.current;
    press.current = null;
    if (held) onShow(!held.from && performance.now() - held.at <= 250);
  };
  return {
    "aria-pressed": shown,
    onPointerDown(event: PointerEvent<HTMLButtonElement>) {
      if (event.button) return;
      press.current = { at: performance.now(), from: shown };
      event.currentTarget.setPointerCapture(event.pointerId);
      onShow(true);
    },
    onPointerUp: release,
    onPointerCancel: release,
    onContextMenu: (event: { preventDefault: () => void }) => event.preventDefault(),
    /** From the keyboard; a press with the pointer has been answered above. */
    onClick(event: { detail: number }) {
      if (!event.detail) onShow(!shown);
    },
  };
}
