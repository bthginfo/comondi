"use client";

import {
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  ViewTransition,
  type CSSProperties,
  type ReactNode,
  type Ref,
} from "react";
import { flushSync } from "react-dom";
import { GripVertical, Monitor, MonitorSmartphone, Plus, Smartphone, Tablet } from "lucide-react";
import { CanvasFieldsContext, type CanvasFields } from "@/components/site/editing-fields";
import type { PageContent } from "@/lib/types";
import { announce, Menu, MenuItem, MenuLine } from "../admin-kit";
import { useAdminLanguage } from "../admin-language";
import { pageTransitionName, prefersReducedMotion } from "../cms-motion";
import { preparePreviewViewport, previewScreens, previewView, type PreviewScreen } from "../preview-viewport";
import { useSortable } from "../sortable";
import {
  sameTarget,
  sectionElement,
  sectionOf,
  targetAt,
  targetElement,
  targetName,
  type CanvasTarget,
} from "./canvas-model";
import styles from "./canvas.module.css";

/**
 * The page being edited, in the size of a computer, a tablet, a phone, or computer and phone side by side. It fills
 * its place and never moves or changes its size because something is selected: a frame is laid over the selected
 * thing, everything that can be done with it stands in the bar of the editor (context-bar.tsx).
 *
 * Every picture of the page is alive. What is written in one appears in the other while typing; scrolling keeps both
 * at the same section.
 */
export type CanvasMode = PreviewScreen | "both";

export type CanvasHandle = {
  /** The element of a target in the picture somebody works in, or in all of them. */
  element: (target: CanvasTarget) => HTMLElement | null;
  elements: (target: CanvasTarget) => HTMLElement[];
  fields: CanvasFields;
  /** The layer above the page in the picture somebody works in, for tools that stand on the page itself. */
  marks: () => HTMLElement | null;
  /** Scrolls to a section or one of its entries. */
  reveal: (sectionId: string, itemId?: string) => void;
  /** Puts the cursor into the first text of a section or entry. */
  write: (sectionId: string, itemId?: string) => void;
  /** Lets the keys act on the selected thing instead of a text. */
  focusFrame: () => void;
  toStart: () => void;
  /**
   * Call it before a section moves and the returned function afterwards: the section stays where the eye has it, what
   * stands around it changes places. One that is out of sight is scrolled to.
   */
  keepPlace: (sectionId: string) => () => void;
  zoom: (step: "in" | "out" | "fit") => void;
  /** After a change that moves nothing by itself (a panel). */
  refresh: () => void;
  /** Keeps the line that is being written above the bar and the keyboard of a phone. */
  keepLine: () => void;
  /** A sheet covers the lower part of a phone: the selected thing moves above it. */
  clear: (height: number) => void;
};

type CanvasProps = {
  ref?: Ref<CanvasHandle>;
  page: PageContent;
  /** The page as React element. The same element is shown in every picture. */
  children: ReactNode;
  mode: CanvasMode;
  /** Offered at the lower edge; a phone shows itself and needs no choice. */
  modes?: readonly CanvasMode[];
  onMode?: (mode: CanvasMode) => void;
  phone?: boolean;
  target?: CanvasTarget;
  onTarget: (target: CanvasTarget | undefined) => void;
  /** Double click or Enter: the picture is replaced, the symbol chosen. */
  onOpen: (target: CanvasTarget) => void;
  onInsert?: (index: number) => void;
  onMoveSection?: (id: string, index: number) => void;
  lockedIds: readonly string[];
  /** How much of the right edge the settings cover. */
  covered?: number;
  /** Something about the shown page: the example a template is shown with. */
  note?: ReactNode;
  /** What follows the pointer while a section is moved on the page. */
  ghostOf?: (id: string) => HTMLElement | null;
  /** The section somebody edits when the page shows another one in its place (the example in a template). */
  authoredId?: (shownId: string) => string;
  /** Entries and fields that were just added: their empty places stay visible until they are filled in. */
  opened?: readonly CanvasTarget[];
};

type View = {
  screen: PreviewScreen;
  scroller: HTMLElement | null;
  space: HTMLElement | null;
  page: HTMLElement | null;
  frame: HTMLElement | null;
  hover: HTMLElement | null;
  insert: HTMLElement | null;
  grip: HTMLElement | null;
};

const newView = (screen: PreviewScreen): View => ({
  screen,
  scroller: null,
  space: null,
  page: null,
  frame: null,
  hover: null,
  insert: null,
  grip: null,
});

const GAP = 32;
const NEAR = 24;
const gutterFor = (width: number) => (width < 900 ? 16 : 24);
const MODES: Record<CanvasMode, { label: string; icon: typeof Monitor }> = {
  desktop: { label: "Computer", icon: Monitor },
  tablet: { label: "Tablet", icon: Tablet },
  mobile: { label: "Handy", icon: Smartphone },
  both: { label: "Computer und Handy", icon: MonitorSmartphone },
};

/** How large each picture is shown when everything fits. */
function fitting(width: number, mode: CanvasMode, phone: boolean): { screen: PreviewScreen; scale: number }[] {
  if (phone) return [{ screen: "mobile", scale: width / previewScreens.mobile.width }];
  const room = width - 2 * gutterFor(width);
  if (mode !== "both") return [{ screen: mode, scale: Math.min(1, room / previewScreens[mode].width) }];
  const mobile = Math.min(1, Math.max(0.5, ((room - GAP) * 0.21) / previewScreens.mobile.width));
  const desktop = Math.min(1, (room - GAP - mobile * previewScreens.mobile.width) / previewScreens.desktop.width);
  return [
    { screen: "desktop", scale: desktop },
    { screen: "mobile", scale: mobile },
  ];
}

/** The box of an element; for one with display: contents (no box of its own) the box around its children. */
function boxOf(element: Element): DOMRect {
  const own = element.getBoundingClientRect();
  if (own.width || own.height) return own;
  const boxes = Array.from(element.children, boxOf).filter(box => box.width || box.height);
  if (!boxes.length) return own;
  const left = Math.min(...boxes.map(box => box.left)),
    top = Math.min(...boxes.map(box => box.top));
  return new DOMRect(
    left,
    top,
    Math.max(...boxes.map(box => box.right)) - left,
    Math.max(...boxes.map(box => box.bottom)) - top,
  );
}

let ruler: CanvasRenderingContext2D | null = null;

/** The empty strips a typeface keeps above and below its letters, as drawn on screen. Display faces have tall ones; with
    them the frame around a headline would cross the lines before and after it. */
function airAround(element: HTMLElement): [above: number, below: number] {
  ruler ??= document.createElement("canvas").getContext("2d");
  if (!ruler) return [0, 0];
  const style = getComputedStyle(element);
  ruler.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  const words = element.textContent ?? "";
  const size = ruler.measureText(style.textTransform === "uppercase" ? words.toLocaleUpperCase() : words);
  const scale = element.offsetHeight ? element.getBoundingClientRect().height / element.offsetHeight : 1;
  return [
    Math.max(0, size.fontBoundingBoxAscent - size.actualBoundingBoxAscent) * scale,
    Math.max(0, size.fontBoundingBoxDescent - size.actualBoundingBoxDescent) * scale,
  ];
}

/** The frame hugs the words of a text and the whole of a button. */
function boxFor(element: HTMLElement, target: CanvasTarget): DOMRect {
  if (target.kind !== "text") return boxOf(element);
  const link = target.role === "label" ? element.closest("[data-canvas-link]") : null;
  if (link) return link.getBoundingClientRect();
  const own = element.getBoundingClientRect();
  if (!element.textContent?.trim()) return own;
  const range = document.createRange();
  range.selectNodeContents(element);
  const words = range.getBoundingClientRect();
  if (!words.width) return own;
  const [above, below] = words.top < own.top || words.bottom > own.bottom ? airAround(element) : [0, 0];
  const top = Math.min(own.top, words.top + above);
  // The blank that ends a full line hangs over the edge of the field. Nobody sees it, so the frame leaves it out.
  const right = element.scrollWidth > element.clientWidth ? words.right : Math.min(words.right, own.right);
  return new DOMRect(words.left, top, right - words.left, Math.max(own.bottom, words.bottom - below) - top);
}

const frameGap = (target: CanvasTarget) =>
  target.kind === "text"
    ? target.role === "label"
      ? 4
      : 7
    : target.kind === "icon" || target.kind === "source" || target.kind === "item"
      ? 4
      : 0;

export function Canvas({
  ref,
  page,
  children,
  mode,
  modes,
  onMode,
  phone = false,
  target,
  onTarget,
  onOpen,
  onInsert,
  onMoveSection,
  lockedIds,
  covered = 0,
  note,
  ghostOf,
  authoredId,
  opened,
}: CanvasProps) {
  const { t } = useAdminLanguage();
  const stage = useRef<HTMLDivElement>(null);
  const [views] = useState(() => new Map<PreviewScreen, View>());
  const [fields] = useState<CanvasFields>(() => new WeakMap());
  // Before the first measurement the size is close to what it will be, so a page card can grow into its place.
  const [size, setSize] = useState(() => ({
    width: typeof window === "undefined" ? 1200 : window.innerWidth - (phone ? 0 : 232),
    height: typeof window === "undefined" ? 800 : window.innerHeight - 52,
  }));
  const [zoom, setZoom] = useState(1);
  const [shift, setShift] = useState(0);
  const fitted = useMemo(() => fitting(size.width, mode, phone), [size.width, mode, phone]);
  const gutter = phone ? 0 : gutterFor(size.width);
  const main = fitted[0].screen;
  const working = useRef<PreviewScreen>(main);
  const hover = useRef<{ screen: PreviewScreen; target: CanvasTarget } | undefined>(undefined);
  const pointer = useRef<{ screen: PreviewScreen; x: number; y: number } | undefined>(undefined);
  const gapIndex = useRef<number | undefined>(undefined);
  /** The place chosen with the arrow keys while the button for a new section has the focus. */
  const gapKeys = useRef<number | undefined>(undefined);
  const latest = useRef({ target, page, phone, onTarget, onInsert, onOpen, lockedIds, opened });
  useLayoutEffect(() => {
    latest.current = { target, page, phone, onTarget, onInsert, onOpen, lockedIds, opened };
  });
  useLayoutEffect(() => {
    preparePreviewViewport();
  }, []);

  const viewAt = useCallback(
    (screen?: PreviewScreen) => views.get(screen ?? working.current) ?? [...views.values()].find(view => view.page),
    [views],
  );

  /* ---------- Marks: frame, hover, place for a new section, grip ---------- */

  const refresh = useCallback(() => {
    const { target, page, phone, onInsert, lockedIds, opened } = latest.current;
    const active = document.activeElement;
    for (const view of views.values()) {
      const { space, page: document_, frame, hover: over, insert, grip } = view;
      if (!space || !document_) continue;
      const base = space.getBoundingClientRect();
      const typing = active instanceof HTMLElement && active.isContentEditable && document_.contains(active);
      const place = (mark: HTMLElement | null, wanted: CanvasTarget | undefined) => {
        if (!mark) return;
        const element = wanted && targetElement(document_, wanted);
        const box = element && boxFor(element, wanted);
        mark.hidden = !box || (!box.width && !box.height);
        if (mark.hidden || !box || !wanted) return;
        const gap = frameGap(wanted);
        const left = Math.max(-gap, box.left - base.left - gap),
          top = Math.max(-gap, box.top - base.top - gap);
        const right = Math.min(base.width + gap, box.right - base.left + gap),
          bottom = box.bottom - base.top + gap;
        mark.style.left = `${left}px`;
        mark.style.top = `${top}px`;
        mark.style.width = `${Math.max(0, right - left)}px`;
        mark.style.height = `${Math.max(0, bottom - top)}px`;
        mark.dataset.kind = wanted.kind;
        const round =
          wanted.kind === "image" || wanted.kind === "item" || (wanted.kind === "text" && wanted.role === "label");
        const shape = round
          ? element.closest<HTMLElement>(wanted.kind === "text" ? "[data-canvas-link]" : "*")!
          : undefined;
        const corner = shape ? parseFloat(getComputedStyle(shape).borderTopLeftRadius) || 0 : 0;
        const scale = base.width / (document_.offsetWidth || base.width);
        mark.style.borderRadius = shape && corner ? `${Math.min(corner * scale + gap, 40)}px` : "";
      };
      place(frame, target);
      const current = sectionOf(target);
      const marked = document_.querySelector<HTMLElement>("[data-canvas-current]");
      const chosen = current ? sectionElement(document_, current) : null;
      if (marked !== chosen) {
        marked?.removeAttribute("data-canvas-current");
        chosen?.setAttribute("data-canvas-current", "");
      }
      for (const fresh of opened ?? []) {
        const element = targetElement(document_, fresh);
        const holder = element?.closest("[data-canvas-link]") ?? element;
        if (holder && !holder.hasAttribute("data-canvas-open")) holder.setAttribute("data-canvas-open", "");
      }
      const pointed = hover.current?.screen === view.screen && !typing ? hover.current.target : undefined;
      place(over, pointed && !sameTarget(pointed, target) ? pointed : undefined);

      if (grip) {
        const id = sectionOf(pointed);
        const element = id && !lockedIds.includes(id) ? sectionElement(document_, id) : null;
        const box = element?.getBoundingClientRect();
        const port = view.scroller?.getBoundingClientRect();
        grip.hidden = !box || !port || page.sections.length < 2;
        if (box && port && id) {
          // It stays beside the visible part of a long section.
          const top = Math.min(Math.max(box.top, port.top + 12), box.bottom - 40);
          grip.style.top = `${top - base.top + 4}px`;
          grip.dataset.sortId = id;
        }
      }

      if (insert) {
        const boxes = page.sections.map(section => sectionElement(document_, section.id)?.getBoundingClientRect());
        let index: number | undefined;
        const after = page.sections.findIndex(section => section.id === sectionOf(target)) + 1;
        if (insert.contains(active)) index = gapKeys.current ?? gapIndex.current;
        else if (phone || active === frame) {
          // The next thing the Tab key reaches after a selected section.
          if (after > 0 && !typing && (phone || target?.kind === "section")) index = after;
        } else if (pointer.current?.screen === view.screen && !typing) {
          let near = NEAR;
          const y = pointer.current.y;
          boxes.forEach((box, at) => {
            if (!box) return;
            for (const [edge, place] of [
              [box.top, at],
              [box.bottom, at + 1],
            ] as const) {
              if (Math.abs(edge - y) >= near) continue;
              near = Math.abs(edge - y);
              index = place;
            }
          });
        }
        // Nothing goes above the head of a post that the template fills itself.
        if (index === 0 && lockedIds.includes(page.sections[0]?.id)) index = undefined;
        const edge = index === undefined ? undefined : (boxes[index]?.top ?? boxes[index - 1]?.bottom);
        insert.hidden = !onInsert || edge === undefined;
        if (edge !== undefined) insert.style.top = `${edge - base.top}px`;
        if (phone || working.current === view.screen) gapIndex.current = index;
      }
    }
  }, [views]);

  const request = useRef(0);
  const schedule = useCallback(() => {
    if (request.current) return;
    request.current = requestAnimationFrame(() => {
      request.current = 0;
      refresh();
    });
  }, [refresh]);
  useEffect(() => () => cancelAnimationFrame(request.current), []);

  /** The room a scaled page takes; the page itself keeps the width of its device. */
  const lay = useCallback(() => {
    for (const { screen, scale } of fitted) {
      const view = views.get(screen);
      if (!view?.space || !view.page) continue;
      view.space.style.width = `${previewScreens[screen].width * scale * zoom}px`;
      view.space.style.height = `${view.page.offsetHeight * scale * zoom}px`;
    }
  }, [views, fitted, zoom]);
  useLayoutEffect(() => {
    lay();
    refresh();
  });

  useLayoutEffect(() => {
    const element = stage.current;
    if (!element) return;
    const measure = () => {
      const { clientWidth: width, clientHeight: height } = element;
      if (width) setSize(before => (before.width === width && before.height === height ? before : { width, height }));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const shown = fitted.map(entry => entry.screen).join(" ");
  useEffect(() => {
    const observer = new ResizeObserver(() => {
      lay();
      schedule();
    });
    for (const view of views.values()) if (view.page) observer.observe(view.page);
    return () => observer.disconnect();
  }, [views, shown, lay, schedule]);
  // Pictures and fonts arrive late, sections of the website may fade or slide in: the frame follows for a moment.
  useEffect(() => {
    if (!target) return;
    const timers = [120, 320, 700, 1200].map(delay => window.setTimeout(schedule, delay));
    const elements = [...views.values()].flatMap(view => (view.page && targetElement(view.page, target)) || []);
    const observer = new ResizeObserver(schedule);
    for (const element of elements) observer.observe(element);
    return () => {
      timers.forEach(timer => window.clearTimeout(timer));
      observer.disconnect();
    };
  }, [target, page, views, schedule]);

  /* ---------- Scrolling: both pictures stay at the same section ---------- */

  const follow = useCallback(
    (screen: PreviewScreen) => {
      schedule();
      const from = views.get(screen);
      if (working.current !== screen || views.size < 2 || !from?.scroller) return;
      const steps = (view: View) => {
        const { scroller, page: document_ } = view;
        if (!scroller || !document_) return null;
        const zero = scroller.getBoundingClientRect().top - scroller.scrollTop;
        const list = [0];
        for (const section of latest.current.page.sections) {
          const box = sectionElement(document_, section.id)?.getBoundingClientRect();
          if (!box) return null;
          list.push(box.top - zero, box.bottom - zero);
        }
        list.push(scroller.scrollHeight);
        return list;
      };
      const a = steps(from);
      const room = from.scroller.scrollHeight - from.scroller.clientHeight;
      if (!a || room <= 0) return;
      // The line of reading moves from the upper edge to the lower one, so start and end of both pictures meet.
      const at = from.scroller.scrollTop * (from.scroller.scrollHeight / room);
      let step = 0;
      while (step < a.length - 2 && a[step + 1] <= at) step++;
      const part = a[step + 1] > a[step] ? (at - a[step]) / (a[step + 1] - a[step]) : 0;
      for (const view of views.values()) {
        if (view === from || !view.scroller || !view.page) continue;
        const b = steps(view);
        if (!b || b.length !== a.length) continue;
        const goal = b[step] + part * (b[step + 1] - b[step]);
        const { scrollHeight, clientHeight } = view.scroller;
        view.scroller.scrollTop = (goal * (scrollHeight - clientHeight)) / scrollHeight;
      }
    },
    [views, schedule],
  );

  /* ---------- Zoom: ⌘/Ctrl + wheel, two fingers on a trackpad, the button below ---------- */

  const zoomBy = useCallback(
    (factor: number, at?: { x: number; y: number }, screen?: PreviewScreen) => {
      const view = viewAt(screen);
      const port = view?.scroller?.getBoundingClientRect();
      if (!view?.scroller || !view.space || !port) return;
      const point = at ?? { x: port.left + port.width / 2, y: port.top + port.height / 3 };
      const before = view.space.getBoundingClientRect();
      const x = (point.x - before.left) / before.width,
        y = (point.y - before.top) / before.height;
      flushSync(() =>
        setZoom(value => {
          const next = factor === 0 ? 1 : Math.min(4, Math.max(0.4, value * factor));
          // Close to the fitting size it snaps in.
          return Math.abs(next - 1) < 0.02 ? 1 : next;
        }),
      );
      const after = view.space.getBoundingClientRect();
      view.scroller.scrollLeft += after.left + x * after.width - point.x;
      view.scroller.scrollTop += after.top + y * after.height - point.y;
      schedule();
    },
    [viewAt, schedule],
  );
  useEffect(() => {
    const element = stage.current;
    if (!element || phone) return;
    const screenOf = (event: Event) =>
      (event.target as Element).closest<HTMLElement>("[data-screen]")?.dataset.screen as PreviewScreen | undefined;
    const wheel = (event: WheelEvent) => {
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      const amount = event.deltaY * (event.deltaMode === 1 ? 16 : 1);
      zoomBy(
        Math.exp(-Math.max(-60, Math.min(60, amount)) * 0.01),
        { x: event.clientX, y: event.clientY },
        screenOf(event),
      );
    };
    // Safari reports two fingers on a trackpad as gestures of its own.
    let last = 1;
    type Gesture = Event & { scale: number; clientX: number; clientY: number };
    const begin = (event: Event) => {
      event.preventDefault();
      last = 1;
    };
    const pinch = (event: Event) => {
      event.preventDefault();
      const { scale, clientX: x, clientY: y } = event as Gesture;
      zoomBy(scale / last, { x, y }, screenOf(event));
      last = scale;
    };
    element.addEventListener("wheel", wheel, { passive: false });
    element.addEventListener("gesturestart", begin);
    element.addEventListener("gesturechange", pinch);
    return () => {
      element.removeEventListener("wheel", wheel);
      element.removeEventListener("gesturestart", begin);
      element.removeEventListener("gesturechange", pinch);
    };
  }, [phone, zoomBy]);
  useEffect(() => setZoom(1), [mode]);

  /* ---------- Settings beside the page: it steps aside only if they would cover what they are about ---------- */

  useLayoutEffect(() => {
    if (!covered) {
      setShift(0);
      return;
    }
    const { target } = latest.current;
    const view = viewAt();
    const element = target && view?.page && targetElement(view.page, target);
    const port = stage.current?.getBoundingClientRect();
    if (!element || !port || !target) return;
    const box = boxFor(element, target);
    const over = Math.min(box.right, port.right) + 24 - (port.right - covered);
    // A wide section cannot step aside completely; its beginning stays in view.
    setShift(Math.max(0, Math.min(over, Math.max(0, box.left - port.left - 16))));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when the settings open or close, never while selecting
  }, [covered > 0, viewAt]);

  /* ---------- What the editor can ask for ---------- */

  const scrollTo = useCallback((view: View, box: DOMRect, middle = false) => {
    const { scroller } = view;
    if (!scroller) return;
    const port = scroller.getBoundingClientRect();
    const free = middle && box.height < port.height * 0.6 ? (port.height - box.height) / 2.4 : 56;
    scroller.scrollTo({
      top: Math.max(0, scroller.scrollTop + box.top - port.top - free),
      behavior: prefersReducedMotion() ? "auto" : "smooth",
    });
  }, []);
  useImperativeHandle(ref, () => {
    const all = () => [...views.values()].filter(view => view.page);
    return {
      fields,
      marks: () => viewAt()?.frame?.parentElement ?? null,
      element: wanted => {
        const view = viewAt();
        return view?.page ? targetElement(view.page, wanted) : null;
      },
      elements: wanted => all().flatMap(view => targetElement(view.page!, wanted) ?? []),
      reveal: (sectionId, itemId) => {
        for (const view of all()) {
          const element = itemId
            ? targetElement(view.page!, { kind: "item", sectionId, itemId, index: 0 })
            : sectionElement(view.page!, sectionId);
          if (element) scrollTo(view, boxOf(element), Boolean(itemId));
        }
      },
      write: (sectionId, itemId) => {
        const view = viewAt();
        const scope =
          view?.page &&
          (itemId
            ? targetElement(view.page, { kind: "item", sectionId, itemId, index: 0 })
            : sectionElement(view.page, sectionId));
        if (!scope) return;
        // An entry behind a tab opens first.
        if (scope instanceof HTMLButtonElement) scope.click();
        requestAnimationFrame(() => {
          const holder = scope instanceof HTMLButtonElement ? sectionElement(view!.page!, sectionId) : scope;
          const text = [...(holder?.querySelectorAll<HTMLElement>('[contenteditable="true"]') ?? [])].find(
            field =>
              (field.offsetWidth || field.offsetHeight) &&
              (!itemId || field.closest<HTMLElement>("[data-item-id]")?.dataset.itemId === itemId),
          );
          if (!text) return;
          scrollTo(view!, text.getBoundingClientRect(), true);
          text.focus({ preventScroll: true });
          const selection = document.getSelection();
          selection?.selectAllChildren(text);
        });
      },
      focusFrame: () => {
        refresh();
        viewAt()?.frame?.focus({ preventScroll: true });
      },
      toStart: () => all().forEach(view => view.scroller?.scrollTo({ top: 0 })),
      keepPlace: sectionId => {
        const view = viewAt();
        const place = () => (view?.page ? sectionElement(view.page, sectionId)?.getBoundingClientRect() : undefined);
        const before = place();
        const port = view?.scroller?.getBoundingClientRect();
        const inSight = before && port && before.bottom > port.top + 40 && before.top < port.bottom - 40;
        return () => {
          const after = place();
          if (!view?.scroller || !before || !after) return;
          if (inSight) view.scroller.scrollTop += after.top - before.top;
          else scrollTo(view, after);
          schedule();
        };
      },
      zoom: step => zoomBy(step === "fit" ? 0 : step === "in" ? 1.2 : 1 / 1.2),
      refresh: schedule,
      keepLine: () => {
        const scroller = viewAt()?.scroller;
        const field = document.activeElement;
        if (!scroller || !(field instanceof HTMLElement) || !field.isContentEditable || !scroller.contains(field))
          return;
        const selection = document.getSelection();
        const line = selection?.rangeCount ? selection.getRangeAt(0).getBoundingClientRect() : undefined;
        const box = line?.height ? line : field.getBoundingClientRect();
        const port = scroller.getBoundingClientRect();
        const lower = port.bottom - parseFloat(getComputedStyle(scroller).paddingBottom) - 24;
        const by = box.bottom > lower ? box.bottom - lower : box.top < port.top + 12 ? box.top - port.top - 12 : 0;
        if (by) scroller.scrollTop += by;
      },
      clear: height => {
        const view = viewAt();
        const { target } = latest.current;
        if (!view?.scroller) return;
        view.scroller.style.setProperty("--sheet", `${height}px`);
        const element = height && target && view.page ? targetElement(view.page, target) : null;
        if (!element || !target) return;
        const box = boxFor(element, target);
        const port = view.scroller.getBoundingClientRect();
        const lower = port.bottom - height - 20;
        // A section taller than the free part shows its beginning.
        const by =
          box.top < port.top + 12
            ? box.top - port.top - 12
            : box.bottom > lower
              ? Math.min(box.bottom - lower, box.top - port.top - 12)
              : 0;
        if (by) view.scroller.scrollBy({ top: by, behavior: prefersReducedMotion() ? "auto" : "smooth" });
      },
    };
  }, [views, fields, viewAt, scrollTo, refresh, schedule, zoomBy]);

  /* ---------- Pointer, keys and typing ---------- */

  /**
   * Some designs draw a text twice, for example a light copy where a heading runs over a photo. While somebody writes,
   * the copies follow every letter, so new words have the colour of their line at once.
   */
  const copies = useRef<Text[]>([]);
  const words = (value: string | null | undefined) => (value ?? "").replace(/\s+/gu, " ").trim();
  const findCopies = (field: HTMLElement) => {
    const id = field.closest<HTMLElement>("[data-section-id]")?.dataset.sectionId;
    const text = words(field.textContent);
    copies.current =
      !id || !text
        ? []
        : [...views.values()].flatMap(view =>
            [
              ...(view.page ? (sectionElement(view.page, id)?.querySelectorAll('[aria-hidden="true"]') ?? []) : []),
            ].flatMap(copy => {
              const only = copy.childNodes.length === 1 ? copy.firstChild : null;
              return only instanceof Text && words(only.data) === text ? [only] : [];
            }),
          );
  };

  const choose = (next: CanvasTarget | undefined) => {
    if (!sameTarget(next, latest.current.target)) onTarget(next);
  };
  const point = (view: View, element: Element, position?: { x: number; y: number }): CanvasTarget | undefined => {
    if (!view.page?.contains(element)) return undefined;
    const shown = element.closest<HTMLElement>("[data-section-id]")?.dataset.sectionId;
    const authored = shown && authoredId ? authoredId(shown) : shown;
    if (authored && authored !== shown) return { kind: "section", sectionId: authored };
    return targetAt(view.page, element, latest.current.page.sections, position);
  };

  return (
    <div
      ref={stage}
      className={styles.stage}
      data-phone={phone || undefined}
      data-mode={phone ? undefined : mode}
      onPointerDown={event => {
        // Beside the page: nothing is selected.
        if (!(event.target as Element).closest("[data-canvas-page], [data-canvas-tools]")) choose(undefined);
      }}
    >
      <CanvasFieldsContext.Provider value={fields}>
        <div className={styles.views} style={{ "--gutter": `${gutter}px`, "--shift": `${-shift}px` } as CSSProperties}>
          {fitted.map(({ screen, scale }) => {
            const view = views.get(screen) ?? newView(screen);
            return (
              <CanvasView
                key={screen}
                view={view}
                views={views}
                scale={scale * zoom}
                caption={mode === "both" && !phone ? t(MODES[screen].label) : undefined}
                transitionName={screen === main ? pageTransitionName(page.id) : undefined}
                frameLabel={
                  target
                    ? t("{p1} ausgewählt", {
                        p1: targetName(
                          target,
                          page.sections.find(section => section.id === sectionOf(target)),
                          t,
                        ),
                      })
                    : undefined
                }
                insertLabel={onInsert ? t("Abschnitt einfügen") : undefined}
                onInsert={() => {
                  const index = gapKeys.current ?? gapIndex.current;
                  if (index !== undefined) latest.current.onInsert?.(index);
                }}
                onInsertFocus={focused => {
                  gapKeys.current = focused ? gapIndex.current : undefined;
                  schedule();
                }}
                onInsertStep={step => {
                  const last = latest.current.page.sections.length;
                  const next = Math.min(last, Math.max(0, (gapKeys.current ?? 0) + step));
                  gapKeys.current = next;
                  refresh();
                  const port = view.scroller?.getBoundingClientRect();
                  const line = view.insert?.getBoundingClientRect();
                  if (port && line) scrollTo(view, new DOMRect(line.left, line.top - port.height * 0.4, 1, 1));
                  announce(t("Stelle {p1} von {p2}", { p1: next + 1, p2: last + 1 }));
                }}
                sections={page.sections}
                locked={lockedIds}
                onMoveSection={phone ? undefined : onMoveSection}
                ghostOf={ghostOf}
                onScroll={() => follow(screen)}
                onWork={() => (working.current = screen)}
                onPointerMove={event => {
                  if (event.pointerType !== "mouse") return;
                  const element = event.target as Element;
                  if (element.closest("[data-canvas-tools]")) return;
                  pointer.current = { screen, x: event.clientX, y: event.clientY };
                  const next = point(view, element, { x: event.clientX, y: event.clientY });
                  hover.current = next && { screen, target: next };
                  schedule();
                }}
                onPointerLeave={() => {
                  pointer.current = undefined;
                  hover.current = undefined;
                  schedule();
                }}
                onClick={event => {
                  const element = event.target as Element;
                  // Links lead nowhere here: a press on them selects their words.
                  if (element.closest("a[href]")) event.preventDefault();
                  const next = point(view, element, { x: event.clientX, y: event.clientY });
                  if (!next) return;
                  choose(next);
                  // An empty place for a picture has only one use.
                  if (next.kind === "image" && element.closest("[data-canvas-image]")?.querySelector(".ws-image-empty"))
                    onOpen(next);
                }}
                onDoubleClick={event => {
                  const next = point(view, event.target as Element, { x: event.clientX, y: event.clientY });
                  if (next?.kind === "image" || next?.kind === "icon") onOpen(next);
                }}
                onFocus={event => {
                  const element = event.target as HTMLElement;
                  if (!element.matches('[contenteditable="true"], [data-canvas-image], [data-icon-item-id]')) return;
                  const next = point(view, element);
                  if (next) choose(next);
                  hover.current = undefined;
                  if (element.isContentEditable) findCopies(element);
                  schedule();
                }}
                onBlur={schedule}
                onKeyDown={event => {
                  if (
                    event.key !== "Enter" ||
                    !(event.target as Element).matches("[data-canvas-image], [data-icon-item-id]")
                  )
                    return;
                  event.preventDefault();
                  const next = point(view, event.target as Element);
                  if (next) onOpen(next);
                }}
                onInput={event => {
                  // The other picture shows every letter at once; the content itself changes when the field is left.
                  const field = event.target as HTMLElement;
                  const { target } = latest.current;
                  schedule();
                  if (field.isContentEditable)
                    for (const copy of copies.current) copy.data = field.innerText.replace(/\n$/, "");
                  if (views.size < 2 || target?.kind !== "text" || !field.isContentEditable) return;
                  for (const other of views.values()) {
                    if (other === view || !other.page) continue;
                    const twin = targetElement(other.page, target);
                    if (twin && twin !== field) twin.textContent = field.innerText.replace(/\n$/, "");
                  }
                }}
              >
                {children}
              </CanvasView>
            );
          })}
        </div>
      </CanvasFieldsContext.Provider>
      {note && (
        <div className={styles.note} data-canvas-tools="">
          {note}
        </div>
      )}
      {modes && !phone && (
        <div className={styles.dock} data-canvas-tools="">
          <div
            role="radiogroup"
            aria-label={t("Ansicht")}
            data-help="editor-devices"
            onKeyDown={event => {
              const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
              if (!step) return;
              event.preventDefault();
              const next = modes[(modes.indexOf(mode) + step + modes.length) % modes.length];
              onMode?.(next);
              event.currentTarget.querySelector<HTMLElement>(`[data-device="${next}"]`)?.focus();
            }}
          >
            {modes.map((value, index) => {
              const { icon: Icon, label } = MODES[value];
              const stop = modes.includes(mode) ? mode === value : index === 0;
              return (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  data-device={value}
                  aria-checked={mode === value}
                  tabIndex={stop ? 0 : -1}
                  aria-label={t(label)}
                  title={t(label)}
                  onClick={() => onMode?.(value)}
                >
                  <Icon size={17} strokeWidth={1.7} aria-hidden="true" />
                </button>
              );
            })}
          </div>
          <Menu
            label={t("Größe der Ansicht")}
            className={styles.zoom}
            side="top"
            align="end"
            help="preview-fit"
            trigger={<span>{Math.round(fitted[0].scale * zoom * 100)} %</span>}
          >
            <MenuItem icon={Tablet} checked={mode === "tablet"} onSelect={() => onMode?.("tablet")}>
              {t("Tablet")}
            </MenuItem>
            <MenuLine />
            <MenuItem checked={zoom === 1} end={<kbd>0</kbd>} onSelect={() => zoomBy(0)}>
              {t("Einpassen")}
            </MenuItem>
            <MenuItem onSelect={() => zoomBy(1 / (fitted[0].scale * zoom))}>{t("Originalgröße")}</MenuItem>
            <MenuItem end={<kbd>+</kbd>} keepOpen onSelect={() => zoomBy(1.2)}>
              {t("Größer")}
            </MenuItem>
            <MenuItem end={<kbd>−</kbd>} keepOpen onSelect={() => zoomBy(1 / 1.2)}>
              {t("Kleiner")}
            </MenuItem>
          </Menu>
        </div>
      )}
    </div>
  );
}

type ViewEvents = {
  onScroll: () => void;
  onWork: () => void;
  onPointerMove: (event: React.PointerEvent) => void;
  onPointerLeave: () => void;
  onClick: (event: React.MouseEvent) => void;
  onDoubleClick: (event: React.MouseEvent) => void;
  onFocus: (event: React.FocusEvent) => void;
  onBlur: () => void;
  onKeyDown: (event: React.KeyboardEvent) => void;
  onInput: (event: React.FormEvent) => void;
};

function CanvasView({
  view,
  views,
  scale,
  caption,
  transitionName,
  frameLabel,
  insertLabel,
  onInsert,
  onInsertFocus,
  onInsertStep,
  sections,
  locked,
  onMoveSection,
  ghostOf,
  children,
  onScroll,
  onWork,
  onPointerMove,
  onPointerLeave,
  onClick,
  onDoubleClick,
  onFocus,
  onBlur,
  onKeyDown,
  onInput,
}: ViewEvents & {
  view: View;
  views: Map<PreviewScreen, View>;
  scale: number;
  caption?: string;
  transitionName?: string;
  frameLabel?: string;
  insertLabel?: string;
  onInsert: () => void;
  onInsertFocus: (focused: boolean) => void;
  onInsertStep: (step: -1 | 1) => void;
  sections: PageContent["sections"];
  locked: readonly string[];
  onMoveSection?: (id: string, index: number) => void;
  ghostOf?: (id: string) => HTMLElement | null;
  children: ReactNode;
}) {
  const { t } = useAdminLanguage();
  const { screen } = view;
  const scroller = useRef<HTMLDivElement>(null);
  const parts = useMemo(() => {
    const keep = (name: Exclude<keyof View, "screen">) => (element: HTMLElement | null) => {
      view[name] = element;
    };
    return {
      space: keep("space"),
      page: keep("page"),
      frame: keep("frame"),
      hover: keep("hover"),
      insert: keep("insert"),
      grip: keep("grip"),
      focusFrame: () => view.frame?.focus({ preventScroll: true }),
    };
  }, [view]);
  useLayoutEffect(() => {
    view.scroller = scroller.current;
    views.set(screen, view);
    return () => {
      if (views.get(screen) === view) views.delete(screen);
    };
  }, [view, views, screen]);
  useSortable(scroller, {
    ids: sections.map(section => section.id),
    name: id => sections.find(section => section.id === id)?.name ?? "",
    onMove: (id, index) => onMoveSection?.(id, index),
    gripOnly: true,
    elementOf: id => (view.page ? sectionElement(view.page, id) : null),
    ghostOf,
    disabled: !onMoveSection || sections.every(section => locked.includes(section.id)),
    t,
  });
  const { width } = previewScreens[screen];
  const device = previewView(screen);
  const sheet = (
    <div className={styles.sheet} data-screen={screen}>
      <div
        {...device}
        ref={parts.page}
        className={styles.page}
        data-canvas-page=""
        style={
          { ...device.style, width, transform: `scale(${scale})`, "--preview-pixel": `${1 / scale}px` } as CSSProperties
        }
        onClickCapture={onClick}
        onDoubleClickCapture={onDoubleClick}
        onFocusCapture={onFocus}
        onBlurCapture={onBlur}
        onKeyDown={onKeyDown}
        onInputCapture={onInput}
        onSubmitCapture={event => {
          event.preventDefault();
          event.stopPropagation();
        }}
      >
        {children}
      </div>
    </div>
  );
  return (
    <div className={styles.view} data-screen={screen} onPointerDownCapture={onWork} onFocusCapture={onWork}>
      <div
        ref={scroller}
        className={styles.scroller}
        tabIndex={-1}
        onScroll={onScroll}
        onWheelCapture={onWork}
        onTouchStartCapture={onWork}
        onPointerMove={onPointerMove}
        onPointerLeave={onPointerLeave}
      >
        {caption && <span className={styles.caption}>{caption}</span>}
        <div ref={parts.space} className={styles.space} style={{ width: width * scale }}>
          {transitionName ? (
            <ViewTransition name={transitionName} share="cms-page" default="none">
              {sheet}
            </ViewTransition>
          ) : (
            sheet
          )}
          <div className={styles.marks}>
            <div ref={parts.hover} className={styles.hover} hidden />
            <div ref={parts.frame} className={styles.frame} role="group" aria-label={frameLabel} tabIndex={-1} hidden />
            {onMoveSection && (
              <button
                ref={parts.grip}
                type="button"
                className={styles.grip}
                data-canvas-tools=""
                data-sort-grip=""
                tabIndex={-1}
                title={t("Abschnitt ziehen")}
                aria-label={t("Abschnitt ziehen")}
                hidden
              >
                <GripVertical size={16} aria-hidden="true" />
              </button>
            )}
            {insertLabel && (
              <div ref={parts.insert} className={styles.insert} data-canvas-tools="" hidden>
                <button
                  type="button"
                  data-help="add-section"
                  title={t("Pfeiltasten wählen eine andere Stelle")}
                  onClick={onInsert}
                  onFocus={() => onInsertFocus(true)}
                  onBlur={() => onInsertFocus(false)}
                  onKeyDown={event => {
                    const step = event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : 0;
                    if (step) onInsertStep(step);
                    else if (event.key === "Escape") parts.focusFrame();
                    else return;
                    event.preventDefault();
                    event.stopPropagation();
                  }}
                >
                  <Plus size={16} strokeWidth={2.2} aria-hidden="true" />
                  <span>{insertLabel}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
