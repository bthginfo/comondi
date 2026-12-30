"use client";

import {
  memo,
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ClipboardEvent,
  type CSSProperties,
  type DragEvent,
  type FormEvent,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  type Ref,
  ViewTransition,
} from "react";
import {
  ArrowDown,
  ArrowUp,
  Blocks,
  Copy,
  Crop,
  Ellipsis,
  Eye,
  EyeOff,
  Heading2,
  Heading3,
  ImagePlus,
  Plus,
  Quote,
  Replace,
  SlidersHorizontal,
  Trash2,
  Type,
  Undo2,
} from "lucide-react";
import {
  backspaceAt,
  enterAt,
  insertAfter,
  insertBlock,
  insertParts,
  isPictures,
  isPlainQuote,
  isProse,
  joinBackwards,
  lineShortcut,
  makeHeading,
  makeQuote,
  makeText,
  oneLine,
  partsFromBlocks,
  pictureBlock,
  placeKey,
  postWords,
  readingMinutes,
  setType,
  takeOut,
  tidyText,
  writeAfter,
  type PastedBlock,
  type TextPlace,
} from "@/lib/post-writing";
import type { BlogPost, ImageValue, MediaAsset, PageContent, Section, WebsiteContent } from "@/lib/types";
import { useAdminLanguage } from "../admin-language";
import { clone, errorMessage, newId } from "../admin-ui";
import { announce, Menu, MenuItem, MenuLine, Ring } from "../admin-kit";
import { flip } from "../cms-motion";
import { MediaPicker, type MediaActions } from "../media-manager";
import { SiteMiniature } from "../site-miniature";
import { SINGLE_PANE, useMedia } from "./area";
import { boxAt, readText, selectIn, selectionIn, writeText } from "./caret";
import { PostOutlines, postTools as tools } from "./post-outlines";
import paper from "./post-paper.module.css";
import { EXCERPT, TITLE, manyLines, placeOf, reveal, useWriting, type TextKey } from "./use-writing";
import { localeOf } from "./words";
import styles from "./writing-desk.module.css";

/**
 * A post on paper: cover, title, introduction and the running text, all written in place. Headings, pictures and
 * quotes come from the line the caret is in; every other part of the section library stands in the text as a picture
 * of itself and opens its settings.
 */

export type DeskTarget =
  | { kind: "details"; field?: "slug" | "author" | "date" }
  | { kind: "cover" }
  | { kind: "picture"; section: string; index: number }
  | { kind: "block"; section: string };

export interface DeskHandle {
  /** Takes the last words into the post and tidies the field they stand in. */
  flush: () => void;
  write: (key: TextKey) => void;
  insert: (section: Section) => void;
  /** Changes the post as it stands now, with the last words in it. One step of the writing. */
  amend: (run: (post: BlogPost) => BlogPost) => void;
  undo: () => void;
}

const newDate = (value: string, locale: string) =>
  new Intl.DateTimeFormat(locale, { day: "numeric", month: "long", year: "numeric" }).format(
    new Date(value + "T12:00:00"),
  );
const pictureFrom = (asset: MediaAsset): ImageValue => ({
  src: asset.url,
  alt: asset.alt,
  position: asset.position || "50% 50%",
});
/** Buttons beside the text must not take the caret out of it. */
const keepCaret = {
  onPointerDown: (event: PointerEvent) => event.preventDefault(),
  onMouseDown: (event: { preventDefault(): void }) => event.preventDefault(),
};
const regionAt = (target: EventTarget | null) =>
  target instanceof Element ? target.closest<HTMLElement>("[data-write]") : null;
const menuOpen = () => Boolean(document.querySelector("[popover]:popover-open"));

/* ---------- One text ---------------------------------------------------------------------------------------------- */

const Region = memo(function Region({
  id,
  value,
  version,
  label,
  placeholder,
  className,
  quiet,
  invalid,
}: {
  id: TextKey;
  value: string;
  /** Changes when the paper has to follow the post (a step back, a new heading). */
  version: number;
  label: string;
  placeholder?: string;
  className?: string;
  /** Takes no room while it is empty and nobody writes in it. */
  quiet?: boolean;
  invalid?: boolean;
}) {
  const node = useRef<HTMLDivElement>(null);
  const seen = useRef(version);
  useLayoutEffect(() => {
    const element = node.current!;
    const follow = seen.current !== version;
    seen.current = version;
    // Whoever goes on typing is ahead of the stored text.
    if (!follow && element === document.activeElement) return;
    if (readText(element) !== value) writeText(element, value);
    element.toggleAttribute("data-empty", !value);
  }, [value, version]);
  return (
    <div
      ref={node}
      className={`${styles.region} ${className ?? ""}`}
      data-write={id}
      data-quiet={quiet || undefined}
      data-placeholder={placeholder}
      role="textbox"
      aria-label={label}
      aria-multiline={manyLines(id)}
      aria-invalid={invalid || undefined}
      tabIndex={0}
      contentEditable="plaintext-only"
      suppressContentEditableWarning
      spellCheck
      lang="de"
      enterKeyHint={manyLines(id) ? undefined : "next"}
    />
  );
});

/* ---------- Pasted documents ---------- */

const blockTag =
  /^(?:h[1-6]|p|li|ul|ol|div|section|article|main|header|footer|blockquote|pre|table|tbody|thead|tr|td|th|figure|figcaption|dl|dt|dd)$/;
/** The words of a pasted document with the element each block stands in. Nothing of its markup is kept. */
function pastedBlocks(html: string): PastedBlock[] {
  const blocks: PastedBlock[] = [];
  let line = "";
  const close = (tag: string) => {
    if (line.trim()) blocks.push({ tag, text: line });
    line = "";
  };
  const visit = (parent: Node, tag: string) => {
    for (const node of parent.childNodes) {
      if (node.nodeType === Node.TEXT_NODE) line += (node as Text).data.replace(/\s+/g, " ");
      if (!(node instanceof Element) || /^(?:style|script|title|meta|template)$/.test(node.localName)) continue;
      if (node.localName === "br") line += "\n";
      else if (blockTag.test(node.localName)) {
        close(tag);
        // Paragraphs inside a list point or a quote stay part of it.
        const inside = tag === "li" && !/^(?:h[1-6]|ul|ol|li)$/.test(node.localName) ? tag : node.localName;
        visit(node, inside);
        close(inside);
      } else visit(node, tag);
    }
  };
  visit(new DOMParser().parseFromString(html, "text/html").body, "p");
  close("p");
  return blocks;
}

/* ---------- The paper ---------------------------------------------------------------------------------------------- */

type Mark = { key: TextKey; start: number; end: number; top: number; left: number };
type Gap = { key: TextKey; offset: number; top: number };
type Spot = { cover: true } | { cover?: false; after: string | null; key?: TextKey; offset?: number; top: number };
type Arrival = { url: string; stage: "busy" | "error"; error?: string; file: File };

export function WritingDesk({
  ref,
  post,
  content,
  media,
  onUpload,
  onChange,
  onPicture,
  onOpen,
  onLibrary,
  onRemoved,
  missingTitle,
  selected,
  coverName,
}: {
  ref?: Ref<DeskHandle>;
  post: BlogPost;
  content: WebsiteContent;
  media: MediaAsset[];
  onUpload: MediaActions["onUpload"];
  onChange: (post: BlogPost) => void;
  /** A picture that arrives later than it was dropped; `null` is the cover. */
  onPicture: (section: string | null, image: ImageValue) => void;
  onOpen: (target: DeskTarget) => void;
  /** Opens the library of all parts; the chosen one comes back through the handle. */
  onLibrary: () => void;
  /** Something was removed; the caller offers the way back. `back` puts it into the post as it stands by then. */
  onRemoved: (text: string, back: (post: BlogPost) => BlogPost) => void;
  missingTitle?: boolean;
  /** The part whose settings are open. */
  selected?: string;
  coverName: string;
}) {
  const { language, t } = useAdminLanguage();
  const root = useRef<HTMLElement>(null);
  const narrow = useMedia(SINGLE_PANE);
  const writing = useWriting(root, post, onChange);
  const { live, version, wanted, flush, schedule, change, step, undo, redo, rewrite, regionOf, ask } = writing;
  const [focused, setFocused] = useState<TextKey | null>(null);
  const [mark, setMark] = useState<Mark | null>(null);
  const [gap, setGap] = useState<Gap | null>(null);
  const [spot, setSpot] = useState<Spot | null>(null);
  const [picker, setPicker] = useState<"cover" | "text" | null>(null);
  const [arrivals, setArrivals] = useState<ReadonlyMap<string, Arrival>>(new Map());
  const pressed = useRef(false);
  /** Where the next insertion goes: the last place the caret was in, also while a menu or a dialog has the focus. */
  const place = useRef<{ key: TextKey; start: number; end: number } | null>(null);
  /** The caret while a menu is open. Browsers give the focus back to a text, but not the place in it. */
  const parked = useRef<typeof place.current>(null);
  const settle = useRef<(() => void) | null>(null);
  const shiftBreak = useRef(false);

  useImperativeHandle(
    ref,
    () => ({
      flush: () => flush(true),
      write: key => ask({ key, offset: Number.MAX_SAFE_INTEGER }),
      insert: block => insert(block),
      amend: change,
      undo,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- insert only reads refs
    [flush, ask, change, undo],
  );

  // Trading places: the parts glide to where the change has put them.
  useLayoutEffect(() => {
    settle.current?.();
    settle.current = null;
  });

  /* ---------- Caret, marked words and the empty line ---------- */

  const locate = useCallback(() => {
    if (menuOpen()) return;
    const frame = root.current;
    const active = document.activeElement;
    const region = active instanceof HTMLElement && frame?.contains(active) ? regionAt(active) : null;
    const selection = region && selectionIn(region);
    if (!frame || !region || !selection) {
      setMark(null);
      setGap(null);
      return;
    }
    const key = region.dataset.write!;
    place.current = { key, ...selection };
    const area = frame.getBoundingClientRect();
    const field = placeOf(key)?.field;
    const text = readText(region);
    const { start, end } = selection;
    if (start !== end && (field === "text" || field === "heading") && !pressed.current) {
      const box = boxAt(region, start, end);
      setMark(before =>
        before?.key === key && before.start === start && before.end === end
          ? before
          : { key, start, end, top: box.top - area.top, left: box.left + box.width / 2 - area.left },
      );
    } else setMark(null);
    const empty = start === end && (start === 0 || text[start - 1] === "\n") && !/[^\n]/.test(text[start] ?? "\n");
    if (empty && field === "text") {
      const top = boxAt(region, start).top - area.top;
      setGap(before =>
        before?.key === key && before.offset === start && before.top === top ? before : { key, offset: start, top },
      );
    } else setGap(null);
  }, []);
  useEffect(() => {
    const up = () => {
      pressed.current = false;
      locate();
    };
    document.addEventListener("selectionchange", locate);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    window.addEventListener("resize", locate);
    return () => {
      document.removeEventListener("selectionchange", locate);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      window.removeEventListener("resize", locate);
    };
  }, [locate]);
  // A new empty line moves the button beside it; the browser reports no new selection for that.
  useLayoutEffect(locate, [version, locate]);

  /* ---------- What can be put into the text ---------- */

  const prose = (key: TextKey | undefined) => {
    const found = key ? placeOf(key) : null;
    return found?.field === "text" && isProse(live.current.sections.find(section => section.id === found.section)!)
      ? found
      : null;
  };
  function insert(block: Section) {
    flush();
    const at = place.current;
    const target = prose(at?.key);
    step(sections =>
      target && at
        ? insertBlock(sections, target, at.start, at.end, block, tools)
        : insertAfter(sections, (at && placeOf(at.key)?.section) || sections.at(-1)?.id || null, block),
    );
    announce(t("„{p1}“ wurde eingefügt.", { p1: t(block.name) }));
  }
  function heading(large: boolean) {
    flush();
    const at = place.current;
    const target = prose(at?.key);
    if (!at || !target) return;
    step(sections => makeHeading(sections, target, at.start, at.end, large, tools));
  }
  function quote() {
    flush();
    const at = place.current;
    const target = prose(at?.key);
    if (!at || !target) return;
    step(sections => {
      if (at.start !== at.end) return makeQuote(sections, target, at.start, at.end, tools);
      // Without marked words the whole paragraph is meant.
      const text = readText(regionOf(at.key)!);
      const from = text.lastIndexOf("\n", at.start - 1) + 1;
      const to = text.indexOf("\n", at.start);
      return makeQuote(sections, target, from, to < 0 ? text.length : to, tools);
    });
  }
  function plain() {
    const at = place.current;
    const target = at && placeOf(at.key);
    if (target) step(sections => makeText(sections, target));
  }

  /* ---------- Pictures ---------- */

  const receive = useCallback(
    async (id: string, file: File) => {
      const cover = id === "cover";
      const url = /^image\/(?:jpeg|png|webp|gif|avif)$/.test(file.type) ? URL.createObjectURL(file) : "";
      const note = (next: Arrival | null) =>
        setArrivals(before => {
          const after = new Map(before);
          if (next) after.set(id, next);
          else after.delete(id);
          return after;
        });
      note({ url, stage: "busy", file });
      try {
        const asset = await onUpload(file);
        onPicture(cover ? null : id, pictureFrom(asset));
        note(null);
        if (url) setTimeout(() => URL.revokeObjectURL(url), 4000);
      } catch (error) {
        note({ url, stage: "error", error: errorMessage(error, t), file });
      }
    },
    [onUpload, onPicture, t],
  );
  function arrive(files: File[], at: Spot) {
    const pictures = files.filter(file => file.type.startsWith("image/") || /\.(?:hei[cf]|avif)$/i.test(file.name));
    if (!pictures.length) return;
    if (at.cover) {
      void receive("cover", pictures[0]);
      if (pictures.length === 1) return;
    }
    const rest = at.cover ? pictures.slice(1) : pictures;
    const blocks = rest.map(() => pictureBlock([], tools));
    step(sections => {
      let next = sections;
      let after = at.cover ? null : at.after;
      blocks.forEach((block, index) => {
        const target = !index && !at.cover && at.key ? placeOf(at.key) : null;
        const result = target
          ? insertBlock(next, target, at.cover ? 0 : at.offset!, at.cover ? 0 : at.offset!, block, tools)
          : insertAfter(next, after, block);
        next = result.sections;
        after = block.id;
      });
      return { sections: next, focus: { section: blocks[0].id } };
    });
    blocks.forEach((block, index) => void receive(block.id, rest[index]));
  }
  /** The place in the text nearest to the pointer: between two parts or between two paragraphs. */
  function spotAt(x: number, y: number): Spot {
    const frame = root.current!;
    const area = frame.getBoundingClientRect();
    const opening = frame.querySelector<HTMLElement>("[data-opening]")!.getBoundingClientRect();
    if (y < opening.top + Math.min(opening.height / 2, 120)) return { cover: true };
    const blocks = [...frame.querySelectorAll<HTMLElement>("[data-block]")];
    const under = blocks.find(block => {
      const box = block.getBoundingClientRect();
      return y >= box.top && y <= box.bottom;
    });
    const region = under && document.elementsFromPoint(x, y).map(regionAt).find(Boolean);
    const text = region && prose(region.dataset.write) ? readText(region) : "";
    if (region && text) {
      let best = { offset: 0, top: region.getBoundingClientRect().top, distance: Infinity };
      const ends = [0, ...[...text.matchAll(/\n\n+/g)].map(match => match.index), text.length];
      for (const offset of ends) {
        const box = boxAt(region, Math.max(0, offset - 1), Math.max(1, offset));
        const top = offset ? box.bottom + 14 : region.getBoundingClientRect().top - 8;
        const distance = Math.abs(top - y);
        if (distance < best.distance) best = { offset, top, distance };
      }
      return {
        after: under.dataset.block!,
        key: region.dataset.write,
        offset: best.offset,
        top: best.top - area.top,
      };
    }
    if (under) {
      const box = under.getBoundingClientRect();
      const index = blocks.indexOf(under);
      return y > (box.top + box.bottom) / 2
        ? { after: under.dataset.block!, top: box.bottom + 16 - area.top }
        : { after: blocks[index - 1]?.dataset.block ?? null, top: box.top - 16 - area.top };
    }
    const before = blocks.filter(block => block.getBoundingClientRect().bottom <= y).at(-1);
    return {
      after: before?.dataset.block ?? null,
      top: (before?.getBoundingClientRect().bottom ?? opening.bottom) + 16 - area.top,
    };
  }
  const carriesFiles = (event: DragEvent) => [...event.dataTransfer.types].includes("Files");

  /* ---------- Keys ---------- */

  /** The next text or part before or behind an element. */
  function neighbour(from: HTMLElement, direction: 1 | -1) {
    const stops = [...root.current!.querySelectorAll<HTMLElement>("[data-write], [data-block-focus]")];
    return stops[stops.indexOf(from) + direction];
  }
  function go(target: HTMLElement | undefined, end: boolean) {
    if (!target) return false;
    flush();
    if (target.dataset.write) ask({ key: target.dataset.write, offset: end ? Number.MAX_SAFE_INTEGER : 0 });
    else {
      target.focus({ preventScroll: true });
      reveal(target.getBoundingClientRect());
    }
    return true;
  }
  function enter(region: HTMLElement) {
    const key = region.dataset.write!;
    const selection = selectionIn(region);
    if (!selection) return;
    const text = readText(region);
    const at = placeOf(key);
    if (at?.field === "text" || key === EXCERPT) {
      const next = enterAt(text, selection.start, selection.end);
      // The introduction is one paragraph; Enter at its end goes on to the text.
      if (key === EXCERPT) return void begin();
      rewrite(region, text.slice(0, next.from) + next.insert + text.slice(next.to), next.from + next.insert.length);
      return;
    }
    if (key === TITLE) return void ask({ key: EXCERPT, offset: Number.MAX_SAFE_INTEGER });
    if (!at) return;
    flush();
    if (at.field === "heading") {
      const rest = text.slice(selection.end).trim();
      const below: TextPlace = { ...at, field: "text" };
      step(sections => ({
        sections: rest
          ? sections.map(section => {
              if (section.id !== at.section) return section;
              const kept = text.slice(0, selection.start).trim();
              const join = (value: string | undefined) => (value?.trim() ? `${rest}\n\n${value}` : rest);
              return {
                ...section,
                content: at.item
                  ? {
                      ...section.content,
                      items: section.content.items?.map(item =>
                        item.id === at.item ? { ...item, title: kept, text: join(item.text) } : item,
                      ),
                    }
                  : { ...section.content, heading: kept, text: join(section.content.text) },
              };
            })
          : sections,
        focus: { place: below, offset: 0 },
      }));
    } else if (at.field === "quote") ask({ key: placeKey({ ...at, field: "attribution" }), offset: 0 });
    else step(sections => writeAfter(sections, at.section, tools));
  }
  /** On to the running text; an empty post gets its first one. */
  function begin() {
    flush(true);
    const first = live.current.sections[0];
    if (first && isProse(first))
      ask({ key: placeKey({ section: first.id, field: first.content.heading ? "heading" : "text" }), offset: 0 });
    else step(sections => writeAfter(sections, null, tools));
  }
  /** True when the key was used up here. */
  function backspace(region: HTMLElement): boolean {
    const selection = selectionIn(region);
    if (!selection || selection.start !== selection.end) return false;
    const key = region.dataset.write!;
    const text = readText(region);
    const at = placeOf(key);
    if (selection.start > 0) {
      const next = at?.field === "text" ? backspaceAt(text, selection.start) : null;
      if (!next) return false;
      rewrite(region, text.slice(0, next.from) + text.slice(next.to), next.from);
      return true;
    }
    if (!at) return key === EXCERPT && go(regionOf(TITLE) ?? undefined, true);
    flush();
    if (at.field === "text") {
      const before = live.current.sections;
      let moved = false;
      step(sections => {
        const result = joinBackwards(sections, at);
        moved = Boolean(result.focus) || result.sections !== before;
        return result;
      });
      if (!moved) go(regionOf(EXCERPT) ?? undefined, true);
    } else if (at.field === "heading") step(sections => makeText(sections, at));
    else if (at.field === "quote" && !text && !readPlaceText(at, "attribution")) remove(at.section, true);
    else go(neighbour(region, -1), true);
    return true;
  }
  const readPlaceText = (at: TextPlace, field: "attribution") =>
    live.current.sections.find(section => section.id === at.section)?.content[field]?.trim();

  function onKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.nativeEvent.isComposing) return;
    const command = event.metaKey || event.ctrlKey;
    if (command && !event.altKey && event.key.toLowerCase() === "z") {
      event.preventDefault();
      event.stopPropagation();
      if (event.shiftKey) redo();
      else undo();
      return;
    }
    if (command && !event.altKey && event.key.toLowerCase() === "y") {
      event.preventDefault();
      event.stopPropagation();
      redo();
      return;
    }
    if (command && event.key.toLowerCase() === "s") return void flush();
    const region = regionAt(event.target);
    if (command && event.altKey && region) {
      // By the place of the key: with these two held down, a German keyboard reports ² and ³.
      const run = {
        Digit0: plain,
        Digit2: () => heading(true),
        Digit3: () => heading(false),
        Digit4: quote,
      }[event.code];
      if (run) {
        event.preventDefault();
        run();
      }
      return;
    }
    if (!region) {
      const part = event.target instanceof HTMLElement ? event.target.closest<HTMLElement>("[data-block-focus]") : null;
      if (!part || part !== event.target) return;
      const id = part.closest<HTMLElement>("[data-block]")!.dataset.block!;
      if (event.key === "Backspace" || event.key === "Delete") {
        event.preventDefault();
        remove(id);
      } else if (event.key === "ArrowUp" || event.key === "ArrowLeft") {
        if (go(neighbour(part, -1), true)) event.preventDefault();
      } else if (event.key === "ArrowDown" || event.key === "ArrowRight") {
        if (go(neighbour(part, 1), false)) event.preventDefault();
      }
      return;
    }
    if (event.key === "Enter") {
      if (event.shiftKey && manyLines(region.dataset.write!)) {
        shiftBreak.current = true;
        return;
      }
      event.preventDefault();
      enter(region);
      return;
    }
    if (event.key === "Backspace" && !command && !event.altKey) {
      if (backspace(region)) event.preventDefault();
      return;
    }
    if (event.shiftKey || command || event.altKey || !event.key.startsWith("Arrow")) return;
    const selection = selectionIn(region);
    if (!selection || selection.start !== selection.end) return;
    const length = readText(region).length;
    const back = event.key === "ArrowLeft" || event.key === "ArrowUp";
    const sideways = event.key === "ArrowLeft" || event.key === "ArrowRight";
    const edge = sideways
      ? selection.start === (back ? 0 : length)
      : Math.abs(boxAt(region, selection.start).top - boxAt(region, back ? 0 : length).top) < 6;
    if (edge && go(neighbour(region, back ? -1 : 1), back)) event.preventDefault();
  }
  // Keyboards on phones report some keys only as the change they would make.
  useEffect(() => {
    const paperNode = root.current;
    if (!paperNode) return;
    const before = (event: InputEvent) => {
      const region = regionAt(event.target);
      if (event.inputType === "historyUndo" || event.inputType === "historyRedo") {
        event.preventDefault();
        if (event.inputType === "historyUndo") undo();
        else redo();
      } else if (event.inputType.startsWith("format")) event.preventDefault();
      else if (!region || event.isComposing) return;
      else if (event.inputType === "insertLineBreak" || event.inputType === "insertParagraph") {
        if (shiftBreak.current) {
          shiftBreak.current = false;
          return;
        }
        event.preventDefault();
        latest.current.enter(region);
      } else if (event.inputType === "deleteContentBackward" && latest.current.backspace(region))
        event.preventDefault();
    };
    paperNode.addEventListener("beforeinput", before);
    return () => paperNode.removeEventListener("beforeinput", before);
  }, [undo, redo]);
  const latest = useRef({ enter, backspace });
  useLayoutEffect(() => {
    latest.current = { enter, backspace };
  });

  function onInput(event: FormEvent<HTMLElement>) {
    const region = regionAt(event.target);
    if (!region) return;
    const key = region.dataset.write!;
    const native = event.nativeEvent as InputEvent;
    const text = readText(region);
    region.toggleAttribute("data-empty", !text);
    schedule(key);
    if (native.isComposing || native.inputType !== "insertText") return;
    const caret = selectionIn(region)?.start ?? 0;
    const at = prose(key);
    if (at && native.data === " ") {
      const shortcut = lineShortcut(text, caret);
      if (shortcut) {
        const rest = text.slice(0, shortcut.from) + text.slice(shortcut.to);
        rewrite(region, rest, shortcut.from);
        place.current = { key, start: shortcut.from, end: shortcut.from };
        if (shortcut.kind === "quote") quote();
        else heading(shortcut.kind === "heading");
        return;
      }
    }
    if (at && native.data === "/" && (caret === 1 || text[caret - 2] === "\n") && !/[^\n]/.test(text[caret] ?? "\n")) {
      // The sign asks for the list of what can stand here; it does not stay in the text.
      rewrite(region, text.slice(0, caret - 1) + text.slice(caret), caret - 1);
      locate();
      requestAnimationFrame(() => root.current?.querySelector<HTMLButtonElement>("[data-insert] button")?.click());
      return;
    }
    const set = setType(text, caret);
    if (!set) return;
    // A step of its own: one step back brings the typed sign again.
    flush();
    rewrite(region, text.slice(0, set.from) + set.insert + text.slice(set.to), set.from + set.insert.length);
  }
  function onPaste(event: ClipboardEvent<HTMLElement>) {
    const region = regionAt(event.target);
    if (!region) return;
    const files = [...event.clipboardData.files];
    const plainText = event.clipboardData
      .getData("text/plain")
      .replace(/\r\n?/g, "\n")
      .replace(/\u00a0/g, " ");
    const selection = selectionIn(region);
    if (!selection) return;
    event.preventDefault();
    const key = region.dataset.write!;
    const at = prose(key);
    if (files.length && !plainText.trim()) {
      arrive(files, at ? { after: at.section, key, offset: selection.start, top: 0 } : { cover: true });
      return;
    }
    const text = readText(region);
    const html = event.clipboardData.getData("text/html");
    const parts = html && /<(?:h[1-6]|li|p|br)[\s>/]/i.test(html) ? partsFromBlocks(pastedBlocks(html)) : [];
    if (at && parts.some(part => part.heading)) {
      step(sections => insertParts(sections, at, selection.start, selection.end, parts, tools));
      announce(t("Der Text wurde mit seinen Überschriften eingefügt."));
      return;
    }
    const words = parts.length ? parts.map(part => part.text).join("\n\n") : plainText;
    const value = !manyLines(key) ? oneLine(words) : words.includes("\n") ? tidyText(words) : words;
    flush();
    rewrite(region, text.slice(0, selection.start) + value + text.slice(selection.end), selection.start + value.length);
  }

  /* ---------- Parts of the post ---------- */

  function move(id: string, direction: 1 | -1) {
    const index = live.current.sections.findIndex(section => section.id === id);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= live.current.sections.length) return;
    settle.current = flip(root.current!.querySelectorAll<HTMLElement>("[data-block]"));
    step(sections => {
      const next = [...sections];
      [next[index], next[target]] = [next[target], next[index]];
      return { sections: next };
    });
    announce(t("An Stelle {p1} von {p2}", { p1: target + 1, p2: live.current.sections.length }));
    requestAnimationFrame(() => {
      const block = root.current?.querySelector(`[data-block="${CSS.escape(id)}"]`);
      if (block) reveal(block.getBoundingClientRect());
    });
  }
  function duplicate(id: string) {
    step(sections => {
      const section = sections.find(candidate => candidate.id === id);
      if (!section) return { sections };
      const copy = clone(section);
      copy.id = newId();
      delete copy.anchor;
      copy.content.items = copy.content.items?.map(item => ({ ...item, id: newId() }));
      return insertAfter(sections, id, copy);
    });
  }
  function toggle(id: string) {
    step(sections => ({
      sections: sections.map(section => (section.id === id ? { ...section, visible: !section.visible } : section)),
    }));
  }
  function remove(id: string, silent = false) {
    flush();
    const out = takeOut(live.current.sections, id);
    if (!out) return;
    const { sections, before, back } = out;
    step(() => ({ sections, focus: before && !isProse(before) ? { section: before.id } : undefined }));
    if (before && isProse(before)) {
      const last = before.content.items?.at(-1);
      ask({ key: placeKey({ section: before.id, item: last?.id, field: "text" }), offset: Number.MAX_SAFE_INTEGER });
    } else if (!before) ask({ key: EXCERPT, offset: Number.MAX_SAFE_INTEGER });
    if (!silent) onRemoved(t("Der Baustein wurde entfernt."), now => ({ ...now, sections: back(now.sections) }));
  }

  /* ---------- Rendering ---------- */

  const sections = post.sections;
  const words = useMemo(() => postWords(post), [post]);
  // Pictures of parts stay as they are while the words around them change.
  const { config } = content;
  // eslint-disable-next-line react-hooks/exhaustive-deps -- the look of a part depends on the settings, not on the texts of other pages
  const frame = useMemo(() => content, [config]);
  const arrivalOf = (id: string) => arrivals.get(id);
  const only = sections.length === 1 && isProse(sections[0]) ? sections[0] : null;
  const blank =
    !post.title.trim() &&
    !post.excerpt.trim() &&
    only !== null &&
    !only.content.text?.trim() &&
    !only.content.heading &&
    !only.content.items?.length;
  /** An empty heading stays as long as somebody is about to write it. */
  const needed = (key: TextKey) => focused === key || wanted === key;
  // An empty sheet waits for its title. On a phone the keyboard would cover it, so there a tap begins.
  const waits = useRef(blank && !narrow);
  useEffect(() => {
    if (waits.current) ask({ key: TITLE, offset: 0 });
    waits.current = false;
  }, [ask]);
  const markPlace = mark && placeOf(mark.key);
  const inside = focused ? placeOf(focused) : null;
  const insideAt = inside ? sections.findIndex(section => section.id === inside.section) : -1;

  const insertItems = (
    <>
      <MenuItem icon={Heading2} onSelect={() => heading(true)}>
        {t("Überschrift")}
      </MenuItem>
      <MenuItem icon={Heading3} onSelect={() => heading(false)}>
        {t("Zwischenüberschrift")}
      </MenuItem>
      <MenuItem icon={ImagePlus} onSelect={() => setPicker("text")}>
        {t("Bild")}
      </MenuItem>
      <MenuItem icon={Quote} onSelect={quote}>
        {t("Zitat")}
      </MenuItem>
      <MenuLine />
      <MenuItem icon={Blocks} onSelect={onLibrary}>
        {t("Weitere Bausteine …")}
      </MenuItem>
    </>
  );
  const blockItems = (section: Section, index: number) => (
    <>
      <MenuItem icon={SlidersHorizontal} onSelect={() => onOpen({ kind: "block", section: section.id })}>
        {t("Einstellungen")}
      </MenuItem>
      <MenuItem icon={ArrowUp} disabled={index === 0} onSelect={() => move(section.id, -1)}>
        {t("Nach oben")}
      </MenuItem>
      <MenuItem icon={ArrowDown} disabled={index === sections.length - 1} onSelect={() => move(section.id, 1)}>
        {t("Nach unten")}
      </MenuItem>
      <MenuItem icon={Copy} onSelect={() => duplicate(section.id)}>
        {t("Kopieren")}
      </MenuItem>
      <MenuItem icon={section.visible ? EyeOff : Eye} onSelect={() => toggle(section.id)}>
        {section.visible ? t("Ausblenden") : t("Einblenden")}
      </MenuItem>
      <MenuLine />
      <MenuItem icon={Trash2} tone="danger" onSelect={() => remove(section.id)}>
        {t("Entfernen")}
      </MenuItem>
    </>
  );
  const blockMenu = (section: Section, index: number) => (
    <div className={styles.blockTools} data-desk-tools="">
      <Menu
        label={t("Baustein „{p1}“ ändern", { p1: t(section.name) })}
        align="end"
        className={styles.toolButton}
        trigger={<Ellipsis size={18} aria-hidden="true" />}
      >
        {blockItems(section, index)}
      </Menu>
    </div>
  );

  function block(section: Section, index: number) {
    const { content: c, id } = section;
    const key = (field: TextPlace["field"], item?: string) => placeKey({ section: id, item, field });
    const arrival = arrivalOf(id);
    let body: ReactNode;
    let kind = "other";
    if (isProse(section)) {
      kind = "prose";
      const items = c.items ?? [];
      const extras = [c.primaryLabel, c.secondaryLabel].filter(Boolean);
      body = (
        <>
          {(c.heading || needed(key("heading"))) && (
            <Region
              id={key("heading")}
              value={c.heading}
              version={version}
              label={t("Überschrift")}
              placeholder={t("Überschrift")}
              className={`${paper.heading} ${styles.large}`}
            />
          )}
          {c.subheading && (
            <Region
              id={key("subheading")}
              value={c.subheading}
              version={version}
              label={t("Unterzeile")}
              className={styles.subheading}
            />
          )}
          {c.image?.src && (
            <button
              type="button"
              className={styles.inlinePicture}
              aria-label={t("Bild im Text ändern")}
              onClick={() => onOpen({ kind: "block", section: id })}
            >
              <img src={c.image.src} alt="" style={{ objectPosition: c.image.position }} />
            </button>
          )}
          <Region
            id={key("text")}
            value={c.text ?? ""}
            version={version}
            label={t("Text")}
            placeholder={
              blank || (only === section && !c.heading)
                ? t("Schreiben Sie los.")
                : t("Weiterschreiben, oder / für Bild, Zitat und mehr")
            }
            className={styles.text}
            quiet={items.length > 0 || (index < sections.length - 1 && !c.heading)}
          />
          {items.map(item => (
            <div key={item.id} className={styles.entry}>
              {(item.title || needed(key("heading", item.id))) && (
                <Region
                  id={key("heading", item.id)}
                  value={item.title}
                  version={version}
                  label={t("Zwischenüberschrift")}
                  placeholder={t("Zwischenüberschrift")}
                  className={`${paper.heading} ${styles.small}`}
                />
              )}
              <Region
                id={key("text", item.id)}
                value={item.text}
                version={version}
                label={t("Text")}
                placeholder={t("Text zu diesem Punkt")}
                className={styles.text}
              />
              {(item.href || Boolean(item.details?.length)) && (
                <button type="button" className={styles.extra} onClick={() => onOpen({ kind: "block", section: id })}>
                  {item.href
                    ? t("Link: {p1}", { p1: item.label || item.href })
                    : t("Mit {p1} Einzelheiten", { p1: item.details!.length })}
                </button>
              )}
            </div>
          ))}
          {extras.length > 0 && (
            <button type="button" className={styles.extra} onClick={() => onOpen({ kind: "block", section: id })}>
              {extras.length === 1
                ? t("Knopf: {p1}", { p1: extras[0]! })
                : t("Knöpfe: {p1} und {p2}", { p1: extras[0]!, p2: extras[1]! })}
            </button>
          )}
        </>
      );
    } else if (isPlainQuote(section)) {
      kind = "quote";
      body = (
        <blockquote className={styles.quote}>
          <Region
            id={key("quote")}
            value={c.quote ?? ""}
            version={version}
            label={t("Zitat")}
            placeholder={t("Was wurde gesagt?")}
            className={paper.heading}
          />
          <Region
            id={key("attribution")}
            value={c.attribution ?? ""}
            version={version}
            label={t("Von wem ist das Zitat?")}
            placeholder={t("Von wem ist das Zitat?")}
            className={styles.attribution}
          />
        </blockquote>
      );
    } else if (isPictures(section)) {
      kind = "pictures";
      const images = c.images ?? [];
      body = (
        <figure className={styles.pictures} data-count={Math.min(3, images.length)}>
          {arrival ? (
            <div className={styles.picture} data-arriving="">
              {arrival.url && <img src={arrival.url} alt="" />}
              <ArrivalState
                arrival={arrival}
                onRetry={() => void receive(id, arrival.file)}
                onDismiss={() => remove(id, true)}
              />
            </div>
          ) : images.length ? (
            images.map((image, at) => (
              <button
                key={at}
                type="button"
                className={styles.picture}
                data-block-focus={at === 0 ? "" : undefined}
                aria-label={
                  image.alt ? t("Bild bearbeiten: {p1}", { p1: image.alt }) : t("Bild bearbeiten, Beschreibung fehlt")
                }
                onClick={() => onOpen({ kind: "picture", section: id, index: at })}
              >
                <img src={image.src} alt="" style={{ objectPosition: image.position }} />
                {!image.alt.trim() && <span className={styles.missing}>{t("Beschreibung fehlt")}</span>}
              </button>
            ))
          ) : (
            <button
              type="button"
              className={styles.pictureEmpty}
              data-block-focus=""
              onClick={() => onOpen({ kind: "block", section: id })}
            >
              <ImagePlus size={22} strokeWidth={1.6} aria-hidden="true" />
              {t("Bild auswählen")}
            </button>
          )}
          {images.length === 1 && !arrival && (
            <Region
              id={key("caption")}
              value={images[0].caption ?? ""}
              version={version}
              label={t("Bildunterschrift")}
              placeholder={t("Bildunterschrift")}
              className={styles.caption}
            />
          )}
        </figure>
      );
    } else {
      body = (
        <OtherPart
          section={section}
          content={frame}
          post={post.id}
          narrow={narrow}
          onOpen={() => onOpen({ kind: "block", section: id })}
        />
      );
    }
    return (
      <section
        key={id}
        className={styles.block}
        data-block={id}
        data-kind={kind}
        data-hidden={!section.visible || undefined}
        data-selected={selected === id || undefined}
        aria-label={t(section.name)}
      >
        {body}
        {!section.visible && <p className={styles.hiddenNote}>{t("Ausgeblendet, steht nicht auf der Website.")}</p>}
        {blockMenu(section, index)}
      </section>
    );
  }

  const cover = post.cover;
  const coverArrival = arrivalOf("cover");
  const coverPicture = coverArrival?.url || cover?.src;
  return (
    <article
      ref={root}
      className={`${paper.paper} ${styles.desk}`}
      data-help="post-preview"
      onInput={onInput}
      onPaste={onPaste}
      onKeyDown={onKeyDown}
      onPointerDown={() => {
        pressed.current = true;
      }}
      onFocus={event => {
        // A menu of the paper belongs to the line it was opened for.
        if (event.target.closest("[data-desk-tools]")) return;
        const region = regionAt(event.target);
        const kept = parked.current;
        parked.current = null;
        if (region && kept?.key === region.dataset.write) selectIn(region, kept!.start, kept!.end);
        setFocused(region?.dataset.write ?? null);
      }}
      onBlur={event => {
        // A menu beside the text keeps the line it was opened for.
        const next = event.relatedTarget instanceof Element ? event.relatedTarget : null;
        if (next?.closest("[data-desk-tools]")) {
          parked.current = place.current && { ...place.current };
          return void flush();
        }
        parked.current = null;
        const region = regionAt(event.target);
        flush(true);
        setFocused(null);
        const at = region && placeOf(region.dataset.write!);
        if (at?.field === "heading" && !readText(region!) && !next?.closest("[data-desk-tools]"))
          step(before => ({ sections: makeText(before, at).sections }));
      }}
      onDragOver={event => {
        if (!carriesFiles(event)) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = "copy";
        const next = spotAt(event.clientX, event.clientY);
        setSpot(before => (JSON.stringify(before) === JSON.stringify(next) ? before : next));
      }}
      onDragLeave={event => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setSpot(null);
      }}
      onDrop={event => {
        if (!carriesFiles(event)) return;
        event.preventDefault();
        const at = spotAt(event.clientX, event.clientY);
        setSpot(null);
        arrive([...event.dataTransfer.files], at);
      }}
    >
      {coverPicture ? (
        <div className={styles.cover} data-drop={spot?.cover || undefined}>
          <ViewTransition name={coverName} share="cms-cover" default="none">
            <img
              src={coverPicture}
              alt={cover?.alt || t("Titelbild des Beitrags")}
              style={{ objectPosition: coverArrival ? undefined : cover?.position }}
            />
          </ViewTransition>
          {coverArrival ? (
            <ArrivalState
              arrival={coverArrival}
              onRetry={() => void receive("cover", coverArrival.file)}
              onDismiss={() =>
                setArrivals(before => {
                  const after = new Map(before);
                  after.delete("cover");
                  return after;
                })
              }
            />
          ) : (
            <div className={styles.coverTools}>
              {cover && !cover.alt.trim() && (
                <button type="button" onClick={() => onOpen({ kind: "cover" })}>
                  {t("Beschreibung fehlt")}
                </button>
              )}
              <button type="button" onClick={() => setPicker("cover")}>
                <Replace size={16} strokeWidth={1.8} aria-hidden="true" />
                {t("Tauschen")}
              </button>
              <button type="button" onClick={() => onOpen({ kind: "cover" })}>
                <Crop size={16} strokeWidth={1.8} aria-hidden="true" />
                {t("Ausschnitt")}
              </button>
              <button
                type="button"
                aria-label={t("Titelbild entfernen")}
                title={t("Titelbild entfernen")}
                onClick={() => {
                  change(now => ({ ...now, cover: undefined }));
                  onRemoved(t("Das Titelbild wurde entfernt."), now => ({ ...now, cover }));
                }}
              >
                <Trash2 size={16} strokeWidth={1.8} aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className={styles.noCover} data-drop={spot?.cover || undefined}>
          <button type="button" onClick={() => setPicker("cover")}>
            <ImagePlus size={18} strokeWidth={1.7} aria-hidden="true" />
            {t("Titelbild hinzufügen")}
          </button>
        </div>
      )}
      <header className={styles.opening} data-opening="">
        <Region
          id={TITLE}
          value={post.title}
          version={version}
          label={t("Titel des Beitrags")}
          placeholder={t("Titel")}
          className={`${paper.heading} ${styles.title}`}
          invalid={missingTitle && !post.title.trim()}
        />
        {missingTitle && !post.title.trim() && (
          <p className={styles.titleMissing} role="alert">
            {t("Ein Titel fehlt noch. Ohne ihn geht der Beitrag nicht online.")}
          </p>
        )}
        <Region
          id={EXCERPT}
          value={post.excerpt}
          version={version}
          label={t("Einleitung")}
          placeholder={t("Worum geht es? Ein oder zwei Sätze, sie stehen auch in der Übersicht.")}
          className={styles.excerpt}
        />
        <button type="button" className={styles.byline} onClick={() => onOpen({ kind: "details", field: "author" })}>
          {post.author && <span>{post.author}</span>}
          <span>{post.date ? newDate(post.date, localeOf(language)) : t("Datum fehlt")}</span>
        </button>
      </header>
      <div className={styles.body}>{sections.map(block)}</div>
      {blank && (
        <div className={styles.starts}>
          <h2>{t("Oder mit einer Gliederung beginnen")}</h2>
          <PostOutlines onPick={next => change(now => ({ ...now, sections: next }), { key: TITLE, offset: 0 })} />
        </div>
      )}
      <button
        type="button"
        className={styles.rest}
        onClick={() => step(before => writeAfter(before, before.at(-1)?.id ?? null, tools))}
      >
        {sections.length > 0 && isProse(sections.at(-1)!) ? (
          <span className={styles.srOnly}>{t("Am Ende weiterschreiben")}</span>
        ) : (
          <span>{t("Weiterschreiben")}</span>
        )}
      </button>
      {words > 0 && (
        <p className={styles.length}>
          {words === 1
            ? t("Ein Wort")
            : t("{p1} Wörter, etwa {p2} Min. Lesezeit", {
                p1: new Intl.NumberFormat(localeOf(language)).format(words),
                p2: readingMinutes(words),
              })}
        </p>
      )}

      {mark && markPlace && !narrow && (
        <div
          className={styles.marked}
          role="toolbar"
          aria-label={t("Markierten Text umwandeln")}
          data-desk-tools=""
          style={{ top: mark.top, "--x": `${mark.left}px` } as CSSProperties}
          {...keepCaret}
        >
          {markPlace.field === "heading" ? (
            <button type="button" onClick={plain}>
              <Type size={16} strokeWidth={1.8} aria-hidden="true" />
              {t("Normaler Text")}
            </button>
          ) : (
            <>
              <button type="button" onClick={() => heading(true)}>
                <Heading2 size={17} strokeWidth={1.8} aria-hidden="true" />
                {t("Überschrift")}
              </button>
              <button type="button" onClick={() => heading(false)}>
                <Heading3 size={17} strokeWidth={1.8} aria-hidden="true" />
                {t("Zwischenüberschrift")}
              </button>
              <button type="button" onClick={quote}>
                <Quote size={15} strokeWidth={1.8} aria-hidden="true" />
                {t("Zitat")}
              </button>
            </>
          )}
        </div>
      )}
      {gap && !narrow && (
        <div className={styles.insert} data-insert="" data-desk-tools="" style={{ top: gap.top }} {...keepCaret}>
          <Menu
            label={t("Hier etwas einfügen")}
            className={styles.insertButton}
            trigger={<Plus size={18} strokeWidth={1.8} aria-hidden="true" />}
          >
            {insertItems}
          </Menu>
        </div>
      )}
      {spot && !spot.cover && <div className={styles.dropLine} style={{ top: spot.top }} aria-hidden="true" />}
      {narrow && focused && (
        <TouchTools
          insert={insertItems}
          heading={inside?.field === "heading"}
          text={inside?.field === "text"}
          more={insideAt >= 0 && blockItems(sections[insideAt], insideAt)}
          onHeading={() => heading(true)}
          onSmall={() => heading(false)}
          onPlain={plain}
          onPicture={() => setPicker("text")}
          onUndo={undo}
        />
      )}
      {picker && (
        <MediaPicker
          media={media}
          onUpload={onUpload}
          current={picker === "cover" ? cover?.src : undefined}
          onClose={() => setPicker(null)}
          onSelect={asset => {
            if (picker === "cover") change(now => ({ ...now, cover: pictureFrom(asset) }));
            else insert(pictureBlock([pictureFrom(asset)], tools));
            setPicker(null);
          }}
        />
      )}
    </article>
  );
}

/* ---------- Smaller parts ------------------------------------------------------------------------------------------- */

function ArrivalState({
  arrival,
  onRetry,
  onDismiss,
}: {
  arrival: Arrival;
  onRetry: () => void;
  onDismiss: () => void;
}) {
  const { t } = useAdminLanguage();
  return (
    <div className={styles.arrival} data-stage={arrival.stage} role="status">
      {arrival.stage === "busy" ? (
        <>
          <Ring size={20} />
          <span>{t("Bild kommt an …")}</span>
        </>
      ) : (
        <>
          <span>{arrival.error}</span>
          <button type="button" onClick={onRetry}>
            {t("Erneut versuchen")}
          </button>
          <button type="button" onClick={onDismiss}>
            {t("Entfernen")}
          </button>
        </>
      )}
    </div>
  );
}

/** A part that has its own settings: shown as it stands on the website. */
const OtherPart = memo(function OtherPart({
  section,
  content,
  post,
  narrow,
  onOpen,
}: {
  section: Section;
  content: WebsiteContent;
  post: string;
  narrow: boolean;
  onOpen: () => void;
}) {
  const { t } = useAdminLanguage();
  const page = useMemo<PageContent>(
    () => ({
      id: `post-part-${post}-${section.id}`,
      slug: "",
      title: section.name,
      locale: "de",
      seo: { title: "", description: "" },
      sections: [{ ...section, visible: true }],
    }),
    [post, section],
  );
  const only = useMemo(() => [section.id], [section.id]);
  return (
    <div className={styles.other}>
      <SiteMiniature
        content={content}
        page={page}
        sections={only}
        device={narrow ? "mobile" : "desktop"}
        aspect="auto"
        className={styles.otherPicture}
      />
      <button
        type="button"
        className={styles.otherOpen}
        data-block-focus=""
        aria-label={t("„{p1}“ bearbeiten", { p1: t(section.name) })}
        onClick={onOpen}
      >
        <span>{t("Bearbeiten")}</span>
      </button>
    </div>
  );
});

/** The tools of a phone: one row right above the keyboard. */
function TouchTools({
  insert,
  more,
  heading,
  text,
  onHeading,
  onSmall,
  onPlain,
  onPicture,
  onUndo,
}: {
  insert: ReactNode;
  /** What can be done with the part the caret is in. */
  more: ReactNode;
  heading: boolean;
  text: boolean;
  onHeading: () => void;
  onSmall: () => void;
  onPlain: () => void;
  onPicture: () => void;
  onUndo: () => void;
}) {
  const { t } = useAdminLanguage();
  const row = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const view = window.visualViewport;
    if (!view) return;
    const place = () => {
      const covered = Math.max(0, window.innerHeight - view.height - view.offsetTop);
      row.current?.style.setProperty("--keyboard", `${Math.round(covered)}px`);
    };
    place();
    view.addEventListener("resize", place);
    view.addEventListener("scroll", place);
    return () => {
      view.removeEventListener("resize", place);
      view.removeEventListener("scroll", place);
    };
  }, []);
  return (
    <div
      ref={row}
      className={styles.touch}
      role="toolbar"
      aria-label={t("Schreibwerkzeuge")}
      data-desk-tools=""
      {...keepCaret}
    >
      <div className={styles.touchRow}>
        {text && (
          <>
            <Menu
              label={t("Hier etwas einfügen")}
              side="top"
              className={styles.touchButton}
              trigger={<Plus size={21} strokeWidth={1.8} aria-hidden="true" />}
            >
              {insert}
            </Menu>
            <button type="button" className={styles.touchButton} aria-label={t("Überschrift")} onClick={onHeading}>
              <Heading2 size={21} strokeWidth={1.8} aria-hidden="true" />
            </button>
            <button
              type="button"
              className={styles.touchButton}
              aria-label={t("Zwischenüberschrift")}
              onClick={onSmall}
            >
              <Heading3 size={21} strokeWidth={1.8} aria-hidden="true" />
            </button>
            <button type="button" className={styles.touchButton} aria-label={t("Bild einfügen")} onClick={onPicture}>
              <ImagePlus size={21} strokeWidth={1.8} aria-hidden="true" />
            </button>
          </>
        )}
        {heading && (
          <button type="button" className={styles.touchText} onClick={onPlain}>
            <Type size={19} strokeWidth={1.8} aria-hidden="true" />
            {t("Normaler Text")}
          </button>
        )}
        <button type="button" className={styles.touchButton} aria-label={t("Rückgängig")} onClick={onUndo}>
          <Undo2 size={20} strokeWidth={1.8} aria-hidden="true" />
        </button>
        {more && (
          <Menu
            label={t("Diesen Teil ändern")}
            side="top"
            className={styles.touchButton}
            trigger={<Ellipsis size={21} strokeWidth={1.8} aria-hidden="true" />}
          >
            {more}
          </Menu>
        )}
      </div>
      <button
        type="button"
        className={`${styles.touchText} ${styles.touchDone}`}
        onClick={() => (document.activeElement as HTMLElement | null)?.blur()}
      >
        {t("Fertig")}
      </button>
    </div>
  );
}
