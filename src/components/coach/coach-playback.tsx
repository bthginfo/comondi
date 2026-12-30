"use client";

import { Maximize2, Pause, Play, Repeat1, Repeat2, SkipBack, SkipForward } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { ComponentPropsWithRef } from "react";
import { useAdminLanguage } from "@/components/admin/admin-language";
import { frameAt, frameTimes, playDuration } from "@/lib/coach/model";
import type { CoachPlay } from "@/lib/coach/model";
import board from "./board.module.css";
import { CoachMenu, IconButton, Segments, coachText } from "./coach-ui";
import type { CoachLocale } from "./coach-ui";

export type LoopMode = "off" | "all" | "phase";
export const COACH_RATES = [0.25, 0.5, 0.75, 1, 1.5, 2] as const;

/** The running time without React: whatever moves on every picture listens to it and paints itself. */
export interface CoachClock {
  now(): number;
  subscribe(listener: () => void): () => void;
}

/**
 * Plays a tactic. `quiet` keeps React out of it: `time` then changes only when a phase begins, when playback starts or
 * stops and after a jump, and everything in between comes from `clock`.
 */
export function useCoachPlayback(play: CoachPlay, { quiet = false }: { quiet?: boolean } = {}) {
  const duration = useMemo(() => playDuration(play), [play]);
  const times = useMemo(() => frameTimes(play), [play]);
  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [rate, setRate] = useState(1);
  const [loop, setLoopMode] = useState<LoopMode>("off");
  const current = useRef(0);
  const shown = useRef(0);
  const loopPhase = useRef(0);
  const [clock] = useState(() => {
    const listeners = new Set<() => void>();
    return {
      now: () => current.current,
      subscribe(listener: () => void) {
        listeners.add(listener);
        return () => void listeners.delete(listener);
      },
      notify() {
        for (const listener of listeners) listener();
      },
    };
  });

  const move = useCallback(
    (value: number, tell = true) => {
      current.current = Math.max(0, Math.min(value, duration));
      if (tell || !quiet || frameAt(play, shown.current) !== frameAt(play, current.current)) {
        shown.current = current.current;
        setTime(current.current);
      }
      clock.notify();
    },
    [clock, duration, play, quiet],
  );

  const seek = useCallback(
    (value: number) => {
      move(value);
      loopPhase.current = frameAt(play, current.current);
    },
    [move, play],
  );

  const setLoop = useCallback(
    (mode: LoopMode) => {
      loopPhase.current = frameAt(play, current.current);
      setLoopMode(mode);
    },
    [play],
  );

  useEffect(() => {
    if (!playing || !duration) return;
    const pauseWhenHidden = () => {
      if (document.hidden) setPlaying(false);
    };
    document.addEventListener("visibilitychange", pauseWhenHidden);
    let previous: number | null = null;
    let animation = 0;
    const tick = (now: number) => {
      if (previous === null) previous = now;
      const next = current.current + (Math.min(now - previous, 100) / 1000) * rate;
      previous = now;
      const start = loop === "phase" ? (times[loopPhase.current] ?? 0) : 0;
      const end = loop === "phase" ? (times[loopPhase.current + 1] ?? duration) : duration;
      if (next >= end && (loop === "off" || end <= start)) {
        move(end);
        setPlaying(false);
        return;
      }
      move(next >= end ? start + ((next - start) % (end - start)) : next, false);
      animation = requestAnimationFrame(tick);
    };
    animation = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(animation);
      document.removeEventListener("visibilitychange", pauseWhenHidden);
    };
  }, [duration, loop, move, playing, rate, times]);

  const pause = useCallback(() => {
    shown.current = current.current;
    setTime(current.current);
    setPlaying(false);
  }, []);
  const toggle = useCallback(() => {
    if (!duration) return;
    if (!playing && current.current >= duration - 0.001) {
      const phaseStart = times[loopPhase.current] ?? 0;
      seek(loop === "phase" && phaseStart < duration ? phaseStart : 0);
    }
    if (playing) pause();
    else setPlaying(true);
  }, [duration, loop, pause, playing, seek, times]);

  return {
    time: Math.min(time, duration),
    duration,
    playing,
    rate,
    loop,
    seek,
    pause,
    toggle,
    setRate,
    setLoop,
    clock: clock as CoachClock,
  };
}

export type CoachPlayback = ReturnType<typeof useCoachPlayback>;

/** Calls `paint` with every tick of the clock and after every render. */
export function useClockPaint(clock: CoachClock, paint: (time: number) => void) {
  const latest = useRef(paint);
  useLayoutEffect(() => {
    latest.current = paint;
    paint(clock.now());
  });
  useEffect(() => clock.subscribe(() => latest.current(clock.now())), [clock]);
}

export function timeLabel(time: number, compact = false) {
  const deciseconds = Math.max(0, Math.round(time * 10));
  const seconds = Math.floor(deciseconds / 10);
  const display = Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
  return compact ? display : display + "." + (deciseconds % 10);
}
export const rateLabel = (rate: number, locale: CoachLocale) =>
  ({ 0.25: "¼", 0.5: "½", 0.75: "¾", 1.5: "1½" })[rate] ?? rate.toLocaleString(locale);

/** The largest button of the studio. A ring around it shows how far the play has run. */
export function PlayButton({
  playback,
  locale,
  onPlay,
  className,
  ...props
}: Omit<ComponentPropsWithRef<"button">, "onPlay" | "onClick"> & {
  playback: CoachPlayback;
  locale: CoachLocale;
  onPlay?: () => void;
}) {
  const ring = useRef<SVGCircleElement>(null);
  useClockPaint(playback.clock, time => {
    const share = playback.duration ? Math.min(1, time / playback.duration) : 0;
    ring.current?.setAttribute("stroke-dashoffset", String(Math.round((1 - share) * 1000) / 10));
  });
  const label = playback.playing ? coachText(locale, "Pause", "Pause") : coachText(locale, "Abspielen", "Play");
  const Icon = playback.playing ? Pause : Play;
  return (
    <button
      type="button"
      className={[board.play, className].filter(Boolean).join(" ")}
      data-playing={playback.playing || undefined}
      aria-label={label}
      title={label}
      disabled={playback.duration === 0}
      onClick={onPlay ?? playback.toggle}
      {...props}
    >
      <svg viewBox="0 0 64 64" aria-hidden="true">
        <circle cx="32" cy="32" r="29.5" pathLength="100" />
        <circle ref={ring} cx="32" cy="32" r="29.5" pathLength="100" strokeDasharray="100" strokeDashoffset="100" />
      </svg>
      <Icon size={26} strokeWidth={1.6} fill="currentColor" aria-hidden="true" />
    </button>
  );
}

/** The whole play as one line, with a mark where each phase begins. */
export function CoachScrubber({
  play,
  playback,
  locale,
  onSeek,
  className,
}: {
  play: CoachPlay;
  playback: CoachPlayback;
  locale: CoachLocale;
  onSeek?: (time: number) => void;
  className?: string;
}) {
  const times = useMemo(() => frameTimes(play), [play]);
  const track = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const { duration } = playback;
  useClockPaint(playback.clock, time => {
    track.current?.style.setProperty("--at", duration ? String(Math.round((time / duration) * 1e4) / 1e4) : "0");
    if (!input.current) return;
    input.current.value = String(time);
    const text = timeLabel(time);
    if (input.current.getAttribute("aria-valuetext") !== text) input.current.setAttribute("aria-valuetext", text);
  });
  const seek = (time: number) => {
    playback.pause();
    (onSeek ?? playback.seek)(Math.min(duration, Math.max(0, time)));
  };
  return (
    <div ref={track} className={[board.scrubber, className].filter(Boolean).join(" ")}>
      <input
        ref={input}
        type="range"
        min={0}
        max={duration || 1}
        step={0.01}
        defaultValue={0}
        aria-label={coachText(locale, "Abspielposition", "Playback position")}
        onInput={event => seek(Number(event.currentTarget.value))}
        onKeyDown={event => {
          const step = { ArrowLeft: -0.5, ArrowDown: -0.5, ArrowRight: 0.5, ArrowUp: 0.5 }[event.key];
          if (!step) return;
          event.preventDefault();
          seek(playback.clock.now() + step * (event.shiftKey ? 4 : 1));
        }}
        disabled={duration === 0}
      />
      <span aria-hidden="true">
        {duration > 0 &&
          times
            .slice(1)
            .map(time => time < duration && <i key={time} style={{ left: (time / duration) * 100 + "%" }} />)}
      </span>
    </div>
  );
}

/** Readout that follows the clock on its own. */
export function CoachTime({ playback, className }: { playback: CoachPlayback; className?: string }) {
  const text = useRef<HTMLSpanElement>(null);
  useClockPaint(playback.clock, time => {
    const next = timeLabel(time);
    if (text.current && text.current.textContent !== next) text.current.textContent = next;
  });
  return (
    <span className={[board.time, className].filter(Boolean).join(" ")} aria-hidden="true">
      <span ref={text}>0:00.0</span> / {timeLabel(playback.duration)}
    </span>
  );
}

/** Speed and repeat behind one button that shows the speed. */
export function CoachPace({
  playback,
  locale,
  up = true,
  align = "start",
}: {
  playback: CoachPlayback;
  locale: CoachLocale;
  up?: boolean;
  align?: "start" | "end" | "center";
}) {
  const t = (de: string, en: string) => coachText(locale, de, en);
  const loops = {
    off: t("Einmal", "Once"),
    all: t("Alles", "All"),
    phase: t("Diese Phase", "This phase"),
  };
  const Repeat = playback.loop === "phase" ? Repeat1 : Repeat2;
  const label = t("Tempo und Wiederholung", "Speed and repeat");
  return (
    <CoachMenu
      label={
        label +
        ": " +
        rateLabel(playback.rate, locale) +
        "×" +
        (playback.loop === "off" ? "" : ", " + loops[playback.loop])
      }
      title={label}
      up={up}
      align={align}
      wide
      trigger={
        <span className={board.pace}>
          {rateLabel(playback.rate, locale)}×
          {playback.loop !== "off" && <Repeat size={16} strokeWidth={1.9} aria-hidden="true" />}
        </span>
      }
    >
      <div className={board.paceRows}>
        <Segments
          label={t("Tempo", "Speed")}
          value={playback.rate}
          onChange={playback.setRate}
          options={COACH_RATES.map(rate => ({ value: rate as number, label: rateLabel(rate, locale) + "×" }))}
        />
        <Segments
          label={t("Wiederholung", "Repeat")}
          value={playback.loop}
          onChange={playback.setLoop}
          options={(["off", "all", "phase"] as const).map(mode => ({ value: mode, label: loops[mode] }))}
        />
      </div>
    </CoachMenu>
  );
}

/** Playback in one bar, for boards inside other pages. */
export function CoachTransport({
  play,
  playback,
  onSeek,
  onPlay,
  onPhase,
  onFocus,
  index,
}: {
  play: CoachPlay;
  playback: CoachPlayback;
  onSeek?: (time: number) => void;
  onPlay?: () => void;
  onPhase?: (index: number) => void;
  onFocus?: (initiator: HTMLButtonElement) => void;
  index?: number;
}) {
  const { language } = useAdminLanguage(play.locale);
  const t = (de: string, en: string) => coachText(language, de, en);
  const times = useMemo(() => frameTimes(play), [play]);
  const selected =
    index ??
    Math.max(
      0,
      times.findLastIndex(start => start <= playback.time),
    );
  const phase = (next: number) => {
    playback.pause();
    if (onPhase) onPhase(next);
    else (onSeek ?? playback.seek)(times[next] ?? 0);
  };
  return (
    <div className={board.transport} role="group" aria-label={t("Wiedergabe", "Playback")}>
      <PlayButton playback={playback} locale={language} onPlay={onPlay} />
      <IconButton
        icon={SkipBack}
        label={t("Vorherige Phase", "Previous phase")}
        onClick={() => phase(selected - 1)}
        disabled={selected === 0}
      />
      <IconButton
        icon={SkipForward}
        label={t("Nächste Phase", "Next phase")}
        onClick={() => phase(selected + 1)}
        disabled={selected >= times.length - 1}
      />
      <CoachScrubber play={play} playback={playback} locale={language} onSeek={onSeek} />
      <CoachTime playback={playback} />
      <CoachPace playback={playback} locale={language} align="end" />
      {onFocus && (
        <IconButton
          icon={Maximize2}
          label={t("Vollbild öffnen", "Enter fullscreen")}
          aria-keyshortcuts="F"
          onClick={event => onFocus(event.currentTarget)}
        />
      )}
    </div>
  );
}
