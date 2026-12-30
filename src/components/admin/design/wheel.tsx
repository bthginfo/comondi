"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { useAdminLanguage } from "../admin-language";
import { paintField, shadeOf, shadeToHex, wheel, type Shade } from "./shades";
import styles from "./wheel.module.css";

const clamp = (value: number) => Math.min(1, Math.max(0, value));
/** Half the width of the ring, as a share of the whole wheel. */
const RING = 0.055;

/**
 * Hue around the outside, lightness and strength inside. The page follows every move; the colour is kept when the
 * hand lets go.
 */
export function ColourWheel({
  value,
  name,
  onTry,
  onChoose,
}: {
  value: string;
  /** The colour in words, for screen readers. */
  name: (hex: string) => string;
  onTry: (hex: string) => void;
  onChoose: (hex: string) => void;
}) {
  const { t } = useAdminLanguage();
  const [shade, setShade] = useState(() => shadeOf(value));
  const [known, setKnown] = useState(value);
  const hex = shadeToHex(shade);
  // Another colour from outside: a found one, a step back, another part of the palette.
  if (value !== known) {
    setKnown(value);
    if (value !== hex) setShade(shadeOf(value, shade.hue));
  }
  const root = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLCanvasElement>(null);
  const latest = useRef(shade);
  latest.current = shade;
  const hold = useRef<"hue" | "field" | null>(null);
  const hue = Math.round(shade.hue);
  useEffect(() => {
    if (field.current) paintField(field.current, hue);
  }, [hue]);

  const move = (next: Partial<Shade>) => {
    const changed = { ...latest.current, ...next };
    latest.current = changed;
    setShade(changed);
    onTry(shadeToHex(changed));
  };
  const follow = (event: PointerEvent<HTMLDivElement>) => {
    const box = root.current!.getBoundingClientRect();
    if (hold.current === "hue") {
      const x = event.clientX - box.left - box.width / 2,
        y = event.clientY - box.top - box.height / 2;
      // A grey has nothing to turn: going around the ring gives it some colour.
      const grey = latest.current.colour < 0.06;
      move({
        hue: ((Math.atan2(x, -y) * 180) / Math.PI + 360) % 360,
        ...(grey ? { colour: 0.55, light: Math.max(0.55, latest.current.light) } : undefined),
      });
    } else {
      const inner = field.current!.getBoundingClientRect();
      move({
        colour: clamp((event.clientX - inner.left) / inner.width),
        light: 1 - clamp((event.clientY - inner.top) / inner.height),
      });
    }
  };
  const release = () => {
    if (!hold.current) return;
    hold.current = null;
    onChoose(shadeToHex(latest.current));
  };
  const keys = (part: "hue" | "field") => ({
    onKeyDown(event: KeyboardEvent) {
      const far = event.shiftKey ? 5 : 1;
      const [x, y] = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[event.key] ?? [
        0, 0,
      ];
      if (!x && !y) return;
      event.preventDefault();
      const { hue, colour, light } = latest.current;
      if (part === "hue") move({ hue: (hue + (x + y) * 2 * far + 360) % 360 });
      else move({ colour: clamp(colour + x * 0.02 * far), light: clamp(light + y * 0.02 * far) });
    },
    onKeyUp(event: KeyboardEvent) {
      if (event.key.startsWith("Arrow")) onChoose(shadeToHex(latest.current));
    },
  });
  const angle = (shade.hue * Math.PI) / 180;
  const words = name(hex);
  return (
    <div
      ref={root}
      className={styles.wheel}
      onPointerDown={event => {
        if (event.button) return;
        const box = root.current!.getBoundingClientRect(),
          inner = field.current!.getBoundingClientRect();
        const x = event.clientX,
          y = event.clientY;
        const inside = x > inner.left - 6 && x < inner.right + 6 && y > inner.top - 6 && y < inner.bottom + 6;
        const distance = Math.hypot(x - box.left - box.width / 2, y - box.top - box.height / 2) / box.width;
        if (!inside && (distance < 0.5 - 2 * RING - 0.05 || distance > 0.55)) return;
        event.preventDefault();
        hold.current = inside ? "field" : "hue";
        event.currentTarget.setPointerCapture(event.pointerId);
        event.currentTarget.querySelector<HTMLElement>(`[data-part="${hold.current}"]`)?.focus({ preventScroll: true });
        follow(event);
      }}
      onPointerMove={event => {
        if (hold.current) follow(event);
      }}
      onPointerUp={release}
      onPointerCancel={release}
    >
      <i className={styles.ring} style={{ background: wheel }} aria-hidden="true" />
      <canvas ref={field} className={styles.field} width={72} height={72} aria-hidden="true" />
      <span
        role="slider"
        tabIndex={0}
        className={styles.hue}
        data-part="hue"
        aria-label={t("Farbton")}
        aria-valuemin={0}
        aria-valuemax={360}
        aria-valuenow={hue}
        aria-valuetext={words}
        style={{
          background: shadeToHex({ hue: shade.hue, colour: 0.9, light: 0.9 }),
          left: `${50 + Math.sin(angle) * (50 - RING * 100)}%`,
          top: `${50 - Math.cos(angle) * (50 - RING * 100)}%`,
        }}
        {...keys("hue")}
      />
      <span className={styles.inner}>
        <span
          role="slider"
          tabIndex={0}
          className={styles.spot}
          data-part="field"
          aria-label={t("Helligkeit und Kraft")}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(shade.light * 100)}
          aria-valuetext={words}
          style={{ background: hex, left: `${shade.colour * 100}%`, top: `${(1 - shade.light) * 100}%` }}
          {...keys("field")}
        />
      </span>
    </div>
  );
}
