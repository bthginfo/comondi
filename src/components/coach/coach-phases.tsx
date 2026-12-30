"use client";

import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, CopyPlus, Ellipsis, Minus, Plus, Trash2 } from "lucide-react";
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties, KeyboardEvent, PointerEvent as ReactPointerEvent, ReactNode } from "react";
import { useAdminLanguage } from "@/components/admin/admin-language";
import { flip } from "@/components/admin/cms-motion";
import { coachKit } from "@/lib/coach/kit";
import { COACH_TRANSITIONS, frameTimes, type CoachFrame, type CoachPlay } from "@/lib/coach/model";
import { renderCoachBoard } from "@/lib/coach/scene";
import { coachSport } from "@/lib/coach/sports";
import { coachGround, type CoachLook } from "@/lib/coach/surface";
import { applyMatrix, coachView, type CoachView } from "@/lib/coach/view";
import board from "./board.module.css";
import { useClockPaint, type CoachClock } from "./coach-playback";
import { CoachMenu, MenuItem, MenuLine, Segments, coachText, useCoachBrand } from "./coach-ui";
import type { CoachLocale } from "./coach-ui";

export const transitionLabels = {
  smooth: { de: "Weich", en: "Smooth" },
  linear: { de: "Gleichmäßig", en: "Even" },
  quick: { de: "Antritt", en: "Quick start" },
} as const;
export const secondsLabel = (seconds: number, locale: CoachLocale) =>
  seconds.toLocaleString(locale === "de" ? "de-DE" : "en-GB", { maximumFractionDigits: 2 }) + " s";

/** Whether a small picture still shows all figures of the play. */
const shows = (view: CoachView, play: CoachPlay) =>
  play.frames.every(frame =>
    frame.items.every(piece =>
      [
        [piece.x, piece.y],
        [piece.x2 ?? piece.x, piece.y2 ?? piece.y],
      ].every(([x, y]) => {
        const point = applyMatrix(view.board, x, y);
        return (
          point.x > view.width * 0.05 &&
          point.x < view.width * 0.95 &&
          point.y > view.height * 0.06 &&
          point.y < view.height * 0.96
        );
      }),
    ),
  );
/**
 * One camera for the small pictures of all phases, close to where the play happens. It stays where it is until a figure
 * leaves the picture or it could be much closer, so the strip is calm while somebody draws.
 */
export function useSmallView(play: CoachPlay, width: number, height: number, turned?: boolean, figure = 1.42) {
  const shape = [coachSport(play), play.pitch, width, height, turned, figure].join();
  const view = useMemo(
    () =>
      coachView(play, {
        width,
        height,
        turned,
        close: true,
        inset: { top: 3, right: 3, bottom: 3, left: 3 },
        figure: (figure * width) / 200,
      }),
    [figure, height, play, turned, width],
  );
  const kept = useRef({ shape, view });
  const now = kept.current;
  if (now.shape !== shape || view.scale > now.view.scale * 1.4 || !shows(now.view, play))
    kept.current = { shape, view };
  return kept.current.view;
}
export function PhasePicture({
  play,
  frame,
  view,
  look = "field",
  className,
}: {
  play: CoachPlay;
  frame: CoachFrame;
  view: CoachView;
  look?: CoachLook;
  className?: string;
}) {
  const brand = useCoachBrand();
  const sceneKey = useId();
  const { pitch, locale } = play;
  const sport = coachSport(play);
  const svg = useMemo(() => {
    const small: CoachPlay = { sport, pitch, locale, title: "", description: "", category: "drill", frames: [frame] };
    return renderCoachBoard(small, 0, {
      frameIndex: 0,
      view,
      look,
      brand,
      kit: coachKit(brand, coachGround(sport, pitch, look).base),
      names: false,
      detail: false,
      sceneKey,
    }).replace(/role="img" aria-label="[^"]*"/u, 'aria-hidden="true"');
  }, [brand, frame, locale, look, pitch, sceneKey, sport, view]);
  return <span className={className} dangerouslySetInnerHTML={{ __html: svg }} />;
}

export interface CoachPhasesProps {
  play: CoachPlay;
  current: number;
  select: (index: number) => void;
  add?: () => void;
  disabled?: boolean;
  time?: number;
  clock?: CoachClock;
  vertical?: boolean;
  look?: CoachLook;
  turned?: boolean;
  /** Sorting, copying and timing; without them the strip only shows. */
  onMove?: (from: number, to: number) => void;
  onCopy?: (index: number) => void;
  onRemove?: (index: number) => void;
  onChange?: (index: number, patch: Partial<CoachFrame>, group?: string) => void;
  /** Width of a picture, and its height as a share of that. */
  size?: number;
  ratio?: number;
  className?: string;
}

/** The play as a strip of film: every phase is a small picture of the field, and between two of them stands the time. */
export function CoachPhases({
  play,
  current,
  select,
  add,
  disabled,
  time,
  clock,
  vertical = false,
  look,
  turned,
  onMove,
  onCopy,
  onRemove,
  onChange,
  size = 112,
  ratio = 0.64,
  className,
}: CoachPhasesProps) {
  const { language } = useAdminLanguage(play.locale);
  const t = (de: string, en: string) => coachText(language, de, en);
  const list = useRef<HTMLOListElement>(null);
  const settle = useRef<(() => void) | null>(null);
  const drag = useRef<{
    from: number;
    to: number;
    pointer: number;
    start: number;
    pitch: number;
    timer: number;
    on: boolean;
  } | null>(null);
  const suppress = useRef(false);
  const [dragging, setDragging] = useState<number | null>(null);
  const times = useMemo(() => frameTimes(play), [play]);
  const height = Math.round(size * ratio);
  const view = useSmallView(play, size, height, turned);
  const phase = play.frames[current];

  useLayoutEffect(() => {
    settle.current?.();
    settle.current = null;
  });
  // The phase that is shown stays in sight.
  useEffect(() => {
    const strip = list.current;
    const item = strip?.children[current] as HTMLElement | undefined;
    if (!strip || !item || drag.current) return;
    const [start, end, room, at] = vertical
      ? [item.offsetTop, item.offsetTop + item.offsetHeight, strip.clientHeight, strip.scrollTop]
      : [item.offsetLeft, item.offsetLeft + item.offsetWidth, strip.clientWidth, strip.scrollLeft];
    const goal = start < at + 24 ? start - 24 : end > at + room - 48 ? end - room + 48 : null;
    if (goal !== null) strip.scrollTo({ [vertical ? "top" : "left"]: goal, behavior: "smooth" });
  }, [current, play.frames.length, vertical]);

  const paint = (now: number) => {
    const strip = list.current;
    if (!strip || !phase) return;
    const span = (phase.hold ?? 0) + (current < play.frames.length - 1 ? phase.seconds : 0);
    const share = span > 0 ? Math.min(1, Math.max(0, (now - times[current]) / span)) : 0;
    strip.style.setProperty("--run", share.toFixed(3));
  };
  useClockPaint(clock ?? still, now => paint(clock ? now : (time ?? 0)));

  const move = (from: number, to: number) => {
    if (!onMove || to < 0 || to >= play.frames.length || from === to) return;
    settle.current = flip(
      (list.current?.querySelectorAll<HTMLElement>(":scope > li") ?? []) as NodeListOf<HTMLElement>,
    );
    onMove(from, to);
  };
  const rows = () => Array.from(list.current?.querySelectorAll<HTMLElement>(":scope > li[data-phase]") ?? []);
  function lift(index: number, pointer: number, target: HTMLElement) {
    const now = drag.current;
    if (!now) return;
    now.on = true;
    suppress.current = true;
    if (!target.hasPointerCapture(pointer)) target.setPointerCapture(pointer);
    setDragging(index);
    navigator.vibrate?.(8);
  }
  function grab(event: ReactPointerEvent<HTMLButtonElement>, index: number) {
    suppress.current = false;
    if (!onMove || event.button !== 0 || play.frames.length < 2) return;
    const target = event.currentTarget;
    const { pointerId } = event;
    const all = rows();
    const pitch = all[1] ? (vertical ? all[1].offsetTop - all[0].offsetTop : all[1].offsetLeft - all[0].offsetLeft) : 1;
    drag.current = {
      from: index,
      to: index,
      pointer: pointerId,
      start: vertical ? event.clientY : event.clientX,
      pitch,
      timer: event.pointerType === "touch" ? window.setTimeout(() => lift(index, pointerId, target), 330) : 0,
      on: false,
    };
  }
  function carry(event: ReactPointerEvent<HTMLButtonElement>) {
    const now = drag.current;
    if (!now || now.pointer !== event.pointerId) return;
    const delta = (vertical ? event.clientY : event.clientX) - now.start;
    if (!now.on) {
      if (Math.abs(delta) < 6) return;
      if (event.pointerType === "touch") return release();
      lift(now.from, event.pointerId, event.currentTarget);
    }
    now.to = Math.max(0, Math.min(play.frames.length - 1, now.from + Math.round(delta / now.pitch)));
    for (const [index, row] of rows().entries()) {
      const shift =
        index === now.from
          ? delta
          : index > now.from && index <= now.to
            ? -now.pitch
            : index < now.from && index >= now.to
              ? now.pitch
              : 0;
      row.style.translate = shift ? (vertical ? `0 ${shift}px` : `${shift}px 0`) : "";
    }
  }
  function release(drop = false) {
    const now = drag.current;
    drag.current = null;
    if (!now) return;
    window.clearTimeout(now.timer);
    if (!now.on) return;
    const all = rows();
    const back = flip(all);
    for (const row of all) row.style.translate = "";
    setDragging(null);
    if (drop && now.to !== now.from && onMove) {
      settle.current = back;
      onMove(now.from, now.to);
    } else back();
  }
  // While a picture is carried the strip under the finger must not scroll.
  useEffect(() => {
    const strip = list.current;
    if (!strip || !onMove) return;
    const hold = (event: TouchEvent) => {
      if (drag.current?.on) event.preventDefault();
    };
    strip.addEventListener("touchmove", hold, { passive: false });
    return () => strip.removeEventListener("touchmove", hold);
  }, [onMove]);

  function key(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const [back, forth] = vertical ? ["ArrowUp", "ArrowDown"] : ["ArrowLeft", "ArrowRight"];
    const delta = event.key === back ? -1 : event.key === forth ? 1 : 0;
    if (!delta) return;
    event.preventDefault();
    if (event.altKey) move(index, index + delta);
    else if (play.frames[index + delta]) {
      select(index + delta);
      list.current?.querySelectorAll<HTMLButtonElement>("[data-shot]")[index + delta]?.focus({ preventScroll: true });
    }
  }

  const last = play.frames.length - 1;
  const shape = { width: size + "px", height: height + "px" };
  return (
    <ol
      ref={list}
      className={[board.strip, className].filter(Boolean).join(" ")}
      data-vertical={vertical || undefined}
      data-dragging={dragging !== null || undefined}
      style={{ "--shot": shape.width } as CSSProperties}
      aria-label={t("Phasen", "Phases")}
    >
      {play.frames.map((frame, index) => (
        <li key={frame.id} data-phase="" data-carried={dragging === index || undefined}>
          <button
            type="button"
            data-shot=""
            className={board.shot}
            aria-current={index === current ? "step" : undefined}
            aria-label={t("Phase", "Phase") + " " + (index + 1) + ": " + frame.title}
            aria-keyshortcuts={onMove ? "Alt+ArrowUp Alt+ArrowDown" : undefined}
            title={frame.title}
            disabled={disabled}
            onClick={() => {
              if (!suppress.current) select(index);
              suppress.current = false;
            }}
            onPointerDown={event => grab(event, index)}
            onPointerMove={carry}
            onPointerUp={() => release(true)}
            onPointerCancel={() => release()}
            onKeyDown={event => key(event, index)}
            onContextMenu={event => {
              if (onMove) event.preventDefault();
            }}
          >
            <span className={board.shotPicture} style={shape}>
              <PhasePicture play={play} frame={frame} view={view} look={look} />
              {index === current && <i className={board.shotRun} aria-hidden="true" />}
            </span>
          </button>
          {/* Like the number on the edge of a film, beside the picture instead of on it. */}
          <span className={board.shotNumber} aria-hidden="true">
            {index + 1}
          </span>
          {onChange && onMove && index === current && (
            <PhaseMenu
              play={play}
              index={index}
              locale={language}
              vertical={vertical}
              onMove={move}
              onCopy={onCopy}
              onRemove={onRemove}
            />
          )}
          {index < last &&
            (onChange ? (
              <PhaseTime frame={frame} index={index} locale={language} vertical={vertical} onChange={onChange} />
            ) : (
              <span className={board.gap} aria-hidden="true" />
            ))}
        </li>
      ))}
      {add && (
        <li>
          <button
            type="button"
            className={board.addShot}
            style={shape}
            onClick={add}
            disabled={disabled || play.frames.length >= 24}
          >
            <Plus size={20} strokeWidth={1.8} aria-hidden="true" />
            <span>{t("Phase", "Phase")}</span>
          </button>
        </li>
      )}
    </ol>
  );
}
const still: CoachClock = { now: () => 0, subscribe: () => () => {} };

function PhaseMenu({
  play,
  index,
  locale,
  vertical,
  onMove,
  onCopy,
  onRemove,
}: {
  play: CoachPlay;
  index: number;
  locale: CoachLocale;
  vertical: boolean;
  onMove: (from: number, to: number) => void;
  onCopy?: (index: number) => void;
  onRemove?: (index: number) => void;
}) {
  const t = (de: string, en: string) => coachText(locale, de, en);
  const [Back, Forth] = vertical ? [ArrowUp, ArrowDown] : [ArrowLeft, ArrowRight];
  return (
    <CoachMenu
      className={board.shotMenu}
      label={t("Phase ", "Phase ") + (index + 1) + t(" ordnen", " options")}
      title={play.frames[index].title}
      align={vertical ? "beside" : "center"}
      up={!vertical}
      trigger={<Ellipsis size={18} strokeWidth={2} aria-hidden="true" />}
    >
      <MenuItem icon={CopyPlus} onSelect={() => onCopy?.(index)} disabled={play.frames.length >= 24}>
        {t("Duplizieren", "Duplicate")}
      </MenuItem>
      <MenuItem
        icon={Back}
        onSelect={() => onMove(index, index - 1)}
        disabled={index === 0}
        keys={vertical ? "Alt ↑" : "Alt ←"}
      >
        {t("Früher", "Earlier")}
      </MenuItem>
      <MenuItem
        icon={Forth}
        onSelect={() => onMove(index, index + 1)}
        disabled={index === play.frames.length - 1}
        keys={vertical ? "Alt ↓" : "Alt →"}
      >
        {t("Später", "Later")}
      </MenuItem>
      <MenuLine />
      <MenuItem icon={Trash2} danger onSelect={() => onRemove?.(index)} disabled={play.frames.length < 2}>
        {t("Phase löschen", "Delete phase")}
      </MenuItem>
    </CoachMenu>
  );
}

/** Seconds with a button on either side: exact without a slider that slips under the finger. */
export function Seconds({
  label,
  value,
  min,
  max = 20,
  locale,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max?: number;
  locale: CoachLocale;
  onChange: (value: number) => void;
}) {
  const set = (next: number) => onChange(Math.min(max, Math.max(min, Math.round(next * 4) / 4)));
  const step = (delta: number, name: string, icon: ReactNode) => (
    <button
      type="button"
      aria-label={label + ": " + name}
      disabled={delta < 0 ? value <= min : value >= max}
      onClick={() => set(value + delta)}
    >
      {icon}
    </button>
  );
  return (
    <div className={board.seconds}>
      <span>{label}</span>
      <div>
        {step(-0.25, coachText(locale, "kürzer", "shorter"), <Minus size={16} strokeWidth={2} aria-hidden="true" />)}
        <output aria-live="polite">{secondsLabel(value, locale)}</output>
        {step(0.25, coachText(locale, "länger", "longer"), <Plus size={16} strokeWidth={2} aria-hidden="true" />)}
      </div>
    </div>
  );
}
export function PhaseTiming({
  frame,
  locale,
  onChange,
}: {
  frame: CoachFrame;
  locale: CoachLocale;
  onChange: (patch: Partial<CoachFrame>, group?: string) => void;
}) {
  const t = (de: string, en: string) => coachText(locale, de, en);
  return (
    <div className={board.timing}>
      <Seconds
        label={t("Bewegung", "Movement")}
        value={frame.seconds}
        min={0.25}
        locale={locale}
        onChange={seconds => onChange({ seconds }, "seconds:" + frame.id)}
      />
      <Seconds
        label={t("Vorher warten", "Wait before")}
        value={frame.hold ?? 0}
        min={0}
        locale={locale}
        onChange={hold => onChange({ hold: hold || undefined }, "hold:" + frame.id)}
      />
      <Segments
        label={t("Tempo der Bewegung", "Pace of the movement")}
        value={frame.transition ?? "smooth"}
        onChange={transition => onChange({ transition: transition === "smooth" ? undefined : transition })}
        options={COACH_TRANSITIONS.map(value => ({ value, label: transitionLabels[value][locale] }))}
      />
    </div>
  );
}
function PhaseTime({
  frame,
  index,
  locale,
  vertical,
  onChange,
}: {
  frame: CoachFrame;
  index: number;
  locale: CoachLocale;
  vertical: boolean;
  onChange: NonNullable<CoachPhasesProps["onChange"]>;
}) {
  const t = (de: string, en: string) => coachText(locale, de, en);
  const total = frame.seconds + (frame.hold ?? 0);
  const title = t(`Von Phase ${index + 1} zu ${index + 2}`, `From phase ${index + 1} to ${index + 2}`);
  return (
    <CoachMenu
      className={board.gap}
      label={title + ": " + secondsLabel(total, locale)}
      title={title}
      align={vertical ? "beside" : "center"}
      up={!vertical}
      wide
      trigger={<span>{secondsLabel(total, locale)}</span>}
    >
      <PhaseTiming frame={frame} locale={locale} onChange={(patch, group) => onChange(index, patch, group)} />
    </CoachMenu>
  );
}

/**
 * The lower third of a broadcast: number of the phase in the club colour, its title and what the coach says about it.
 * With `edit` both are fields that look like the graphic they are.
 */
export function PhaseCaption({
  play,
  index,
  locale,
  edit,
  open,
  children,
  className,
}: {
  play: CoachPlay;
  index: number;
  locale: CoachLocale;
  edit?: (patch: Partial<CoachFrame>, group: string) => void;
  /** On a phone the whole text is one button that opens its fields on a sheet, clear of the keyboard. */
  open?: () => void;
  children?: ReactNode;
  className?: string;
}) {
  const t = (de: string, en: string) => coachText(locale, de, en);
  const frame = play.frames[index];
  return (
    <section
      className={[board.caption, className].filter(Boolean).join(" ")}
      data-edit={edit ? "" : undefined}
      aria-label={t("Phase ", "Phase ") + (index + 1)}
    >
      <span className={board.captionNumber} key={"number" + index} aria-hidden="true">
        {index + 1}
      </span>
      <div className={board.captionText} key={edit && !open ? "edit" : "text" + index} lang={play.locale}>
        {edit && open ? (
          <button type="button" className={board.captionOpen} onClick={open}>
            <strong>{frame.title || t("Name der Phase", "Name of the phase")}</strong>
            <span>{frame.notes || t("Was soll das Team hier sehen?", "What should the team see here?")}</span>
          </button>
        ) : edit ? (
          <>
            <input
              aria-label={t("Name der Phase", "Name of the phase")}
              placeholder={t("Name der Phase", "Name of the phase")}
              maxLength={70}
              value={frame.title}
              onChange={event => edit({ title: event.target.value }, "title:" + frame.id)}
            />
            {/* At rest the first lines with an ellipsis, under them the field itself; writing opens all of it. */}
            <div className={board.captionNote} data-empty={!frame.notes || undefined}>
              <p aria-hidden="true">{frame.notes}</p>
              <textarea
                aria-label={t("Notiz für das Team", "Note for the team")}
                placeholder={t("Was soll das Team hier sehen?", "What should the team see here?")}
                maxLength={600}
                rows={1}
                value={frame.notes}
                onChange={event => edit({ notes: event.target.value }, "notes:" + frame.id)}
              />
            </div>
          </>
        ) : (
          <>
            <strong>{frame.title}</strong>
            {frame.notes && <p>{frame.notes}</p>}
          </>
        )}
      </div>
      {children}
    </section>
  );
}
