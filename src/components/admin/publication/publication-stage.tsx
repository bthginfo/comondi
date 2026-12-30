"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { MoveHorizontal } from "lucide-react";
import type { ContentChange } from "@/lib/content-changes";
import { useAdminLanguage } from "../admin-language";
import { EASE, prefersReducedMotion } from "../cms-motion";
import { SiteMiniature } from "../site-miniature";
import type { ReviewEntry, ReviewView } from "./publication-model";
import styles from "./publication-stage.module.css";

/**
 * The page as it goes online. What is new is tinted; the version visitors see until then lies exactly behind it, so
 * one press shows the difference without anything else moving. New colours and photos get a slider instead.
 */
export type StageDevice = "desktop" | "mobile";
export type StageMoment = "review" | "running" | "closing" | "done";
export type StageSide = "after" | "before";
type Mark = { key: string; area: boolean; left: number; top: number; width: number; height: number };

/* ---------- Where a change is on the page -------------------------------------------------------------------------- */

const squash = (text: string) => text.replace(/[\s\u00ad\u200b]+/gu, "").toLocaleLowerCase("de-DE");
/** Whether an element is to be seen on the page; the menu of a phone, for one, is there but closed. */
function drawn(element: Element) {
  const box = element.getBoundingClientRect();
  if (box.width < 2 || box.height < 2 || getComputedStyle(element).visibility !== "visible") return false;
  for (let part: Element | null = element; part && !part.hasAttribute("data-cms-view"); part = part.parentElement)
    if (getComputedStyle(part).opacity === "0") return false;
  return true;
}
const visibleText = (element: Element): string =>
  [...element.childNodes]
    .map(node => (node instanceof Text ? node.data : node instanceof Element && drawn(node) ? visibleText(node) : ""))
    .join("");
/** The smallest visible element with this text. */
function withText(scope: Element, text: string | undefined): Element | null {
  const wanted = squash((text ?? "").replace(/…$/u, "")).slice(0, 60);
  if (!wanted) return null;
  const look = (element: Element): Element | null => {
    if (!squash(element.textContent ?? "").includes(wanted) || !drawn(element)) return null;
    for (const child of element.children) {
      const found = look(child);
      if (found) return found;
    }
    return squash(visibleText(element)).includes(wanted) ? element : null;
  };
  const found = look(scope);
  return found === scope ? null : found;
}

function placeOf(sheet: HTMLElement, change: ContentChange, side: StageSide) {
  const text = side === "after" ? change.after : change.before;
  const id = side === "before" ? (change.sectionId ?? change.removedId) : change.sectionId;
  if (id) {
    const section = sheet.querySelector(`[data-section-id="${CSS.escape(id)}"]`);
    if (!section) return null;
    const entry = change.itemId ? section.querySelector(`[data-item-id="${CSS.escape(change.itemId)}"]`) : null;
    const scope = entry && drawn(entry) ? entry : section;
    const exact =
      change.kind === "text" || change.kind === "link"
        ? withText(scope, text)
        : change.kind === "image"
          ? ([...scope.querySelectorAll("img")].find(drawn) ?? null)
          : null;
    return { element: exact ?? scope, area: !exact && scope === section };
  }
  if (!change.part) return null;
  const exact = withText(sheet, text);
  const part = [...sheet.querySelectorAll(change.part)].find(
    element => !element.closest("[data-section-id]") && drawn(element),
  );
  return exact ? { element: exact, area: false } : part ? { element: part, area: true } : null;
}

/* ---------- One device --------------------------------------------------------------------------------------------- */

function Port({
  device,
  view,
  entries,
  current,
  side,
  slider,
  phone,
  onAlike,
}: {
  device: StageDevice;
  view: ReviewView;
  entries: readonly ReviewEntry[];
  current?: ReviewEntry;
  side: StageSide;
  /** Where the slider between both versions stands, in percent. */
  slider?: number;
  /** The lower part of the picture lies below a sheet. */
  phone: boolean;
  /** Whether both versions stand exactly on top of each other. */
  onAlike: (alike: boolean) => void;
}) {
  const { t } = useAdminLanguage();
  const port = useRef<HTMLDivElement>(null);
  const pages = useRef<HTMLDivElement>(null);
  const sheets = useRef<Record<StageSide, HTMLDivElement | null>>({ after: null, before: null });
  const [shown, setShown] = useState<Record<StageSide, boolean>>({ after: false, before: false });
  const [marks, setMarks] = useState<Mark[]>([]);
  const [comparing, setComparing] = useState(false);
  const wipe = slider !== undefined;

  // The version that is online is drawn as soon as the new one stands.
  useEffect(() => {
    if (view.after && !shown.after) return;
    const timer = window.setTimeout(() => setComparing(true), 300);
    return () => window.clearTimeout(timer);
  }, [shown.after, view.after]);

  const measure = useCallback(
    (which: StageSide): Mark[] => {
      const sheet = sheets.current[which],
        origin = pages.current;
      if (!sheet || !origin) return [];
      const outer = origin.getBoundingClientRect();
      const scale = outer.width / (origin.offsetWidth || 1) || 1;
      const seen = new Set<Element>();
      return entries.flatMap(({ key, change }) => {
        const place = change && placeOf(sheet, change, which);
        if (!place || seen.has(place.element)) return [];
        seen.add(place.element);
        const box = place.element.getBoundingClientRect();
        if (box.height < 2) return [];
        const pad = place.area ? 0 : device === "mobile" && !phone ? 4 : 7;
        const left = Math.max(2, (box.left - outer.left) / scale - pad),
          right = Math.min(origin.offsetWidth - 2, (box.right - outer.left) / scale + pad);
        return [
          {
            key,
            area: place.area,
            left,
            top: Math.max(place.area ? 0 : 2, (box.top - outer.top) / scale - pad),
            width: right - left,
            height: box.height / scale + 2 * pad,
          },
        ];
      });
    },
    [entries, device, phone],
  );
  const alike = useRef(onAlike);
  alike.current = onAlike;
  const refresh = useCallback(() => {
    setMarks(measure(side));
    const { after, before } = sheets.current;
    if (after && before && shown.after && shown.before)
      alike.current(Math.abs(after.offsetHeight - before.offsetHeight) <= 2);
  }, [measure, side, shown]);

  // The same place stays under the eyes when the other version appears.
  const last = useRef(side);
  useLayoutEffect(() => {
    const frame = port.current;
    const from = last.current;
    last.current = side;
    if (!frame || from === side) return;
    const upper = frame.getBoundingClientRect().top + 60;
    const topOf = (which: StageSide, wanted?: string) => {
      const sheet = sheets.current[which];
      const found = wanted
        ? sheet?.querySelector(`[data-section-id="${CSS.escape(wanted)}"]`)
        : [...(sheet?.querySelectorAll("[data-section-id]") ?? [])].find(
            section => section.getBoundingClientRect().bottom > upper,
          );
      return found && { id: found.getAttribute("data-section-id")!, top: found.getBoundingClientRect().top };
    };
    const old = topOf(from, current?.change?.sectionId) ?? topOf(from);
    const now = old && topOf(side, old.id);
    if (old && now && Math.abs(now.top - old.top) > 0.5) frame.scrollTop += now.top - old.top;
  }, [side, current]);

  useLayoutEffect(refresh, [refresh]);
  useEffect(() => {
    const sizes = new ResizeObserver(refresh);
    for (const element of [pages.current, sheets.current.after, sheets.current.before])
      if (element) sizes.observe(element);
    return () => sizes.disconnect();
  }, [refresh, comparing]);

  // To the chosen change.
  const reached = useRef<string | undefined>(undefined);
  const mark = marks.find(entry => entry.key === current?.key);
  useEffect(() => {
    const frame = port.current;
    if (!frame || !current || reached.current === current.key) return;
    const { change } = current;
    const somewhere = change && (change.sectionId || change.removedId || change.part);
    if (somewhere && !mark) return;
    const first = reached.current === undefined && frame.scrollTop === 0;
    reached.current = current.key;
    let top = 0;
    if (mark) {
      const room = frame.clientHeight * (phone ? 0.44 : 1);
      top = Math.max(0, mark.top - (mark.height < room * 0.7 ? (room - mark.height) * 0.42 : 40));
    }
    if (Math.abs(top - frame.scrollTop) < 4) return;
    frame.scrollTo({ top, behavior: first || prefersReducedMotion() ? "auto" : "smooth" });
  }, [mark, current, phone]);

  return (
    <div
      ref={port}
      className={styles.port}
      data-device={device}
      data-wipe={wipe || undefined}
      style={{ "--wipe": `${slider ?? 0}%` } as CSSProperties}
    >
      <div ref={pages} className={styles.pages}>
        {(["after", "before"] as const).map(which => {
          const picture = view[which];
          if (!picture || (which === "before" && !comparing && side !== "before" && !wipe)) return null;
          return (
            <div
              key={which}
              ref={element => {
                sheets.current[which] = element;
              }}
              className={styles.sheet}
              data-side={which}
              data-hidden={(which !== side && !wipe) || undefined}
            >
              <SiteMiniature
                content={picture.content}
                page={picture.page}
                device={device}
                aspect="auto"
                whole
                eager={which === "after" || side === "before" || wipe}
                onShown={() => setShown(state => (state[which] ? state : { ...state, [which]: true }))}
              />
            </div>
          );
        })}
        {!wipe &&
          marks.map(({ key, area, ...box }) => (
            <i
              key={key}
              className={styles.mark}
              data-area={area || undefined}
              data-side={side}
              data-current={key === current?.key || undefined}
              style={box}
              aria-hidden="true"
            />
          ))}
      </div>
      {!view[side] && (
        <p className={styles.missing}>
          {side === "before"
            ? t("Diese Seite gibt es online noch nicht.")
            : t("Diese Seite ist danach nicht mehr online.")}
        </p>
      )}
    </div>
  );
}

/* ---------- The line around the page while it goes online ---------------------------------------------------------- */

/** Runs from the press of the button to the answer of the server and never closes before that. */
function Line({
  moment,
  held,
  phone,
  onClosed,
}: {
  moment: StageMoment;
  held: boolean;
  phone: boolean;
  onClosed: () => void;
}) {
  const drawing = useRef<SVGSVGElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const animations = useRef<Animation[]>([]);
  const closed = useRef(onClosed);
  closed.current = onClosed;
  useLayoutEffect(() => {
    const element = drawing.current;
    if (!element) return;
    const measure = () => setSize({ width: element.clientWidth, height: element.clientHeight });
    measure();
    const sizes = new ResizeObserver(measure);
    sizes.observe(element);
    return () => sizes.disconnect();
  }, []);
  const ready = size.width > 0;
  useEffect(() => {
    const [line, dot] = drawing.current?.querySelectorAll<SVGPathElement>("[data-line]") ?? [];
    if (!line || !dot || !ready) return;
    const still = prefersReducedMotion();
    const replace = (next: Animation[]) => {
      animations.current.forEach(animation => animation.cancel());
      animations.current = next;
    };
    if (moment === "running") {
      // Quick at first, then ever slower: a long wait still looks like progress and never like the end.
      const timing = { duration: 16_000, easing: "cubic-bezier(0.06, 0.7, 0.16, 1)", fill: "both" as const };
      replace(
        still
          ? []
          : [
              line.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0.07 }], timing),
              dot.animate([{ strokeDashoffset: 0 }, { strokeDashoffset: -0.93 }], timing),
            ],
      );
      return;
    }
    if (moment === "review") {
      // Something went wrong: the line stands where it was.
      if (held) animations.current.forEach(animation => animation.pause());
      else replace([]);
      return;
    }
    if (moment !== "closing") return;
    if (still) {
      closed.current();
      return;
    }
    const from = Number.parseFloat(getComputedStyle(line).strokeDashoffset) || 0;
    const timing = { duration: 240 + 320 * from, easing: EASE.press, fill: "both" as const };
    replace([
      line.animate([{ strokeDashoffset: from }, { strokeDashoffset: 0 }], timing),
      dot.animate(
        [
          { strokeDashoffset: from - 1, opacity: 1 },
          { strokeDashoffset: -1, opacity: 0 },
        ],
        timing,
      ),
    ]);
    let current = true;
    animations.current[0].finished.then(
      () => current && closed.current(),
      () => {},
    );
    return () => {
      current = false;
    };
  }, [moment, held, ready]);

  const { width, height } = size;
  const r = Math.min(phone ? 60 : 31, width / 4, height / 4);
  const start = Math.max(r, width - r - (phone ? 40 : 90));
  const path = ready
    ? `M${start} 0H${width - r}A${r} ${r} 0 0 1 ${width} ${r}V${height - r}A${r} ${r} 0 0 1 ${width - r} ${height}H${r}A${r} ${r} 0 0 1 0 ${height - r}V${r}A${r} ${r} 0 0 1 ${r} 0Z`
    : undefined;
  return (
    <svg
      ref={drawing}
      className={styles.line}
      data-shown={moment !== "review" || held || undefined}
      data-held={(moment === "review" && held) || undefined}
      data-done={moment === "done" || undefined}
      aria-hidden="true"
    >
      <path className={styles.track} d={path} />
      <path className={styles.run} d={path} pathLength={1} data-line="" />
      <path className={styles.dot} d={path} pathLength={1} data-line="" />
      {moment === "done" && <path className={styles.wave} d={path} />}
    </svg>
  );
}

/* ---------- The stage ---------------------------------------------------------------------------------------------- */

const none: readonly ReviewEntry[] = [];

export function PublicationStage({
  view,
  entries,
  current,
  devices,
  side,
  slider,
  onSlider,
  onAlike,
  moment,
  held,
  phone,
  onClosed,
}: {
  view: ReviewView | undefined;
  /** The changes on this page. */
  entries: readonly ReviewEntry[];
  current?: ReviewEntry;
  devices: readonly StageDevice[];
  side: StageSide;
  /** Shows both versions at once, divided at this place. */
  slider?: number;
  onSlider: (value: number) => void;
  onAlike: (alike: boolean) => void;
  moment: StageMoment;
  held: boolean;
  phone: boolean;
  onClosed: () => void;
}) {
  const { t } = useAdminLanguage();
  // Each device draws its own two pictures; the slider comes when both are there.
  const [alike, setAlike] = useState<Partial<Record<StageDevice, string>>>({});
  const report = (device: StageDevice, same: boolean) => {
    const id = same ? view?.id : undefined;
    setAlike(now => (now[device] === id ? now : { ...now, [device]: id }));
    if (device === devices[0]) onAlike(same);
  };
  return (
    <div className={styles.frame} data-moment={moment} data-held={held || undefined}>
      <div className={styles.stage}>
        {view &&
          devices.map((device, index) => {
            const wipe = slider !== undefined && moment === "review" && alike[device] === view.id;
            return (
              <div className={styles.place} data-device={device} key={device + view.id}>
                <Port
                  device={device}
                  view={view}
                  entries={moment === "review" ? entries : none}
                  current={current}
                  side={side}
                  slider={wipe ? slider : undefined}
                  phone={phone}
                  onAlike={same => report(device, same)}
                />
                {wipe && (
                  <div className={styles.slider} style={{ "--wipe": `${slider}%` } as CSSProperties}>
                    <b aria-hidden="true">{t("Bisher")}</b>
                    <b aria-hidden="true">{t("Neu")}</b>
                    <i aria-hidden="true">
                      <MoveHorizontal size={20} />
                    </i>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={slider}
                      tabIndex={index ? -1 : undefined}
                      aria-label={t("Bisher und neu vergleichen")}
                      aria-valuetext={t("{p1} Prozent bisher online", { p1: slider })}
                      onChange={event => onSlider(Number(event.target.value))}
                    />
                  </div>
                )}
              </div>
            );
          })}
      </div>
      <Line moment={moment} held={held} phone={phone} onClosed={onClosed} />
    </div>
  );
}
