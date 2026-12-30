"use client";

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";

export type SheetDetent = "medium" | "large";

/** Drags below this distance are taps. */
export const SHEET_TAP_SLOP = 8;
/** A flick counts even when it is short: pixels per millisecond over the last moments of the drag. */
export const SHEET_FLICK = 0.11;
/** Only the last moments say where the finger was going. */
const FLICK_WINDOW = 90;

/**
 * What a finished drag of a sheet's header does: down closes the medium sheet and shrinks the large one, up enlarges.
 * A quarter of the height is enough, and so is a short flick. Whoever pulls the sheet down and moves back up again
 * before letting go has changed their mind.
 */
export function sheetDragOutcome(
  dy: number,
  detent: SheetDetent,
  velocity = 0,
  height = 360,
): "close" | SheetDetent | null {
  const flick = Math.abs(dy) >= SHEET_TAP_SLOP ? velocity : 0;
  const down = flick >= SHEET_FLICK || (dy > height / 4 && flick > -SHEET_FLICK);
  if (dy > 0 && down) return detent === "large" && dy < height / 2 ? "medium" : "close";
  if (dy < 0 && (dy < -40 || flick <= -SHEET_FLICK)) return "large";
  return null;
}

/** Follows a finger and knows how fast it was at the end. */
export function dragMeter(y: number, time: number) {
  let samples = [{ y, time }];
  return {
    start: y,
    add(next: number, at: number) {
      samples = [...samples.filter(sample => at - sample.time <= FLICK_WINDOW), { y: next, time: at }];
      return next - y;
    },
    velocity(at: number) {
      const recent = samples.filter(sample => at - sample.time <= FLICK_WINDOW);
      const first = recent[0],
        last = recent.at(-1);
      // A finger that rested before it let go did not flick.
      return first && last && last.time > first.time ? (last.y - first.y) / (last.time - first.time) : 0;
    },
  };
}

/** Upwards a sheet gives way a little and then resists. */
export const sheetOffset = (dy: number) => (dy >= 0 ? dy : -Math.min(28, Math.sqrt(-dy) * 3));

/**
 * iOS-like bottom sheet on phones: drag the header down to close (or to the medium height),
 * drag it up for the large height. Buttons inside the header keep their own clicks. The grabber is a button too
 * (a tap toggles the height), and it is where a finger starts to drag, so a drag begins on it as well.
 *
 * Pass `open` as well, and the back button of the phone closes the sheet instead of leaving the view.
 */
export function useSheetGesture(onClose: () => void, open?: boolean) {
  const [detent, setDetent] = useState<SheetDetent>("medium");
  const drag = useRef<{ meter: ReturnType<typeof dragMeter>; sheet: HTMLElement; id: number; dy: number } | null>(null);
  useCloseRequest(open === true, onClose, "(max-width: 760px)");
  function reset(time: number) {
    const current = drag.current;
    drag.current = null;
    if (!current) return { dy: 0, velocity: 0, height: 360 };
    const height = current.sheet.offsetHeight;
    current.sheet.style.transform = "";
    current.sheet.style.transition = "";
    return { dy: current.dy, velocity: current.meter.velocity(time), height };
  }
  const handlers = {
    onPointerDown(event: ReactPointerEvent<HTMLElement>) {
      if (event.pointerType === "mouse") return;
      const control = (event.target as Element).closest("button, a, input, select, textarea");
      const grabber = control?.matches(".cms-sheet-grabber") ?? false;
      if (control && !grabber) return;
      const sheet = event.currentTarget.closest<HTMLElement>("[data-sheet]");
      if (!sheet || !matchMedia("(max-width: 760px)").matches) return;
      drag.current = { meter: dragMeter(event.clientY, event.timeStamp), sheet, id: event.pointerId, dy: 0 };
      // A touch stays with the element it started on. Capturing it for the header would take the tap from the grabber.
      if (!grabber) event.currentTarget.setPointerCapture(event.pointerId);
    },
    onPointerMove(event: ReactPointerEvent<HTMLElement>) {
      const current = drag.current;
      if (!current || current.id !== event.pointerId) return;
      current.dy = current.meter.add(event.clientY, event.timeStamp);
      if (Math.abs(current.dy) < SHEET_TAP_SLOP && !current.sheet.style.transform) return;
      current.sheet.style.transition = "none";
      current.sheet.style.transform = `translateY(${sheetOffset(current.dy)}px)`;
    },
    onPointerUp(event: ReactPointerEvent<HTMLElement>) {
      if (!drag.current || drag.current.id !== event.pointerId) return;
      const { dy, velocity, height } = reset(event.timeStamp);
      const outcome = sheetDragOutcome(dy, detent, velocity, height);
      if (outcome === "close") onClose();
      else if (outcome) setDetent(outcome);
    },
    onPointerCancel(event: ReactPointerEvent<HTMLElement>) {
      reset(event.timeStamp);
    },
  };
  return { detent, setDetent, handlers };
}

type Watcher = { onclose: (() => void) | null; destroy(): void };
const layers: (() => void)[] = [];

/**
 * For browsers whose back gesture only knows the history (iPhone): the workspace asks here first when someone goes
 * back. One step closes one thing, a dialog before the sheets it covers. True means that something took the step, so
 * the view stays.
 */
export function closeTopLayer(): boolean {
  const dialog = [...document.querySelectorAll<HTMLDialogElement>("dialog:modal")].at(-1);
  if (dialog) {
    dialog.dispatchEvent(new Event("cancel", { cancelable: true }));
    return true;
  }
  const top = layers.at(-1);
  top?.();
  return Boolean(top);
}

/**
 * Closes a layer that is not a native dialog when the person asks for it: with Escape, and with the back button or
 * the back gesture of an Android phone (`CloseWatcher`). Native dialogs and popovers do this on their own.
 *
 * `media` limits it to the widths at which the part really is a layer above the view.
 */
export function useCloseRequest(open: boolean, onClose: () => void, media?: string) {
  const latest = useRef(onClose);
  useEffect(() => {
    latest.current = onClose;
  });
  useEffect(() => {
    if (!open || (media && !window.matchMedia(media).matches)) return;
    const Constructor = (window as unknown as { CloseWatcher?: new () => Watcher }).CloseWatcher;
    if (Constructor) {
      const watcher = new Constructor();
      watcher.onclose = () => latest.current();
      return () => {
        watcher.onclose = null;
        watcher.destroy();
      };
    }
    const close = () => latest.current();
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented || layers.at(-1) !== close) return;
      event.preventDefault();
      close();
    };
    layers.push(close);
    window.addEventListener("keydown", escape);
    return () => {
      layers.splice(layers.indexOf(close), 1);
      window.removeEventListener("keydown", escape);
    };
  }, [open, media]);
}
