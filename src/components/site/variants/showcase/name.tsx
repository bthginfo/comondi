"use client";

import { useEffect, type CSSProperties, type RefObject } from "react";
import { lineWidth, splitName, wordWidth } from "@/lib/display-fit";

const FACE = "showcase";
const TRACKING = 0.02;
const width = (text: string, factor = 1) => lineWidth(text, FACE) * factor - text.length * TRACKING;

/** Letters that reach below the line. The second part of a name keeps more distance from them. */
const TAILS = /[gjpqyçşţąęý,;()]/;

/** The name of the business as large as its place allows. Short names get the wide cut of the typeface. */
export function fitName(name: string) {
  const parts = splitName(name, FACE);
  const narrow = Math.max(...parts.map(part => width(part)));
  const [stretch, factor] = narrow < 3 ? [100, 1.37] : narrow < 4.2 ? [87, 1.17] : [75, 1];
  return {
    parts,
    stretch,
    widths: parts.map(part => width(part, factor)),
    step: parts.length > 1 && TAILS.test(parts[0]) ? 0.95 : 0.8,
  };
}

/**
 * A title that crosses the edge of a window: how many lines it takes and how wide the widest is. Short titles stay on
 * one line, longer ones break between words; the stylesheet turns the width into the largest size that still fits.
 */
export function fitTitle(text: string): CSSProperties {
  const lines = text.split("\n").filter(line => line.trim());
  const one = width(text);
  let count = Math.max(1, lines.length);
  let em = Math.max(0.6, ...lines.map(line => width(line)));
  if (lines.length < 2 && one > 6 && /\s/.test(text.trim())) {
    const pair = splitName(text, FACE).map(part => width(part));
    count = Math.max(...pair) > 8 ? 3 : 2;
    em = count === 2 ? Math.max(...pair) : Math.max(wordWidth(text, FACE), one / 2.55);
  }
  return { "--em": em.toFixed(2), "--lines": count } as CSSProperties;
}

/** Where a letter group is after a part of the way: it rises first and turns to the side only near the top. */
const WAY = [0.2, 0.4, 0.6, 0.8, 1];
const across = (way: number) => way ** 2.4;
const upward = (way: number) => 1 - (1 - way) ** 1.7;

/**
 * The parts of the name in the opening and the small name in the header are the same letters. This hook measures the
 * way of each part; the stylesheet moves it with the scroll position (scroll-driven animation, no script while
 * scrolling). Without support, with reduced motion and on the CMS canvas the name simply scrolls away and the header
 * shows its own from the start.
 */
export function useGather(stage: RefObject<HTMLElement | null>, active: boolean) {
  useEffect(() => {
    const root = stage.current;
    const street = root?.closest<HTMLElement>("[data-street]");
    const header = street?.querySelector<HTMLElement>("[data-ws-header]");
    if (!root || !street || !header || !active) return;
    // The header stays while the opening is on screen, also when the page is scrolled down.
    const opening = new IntersectionObserver(
      ([entry]) => header.toggleAttribute("data-over-opening", entry.isIntersecting),
      {
        rootMargin: "-120px 0px 0px",
      },
    );
    opening.observe(root);
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    const measure = () => {
      frame = 0;
      street.removeAttribute("data-gather");
      const copy = root.querySelector<HTMLElement>("[data-stage-copy]");
      const targets = header.querySelectorAll<HTMLElement>("[data-brand-part]");
      const parts = [...root.querySelectorAll<HTMLElement>("[data-name-part]")];
      if (still.matches || !copy || !targets.length || !parts.length) return;
      const origin = header.getBoundingClientRect();
      // The name has arrived when the headline below it reaches the header.
      const range = Math.round(copy.getBoundingClientRect().top + window.scrollY - origin.height - 8);
      if (range < 140) return;
      for (const part of parts) {
        const target = targets[Number(part.dataset.namePart)];
        if (!target?.offsetWidth) return;
        const from = part.getBoundingClientRect();
        const to = target.getBoundingClientRect();
        const x = to.left - from.left;
        const y = to.top - origin.top - (from.top + window.scrollY);
        const size = parseFloat(getComputedStyle(target).fontSize) / parseFloat(getComputedStyle(part).fontSize);
        WAY.forEach((way, index) => {
          // Along the page it follows the scroll position (range * way), on the screen it rises to the header (y).
          const move = [x * across(way), y * upward(way) + range * way].map(length => `${length.toFixed(1)}px`);
          const scale = (1 + (size - 1) * upward(way)).toFixed(4);
          part.style.setProperty(`--way-${index + 1}`, `translate(${move.join(", ")}) scale(${scale})`);
        });
      }
      street.style.setProperty("--gather", `${range}px`);
      street.setAttribute("data-gather", "");
    };
    const request = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    const observer = new ResizeObserver(request);
    if (CSS.supports("animation-timeline: scroll()")) {
      observer.observe(root);
      observer.observe(header);
      still.addEventListener("change", request);
      // The letters start their way only with their real shapes.
      void document.fonts?.ready.then(request);
    }
    return () => {
      if (frame) cancelAnimationFrame(frame);
      opening.disconnect();
      observer.disconnect();
      still.removeEventListener("change", request);
      header.removeAttribute("data-over-opening");
      street.removeAttribute("data-gather");
      street.style.removeProperty("--gather");
    };
  }, [stage, active]);
}
