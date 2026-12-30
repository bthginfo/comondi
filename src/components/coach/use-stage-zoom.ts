"use client";

import { useEffect, useRef } from "react";
import type { PointerEvent } from "react";
import { zoomAt, type Lens } from "@/lib/coach/camera";
import type { Stage } from "./coach-stage";

interface Finger {
  x: number;
  y: number;
}
interface Start extends Finger {
  lens: Lens;
  distance: number;
  moved: boolean;
  twins: boolean;
}

/**
 * Fingers on a field that is only watched: two of them zoom, one moves the enlarged field, a swipe goes to the next
 * phase and a tap is the same as the large button.
 */
export function useStageZoom(
  stage: Stage,
  { onTap, onSwipe }: { onTap: () => void; onSwipe: (delta: -1 | 1) => void },
) {
  const fingers = useRef(new Map<number, Finger>());
  const start = useRef<Start | null>(null);
  const spot = (points: Finger[]) => {
    const box = stage.root?.getBoundingClientRect();
    const [a, b = a] = points;
    return {
      x: (a.x + b.x) / 2 - (box?.left ?? 0),
      y: (a.y + b.y) / 2 - (box?.top ?? 0),
      distance: Math.max(24, Math.hypot(a.x - b.x, a.y - b.y)),
    };
  };
  const begin = () => {
    const points = [...fingers.current.values()];
    if (!points.length) return;
    start.current = {
      lens: stage.lens,
      ...spot(points),
      moved: start.current?.moved ?? false,
      twins: points.length > 1 || (start.current?.twins ?? false),
    };
  };

  useEffect(() => {
    const root = stage.root;
    if (!root) return;
    const wheel = (event: WheelEvent) => {
      const size = stage.layout?.view;
      if (!size) return;
      if (event.ctrlKey || event.metaKey) {
        event.preventDefault();
        const box = root.getBoundingClientRect();
        const zoom = stage.lens.zoom * Math.exp(-event.deltaY * 0.0085);
        stage.setLens(
          zoomAt(stage.lens, zoom, event.clientX - box.left, event.clientY - box.top, size.width, size.height),
        );
      } else if (stage.byHand) {
        event.preventDefault();
        stage.setLens({ ...stage.lens, x: stage.lens.x - event.deltaX, y: stage.lens.y - event.deltaY });
      }
    };
    root.addEventListener("wheel", wheel, { passive: false });
    return () => root.removeEventListener("wheel", wheel);
  }, [stage]);

  return {
    onPointerDown(event: PointerEvent<HTMLDivElement>) {
      if (event.pointerType !== "touch" && event.button !== 0) return;
      if ((event.target as Element).closest("button, input, a")) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      fingers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (fingers.current.size === 1) start.current = null;
      begin();
    },
    onPointerMove(event: PointerEvent<HTMLDivElement>) {
      const finger = fingers.current.get(event.pointerId);
      const from = start.current;
      const size = stage.layout?.view;
      if (!finger || !from || !size) return;
      finger.x = event.clientX;
      finger.y = event.clientY;
      const now = spot([...fingers.current.values()]);
      if (Math.hypot(now.x - from.x, now.y - from.y) > 8) from.moved = true;
      if (fingers.current.size > 1) {
        const zoom = (from.lens.zoom * now.distance) / from.distance;
        const lens = zoomAt(from.lens, zoom, from.x, from.y, size.width, size.height);
        stage.setLens({ ...lens, x: lens.x + now.x - from.x, y: lens.y + now.y - from.y });
      } else if (stage.byHand && from.moved)
        stage.setLens({ zoom: from.lens.zoom, x: from.lens.x + now.x - from.x, y: from.lens.y + now.y - from.y });
    },
    onPointerUp(event: PointerEvent<HTMLDivElement>) {
      const from = start.current;
      if (!fingers.current.delete(event.pointerId) || !from) return;
      if (fingers.current.size) return begin();
      const box = stage.root?.getBoundingClientRect();
      const [dx, dy] = [event.clientX - (box?.left ?? 0) - from.x, event.clientY - (box?.top ?? 0) - from.y];
      start.current = null;
      if (from.twins) return;
      if (!from.moved) onTap();
      else if (!stage.byHand && Math.abs(dx) > 44 && Math.abs(dx) > 1.6 * Math.abs(dy)) onSwipe(dx < 0 ? 1 : -1);
    },
    onPointerCancel(event: PointerEvent<HTMLDivElement>) {
      fingers.current.delete(event.pointerId);
      start.current = null;
    },
  };
}
