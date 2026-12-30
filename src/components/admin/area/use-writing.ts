"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import {
  oneLine,
  placeKey,
  readPlace,
  tidyText,
  writePlace,
  type TextPlace,
  type WritingStep,
} from "@/lib/post-writing";
import type { BlogPost } from "@/lib/types";
import { boxAt, readText, selectIn, selectionIn, writeText } from "./caret";

/**
 * Keeps the words on the paper and the stored post together. While somebody types, the text lives in the browser; it
 * goes into the post after a short pause, when the field is left and before anything else happens to the post. Every
 * such moment is one step back (Ctrl/⌘ + Z), the same for words, headings and pictures.
 */

/** Title and introduction belong to the post itself, all other texts to one of its sections. */
export type TextKey = string;
export const TITLE: TextKey = "title";
export const EXCERPT: TextKey = "excerpt";

export function placeOf(key: TextKey): TextPlace | null {
  const parts = key.split("/");
  if (parts.length < 3) return null;
  const field = parts.pop() as TextPlace["field"],
    item = parts.pop();
  return { section: parts.join("/"), ...(item ? { item } : {}), field };
}
/** Paragraphs belong only into running text and quotes; titles, names and captions have one line. */
export const manyLines = (key: TextKey) => key.endsWith("/text") || key.endsWith("/quote") || key === EXCERPT;

const readKey = (post: BlogPost, key: TextKey) => {
  if (key === TITLE) return post.title;
  if (key === EXCERPT) return post.excerpt;
  const place = placeOf(key);
  return place ? readPlace(post.sections, place) : "";
};
function writeKey(post: BlogPost, key: TextKey, value: string): BlogPost {
  if (readKey(post, key) === value) return post;
  if (key === TITLE) return { ...post, title: value };
  if (key === EXCERPT) return { ...post, excerpt: value };
  return { ...post, sections: writePlace(post.sections, placeOf(key)!, value) };
}

/** What a step back brings back. State, address and Google texts are not part of the writing. */
type Written = Pick<BlogPost, "title" | "excerpt" | "cover" | "sections">;
const written = ({ title, excerpt, cover, sections }: BlogPost): Written => ({ title, excerpt, cover, sections });
type Caret = { key: TextKey; offset: number } | undefined;
type Moment = { post: Written; caret: Caret };
type FocusRequest = { key?: TextKey; section?: string; offset: number; end?: number; id: number };

/** Longest time a text waits for the post while somebody types without a pause. */
const PAUSE = 700;
const LONGEST = 2500;

export function useWriting(root: RefObject<HTMLElement | null>, post: BlogPost, store: (post: BlogPost) => void) {
  const live = useRef(post);
  useLayoutEffect(() => {
    live.current = post;
  }, [post]);
  const keep = useRef(store);
  useLayoutEffect(() => {
    keep.current = store;
  });
  /** Changes whenever texts on the paper have to follow the post instead of the other way round. */
  const [version, setVersion] = useState(0);
  const [request, setRequest] = useState<FocusRequest | null>(null);
  const past = useRef<Moment[]>([]);
  const future = useRef<Moment[]>([]);
  const typing = useRef<TextKey | null>(null);
  const since = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const caretBefore = useRef<Caret>(undefined);
  const count = useRef(0);

  const regionOf = useCallback(
    (key: TextKey) => root.current?.querySelector<HTMLElement>(`[data-write="${CSS.escape(key)}"]`) ?? null,
    [root],
  );
  const caret = useCallback((): Caret => {
    const active = document.activeElement;
    const region = active instanceof HTMLElement ? active.closest<HTMLElement>("[data-write]") : null;
    if (!region || !root.current?.contains(region)) return;
    const selection = selectionIn(region);
    return { key: region.dataset.write!, offset: selection?.end ?? 0 };
  }, [root]);

  const remember = useCallback((before: Caret) => {
    past.current = [...past.current.slice(-199), { post: written(live.current), caret: before }];
    future.current = [];
  }, []);

  /** Takes the words that are only on the paper into the post. `leaving`: the field is left, so it is tidied up. */
  const flush = useCallback(
    (leaving = false) => {
      clearTimeout(timer.current);
      const key = typing.current;
      typing.current = null;
      since.current = 0;
      const region = key && regionOf(key);
      if (!key || !region) return;
      const text = readText(region);
      const value = leaving ? (manyLines(key) ? tidyText(text) : oneLine(text).trim()) : text;
      const next = writeKey(live.current, key, value);
      if (next === live.current) return;
      remember(caretBefore.current);
      caretBefore.current = caret();
      live.current = next;
      keep.current(next);
    },
    [regionOf, remember, caret],
  );
  const schedule = useCallback(
    (key: TextKey) => {
      if (typing.current && typing.current !== key) flush();
      if (!typing.current) since.current = Date.now();
      typing.current = key;
      clearTimeout(timer.current);
      const waited = Date.now() - since.current;
      timer.current = setTimeout(() => flush(), Math.max(0, Math.min(PAUSE, LONGEST - waited)));
    },
    [flush],
  );

  const ask = useCallback((next: Omit<FocusRequest, "id">) => setRequest({ ...next, id: ++count.current }), []);
  /** A change of the post that is more than typing. It starts from the post with the last words in it. */
  const change = useCallback(
    (run: (post: BlogPost) => BlogPost, focus?: Omit<FocusRequest, "id">) => {
      flush();
      const next = run(live.current);
      if (next !== live.current) {
        remember(caret());
        live.current = next;
        keep.current(next);
        setVersion(value => value + 1);
      }
      if (focus) ask(focus);
    },
    [flush, remember, caret, ask],
  );
  /** Runs one step of src/lib/post-writing.ts on the latest sections. */
  const step = useCallback(
    (run: (sections: BlogPost["sections"]) => WritingStep) => {
      flush();
      const { sections, focus } = run(live.current.sections);
      change(
        now => (sections === now.sections ? now : { ...now, sections }),
        focus && ("place" in focus ? { key: placeKey(focus.place), offset: focus.offset } : { ...focus, offset: 0 }),
      );
    },
    [flush, change],
  );
  const travel = useCallback(
    (from: RefObject<Moment[]>, to: RefObject<Moment[]>) => {
      flush();
      const moment = from.current.at(-1);
      if (!moment) return false;
      from.current = from.current.slice(0, -1);
      to.current = [...to.current, { post: written(live.current), caret: caret() }];
      const next = { ...live.current, ...moment.post };
      live.current = next;
      keep.current(next);
      setVersion(value => value + 1);
      if (moment.caret) ask(moment.caret);
      return true;
    },
    [flush, caret, ask],
  );
  const undo = useCallback(() => travel(past, future), [travel]);
  const redo = useCallback(() => travel(future, past), [travel]);

  /** Puts another text into a region, with the caret where the hand expects it. */
  const rewrite = useCallback(
    (region: HTMLElement, text: string, offset: number) => {
      writeText(region, text);
      region.toggleAttribute("data-empty", !text);
      selectIn(region, offset);
      reveal(boxAt(region, offset));
      schedule(region.dataset.write!);
    },
    [schedule],
  );

  useLayoutEffect(() => {
    if (!request) return;
    const paper = root.current;
    if (!paper) return;
    setRequest(null);
    if (request.section !== undefined) {
      const block = paper.querySelector<HTMLElement>(`[data-block="${CSS.escape(request.section)}"]`);
      const target = block?.querySelector<HTMLElement>("[data-block-focus]") ?? block;
      target?.focus({ preventScroll: true });
      if (block) reveal(block.getBoundingClientRect());
      return;
    }
    const region = request.key === undefined ? null : regionOf(request.key);
    if (!region) return;
    const length = readText(region).length;
    selectIn(region, Math.min(request.offset, length), Math.min(request.end ?? request.offset, length));
    caretBefore.current = { key: request.key!, offset: request.offset };
    reveal(boxAt(region, Math.min(request.offset, length)));
  }, [request, root, regionOf]);

  // The last words are kept when the paper goes away or the window is closed.
  useLayoutEffect(() => () => flush(true), [flush]);
  useEffect(() => {
    const leave = () => flush();
    window.addEventListener("pagehide", leave);
    return () => window.removeEventListener("pagehide", leave);
  }, [flush]);

  return {
    live,
    version,
    /** The text the caret is on its way to: it has to be there, even while it is empty. */
    wanted: request?.key ?? null,
    flush,
    schedule,
    change,
    step,
    undo,
    redo,
    rewrite,
    regionOf,
    ask,
  };
}
export type Writing = ReturnType<typeof useWriting>;

/** Brings a place on the paper into view, clear of the bar above and the tools below. */
export function reveal(box: DOMRect) {
  const view = window.visualViewport;
  const height = view?.height ?? window.innerHeight;
  const top = 96,
    bottom = height - 120;
  if (box.top >= top && box.bottom <= bottom) return;
  // Something taller than the window begins at its upper edge.
  const by = box.top < top || box.height > bottom - top ? box.top - top : box.bottom - bottom;
  window.scrollBy({ top: by, behavior: "instant" });
}
