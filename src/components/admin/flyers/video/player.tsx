"use client";

// Videovorschau im Editor: zeigt das Design zur Zeit t mit Animationen, Übergängen, Clips, Musik und Untertiteln.
// Gerendert mit denselben Bausteinen wie die Arbeitsfläche (ElementContent), bewegt per CSS – flüssig und genau.
// Die Zeit steckt in einer kleinen „Uhr“ außerhalb von React-State, damit nicht der ganze Editor 60-mal pro Sekunde neu rendert.

import { useEffect, useLayoutEffect, useRef, useSyncExternalStore, type CSSProperties } from "react";
import { visibleSource } from "@/lib/flyers/geometry";
import type { PanelSpec } from "@/lib/flyers/formats";
import type { FlyerDocument, FlyerElement, FlyerPanel } from "@/lib/flyers/schema";
import { EDITOR_PX_PER_MM as S } from "@/lib/flyers/units";
import {
  cameraAt,
  clipTime,
  motionAt,
  motionDefaults,
  sceneAt,
  timelineOf,
  transitionAt,
  type Clip,
  type TimelineScene,
} from "@/lib/flyers/video";
import { ElementContent, PanelBackground } from "../element-view";
import { drawCaptions, loadCaptionFont } from "./captions";
import styles from "./video.module.css";

// ---- Uhr ------------------------------------------------------------------------------------------------------------
export interface Clock {
  get: () => number;
  set: (value: number) => void;
  subscribe: (listener: () => void) => () => void;
}
export function createClock(initial = 0): Clock {
  let value = initial;
  const listeners = new Set<() => void>();
  return {
    get: () => value,
    set(next) {
      if (next === value) return;
      value = next;
      listeners.forEach(listener => listener());
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
export const useClock = (clock: Clock) => useSyncExternalStore(clock.subscribe, clock.get, clock.get);

// ---- Clip-Video -------------------------------------------------------------------------------------------------------
function ClipVideo({
  element,
  clip,
  local,
  playing,
  muted,
}: {
  element: Extract<FlyerElement, { type: "image" }>;
  clip: Clip;
  local: number;
  playing: boolean;
  muted: boolean;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  const target = clipTime(clip, local);
  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    video.playbackRate = clip.speed ?? 1;
    video.volume = Math.max(0, Math.min(1, clip.volume ?? 1));
    video.muted = muted || Boolean(clip.muted);
    const drift = Math.abs(video.currentTime - target);
    if (playing) {
      if (drift > 0.3) video.currentTime = target;
      if (video.paused) void video.play().catch(() => {});
    } else {
      if (!video.paused) video.pause();
      if (drift > 0.04) video.currentTime = target;
    }
  });
  useEffect(() => () => ref.current?.pause(), []);
  const { sx, sy, scale } = visibleSource(element.natural, element.crop, { w: element.w, h: element.h });
  return (
    <div
      className={styles.clipFrame}
      style={{
        width: element.w * S,
        height: element.h * S,
        borderRadius: Math.min(element.radius, element.w / 2, element.h / 2) * S,
      }}
    >
      <video
        ref={ref}
        src={clip.src}
        poster={element.src}
        preload="auto"
        playsInline
        muted={muted || clip.muted}
        style={{
          width: element.natural.w * scale * S,
          height: element.natural.h * scale * S,
          left: -sx * scale * S,
          top: -sy * scale * S,
        }}
      />
    </div>
  );
}

// ---- Szene ------------------------------------------------------------------------------------------------------------
function SceneLayer({
  panel,
  scene,
  local,
  spec,
  playing,
  muted,
  style,
  live,
}: {
  panel: FlyerPanel;
  scene: TimelineScene;
  local: number;
  spec: PanelSpec;
  playing: boolean;
  muted: boolean;
  style?: CSSProperties;
  /** Clips dieser Szene spielen (bei der ausblendenden Szene eines Übergangs: Standbild). */
  live: boolean;
}) {
  const page = { width: spec.width, height: spec.height };
  return (
    <div className={styles.sceneLayer} style={style}>
      <PanelBackground panel={panel} width={spec.width} height={spec.height} />
      {panel.elements
        .filter(element => !element.hidden)
        .map(element => {
          const state = motionAt(element.motion, local, scene.duration, page);
          if (!state.visible || state.opacity <= 0.001) return null;
          const camera = cameraAt(element.motion?.camera, local, scene.duration);
          const { l, t, r, b } = state.clip;
          const transform = [
            state.dx || state.dy ? `translate(${state.dx * S}px, ${state.dy * S}px)` : "",
            state.rotate ? `rotate(${state.rotate}deg)` : "",
            state.scale !== 1 ? `scale(${state.scale})` : "",
            element.rotation ? `rotate(${element.rotation}deg)` : "",
          ]
            .filter(Boolean)
            .join(" ");
          const box: CSSProperties = {
            position: "absolute",
            left: element.x * S,
            top: element.y * S,
            width: element.w * S,
            height: element.type === "text" ? undefined : element.h * S,
            minHeight: element.type === "text" ? element.h * S : undefined,
            transform: transform || undefined,
            opacity: element.opacity * state.opacity,
            clipPath: l || t || r || b ? `inset(${t * 100}% ${r * 100}% ${b * 100}% ${l * 100}%)` : undefined,
            filter: state.blur > 0 ? `blur(${state.blur * S}px)` : undefined,
          };
          const clip = element.type === "image" ? element.video : undefined;
          const delay = motionDefaults(element.motion).delay;
          let content = clip ? (
            <ClipVideo
              element={element as Extract<FlyerElement, { type: "image" }>}
              clip={clip}
              local={Math.max(0, local - delay)}
              playing={playing && live && local >= delay}
              muted={muted}
            />
          ) : (
            <ElementContent element={element} />
          );
          if (camera.scale !== 1 && element.type === "image")
            content = (
              <div
                className={styles.cameraFrame}
                style={{ borderRadius: Math.min(element.radius, element.w / 2, element.h / 2) * S }}
              >
                <div
                  style={{
                    transform: `translate(${camera.x * element.w * S}px, ${camera.y * element.h * S}px) scale(${camera.scale})`,
                  }}
                >
                  {content}
                </div>
              </div>
            );
          return (
            <div key={element.id} style={box}>
              {content}
            </div>
          );
        })}
    </div>
  );
}

// ---- Musik ------------------------------------------------------------------------------------------------------------
function Music({ doc, time, playing, muted }: { doc: FlyerDocument; time: number; playing: boolean; muted: boolean }) {
  const ref = useRef<HTMLAudioElement>(null);
  const music = doc.video?.music;
  const total = timelineOf(doc).total;
  useEffect(() => {
    const audio = ref.current;
    if (!audio || !music) return;
    const target = (music.start ?? 0) + time;
    const volume = music.volume ?? 0.8;
    const fadeIn = music.fadeIn ?? 0;
    const fadeOut = music.fadeOut ?? 1.5;
    let level = volume;
    if (fadeIn > 0 && time < fadeIn) level *= time / fadeIn;
    if (fadeOut > 0 && time > total - fadeOut) level *= Math.max(0, (total - time) / fadeOut);
    if (music.duck !== false && clipSpeaks(doc, time)) level *= 0.25;
    audio.volume = Math.max(0, Math.min(1, level));
    audio.muted = muted;
    const drift = Math.abs(audio.currentTime - target);
    // Past the end of the track there is silence, as in the export; play() would start it again from the beginning.
    if (playing && !(target >= audio.duration)) {
      if (drift > 0.3) audio.currentTime = target;
      if (audio.paused) void audio.play().catch(() => {});
    } else if (!audio.paused) audio.pause();
  });
  useEffect(() => () => ref.current?.pause(), []);
  if (!music) return null;
  return <audio ref={ref} src={music.src} preload="auto" />;
}

/** Läuft zur Zeit t ein Clip mit Ton? (Für das Absenken der Musik.) */
function clipSpeaks(doc: FlyerDocument, t: number) {
  const { scene, local } = sceneAt(timelineOf(doc), t);
  return doc.panels[scene.index].elements.some(
    element =>
      element.type === "image" &&
      element.video &&
      !element.hidden &&
      !element.video.muted &&
      (element.video.volume ?? 1) > 0 &&
      local >= motionDefaults(element.motion).delay,
  );
}

// ---- Untertitel ------------------------------------------------------------------------------------------------------
function CaptionLayer({ doc, time, spec }: { doc: FlyerDocument; time: number; spec: PanelSpec }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const captions = doc.video?.captions;
  const width = Math.round(spec.width * S);
  const height = Math.round(spec.height * S);
  useEffect(() => {
    void loadCaptionFont(captions).then(() => {
      const canvas = ref.current;
      if (canvas) canvas.dataset.font = String(Date.now());
    });
  }, [captions?.font, captions?.weight]); // eslint-disable-line react-hooks/exhaustive-deps
  useLayoutEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const context = canvas.getContext("2d")!;
    context.clearRect(0, 0, width, height);
    drawCaptions(context, captions, time, width, height, S);
  });
  if (!captions?.items.length) return null;
  return <canvas ref={ref} className={styles.captions} width={width} height={height} aria-hidden="true" />;
}

// ---- Vorschau ---------------------------------------------------------------------------------------------------------
export function VideoPreview({
  doc,
  spec,
  clock,
  zoom,
  playing,
  muted,
  showCaptions = true,
}: {
  doc: FlyerDocument;
  spec: PanelSpec;
  clock: Clock;
  zoom: number;
  playing: boolean;
  muted: boolean;
  showCaptions?: boolean;
}) {
  const time = useClock(clock);
  const timeline = timelineOf(doc);
  const { scene, local } = sceneAt(timeline, time);
  const page = { width: spec.width, height: spec.height };
  const panel = doc.panels[scene.index];
  const inTransition = scene.index > 0 && scene.transition !== "none" && local < scene.transitionDuration;
  let current: CSSProperties | undefined;
  let previous: CSSProperties | undefined;
  if (inTransition) {
    const state = transitionAt(scene.transition, local / scene.transitionDuration, page);
    current = {
      opacity: state.opacity,
      transform: `translate(${state.dx * S}px, ${state.dy * S}px) scale(${state.scale})`,
      clipPath: state.clipRight > 0 ? `inset(0 ${state.clipRight * 100}% 0 0)` : undefined,
      filter: state.blur > 0 ? `blur(${state.blur * S}px)` : undefined,
    };
    previous = { opacity: state.oldOpacity, transform: `translate(${state.oldDx * S}px, ${state.oldDy * S}px)` };
  }
  const before = inTransition ? timeline.scenes[scene.index - 1] : null;
  return (
    <div className={styles.previewBox} style={{ width: spec.width * zoom, height: spec.height * zoom }}>
      <div
        className={styles.paper}
        style={{ width: spec.width * S, height: spec.height * S, transform: `scale(${zoom / S})` }}
      >
        {before && (
          <SceneLayer
            key={`old-${before.id}`}
            panel={doc.panels[before.index]}
            scene={before}
            local={before.duration - 0.001}
            spec={spec}
            playing={playing}
            muted={muted}
            style={previous}
            live={false}
          />
        )}
        <SceneLayer
          key={scene.id}
          panel={panel}
          scene={scene}
          local={local}
          spec={spec}
          playing={playing}
          muted={muted}
          style={current}
          live
        />
        {showCaptions && <CaptionLayer doc={doc} time={time} spec={spec} />}
      </div>
      <Music doc={doc} time={time} playing={playing} muted={muted} />
    </div>
  );
}

// ---- Abspielen ----------------------------------------------------------------------------------------------------------
/** Lässt die Uhr in Echtzeit laufen, solange `playing`. Am Ende: von vorn (loop) oder anhalten. */
export function usePlayback(clock: Clock, total: number, playing: boolean, loop: boolean, onEnd: () => void) {
  const endRef = useRef(onEnd);
  endRef.current = onEnd;
  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    let last = performance.now();
    if (clock.get() >= total - 0.05) clock.set(0);
    const tick = (now: number) => {
      const next = clock.get() + (now - last) / 1000;
      last = now;
      if (next >= total) {
        if (loop) clock.set(0);
        else {
          clock.set(total);
          endRef.current();
          return;
        }
      } else clock.set(next);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [clock, total, playing, loop]);
}
