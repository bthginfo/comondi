"use client";

import { useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import type { ImagePosition } from "@/lib/types";
import { useAdminLanguage } from "../admin-language";
import styles from "./focus-point.module.css";

export interface FocusSpot {
  x: number;
  y: number;
}
const within = (value: number) => Math.min(100, Math.max(0, Math.round(value)));
/** "40% 25%" as numbers; anything else is the middle. */
export function spotOf(position?: string): FocusSpot {
  const parts = /^(\d{1,3}(?:\.\d)?)% (\d{1,3}(?:\.\d)?)%$/.exec(position ?? "");
  return parts ? { x: within(Number(parts[1])), y: within(Number(parts[2])) } : { x: 50, y: 50 };
}
export const positionOf = ({ x, y }: FocusSpot) => `${within(x)}% ${within(y)}%` as ImagePosition;

/**
 * The most important spot of a picture, set in the picture itself: click, tap, drag the ring or use the arrow keys.
 * `onMove` follows every step (for previews next to it), `onChange` comes once the spot is set.
 */
export function FocusPoint({
  src,
  alt,
  position,
  onMove,
  onChange,
  ratio,
  children,
  className,
  style,
  help,
}: {
  src: string;
  alt: string;
  position: string | undefined;
  onMove?: (position: ImagePosition) => void;
  onChange: (position: ImagePosition) => void;
  /** Width divided by height, when it is known before the picture has loaded. */
  ratio?: number;
  /** Replaces the plain picture, for example to give it a transition. */
  children?: ReactNode;
  className?: string;
  style?: CSSProperties;
  help?: string;
}) {
  const { t } = useAdminLanguage();
  const frame = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: number; x: number; y: number; moved: boolean; handle: boolean } | null>(null);
  const [live, setLive] = useState<FocusSpot | null>(null);
  const [natural, setNatural] = useState<number | undefined>(ratio);
  const spot = live ?? spotOf(position);
  const shape = ratio ?? natural;

  const at = (event: PointerEvent) => {
    const box = frame.current!.getBoundingClientRect();
    return {
      x: within(((event.clientX - box.left) / box.width) * 100),
      y: within(((event.clientY - box.top) / box.height) * 100),
    };
  };
  function move(next: FocusSpot) {
    setLive(next);
    onMove?.(positionOf(next));
  }
  function finish(next: FocusSpot | null) {
    setLive(null);
    if (next && positionOf(next) !== positionOf(spotOf(position))) onChange(positionOf(next));
    else onMove?.(positionOf(spotOf(position)));
  }
  function onKeyDown(event: KeyboardEvent) {
    const step = event.shiftKey ? 10 : 2;
    const dx = event.key === "ArrowRight" ? step : event.key === "ArrowLeft" ? -step : 0;
    const dy = event.key === "ArrowDown" ? step : event.key === "ArrowUp" ? -step : 0;
    if (!dx && !dy) return;
    event.preventDefault();
    event.stopPropagation();
    const next = { x: within(spot.x + dx), y: within(spot.y + dy) };
    onMove?.(positionOf(next));
    onChange(positionOf(next));
  }
  return (
    <div
      ref={frame}
      className={[styles.frame, className].filter(Boolean).join(" ")}
      style={{ ...(shape ? { "--focus-ratio": shape.toFixed(4) } : {}), ...style } as CSSProperties}
      data-moving={live ? "" : undefined}
      data-help={help}
      onPointerDown={event => {
        if (event.button) return;
        const handle = Boolean((event.target as Element).closest("[data-focus-handle]"));
        drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: false, handle };
        // A mouse sets the spot at once. A finger may want to scroll or to turn the page: only the ring follows it.
        if (event.pointerType === "mouse" || handle) {
          event.currentTarget.setPointerCapture(event.pointerId);
          if (!handle) move(at(event));
        }
      }}
      onPointerMove={event => {
        const current = drag.current;
        if (!current || current.id !== event.pointerId) return;
        if (Math.hypot(event.clientX - current.x, event.clientY - current.y) > 6) current.moved = true;
        if (event.pointerType === "mouse" || current.handle) move(at(event));
      }}
      onPointerUp={event => {
        const current = drag.current;
        drag.current = null;
        if (!current || current.id !== event.pointerId) return;
        if (event.pointerType === "mouse" || current.handle)
          finish(current.moved || !current.handle ? at(event) : null);
        else if (!current.moved) finish(at(event));
      }}
      onPointerCancel={() => {
        drag.current = null;
        finish(null);
      }}
    >
      {children ?? (
        // eslint-disable-next-line @next/next/no-img-element -- the original file, in its own proportions
        <img
          src={src}
          alt={alt}
          draggable={false}
          onLoad={event => {
            const { naturalWidth, naturalHeight } = event.currentTarget;
            if (naturalWidth && naturalHeight) setNatural(naturalWidth / naturalHeight);
          }}
        />
      )}
      <span
        data-focus-handle=""
        role="slider"
        tabIndex={0}
        className={styles.handle}
        style={{ left: spot.x + "%", top: spot.y + "%" }}
        aria-label={t("Wichtigster Punkt im Bild")}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={spot.x}
        aria-valuetext={t("{x} % von links, {y} % von oben", { x: spot.x, y: spot.y })}
        title={t("Auf das Wichtigste im Bild ziehen")}
        onKeyDown={onKeyDown}
      />
    </div>
  );
}

const crops = [
  { name: "Breit", ratio: 2.4 },
  { name: "Quadrat", ratio: 1 },
  { name: "Hochkant", ratio: 0.62 },
] as const;
/** The same picture in the three shapes a page uses, cut around the chosen spot. */
export function Crops({ src, position, className }: { src: string; position: string; className?: string }) {
  const { t } = useAdminLanguage();
  return (
    <div className={[styles.crops, className].filter(Boolean).join(" ")}>
      {crops.map(crop => (
        <figure key={crop.name} style={{ flexGrow: crop.ratio }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- the file that is already loaded next to it */}
          <img src={src} alt="" style={{ aspectRatio: crop.ratio, objectPosition: position }} draggable={false} />
          <figcaption>{t(crop.name)}</figcaption>
        </figure>
      ))}
    </div>
  );
}
