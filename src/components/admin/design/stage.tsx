"use client";

import { memo, useDeferredValue, useRef, useState, type PointerEvent, type ReactNode } from "react";
import type { WebsiteContent } from "@/lib/types";
import { useAdminLanguage } from "../admin-language";
import { SiteMiniature } from "../site-miniature";
import styles from "./design.module.css";

export type StageDevice = "desktop" | "mobile";
export type Topic = "style" | "colors" | "fonts" | "form" | "logo";
type Spot = { topic: Topic; left: number; top: number; width: number; height: number };

/** What stands at a place of the page and where it is changed; the first kind that lies there counts. */
const parts: readonly [topic: Topic, selector: string][] = [
  ["logo", 'header :is(.ws-brand, .iv-brand, .nr-brand, .nv-brand, [class*="brand"])'],
  [
    "form",
    '[data-cms-role="primary"], [data-cms-role="secondary"], .ws-button, .ws-header-contact, .ic-button, .nr-button, .ne-button, .ed-button',
  ],
  ["fonts", 'h1, h2, h3, [data-cms-role="heading"]'],
  ["form", "img"],
];

/** The smallest part of the page below the pointer. */
function partAt(page: HTMLElement, x: number, y: number): Spot | null {
  const outer = page.getBoundingClientRect();
  const scale = outer.width / (page.offsetWidth || 1) || 1;
  for (const [topic, selector] of parts) {
    let best: DOMRect | undefined;
    for (const element of page.querySelectorAll(selector)) {
      const box = element.getBoundingClientRect();
      if (x < box.left || x > box.right || y < box.top || y > box.bottom || box.width < 4 || box.height < 4) continue;
      if (!best || box.width * box.height < best.width * best.height) best = box;
    }
    if (!best) continue;
    const left = Math.max(2, (best.left - outer.left) / scale - 6),
      top = Math.max(2, (best.top - outer.top) / scale - 6);
    return {
      topic,
      left,
      top,
      width: Math.min(page.offsetWidth - 2, (best.right - outer.left) / scale + 6) - left,
      height: (best.bottom - outer.top) / scale + 6 - top,
    };
  }
  return null;
}

/** One screen with the whole page. It scrolls by itself, and a click on a part of the page leads to its choices. */
const Screen = memo(function Screen({
  content,
  pageId,
  device,
  onPick,
  onPictures,
}: {
  content: WebsiteContent;
  pageId: string;
  device: StageDevice;
  onPick: (topic: Topic) => void;
  onPictures?: (images: HTMLImageElement[]) => void;
}) {
  const { t } = useAdminLanguage();
  const page = useRef<HTMLDivElement>(null);
  const [spot, setSpot] = useState<Spot | null>(null);
  const frame = useRef(0);
  const look = (event: PointerEvent) => {
    if (event.pointerType !== "mouse" || event.buttons) return;
    const { clientX, clientY } = event;
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      const next = page.current && partAt(page.current, clientX, clientY);
      setSpot(now => (now?.left === next?.left && now?.top === next?.top && now?.width === next?.width ? now : next));
    });
  };
  const leave = () => {
    cancelAnimationFrame(frame.current);
    setSpot(null);
  };
  return (
    <div
      className={styles.screen}
      data-device={device}
      role="region"
      tabIndex={0}
      aria-label={device === "desktop" ? t("Ihre Website am Computer") : t("Ihre Website am Handy")}
      onScroll={leave}
    >
      <div
        ref={page}
        className={styles.page}
        onPointerMove={look}
        onPointerLeave={leave}
        onClick={event => {
          const found = page.current && partAt(page.current, event.clientX, event.clientY);
          onPick(found?.topic ?? "colors");
        }}
      >
        <SiteMiniature
          content={content}
          pageId={pageId}
          device={device}
          aspect="auto"
          whole
          eager
          dressed
          onShown={() => page.current && onPictures?.([...page.current.querySelectorAll("img")])}
        />
        {spot && (
          <i
            className={styles.spot}
            style={{ left: spot.left, top: spot.top, width: spot.width, height: spot.height }}
            aria-hidden="true"
          />
        )}
      </div>
    </div>
  );
});

export function DesignStage({
  content,
  pageId,
  devices,
  onPick,
  onPictures,
  children,
}: {
  content: WebsiteContent;
  pageId: string;
  devices: readonly StageDevice[];
  onPick: (topic: Topic) => void;
  /** The photos of the page, once they are there. */
  onPictures: (images: HTMLImageElement[]) => void;
  children?: ReactNode;
}) {
  // The first screen goes along with every step of the colour wheel, the second one as soon as there is time for it.
  const later = useDeferredValue(content);
  return (
    <div className={styles.stage}>
      <div className={styles.screens}>
        {devices.map((device, index) => (
          <Screen
            key={device}
            content={index ? later : content}
            pageId={pageId}
            device={device}
            onPick={onPick}
            onPictures={index ? undefined : onPictures}
          />
        ))}
      </div>
      {children}
    </div>
  );
}
