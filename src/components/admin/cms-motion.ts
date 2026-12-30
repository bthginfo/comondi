import { addTransitionType, startTransition } from "react";

/**
 * Movement in the workspace, in one place. The same values as in src/styles/cms-glass.css.
 *
 * What people do many times a day does not move: switching tabs, opening the command line, keyboard steps, saving.
 * Movement is kept for three moments: a view changes (a page card becomes the editor), things trade places, and the
 * website goes online. With reduced motion only the change of opacity remains.
 */
export const DURATION = {
  /** Pressed, coloured. */
  press: 120,
  /** Menus and previews that appear next to the pointer. */
  menu: 180,
  /** A card becomes the editor, a capsule changes its width. */
  view: 280,
  /** Things trade places. */
  move: 320,
  /** The website goes online. */
  publish: 360,
  /** How long a button says "Gespeichert". */
  confirm: 1600,
} as const;

export const EASE = {
  /** Arrives. */
  enter: "cubic-bezier(0.16, 1, 0.3, 1)",
  /** Menus, sheets, capsules. */
  sheet: "cubic-bezier(0.32, 0.72, 0, 1)",
  /** Large areas from one side of the screen to the other. */
  area: "cubic-bezier(0.76, 0, 0.24, 1)",
  press: "cubic-bezier(0.23, 1, 0.32, 1)",
} as const;

export function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** The kinds of view changes the stylesheet knows (`:active-view-transition-type(…)`). */
export type CmsTransition = "cms-open" | "cms-close" | "cms-view" | "cms-reorder" | "cms-publish";

/**
 * Changes the state inside a React transition, so elements in `<ViewTransition name="…">` travel to their new place.
 *
 *   transition("cms-open", () => openPage(page.id));
 *
 * Two rules keep it working: a name may exist only once on the screen at a time, and nobody calls
 * `document.startViewTransition` beside React, because the second call ends the first.
 */
export function transition(kind: CmsTransition, change: () => void) {
  if (prefersReducedMotion()) {
    change();
    return;
  }
  startTransition(() => {
    addTransitionType(kind);
    change();
  });
}

/** Names shared by a page card, the stage of the start view and the editor, so one page stays one object. */
export const pageTransitionName = (pageId: string) => "cms-page-" + pageId.replace(/[^\w-]/g, "-");

type Box = { left: number; top: number; width: number; height: number };
const box = (element: Element): Box => element.getBoundingClientRect();

/**
 * Lets elements glide to where a change of the markup has put them (sorting by hand or with the arrow keys).
 * Call `flip(elements)` before the change and the returned function in the next layout effect.
 */
export function flip(elements: Iterable<HTMLElement>, duration: number = DURATION.move): () => void {
  if (prefersReducedMotion()) return () => {};
  const before = new Map([...elements].map(element => [element, box(element)]));
  return () => {
    for (const [element, from] of before) {
      if (!element.isConnected) continue;
      const to = box(element);
      const x = from.left - to.left,
        y = from.top - to.top;
      if (Math.abs(x) < 1 && Math.abs(y) < 1) continue;
      element.animate([{ transform: `translate(${x}px, ${y}px)` }, { transform: "none" }], {
        duration,
        easing: EASE.sheet,
      });
    }
  };
}

/** A short tick in the hand on phones that can do it (Android): something was picked up, dropped or went online. */
export function tick(pattern: number | number[] = 10) {
  if (typeof navigator === "undefined" || prefersReducedMotion()) return;
  try {
    navigator.vibrate?.(pattern);
  } catch {
    /* not allowed here; the change on the screen says it as well */
  }
}
