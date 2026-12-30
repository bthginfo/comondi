"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import { languageForSlug } from "@/lib/site-languages";
import type { PageContent, SiteConfig, SiteLanguage } from "@/lib/types";
import { prefersReducedMotion } from "../cms-motion";
import { SiteMiniature } from "../site-miniature";
import { framePlaces, locatePlaces, placeAt, type Box, type FramePart } from "./frame-places";
import { homeOf } from "./setting-parts";
import { useSiteContent } from "./site-context";
import styles from "./frame-preview.module.css";

/**
 * One end of the website as it is right now: the top of the start page with its menu, or the lower end of every page.
 * A press on a place leads to the field it comes from; the field being edited is marked, and a preview lower than its
 * content moves to it.
 */
export function FramePreview({
  part,
  site: config,
  language,
  active,
  start,
  only,
  onPick,
  caption,
}: {
  part: FramePart;
  /** The settings in the chosen language. */
  site: SiteConfig;
  language: SiteLanguage;
  /** The field with the cursor. */
  active: string | null;
  /** The place in view before any field has the cursor. */
  start?: string;
  /** Only these places answer to a press; without it every place does. */
  only?: readonly string[];
  onPick: (field: string) => void;
  caption?: ReactNode;
}) {
  const site = useSiteContent();
  const home = site && homeOf(site.content, language);
  const page = useMemo<PageContent | undefined>(() => {
    if (!home) return;
    return {
      ...home,
      // Header and footer speak the language of the page they stand on.
      slug: languageForSlug(home.slug) === language ? home.slug : language === "en" ? "en" : "",
      sections: part === "menu" ? home.sections.filter(section => section.visible).slice(0, 1) : [],
    };
  }, [home, language, part]);
  const view = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const [drawn, setDrawn] = useState(0);
  /** Height of the header in the picture: the strip ends where the header does. */
  const [strip, setStrip] = useState<number>();
  const [mark, setMark] = useState<Box | null>(null);
  const [aimed, setAimed] = useState<{ field: string; box: Box } | null>(null);

  const find = useCallback(() => {
    const root = sheet.current?.querySelector(part === "menu" ? "header" : "footer");
    const places = root ? locatePlaces(root, framePlaces(config, part, language)) : [];
    return only ? places.filter(place => only.includes(place.field)) : places;
  }, [config, part, language, only]);
  const within = (box: Box): Box => {
    const around = sheet.current!.getBoundingClientRect();
    return { left: box.left - around.left, top: box.top - around.top, width: box.width, height: box.height };
  };

  // The mark follows the picture, which is drawn anew shortly after a change.
  useEffect(() => {
    const measure = () => {
      const window = view.current;
      if (!window || !sheet.current) return;
      const header = part === "menu" && sheet.current.querySelector("header")?.getBoundingClientRect();
      if (header && header.height > 0)
        setStrip(Math.ceil(header.bottom - sheet.current.getBoundingClientRect().top) || undefined);
      const wanted = active ?? start;
      const place = wanted ? find().find(entry => entry.field === wanted) : undefined;
      const box = place && within(place.box);
      setMark((active && box) || null);
      if (!box) return;
      const top = reach(window.scrollTop, window.clientHeight, box.top, box.height);
      const left = reach(window.scrollLeft, window.clientWidth, box.left, box.width);
      if (top === window.scrollTop && left === window.scrollLeft) return;
      window.scrollTo({ top, left, behavior: active && !prefersReducedMotion() ? "smooth" : "instant" });
    };
    measure();
    if (!sheet.current) return;
    const sizes = new ResizeObserver(measure);
    sizes.observe(sheet.current);
    return () => sizes.disconnect();
  }, [active, start, find, drawn, part]);

  if (!site || !home || !page) return null;
  const aim = (event: PointerEvent | MouseEvent) => {
    const place = placeAt(find(), event.clientX, event.clientY);
    return place && { field: place.field, box: within(place.box) };
  };
  return (
    <figure className={styles.preview} data-part={part}>
      <div
        ref={view}
        className={styles.window}
        style={part === "menu" && strip ? ({ "--strip": `${strip}px` } as CSSProperties) : undefined}
        data-measured={strip ? "" : undefined}
        data-near={part === "menu" && active ? "" : undefined}
        data-aimed={aimed ? "" : undefined}
        aria-hidden="true"
        onPointerMove={event => {
          if (event.pointerType !== "mouse") return;
          const next = aim(event) ?? null;
          setAimed(now => (now?.field === next?.field ? now : next));
        }}
        onPointerLeave={() => setAimed(null)}
        onClick={event => {
          const place = aim(event);
          if (place) onPick(place.field);
        }}
      >
        <div ref={sheet} className={styles.sheet}>
          <SiteMiniature
            key={part}
            content={site.content}
            page={page}
            device={part === "menu" ? "desktop" : "mobile"}
            screenWidth={part === "menu" ? 1200 : 480}
            aspect={part === "menu" ? "1200 / 460" : "auto"}
            sections={part === "menu" ? undefined : footerOnly}
            eager
            onShown={() => setDrawn(count => count + 1)}
          />
          {mark && <i className={styles.mark} style={mark} />}
          {aimed && <i className={styles.aim} style={aimed.box} />}
        </div>
      </div>
      {caption && <figcaption>{caption}</figcaption>}
    </figure>
  );
}
const footerOnly = ["footer"];

/** Where a view of this size stands so that the place is in it, with some room around; unchanged when it already is. */
function reach(from: number, size: number, start: number, length: number) {
  const room = 16;
  if (start >= from + room && start + length <= from + size - room) return from;
  return Math.max(0, start - Math.max(room, (size - length) / 2));
}
