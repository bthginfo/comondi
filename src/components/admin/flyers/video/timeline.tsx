"use client";

// Zeitleiste unter der Arbeitsfläche (Videomodus): Abspielen, Szenen mit Länge und Übergang, Animationen der Szene,
// Untertitel und Musik. Ziehen ändert Längen und Zeiten, ein Klick wählt aus, Leertaste spielt ab.

import {
  Captions as CaptionsIcon,
  Film,
  Minus,
  MoveRight,
  Music2,
  Pause,
  Play,
  Plus,
  Repeat,
  SkipBack,
  Trash2,
  Volume2,
  VolumeX,
  WandSparkles,
} from "lucide-react";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import type { PanelSpec } from "@/lib/flyers/formats";
import type { FlyerDocument, FlyerElement } from "@/lib/flyers/schema";
import {
  ANIMATION_STYLES,
  ANIMATION_STYLE_LABELS,
  ENTER_LABELS,
  TRANSITIONS,
  TRANSITION_LABELS,
  formatTime,
  hasMotion,
  motionDefaults,
  round,
  timelineOf,
  type AnimationStyle,
  type CaptionItem,
  type Captions,
  type Motion,
  type Scene,
  type Transition,
} from "@/lib/flyers/video";
import { Menu, MenuItem, MenuLabel, MenuLine } from "../../admin-kit";
import { PanelView } from "../element-view";
import { useFlyerText } from "../i18n";
import { useClock, type Clock } from "./player";
import { SecondsInput } from "./seconds-input";
import styles from "./video.module.css";

const LABEL = 104;
const snap = (value: number) => Math.round(value * 10) / 10;

export interface TimelineProps {
  doc: FlyerDocument;
  spec: PanelSpec;
  clock: Clock;
  playing: boolean;
  muted: boolean;
  loop: boolean;
  panelId: string;
  selection: string[];
  onPlay: () => void;
  onPause: () => void;
  onMuted: (value: boolean) => void;
  onLoop: (value: boolean) => void;
  /** Zeit setzen; `scrubbing` = der Nutzer zieht gerade (Vorschau zeigen). */
  onSeek: (time: number, scrubbing: boolean) => void;
  onSelectScene: (panelId: string) => void;
  onSelectElement: (panelId: string, elementId: string) => void;
  onScene: (panelId: string, patch: Partial<Scene>, key?: string) => void;
  onMotion: (panelId: string, elementId: string, patch: Partial<Motion>, key?: string) => void;
  onCaptions: (captions: Captions, key?: string) => void;
  onOpenCaptions: () => void;
  onOpenMusic: () => void;
  onAutoAnimate: (style: AnimationStyle | "aus") => void;
  onAddVideo: () => void;
  /** What can be done with the open scene (duplicate, move, delete). */
  sceneMenu?: ReactNode;
  onAddScene?: () => void;
}

function elementName(element: FlyerElement): string {
  if (element.type === "text") {
    const text = element.paragraphs
      .map(paragraph => paragraph.runs.map(run => run.text).join(""))
      .join(" ")
      .trim();
    return text ? `„${text.slice(0, 22)}${text.length > 22 ? "…" : ""}“` : "Text";
  }
  if (element.type === "image") return element.video ? "Videoclip" : "Bild";
  return { shape: "Form", logo: "Logo", qr: "QR-Code", icon: "Symbol", graphic: "Grafik" }[element.type] ?? "Element";
}

/** Ziehen mit Zeigerfang; liefert die Verschiebung in Sekunden. */
function drag(
  event: ReactPointerEvent,
  pps: number,
  onMove: (seconds: number) => void,
  onEnd?: (moved: boolean) => void,
) {
  event.preventDefault();
  event.stopPropagation();
  const target = event.currentTarget as HTMLElement;
  const startX = event.clientX;
  let moved = false;
  target.setPointerCapture(event.pointerId);
  const move = (next: PointerEvent) => {
    if (Math.abs(next.clientX - startX) > 3) moved = true;
    if (moved) onMove((next.clientX - startX) / pps);
  };
  const up = () => {
    target.removeEventListener("pointermove", move);
    target.removeEventListener("pointerup", up);
    target.removeEventListener("pointercancel", up);
    onEnd?.(moved);
  };
  target.addEventListener("pointermove", move);
  target.addEventListener("pointerup", up);
  target.addEventListener("pointercancel", up);
}

function TimeReadout({ clock, total }: { clock: Clock; total: number }) {
  const time = useClock(clock);
  return (
    <span className={styles.time} aria-live="off">
      <strong>{formatTime(Math.min(time, total))}</strong> / {formatTime(total)}
    </span>
  );
}

function Playhead({
  clock,
  pps,
  scroller,
  playing,
}: {
  clock: Clock;
  pps: number;
  scroller: React.RefObject<HTMLDivElement | null>;
  playing: boolean;
}) {
  const time = useClock(clock);
  const x = LABEL + time * pps;
  useEffect(() => {
    const box = scroller.current;
    if (!box || !playing) return;
    if (x > box.scrollLeft + box.clientWidth - 40 || x < box.scrollLeft + LABEL)
      box.scrollLeft = Math.max(0, x - LABEL - 40);
  }, [x, playing, scroller]);
  return <div className={styles.playhead} style={{ left: x }} aria-hidden="true" />;
}

export function VideoTimeline(props: TimelineProps) {
  const { t } = useFlyerText();
  const { doc, spec, clock, playing } = props;
  const timeline = timelineOf(doc);
  const total = timeline.total;
  const scroller = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(800);
  const [zoom, setZoom] = useState(1);
  const [captionIndex, setCaptionIndex] = useState<number | null>(null);
  useLayoutEffect(() => {
    const box = scroller.current;
    if (!box) return;
    const observer = new ResizeObserver(() => setWidth(box.clientWidth));
    observer.observe(box);
    setWidth(box.clientWidth);
    return () => observer.disconnect();
  }, []);
  const fit = Math.max(8, (width - LABEL - 24) / Math.max(1, total));
  const pps = Math.min(400, fit * zoom);
  const content = LABEL + total * pps + 24;
  const panelIndex = Math.max(
    0,
    doc.panels.findIndex(panel => panel.id === props.panelId),
  );
  const current = timeline.scenes[panelIndex];
  const currentPanel = doc.panels[panelIndex];
  const animated = currentPanel.elements.filter(
    element => !element.hidden && (hasMotion(element.motion) || (element.type === "image" && element.video)),
  );
  const captions = doc.video?.captions;
  const music = doc.video?.music;
  const tick = pps >= 60 ? 1 : pps >= 24 ? 2 : pps >= 12 ? 5 : 10;
  const thumbHeight = 44;
  const thumbScale = thumbHeight / (spec.height * 8);

  // Klick/Ziehen auf Lineal oder Spur-Hintergrund: Zeit setzen.
  function scrub(event: ReactPointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return;
    const box = scroller.current!;
    const at = (clientX: number) => {
      const rect = box.getBoundingClientRect();
      return Math.max(0, Math.min(total, (clientX - rect.left + box.scrollLeft - LABEL) / pps));
    };
    props.onSeek(at(event.clientX), true);
    const target = event.currentTarget;
    target.setPointerCapture(event.pointerId);
    const move = (next: PointerEvent) => props.onSeek(at(next.clientX), true);
    const up = (next: PointerEvent) => {
      target.removeEventListener("pointermove", move);
      target.removeEventListener("pointerup", up);
      target.removeEventListener("pointercancel", up);
      props.onSeek(at(next.clientX), false);
    };
    target.addEventListener("pointermove", move);
    target.addEventListener("pointerup", up);
    target.addEventListener("pointercancel", up);
  }

  function updateCaption(index: number, patch: Partial<CaptionItem>, key?: string) {
    if (!captions) return;
    const items = captions.items.map((item, position) => (position === index ? { ...item, ...patch } : item));
    props.onCaptions({ ...captions, items }, key);
  }
  function addCaption() {
    const start = round(Math.min(clock.get(), Math.max(0, total - 0.5)), 1);
    const end = round(Math.min(total, start + 2), 1);
    const base = captions ?? null;
    if (!base) {
      props.onOpenCaptions();
      return;
    }
    const items = [...base.items, { start, end, text: t("Neuer Untertitel") }].sort((a, b) => a.start - b.start);
    props.onCaptions({ ...base, items });
    setCaptionIndex(items.findIndex(item => item.start === start));
  }

  const editing = captionIndex !== null && captions?.items[captionIndex] ? captions.items[captionIndex] : null;

  return (
    <section className={styles.dock} aria-label={t("Zeitleiste")} data-tour="timeline">
      <div className={styles.transport}>
        <button
          type="button"
          className={styles.play}
          aria-label={playing ? t("Pause") : t("Abspielen")}
          title={playing ? t("Pause (Leertaste)") : t("Abspielen (Leertaste)")}
          data-action="play"
          onClick={playing ? props.onPause : props.onPlay}
        >
          {playing ? (
            <Pause size={18} fill="currentColor" strokeWidth={0} aria-hidden="true" />
          ) : (
            <Play size={18} fill="currentColor" strokeWidth={0} aria-hidden="true" />
          )}
        </button>
        <button
          type="button"
          className={styles.iconButton}
          aria-label={t("Zum Anfang")}
          title={t("Zum Anfang (Pos1)")}
          onClick={() => props.onSeek(0, false)}
        >
          <SkipBack size={18} strokeWidth={1.75} aria-hidden="true" />
        </button>
        <TimeReadout clock={clock} total={total} />
        <button
          type="button"
          className={styles.iconButton}
          aria-pressed={props.loop}
          aria-label={t("Endlos abspielen")}
          title={t("Endlos abspielen")}
          onClick={() => props.onLoop(!props.loop)}
        >
          <Repeat size={17} strokeWidth={1.75} aria-hidden="true" />
        </button>
        <button
          type="button"
          className={styles.iconButton}
          aria-pressed={props.muted}
          aria-label={props.muted ? t("Ton an") : t("Ton aus")}
          title={props.muted ? t("Ton an") : t("Ton aus (nur Vorschau)")}
          onClick={() => props.onMuted(!props.muted)}
        >
          {props.muted ? (
            <VolumeX size={18} strokeWidth={1.75} aria-hidden="true" />
          ) : (
            <Volume2 size={18} strokeWidth={1.75} aria-hidden="true" />
          )}
        </button>
        <span className={styles.grow} />
        <button
          type="button"
          className={styles.action}
          onClick={props.onAddVideo}
          title={t("Videoclip einfügen (MP4, MOV, WebM)")}
        >
          <Film size={17} strokeWidth={1.75} aria-hidden="true" /> {t("Clip")}
        </button>
        <button type="button" className={styles.action} onClick={props.onOpenMusic} data-action="music">
          <Music2 size={17} strokeWidth={1.75} aria-hidden="true" /> {t("Musik")}
        </button>
        <button type="button" className={styles.action} onClick={props.onOpenCaptions} data-action="captions">
          <CaptionsIcon size={18} strokeWidth={1.75} aria-hidden="true" /> {t("Untertitel")}
        </button>
        <Menu
          label={t("Animieren")}
          className={styles.action}
          align="end"
          side="top"
          trigger={
            <>
              <WandSparkles size={17} strokeWidth={1.75} aria-hidden="true" /> {t("Animieren")}
            </>
          }
        >
          <MenuLabel>{t("Alle Elemente auf einmal animieren")}</MenuLabel>
          {ANIMATION_STYLES.map(style => (
            <MenuItem key={style} onSelect={() => props.onAutoAnimate(style)}>
              {t(ANIMATION_STYLE_LABELS[style])}
            </MenuItem>
          ))}
          <MenuLine />
          <MenuItem icon={Trash2} onSelect={() => props.onAutoAnimate("aus")}>
            {t("Alle Animationen entfernen")}
          </MenuItem>
        </Menu>
        {(props.sceneMenu || props.onAddScene) && (
          <span className={styles.sceneActions}>
            {props.onAddScene && (
              <button
                type="button"
                className={styles.iconButton}
                data-page-action="add"
                aria-label={t("Neue Szene nach dieser")}
                title={t("Neue Szene nach dieser")}
                onClick={props.onAddScene}
              >
                <Plus size={18} strokeWidth={1.75} aria-hidden="true" />
              </button>
            )}
            {props.sceneMenu}
          </span>
        )}
        <div className={styles.zoomGroup} role="group" aria-label={t("Zeitleiste zoomen")}>
          <button
            type="button"
            className={styles.iconButton}
            aria-label={t("Zeitleiste verkleinern")}
            title={t("Zeitleiste verkleinern")}
            onClick={() => setZoom(value => Math.max(1, value / 1.5))}
            disabled={zoom <= 1}
          >
            <Minus size={16} strokeWidth={1.75} aria-hidden="true" />
          </button>
          <button
            type="button"
            className={styles.iconButton}
            aria-label={t("Zeitleiste vergrößern")}
            title={t("Zeitleiste vergrößern")}
            onClick={() => setZoom(value => Math.min(12, value * 1.5))}
          >
            <Plus size={16} strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>
      </div>

      {editing && captionIndex !== null && captions && (
        <div key={captionIndex} className={styles.captionEdit} role="group" aria-label={t("Untertitel bearbeiten")}>
          <input
            className={styles.captionText}
            value={editing.text}
            maxLength={300}
            aria-label={t("Text des Untertitels")}
            onChange={event =>
              event.target.value.trim() &&
              updateCaption(captionIndex, { text: event.target.value }, `cap-text-${captionIndex}`)
            }
            autoFocus
          />
          <label>
            {t("von")}
            <SecondsInput
              value={editing.start}
              min={0}
              max={round(Math.max(0, editing.end - 0.1), 2)}
              onChange={start => updateCaption(captionIndex, { start }, `cap-${captionIndex}`)}
            />
          </label>
          <label>
            {t("bis")}
            <SecondsInput
              value={editing.end}
              min={round(editing.start + 0.1, 2)}
              max={round(Math.max(editing.start + 0.1, total), 2)}
              onChange={end => updateCaption(captionIndex, { end }, `cap-${captionIndex}`)}
            />
          </label>
          <button
            type="button"
            className={styles.iconButton}
            aria-label={t("Untertitel löschen")}
            title={t("Untertitel löschen")}
            onClick={() => {
              props.onCaptions({ ...captions, items: captions.items.filter((_, index) => index !== captionIndex) });
              setCaptionIndex(null);
            }}
          >
            <Trash2 size={17} strokeWidth={1.75} aria-hidden="true" />
          </button>
          <button type="button" className={styles.action} onClick={() => setCaptionIndex(null)}>
            {t("Fertig")}
          </button>
        </div>
      )}

      <div ref={scroller} className={styles.scroller}>
        <div className={styles.content} style={{ width: Math.max(content, width) }}>
          {/* Lineal */}
          <div
            className={styles.ruler}
            onPointerDown={scrub}
            title={t("Klicken oder ziehen, um an eine Stelle zu springen")}
          >
            <span className={styles.trackLabel} />
            {Array.from({ length: Math.floor(total / tick) + 1 }, (_, index) => index * tick).map(second => (
              <span key={second} className={styles.tick} style={{ left: LABEL + second * pps }}>
                {formatTime(second, false)}
              </span>
            ))}
          </div>

          {/* Szenen */}
          <div className={styles.track} data-track="scenes">
            <span className={styles.trackLabel}>{t("Szenen")}</span>
            {timeline.scenes.map(scene => {
              const panel = doc.panels[scene.index];
              const active = panel.id === props.panelId;
              return (
                <div
                  key={scene.id}
                  className={styles.scene}
                  data-active={active || undefined}
                  style={{ left: LABEL + scene.start * pps, width: Math.max(6, scene.duration * pps - 2) }}
                >
                  <button
                    type="button"
                    className={styles.sceneBody}
                    aria-label={t("Szene {number}, {seconds}", {
                      number: scene.index + 1,
                      seconds: formatTime(scene.duration),
                    })}
                    aria-current={active || undefined}
                    onClick={() => props.onSelectScene(panel.id)}
                  >
                    {scene.duration * pps > 52 && (
                      <PanelView
                        panel={panel}
                        width={spec.width}
                        height={spec.height}
                        scale={thumbScale}
                        className={styles.thumb}
                      />
                    )}
                    {scene.duration * pps > 30 && (
                      <span className={styles.sceneText}>
                        <b>{scene.index + 1}</b> {formatTime(scene.duration)}
                      </span>
                    )}
                  </button>
                  <span
                    className={styles.edge}
                    role="slider"
                    tabIndex={0}
                    aria-label={t("Länge von Szene {number}", { number: scene.index + 1 })}
                    aria-valuemin={0.5}
                    aria-valuemax={120}
                    aria-valuenow={scene.duration}
                    aria-valuetext={formatTime(scene.duration)}
                    title={t("Ziehen: Länge der Szene ändern")}
                    onKeyDown={event => {
                      const step = event.shiftKey ? 1 : 0.1;
                      if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
                        event.preventDefault();
                        const next = snap(scene.duration + (event.key === "ArrowRight" ? step : -step));
                        props.onScene(panel.id, { duration: Math.max(0.5, Math.min(120, next)) }, `dur-${panel.id}`);
                      }
                    }}
                    onPointerDown={event => {
                      const base = scene.duration;
                      drag(event, pps, delta =>
                        props.onScene(
                          panel.id,
                          { duration: Math.max(0.5, Math.min(120, snap(base + delta))) },
                          `dur-${panel.id}`,
                        ),
                      );
                    }}
                  />
                  {scene.index > 0 && (
                    <span className={styles.between} data-none={scene.transition === "none" || undefined}>
                      <Menu
                        label={t("Übergang: {name}", { name: t(TRANSITION_LABELS[scene.transition]) })}
                        className={styles.transition}
                        side="top"
                        trigger={
                          <>
                            <span className={styles.srOnly}>
                              {t("Übergang: {name}", { name: t(TRANSITION_LABELS[scene.transition]) })}
                            </span>
                            {scene.transition === "none" ? (
                              <Plus size={14} strokeWidth={2} aria-hidden="true" />
                            ) : (
                              <MoveRight size={14} strokeWidth={2} aria-hidden="true" />
                            )}
                          </>
                        }
                      >
                        <MenuLabel>{t("Übergang zu Szene {number}", { number: scene.index + 1 })}</MenuLabel>
                        {TRANSITIONS.map((kind: Transition) => (
                          <MenuItem
                            key={kind}
                            checked={scene.transition === kind}
                            onSelect={() => props.onScene(panel.id, { transition: kind })}
                          >
                            {t(TRANSITION_LABELS[kind])}
                          </MenuItem>
                        ))}
                      </Menu>
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          {/* Animationen der aktuellen Szene */}
          <div className={styles.layers} style={{ height: Math.max(1, Math.min(animated.length, 5)) * 28 + 6 }}>
            <span className={styles.trackLabel}>{t("Animation")}</span>
            {!animated.length && (
              <span className={styles.empty} style={{ left: LABEL + current.start * pps + 6 }}>
                {t("Noch bewegt sich nichts. „Animieren“ bringt alles auf einmal in Bewegung.")}
              </span>
            )}
            {animated.slice(0, 12).map((element, row) => {
              const m = motionDefaults(element.motion);
              const start = current.start + Math.min(m.delay, current.duration - 0.1);
              const selected = props.selection.includes(element.id);
              return (
                <button
                  key={element.id}
                  type="button"
                  className={styles.layerBar}
                  data-selected={selected || undefined}
                  data-clip={(element.type === "image" && Boolean(element.video)) || undefined}
                  style={{
                    left: LABEL + start * pps,
                    width: Math.max(18, (current.start + current.duration - start) * pps - 2),
                    top: 4 + (row % 5) * 28,
                  }}
                  title={t("{name}, ab {time}. Ziehen: später oder früher", {
                    name: t(elementName(element)),
                    time: formatTime(m.delay),
                  })}
                  onPointerDown={event => {
                    const base = m.delay;
                    drag(
                      event,
                      pps,
                      delta =>
                        props.onMotion(
                          currentPanel.id,
                          element.id,
                          { delay: Math.max(0, Math.min(current.duration - 0.2, snap(base + delta))) },
                          `delay-${element.id}`,
                        ),
                      moved => !moved && props.onSelectElement(currentPanel.id, element.id),
                    );
                  }}
                >
                  <span>
                    {t(elementName(element))}
                    {m.in !== "none" ? `: ${t(ENTER_LABELS[m.in])}` : ""}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Untertitel */}
          <div
            className={styles.track}
            data-track="captions"
            onPointerDown={event => event.target === event.currentTarget && scrub(event)}
          >
            <span className={styles.trackLabel}>
              {t("Untertitel")}
              <button
                type="button"
                className={styles.addMini}
                aria-label={t("Untertitel an der Abspielposition einfügen")}
                title={t("Untertitel hier einfügen")}
                onClick={addCaption}
              >
                <Plus size={14} strokeWidth={1.75} aria-hidden="true" />
              </button>
            </span>
            {!captions?.items.length && (
              <button
                type="button"
                className={styles.emptyButton}
                style={{ left: LABEL + 6 }}
                onClick={props.onOpenCaptions}
              >
                <Plus size={15} strokeWidth={1.75} aria-hidden="true" />
                {t("Untertitel tippen, aus dem Text holen oder als SRT laden")}
              </button>
            )}
            {captions?.items.map((item, index) => (
              <div
                key={index}
                className={styles.caption}
                data-selected={captionIndex === index || undefined}
                style={{ left: LABEL + item.start * pps, width: Math.max(10, (item.end - item.start) * pps - 1) }}
                title={item.text}
                onPointerDown={event => {
                  const base = { start: item.start, end: item.end };
                  const length = base.end - base.start;
                  drag(
                    event,
                    pps,
                    delta => {
                      const start = Math.max(0, Math.min(total - length, snap(base.start + delta)));
                      updateCaption(index, { start, end: round(start + length, 2) }, `cap-move-${index}`);
                    },
                    moved => {
                      if (!moved) {
                        setCaptionIndex(index);
                        props.onSeek(item.start + 0.01, false);
                      }
                    },
                  );
                }}
              >
                <span>{item.text}</span>
                <span
                  className={styles.captionEdge}
                  onPointerDown={event => {
                    const base = item.end;
                    drag(event, pps, delta =>
                      updateCaption(
                        index,
                        { end: Math.max(item.start + 0.2, Math.min(total, snap(base + delta))) },
                        `cap-end-${index}`,
                      ),
                    );
                  }}
                />
              </div>
            ))}
          </div>

          {/* Musik */}
          <div className={styles.track} data-track="music">
            <span className={styles.trackLabel}>{t("Musik")}</span>
            {music ? (
              <button
                type="button"
                className={styles.music}
                style={{ left: LABEL, width: Math.max(10, total * pps - 2) }}
                onClick={props.onOpenMusic}
                title={t("Musik einstellen")}
              >
                <Music2 size={14} strokeWidth={1.75} aria-hidden="true" /> {music.name ?? t("Musik")}
                {music.volume !== undefined && <small>{Math.round(music.volume * 100)} %</small>}
              </button>
            ) : (
              <button
                type="button"
                className={styles.emptyButton}
                style={{ left: LABEL + 6 }}
                onClick={props.onOpenMusic}
              >
                <Plus size={15} strokeWidth={1.75} aria-hidden="true" />
                {t("Musik hinzufügen (MP3, M4A, WAV)")}
              </button>
            )}
          </div>

          <Playhead clock={clock} pps={pps} scroller={scroller} playing={playing} />
        </div>
      </div>
    </section>
  );
}
