"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { ImagePosition, ImageValue } from "@/lib/types";
import { useAdminLanguage } from "../admin-language";
import styles from "./image-tools.module.css";

type Spot = { x: number; y: number };
const within = (value: number) => Math.min(100, Math.max(0, Math.round(value)));
export function spotOf(position?: string): Spot {
  const parts = /^([\d.]+)% ([\d.]+)%$/.exec(position ?? "");
  return parts ? { x: within(Number(parts[1])), y: within(Number(parts[2])) } : { x: 50, y: 50 };
}
export const positionOf = ({ x, y }: Spot): ImagePosition => `${within(x)}% ${within(y)}%`;

/** How much of the picture lies outside its frame, in pixels of the screen. */
function cropOf(image: HTMLImageElement) {
  const box = image.getBoundingClientRect();
  const { naturalWidth, naturalHeight } = image;
  if (!naturalWidth || !box.width || getComputedStyle(image).objectFit !== "cover") return null;
  const scale = Math.max(box.width / naturalWidth, box.height / naturalHeight);
  const width = naturalWidth * scale,
    height = naturalHeight * scale;
  return { box, width, height, restX: width - box.width, restY: height - box.height };
}

/** Whether there is anything to move: a picture that fits its frame exactly has no other crop. */
export function canCrop(figures: readonly HTMLElement[]) {
  return figures.some(figure => {
    const image = figure.querySelector("img");
    const crop = image && cropOf(image);
    return Boolean(crop && (crop.restX > 2 || crop.restY > 2));
  });
}

/**
 * The crop of a picture, moved on the page itself: the picture follows the finger inside its frame, and what lies
 * outside shines through around it. The other picture of the page moves along. Arrow keys work as well.
 */
export function ImageCrop({
  marks,
  figures,
  image,
  onChange,
  onDone,
}: {
  /** The layer above the page in the picture somebody works in. */
  marks: HTMLElement;
  figures: () => HTMLElement[];
  image: ImageValue;
  /** Called once per drag or key. */
  onChange: (position: ImagePosition) => void;
  onDone: () => void;
}) {
  const { t } = useAdminLanguage();
  const [spot, setSpot] = useState<Spot>(() => spotOf(image.position));
  const [place, setPlace] = useState<{ left: number; top: number; crop: NonNullable<ReturnType<typeof cropOf>> }>();
  const handle = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: number; x: number; y: number; from: Spot } | null>(null);
  const picture = () =>
    figures()
      .find(figure => marks.parentElement?.contains(figure))
      ?.querySelector("img");

  useEffect(() => setSpot(spotOf(image.position)), [image.position]);
  const measure = () => {
    const element = picture();
    const crop = element && cropOf(element);
    if (!crop) return;
    const base = marks.getBoundingClientRect();
    const next = { left: crop.box.left - base.left, top: crop.box.top - base.top, crop };
    setPlace(before =>
      before &&
      Math.abs(before.left - next.left) < 0.5 &&
      Math.abs(before.top - next.top) < 0.5 &&
      Math.abs(before.crop.box.width - next.crop.box.width) < 0.5 &&
      Math.abs(before.crop.box.height - next.crop.box.height) < 0.5
        ? before
        : next,
    );
  };
  useLayoutEffect(() => {
    measure();
    handle.current?.focus({ preventScroll: true });
    const timer = window.setTimeout(measure, 240);
    window.addEventListener("resize", measure);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("resize", measure);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once when it opens; resizing measures again
  }, []);
  const ready = place !== undefined;
  useEffect(() => {
    if (ready) handle.current?.focus({ preventScroll: true });
  }, [ready]);

  /** Every picture of the page shows the crop at once; the content changes when the finger lifts. */
  function show(next: Spot) {
    setSpot(next);
    for (const figure of figures()) {
      const element = figure.querySelector("img");
      if (element) element.style.objectPosition = positionOf(next);
    }
  }
  function store(next: Spot) {
    show(next);
    if (positionOf(next) !== positionOf(spotOf(image.position))) onChange(positionOf(next));
  }
  if (!place) return null;
  const { crop, left, top } = place;
  const { box } = crop;
  const shiftX = (-crop.restX * spot.x) / 100,
    shiftY = (-crop.restY * spot.y) / 100;
  const source = picture()?.currentSrc || image.src;
  const layer = { width: crop.width, height: crop.height };
  return createPortal(
    <div
      className={styles.crop}
      data-canvas-tools=""
      data-help="image-crop-area"
      style={{ left, top, width: box.width, height: box.height }}
      onPointerDown={event => {
        if (event.button) return;
        event.preventDefault();
        handle.current?.focus({ preventScroll: true });
        event.currentTarget.setPointerCapture(event.pointerId);
        drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, from: spot };
      }}
      onPointerMove={event => {
        const from = drag.current;
        if (!from || from.id !== event.pointerId) return;
        show({
          x: crop.restX > 1 ? within(from.from.x - ((event.clientX - from.x) / crop.restX) * 100) : from.from.x,
          y: crop.restY > 1 ? within(from.from.y - ((event.clientY - from.y) / crop.restY) * 100) : from.from.y,
        });
      }}
      onPointerUp={event => {
        if (drag.current?.id !== event.pointerId) return;
        drag.current = null;
        store(spot);
      }}
      onPointerCancel={() => {
        if (!drag.current) return;
        show(drag.current.from);
        drag.current = null;
      }}
      onDoubleClick={onDone}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- the file that is already on the page */}
      <img
        src={source}
        alt=""
        className={styles.outside}
        draggable={false}
        style={{ ...layer, left: shiftX, top: shiftY }}
      />
      <div className={styles.window}>
        {/* eslint-disable-next-line @next/next/no-img-element -- the file that is already on the page */}
        <img src={source} alt="" draggable={false} style={{ ...layer, left: shiftX, top: shiftY }} />
        <i aria-hidden="true" />
      </div>
      <div
        ref={handle}
        className={styles.handle}
        role="slider"
        tabIndex={0}
        aria-label={t("Ausschnitt verschieben")}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={spot.x}
        aria-valuetext={t("{x} % von links, {y} % von oben", { x: spot.x, y: spot.y })}
        onKeyDown={event => {
          if (event.key === "Enter" || event.key === "Escape") {
            event.preventDefault();
            event.stopPropagation();
            onDone();
            return;
          }
          const step = event.shiftKey ? 10 : 2;
          const x = event.key === "ArrowRight" ? step : event.key === "ArrowLeft" ? -step : 0;
          const y = event.key === "ArrowDown" ? step : event.key === "ArrowUp" ? -step : 0;
          if (!x && !y) return;
          event.preventDefault();
          event.stopPropagation();
          store({ x: within(spot.x + x), y: within(spot.y + y) });
        }}
      />
    </div>,
    marks,
  );
}

/** What is on the picture, in words. Stored when the panel closes, so writing it is one step. */
export function PictureText({ image, onChange }: { image: ImageValue; onChange: (alt: string) => void }) {
  const { t } = useAdminLanguage();
  const [text, setText] = useState(image.alt);
  const latest = useRef({ text, onChange, alt: image.alt });
  useLayoutEffect(() => {
    latest.current = { text, onChange, alt: image.alt };
  });
  useEffect(
    () => () => {
      const { text, onChange, alt } = latest.current;
      if (text.trim() !== alt) onChange(text.trim());
    },
    [],
  );
  const field = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    field.current?.focus({ preventScroll: true });
  }, []);
  return (
    <label className={styles.words}>
      <span>{t("Was ist auf dem Bild zu sehen?")}</span>
      <textarea
        ref={field}
        rows={4}
        maxLength={500}
        className="cms-input"
        data-help="image-alt"
        value={text}
        placeholder={t("Zum Beispiel: Zwei Tischler prüfen eine Eichenplatte")}
        onChange={event => setText(event.target.value)}
      />
      <small>{t("Hilft Menschen, die das Bild nicht sehen, und der Suche.")}</small>
    </label>
  );
}
