"use client";

import { useEffect, useRef, type RefObject } from "react";
import { flushSync } from "react-dom";
import { announce } from "./admin-kit";
import { flip, prefersReducedMotion, tick } from "./cms-motion";

/**
 * Puts things into another order by hand: pages on the page list, sections in the outline.
 *
 * - Mouse: press and move. Touch: hold for 300 ms, then move (scrolling stays scrolling). A picture of the thing
 *   follows the pointer, the original stays behind at 40 %, a line shows where it will land.
 * - Keyboard, on the grip of a row: Space picks it up, the arrow keys move the line, Space puts it down, Escape
 *   cancels. Alt + arrow key moves the focused thing by one place at once.
 * - Nothing is stored while something is under way: one drop is one change, and so one step back.
 *
 * Markup: every item carries `data-sort-id`; a grip `data-sort-grip`; a button that fills the item `data-sort-body`
 * (pressed it does its work, pulled it moves the item). The look is in src/styles/canvas-editor.css.
 */
export type SortableOptions = {
  ids: readonly string[];
  name: (id: string) => string;
  /** `index` is the new place among `ids`. */
  onMove: (id: string, index: number) => void;
  /** Cards that wrap into rows; otherwise one item below the other. */
  grid?: boolean;
  /** A mouse drags only at the grip (rows that do something else when pressed). */
  gripOnly?: boolean;
  /** Where the thing stands when only its grip is in the container (sections on the page being edited). */
  elementOf?: (id: string) => HTMLElement | null;
  /** What follows the pointer instead of a copy of the element. */
  ghostOf?: (id: string) => HTMLElement | null;
  /** The list stands on the dark frame of the workspace: the line is light. */
  dark?: boolean;
  disabled?: boolean;
  t: (message: string, values?: Record<string, string | number>) => string;
};

const HOLD = 300;
const SLOP = 6;
const EDGE = 56;

type Box = { id: string; left: number; right: number; top: number; bottom: number };
type Session = {
  id: string;
  element: HTMLElement;
  layer: HTMLElement;
  ghost?: HTMLElement;
  line: HTMLElement;
  offset: { x: number; y: number };
  point: { x: number; y: number };
  index: number;
  scroller: HTMLElement | null;
  frame: number;
  keyboard: boolean;
};

function scrollParent(element: HTMLElement) {
  for (let parent: HTMLElement | null = element; parent; parent = parent.parentElement) {
    const overflow = getComputedStyle(parent).overflowY;
    if ((overflow === "auto" || overflow === "scroll") && parent.scrollHeight > parent.clientHeight + 1) return parent;
  }
  return document.scrollingElement as HTMLElement | null;
}

export function useSortable(container: RefObject<HTMLElement | null>, options: SortableOptions) {
  const latest = useRef(options);
  useEffect(() => {
    latest.current = options;
  });
  const enabled = !options.disabled && options.ids.length > 1;
  useEffect(() => {
    const root = container.current;
    if (!root || !enabled) return;
    let session: Session | null = null;
    let pending: {
      id: string;
      element: HTMLElement;
      pointer: number;
      x: number;
      y: number;
      timer: number;
      touch: boolean;
    } | null = null;

    const itemOf = (target: EventTarget | null) => {
      const element = target instanceof Element ? target.closest<HTMLElement>("[data-sort-id]") : null;
      return element && root.contains(element) ? element : null;
    };
    const elementFor = (id: string) =>
      latest.current.elementOf
        ? latest.current.elementOf(id)
        : root.querySelector<HTMLElement>(`[data-sort-id="${CSS.escape(id)}"]`);
    const boxes = (): Box[] =>
      latest.current.ids.flatMap(id => {
        const rect = elementFor(id)?.getBoundingClientRect();
        return rect ? [{ id, left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom }] : [];
      });

    /** The gap the pointer is closest to, 0 … n, counted with the moved thing still in place. */
    function gapAt(x: number, y: number, list: Box[]) {
      if (!latest.current.grid) {
        const at = list.findIndex(box => y < (box.top + box.bottom) / 2);
        return at < 0 ? list.length : at;
      }
      const row = list.reduce(
        (best, box) => {
          const distance = y < box.top ? box.top - y : y > box.bottom ? y - box.bottom : 0;
          return distance < best.distance - 1 ? { distance, top: box.top } : best;
        },
        { distance: Infinity, top: 0 },
      );
      const inRow = list.map((box, index) => ({ box, index })).filter(({ box }) => Math.abs(box.top - row.top) < 4);
      const next = inRow.find(({ box }) => x < (box.left + box.right) / 2);
      return next ? next.index : (inRow.at(-1)?.index ?? list.length - 1) + 1;
    }
    /** Place in the finished order for a gap. */
    const placeFor = (gap: number, from: number) => (gap > from ? gap - 1 : gap);

    function drawLine(gap: number) {
      if (!session) return;
      const list = boxes();
      const grid = latest.current.grid;
      const before = list[gap - 1],
        after = list[gap];
      const style = session.line.style;
      if (grid) {
        // At the end of a row the line stands behind the last card, not before the first one of the next row.
        const same = before && after && Math.abs(before.top - after.top) < 4;
        const box = after && (!before || same || session.point.x < (after.left + after.right) / 2) ? after : before;
        if (!box) return;
        const x = same ? (before.right + after.left) / 2 : box === after ? after.left - 12 : box.right + 12;
        style.cssText = `left:${x - 1}px;top:${box.top}px;width:2px;height:${box.bottom - box.top}px`;
      } else {
        const box = after ?? before;
        if (!box) return;
        const y = before && after ? (before.bottom + after.top) / 2 : after ? after.top - 1 : before.bottom + 1;
        style.cssText = `left:${box.left}px;top:${y - 1}px;width:${box.right - box.left}px;height:2px`;
      }
      const from = latest.current.ids.indexOf(session.id);
      session.line.hidden = placeFor(gap, from) === from;
      session.index = gap;
    }

    function follow() {
      if (!session || session.keyboard) return;
      const { x, y } = session.point;
      const area = session.scroller;
      if (area) {
        const whole = area === document.scrollingElement;
        const top = whole ? 0 : area.getBoundingClientRect().top;
        const bottom = whole ? window.innerHeight : area.getBoundingClientRect().bottom;
        const speed = y < top + EDGE ? (y - top - EDGE) / 5 : y > bottom - EDGE ? (y - bottom + EDGE) / 5 : 0;
        if (speed) area.scrollTop += speed;
      }
      if (session.ghost)
        session.ghost.style.transform = `translate3d(${x - session.offset.x}px, ${y - session.offset.y}px, 0) scale(var(--sort-lift, 1.02))`;
      drawLine(gapAt(x, y, boxes()));
      session.frame = requestAnimationFrame(follow);
    }

    function start(id: string, element: HTMLElement, x: number, y: number, keyboard: boolean) {
      const rect = element.getBoundingClientRect();
      const layer = document.createElement("div");
      // The top layer: no panel cuts the picture off, and no transformed parent shifts it.
      layer.popover = "manual";
      layer.className = "cms-sort-layer";
      const line = document.createElement("div");
      line.className = "cms-sort-line";
      line.dataset.direction = latest.current.grid ? "x" : "y";
      if (latest.current.dark) line.dataset.dark = "";
      line.hidden = true;
      layer.append(line);
      let ghost: HTMLElement | undefined;
      const own = keyboard ? null : latest.current.ghostOf?.(id);
      if (!keyboard) {
        ghost = own ?? (element.cloneNode(true) as HTMLElement);
        ghost.classList.add("cms-sort-ghost");
        ghost.removeAttribute("data-sort-id");
        ghost.inert = true;
        if (!own) {
          ghost.style.width = rect.width + "px";
          ghost.style.height = rect.height + "px";
        }
        layer.append(ghost);
      }
      (root!.closest(".cms-app") ?? document.body).append(layer);
      layer.showPopover();
      const lifted = elementFor(id) ?? element;
      session = {
        id,
        element: lifted,
        layer,
        ghost,
        line,
        offset: own ? { x: 20, y: 24 } : { x: x - rect.left, y: y - rect.top },
        point: { x, y },
        index: latest.current.ids.indexOf(id),
        scroller: scrollParent(root!),
        frame: 0,
        keyboard,
      };
      lifted.dataset.sortLifted = "";
      document.documentElement.dataset.cmsSorting = keyboard ? "keys" : "";
      const { t, name, ids } = latest.current;
      announce(
        keyboard
          ? t(
              "„{p1}“ aufgenommen, Platz {p2} von {p3}. Pfeiltasten verschieben, Leertaste legt ab, Escape bricht ab.",
              {
                p1: name(id),
                p2: ids.indexOf(id) + 1,
                p3: ids.length,
              },
            )
          : t("„{p1}“ wird verschoben.", { p1: name(id) }),
      );
      if (!keyboard) follow();
    }

    function finish(drop: boolean) {
      const current = session;
      if (!current) return;
      session = null;
      cancelAnimationFrame(current.frame);
      delete current.element.dataset.sortLifted;
      delete document.documentElement.dataset.cmsSorting;
      current.layer.remove();
      const { ids, onMove, name, t } = latest.current;
      const from = ids.indexOf(current.id);
      const to = placeFor(current.index, from);
      if (!drop || from < 0 || to === from) {
        announce(t("„{p1}“ bleibt auf Platz {p2}.", { p1: name(current.id), p2: from + 1 }));
        return;
      }
      move(current.id, to, () => onMove(current.id, to), current.keyboard);
    }

    /** Applies a new order; everything glides to its place, and the moved thing glows for a moment. */
    function move(id: string, to: number, apply: () => void, keepFocus: boolean) {
      // Sections of a scaled page cannot glide in the measures of the screen; the glow shows where it went.
      const elements = latest.current.elementOf
        ? []
        : latest.current.ids.map(elementFor).filter(element => element !== null);
      const held = document.activeElement as HTMLElement | null;
      const play = flip(elements, 220);
      flushSync(apply);
      play();
      if (keepFocus && held && document.activeElement !== held) held.focus({ preventScroll: true });
      const element = elementFor(id);
      if (element) {
        element.scrollIntoView({ block: "nearest", behavior: prefersReducedMotion() ? "auto" : "smooth" });
        element.dataset.sortLanded = "";
        window.setTimeout(() => delete element.dataset.sortLanded, 700);
      }
      tick(10);
      const { name, ids, t } = latest.current;
      announce(t("„{p1}“ steht jetzt auf Platz {p2} von {p3}.", { p1: name(id), p2: to + 1, p3: ids.length }));
    }

    const forget = () => {
      if (pending) window.clearTimeout(pending.timer);
      pending = null;
    };
    const onPointerDown = (event: PointerEvent) => {
      if (event.button !== 0 || session) return;
      const target = event.target as Element;
      const element = itemOf(target);
      if (!element) return;
      const touch = event.pointerType !== "mouse";
      const grip = Boolean(target.closest("[data-sort-grip]"));
      if (!touch && latest.current.gripOnly && !grip) return;
      const control = target.closest("button, input, textarea, select, [popover]");
      if (!grip && control && !control.matches("[data-sort-body]")) return;
      const id = element.dataset.sortId!;
      const { clientX: x, clientY: y } = event;
      forget();
      pending = { id, element, pointer: event.pointerId, x, y, timer: 0, touch };
      // A grip is there to be pulled: it needs no waiting, neither with the mouse nor with a finger.
      if (touch && !grip)
        pending.timer = window.setTimeout(() => {
          forget();
          tick(10);
          start(id, element, x, y, false);
        }, HOLD);
    };
    const onPointerMove = (event: PointerEvent) => {
      if (session && !session.keyboard) {
        session.point = { x: event.clientX, y: event.clientY };
        return;
      }
      if (!pending || event.pointerId !== pending.pointer) return;
      if (Math.hypot(event.clientX - pending.x, event.clientY - pending.y) < SLOP) return;
      const { id, element, x, y, timer } = pending;
      forget();
      // A finger that moves before the hold is over wants to scroll.
      if (timer) return;
      start(id, element, x, y, false);
      session!.point = { x: event.clientX, y: event.clientY };
    };
    const onPointerUp = () => {
      forget();
      if (!session || session.keyboard) return;
      // The click that follows belongs to the drag, not to the link below it.
      const swallow = (event: Event) => {
        event.preventDefault();
        event.stopPropagation();
      };
      window.addEventListener("click", swallow, { capture: true, once: true });
      window.setTimeout(() => window.removeEventListener("click", swallow, true), 0);
      finish(true);
    };
    const onPointerCancel = () => {
      forget();
      if (session && !session.keyboard) finish(false);
    };
    const onTouchMove = (event: TouchEvent) => {
      if (session && !session.keyboard) event.preventDefault();
    };
    const onContextMenu = (event: Event) => {
      if (session || pending?.touch) event.preventDefault();
    };
    const onDragStart = (event: Event) => {
      if (itemOf(event.target)) event.preventDefault();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.isComposing) return;
      const { ids, grid, onMove } = latest.current;
      if (session) {
        if (event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          finish(false);
        } else if (session.keyboard) {
          const step = ["ArrowDown", "ArrowRight"].includes(event.key)
            ? 1
            : ["ArrowUp", "ArrowLeft"].includes(event.key)
              ? -1
              : 0;
          const from = ids.indexOf(session.id);
          if (step || event.key === "Home" || event.key === "End") {
            event.preventDefault();
            const place = placeFor(session.index, from);
            const next = event.key === "Home" ? 0 : event.key === "End" ? ids.length - 1 : place + step;
            const target = Math.max(0, Math.min(ids.length - 1, next));
            drawLine(target > from ? target + 1 : target);
            elementFor(ids[target])?.scrollIntoView({ block: "nearest" });
            announce(latest.current.t("Platz {p1} von {p2}", { p1: target + 1, p2: ids.length }));
          } else if (event.key === " " || event.key === "Enter") {
            event.preventDefault();
            finish(true);
          } else if (event.key === "Tab") finish(false);
        }
        return;
      }
      const element = itemOf(event.target);
      if (!element || !root.contains(event.target as Node)) return;
      const id = element.dataset.sortId!;
      if ((event.target as Element).closest("[data-sort-grip]") && event.key === " ") {
        event.preventDefault();
        const rect = element.getBoundingClientRect();
        start(id, element, rect.left, rect.top, true);
        return;
      }
      if (!event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if ((event.target as HTMLElement).isContentEditable) return;
      const step =
        event.key === "ArrowUp" || (grid && event.key === "ArrowLeft")
          ? -1
          : event.key === "ArrowDown" || (grid && event.key === "ArrowRight")
            ? 1
            : 0;
      const from = ids.indexOf(id),
        to = from + step;
      if (!step || from < 0) return;
      event.preventDefault();
      if (to < 0 || to >= ids.length) return;
      move(id, to, () => onMove(id, to), true);
    };
    const onBlur = () => {
      if (session) finish(false);
    };

    root.addEventListener("pointerdown", onPointerDown);
    root.addEventListener("keydown", onKeyDown);
    root.addEventListener("touchmove", onTouchMove, { passive: false });
    root.addEventListener("contextmenu", onContextMenu);
    root.addEventListener("dragstart", onDragStart);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerCancel);
    window.addEventListener("blur", onBlur);
    const onEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && session && !root.contains(event.target as Node)) {
        event.preventDefault();
        event.stopPropagation();
        finish(false);
      }
    };
    window.addEventListener("keydown", onEscape, true);
    return () => {
      forget();
      if (session) finish(false);
      root.removeEventListener("pointerdown", onPointerDown);
      root.removeEventListener("keydown", onKeyDown);
      root.removeEventListener("touchmove", onTouchMove);
      root.removeEventListener("contextmenu", onContextMenu);
      root.removeEventListener("dragstart", onDragStart);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerCancel);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("keydown", onEscape, true);
    };
  }, [container, enabled]);
}

/** The same list with one entry at another place. */
export function reordered<Entry>(list: readonly Entry[], from: number, to: number): Entry[] {
  const next = [...list];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}
