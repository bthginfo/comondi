// Moves a post to another day with the pointer. A mouse starts after a few pixels, a finger after holding still. The
// same is possible with "Verschieben auf …" in the menu of every post.

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";

export interface DayDrag {
  id: string;
  /** The day below the pointer. */
  over: string | null;
}
const HOLD = 300;

export function useDayDrag(onDrop: (id: string, day: string) => void) {
  const [drag, setDrag] = useState<DayDrag | null>(null);
  const drop = useRef(onDrop);
  useEffect(() => {
    drop.current = onDrop;
  });
  const stop = useRef<(() => void) | null>(null);
  useEffect(() => () => stop.current?.(), []);
  /** Set for one moment after a drag, so the click that follows does not open the post. */
  const moved = useRef(false);

  function onPointerDown(event: ReactPointerEvent<HTMLElement>, id: string) {
    if (event.button !== 0 || !event.isPrimary || stop.current) return;
    const card = event.currentTarget;
    const start = { x: event.clientX, y: event.clientY };
    const touch = event.pointerType !== "mouse";
    const pointer = event.pointerId;
    let ghost: HTMLElement | null = null;
    let over: string | null = null;
    let frame = 0;
    let last = start;
    const box = card.getBoundingClientRect();
    const begin = () => {
      ghost = card.cloneNode(true) as HTMLElement;
      // A copied canvas is empty: its picture goes along.
      const from = card.querySelectorAll("canvas");
      ghost.querySelectorAll("canvas").forEach((canvas, index) => {
        canvas.width = from[index].width;
        canvas.height = from[index].height;
        canvas.getContext("2d")?.drawImage(from[index], 0, 0);
      });
      ghost.removeAttribute("id");
      ghost.setAttribute("aria-hidden", "true");
      ghost.dataset.ghost = "";
      Object.assign(ghost.style, { width: `${box.width}px`, left: `${box.left}px`, top: `${box.top}px` });
      card.parentElement?.append(ghost);
      moved.current = true;
      setDrag({ id, over: null });
      navigator.vibrate?.(8);
    };
    const place = () => {
      frame = 0;
      if (!ghost) return;
      ghost.style.transform = `translate(${last.x - start.x}px, ${last.y - start.y}px) rotate(-1.2deg)`;
      const day =
        document
          .elementsFromPoint(last.x, last.y)
          .map(element => element.closest<HTMLElement>("[data-day]")?.dataset.day)
          .find(Boolean) ?? null;
      if (day !== over) {
        over = day;
        setDrag({ id, over });
      }
      // Near the edge of the window the page follows.
      const edge = 70;
      if (last.y < edge) scrollBy(0, -10);
      else if (last.y > innerHeight - edge) scrollBy(0, 10);
    };
    const hold = touch ? setTimeout(begin, HOLD) : 0;
    const move = (next: PointerEvent) => {
      if (next.pointerId !== pointer) return;
      last = { x: next.clientX, y: next.clientY };
      const way = Math.hypot(last.x - start.x, last.y - start.y);
      if (!ghost) {
        if (touch && way > 8) end();
        else if (!touch && way > 5) begin();
        else return;
      }
      if (!ghost) return;
      next.preventDefault();
      frame ||= requestAnimationFrame(place);
    };
    const up = (next: PointerEvent) => {
      if (next.pointerId !== pointer) return;
      const target = ghost && over;
      end();
      if (target) drop.current(id, target);
    };
    const key = (next: KeyboardEvent) => {
      if (next.key !== "Escape" || !ghost) return;
      next.preventDefault();
      next.stopPropagation();
      end();
    };
    // A finger that carries a post must not scroll the page.
    const keep = (next: TouchEvent) => ghost && next.preventDefault();
    const menu = (next: Event) => touch && next.preventDefault();
    const end = () => {
      clearTimeout(hold);
      cancelAnimationFrame(frame);
      ghost?.remove();
      ghost = null;
      stop.current = null;
      setDrag(null);
      removeEventListener("pointermove", move);
      removeEventListener("pointerup", up);
      removeEventListener("pointercancel", end);
      removeEventListener("keydown", key, true);
      removeEventListener("touchmove", keep);
      removeEventListener("contextmenu", menu);
      setTimeout(() => (moved.current = false), 60);
    };
    stop.current = end;
    addEventListener("pointermove", move);
    addEventListener("pointerup", up);
    addEventListener("pointercancel", end);
    addEventListener("keydown", key, true);
    addEventListener("touchmove", keep, { passive: false });
    addEventListener("contextmenu", menu);
  }
  return { drag, onPointerDown, justMoved: () => moved.current };
}
