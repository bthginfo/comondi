"use client";

import { useEffect, useRef, useSyncExternalStore, type RefObject } from "react";

const query = "(prefers-reduced-motion: reduce)";
const subscribe = (notify: () => void) => {
  const media = matchMedia(query);
  media.addEventListener("change", notify);
  return () => media.removeEventListener("change", notify);
};
/** The visitor's system setting. The server assumes movement is fine; nothing moves before the first effect anyway. */
export const useReducedMotion = () =>
  useSyncExternalStore(
    subscribe,
    () => matchMedia(query).matches,
    () => false,
  );

export const clamp01 = (value: number) => Math.min(1, Math.max(0, Number.isFinite(value) ? value : 0));
/** Starts and ends softly. */
export const ease = (value: number) => {
  const x = clamp01(value);
  return x * x * (3 - 2 * x);
};
/** Share of the way between two values, clamped to 0…1. */
export const between = (from: number, to: number, value: number) => clamp01((value - from) / (to - from));

/**
 * Where the camera is for a scroll position when the scene rests at every stop. `progress` runs from 0 to 1 over the
 * whole track; the result runs from 0 (first stop) to stops - 1 (last stop). `rest` is the share of each leg in which
 * nothing moves, so a text beside the scene can be read.
 */
export function restingPosition(progress: number, stops: number, rest = 0.42): number {
  const legs = Math.max(1, stops - 1);
  const at = clamp01(progress) * legs;
  const leg = Math.min(legs - 1, Math.floor(at));
  return leg + ease((at - leg - rest / 2) / (1 - rest));
}

export interface TrackOptions {
  /** Without movement the callback gets the plain scroll position, without the soft follow-up. */
  smooth?: boolean;
  /** pinned: 0 when the top of the track reaches the top of the screen, 1 when its end reaches the bottom.
   * passing: 0 when the element enters at the bottom of the screen, 1 when it has left at the top. */
  mode?: "pinned" | "passing";
  enabled?: boolean;
}

/**
 * Calls `onChange` with the scroll progress of an element while it is on the screen. The value follows the scroll like
 * a critically damped spring, so a mouse wheel does not move the scene in jerks. Measures only when sizes change.
 */
export function useTrack<T extends HTMLElement>(
  ref: RefObject<T | null>,
  onChange: (progress: number) => void,
  { smooth = true, mode = "pinned", enabled = true }: TrackOptions = {},
) {
  const callback = useRef(onChange);
  useEffect(() => {
    callback.current = onChange;
  });
  useEffect(() => {
    const element = ref.current;
    if (!element || !enabled) return;
    let top = 0,
      length = 1,
      frame = 0,
      visible = false,
      value = -1,
      speed = 0,
      then = 0;
    const measure = () => {
      const box = element.getBoundingClientRect();
      top = box.top + scrollY - (mode === "passing" ? innerHeight : 0);
      length = Math.max(1, mode === "passing" ? box.height + innerHeight : box.height - innerHeight);
      wake();
    };
    const target = () => clamp01((scrollY - top) / length);
    const tick = (now: number) => {
      frame = 0;
      const aim = target();
      const dt = Math.min(0.04, Math.max(0.001, (now - then) / 1000));
      then = now;
      if (!smooth || value < 0) [value, speed] = [aim, 0];
      else {
        const k = 2 / 0.11;
        const distance = value - aim,
          push = speed + k * distance,
          fade = Math.exp(-k * dt);
        [value, speed] = [aim + (distance + push * dt) * fade, (speed - k * push * dt) * fade];
        if (Math.abs(value - aim) < 0.0002 && Math.abs(speed) < 0.001) [value, speed] = [aim, 0];
      }
      callback.current(value);
      if (value !== aim) frame = requestAnimationFrame(tick);
    };
    const wake = () => {
      if (frame || !visible) return;
      then = performance.now();
      frame = requestAnimationFrame(tick);
    };
    const observer = new IntersectionObserver(
      entries => {
        visible = entries.at(-1)!.isIntersecting;
        // Leaving the screen quickly still ends in the right state.
        if (visible) measure();
        else callback.current((value = target()));
      },
      { rootMargin: "25% 0px" },
    );
    observer.observe(element);
    const sizes = new ResizeObserver(measure);
    sizes.observe(element);
    sizes.observe(document.body);
    addEventListener("scroll", wake, { passive: true });
    addEventListener("resize", measure);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      sizes.disconnect();
      removeEventListener("scroll", wake);
      removeEventListener("resize", measure);
    };
  }, [ref, smooth, mode, enabled]);
}

/** Scroll position of the page at which a pinned track shows `progress`; for buttons that jump to a stop. */
export function scrollToTrack(element: HTMLElement, progress: number, smooth = true) {
  const box = element.getBoundingClientRect();
  const top = box.top + scrollY + clamp01(progress) * Math.max(1, box.height - innerHeight);
  window.scrollTo({ top, behavior: smooth ? "smooth" : "instant" });
}

/**
 * Marks elements with data-reveal once they come onto the screen (data-shown). The stylesheet only hides them while
 * the root carries data-reveal-on, so everything is readable without JavaScript, with reduced motion, in the canvas and
 * when somebody jumps down the page. Elements already on the first screen are never hidden.
 */
export function useReveal(root: RefObject<HTMLElement | null>, enabled: boolean, key: string) {
  const reduced = useReducedMotion();
  useEffect(() => {
    const element = root.current;
    if (!element || !enabled || reduced) return;
    const waiting = [...element.querySelectorAll<HTMLElement>("[data-reveal]:not([data-shown])")];
    for (const entry of waiting) if (entry.getBoundingClientRect().top < innerHeight) entry.dataset.shown = "";
    element.dataset.revealOn = "";
    const show = (entry: Element) => {
      (entry as HTMLElement).dataset.shown = "";
      observer.unobserve(entry);
    };
    const observer = new IntersectionObserver(
      entries => {
        for (const entry of entries) if (entry.isIntersecting || entry.boundingClientRect.top < 0) show(entry.target);
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.01 },
    );
    for (const entry of waiting) if (entry.dataset.shown === undefined) observer.observe(entry);
    const focus = (event: FocusEvent) => {
      const hidden = (event.target as Element).closest?.("[data-reveal]:not([data-shown])");
      if (hidden) show(hidden);
    };
    const print = () => waiting.forEach(entry => (entry.dataset.shown = ""));
    element.addEventListener("focusin", focus);
    addEventListener("beforeprint", print);
    return () => {
      delete element.dataset.revealOn;
      observer.disconnect();
      element.removeEventListener("focusin", focus);
      removeEventListener("beforeprint", print);
    };
  }, [root, enabled, reduced, key]);
}
