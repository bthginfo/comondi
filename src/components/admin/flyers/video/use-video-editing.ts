"use client";

// Alles, was der Editor im Videomodus tut: Abspielen, Zeit setzen, Szenen, Animationen, Clips, Musik, Untertitel.

import { useEffect, useMemo, useRef, useState, type MutableRefObject } from "react";
import type { PanelSpec } from "@/lib/flyers/formats";
import type { FlyerDocument, FlyerElement, FlyerPanel } from "@/lib/flyers/schema";
import type { MediaAsset } from "@/lib/types";
import {
  autoAnimate,
  clipLength,
  motionDefaults,
  round,
  sceneAt,
  sceneDuration,
  timelineOf,
  type AnimationStyle,
  type Captions,
  type Clip,
  type Motion,
  type Music,
  type Scene,
} from "@/lib/flyers/video";
import { useFlyerText } from "../i18n";
import { uploadToMediaLibrary } from "../image-picker";
import { createClock, usePlayback } from "./player";

type Commit = (next: FlyerDocument, key?: string) => void;

/** Entfernt Standardwerte, damit die JSON-Datei übersichtlich bleibt. */
function tidyMotion(motion: Motion): Motion | undefined {
  const result: Motion = {};
  if (motion.in && motion.in !== "none") result.in = motion.in;
  if (motion.delay) result.delay = motion.delay;
  if (motion.duration !== undefined && motion.in && motion.in !== "none" && motion.duration !== 0.6)
    result.duration = motion.duration;
  if (motion.out && motion.out !== "none") result.out = motion.out;
  if (motion.outDuration !== undefined && motion.out && motion.out !== "none" && motion.outDuration !== 0.5)
    result.outDuration = motion.outDuration;
  if (motion.loop && motion.loop !== "none") result.loop = motion.loop;
  if (motion.camera && motion.camera !== "none") result.camera = motion.camera;
  return Object.keys(result).length ? result : undefined;
}

const withoutKey = <T extends object, K extends keyof T>(value: T, key: K): Omit<T, K> => {
  const copy = { ...value };
  delete copy[key];
  return copy;
};

export function useVideoEditing({
  doc,
  docRef,
  commit,
  panelId,
  spec,
  selectPanel,
  setSelection,
  toast,
  onMediaUploaded,
}: {
  doc: FlyerDocument | null;
  docRef: MutableRefObject<FlyerDocument | null>;
  commit: Commit;
  panelId: string;
  spec: PanelSpec | undefined;
  selectPanel: (id: string) => void;
  setSelection: (ids: string[]) => void;
  toast: (text: string, error?: boolean) => void;
  onMediaUploaded: (asset: MediaAsset) => void;
}) {
  const { t } = useFlyerText();
  const clock = useMemo(() => createClock(0), []);
  const [playing, setPlaying] = useState(false);
  const [scrubbing, setScrubbing] = useState(false);
  const [muted, setMuted] = useState(false);
  const [loop, setLoop] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const total = doc?.video ? timelineOf(doc).total : 0;
  const panelRef = useRef(panelId);
  panelRef.current = panelId;

  /** Nach Pause/Springen: die Szene unter der Abspielposition zum Bearbeiten öffnen. */
  function followPlayhead() {
    const current = docRef.current;
    if (!current?.video) return;
    const { scene } = sceneAt(timelineOf(current), clock.get());
    if (scene && scene.id !== panelRef.current) selectPanel(scene.id);
  }
  usePlayback(clock, total, playing, loop, () => {
    setPlaying(false);
    followPlayhead();
  });

  // Clips von der Kommandozeile haben ein Platzhalter-Vorschaubild: einmal durch ein echtes Standbild ersetzen.
  const placeholders = (doc?.panels ?? [])
    .flatMap(panel => panel.elements)
    .filter(element => element.type === "image" && element.video && /-vorschau\.svg$/i.test(element.src))
    .map(element => element.id)
    .join(",");
  const postersTried = useRef(new Set<string>());
  useEffect(() => {
    // Beim Export ohne Klicken (npm run export) erledigt das der Export selbst.
    if (!placeholders || postersTried.current.has(placeholders) || navigator.webdriver) return;
    postersTried.current.add(placeholders);
    void (async () => {
      const current = docRef.current;
      if (!current) return;
      const { realPosters, withPosters } = await import("./clips");
      const posters = await realPosters(current);
      if (!posters.size) return;
      const latest = docRef.current;
      if (latest) commit(withPosters(latest, posters), "posters");
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [placeholders]);

  const mapPanels = (fn: (panel: FlyerPanel, index: number) => FlyerPanel, key = "") => {
    const current = docRef.current;
    if (!current) return;
    commit({ ...current, panels: current.panels.map(fn) }, key);
  };
  const mapElements = (target: string, fn: (element: FlyerElement) => FlyerElement, key = "") =>
    mapPanels(panel => (panel.id === target ? { ...panel, elements: panel.elements.map(fn) } : panel), key);

  const setVideo = (patch: Partial<NonNullable<FlyerDocument["video"]>>, remove?: "music" | "captions", key = "") => {
    const current = docRef.current;
    if (!current?.video) return;
    let video = { ...current.video, ...patch };
    if (remove) video = withoutKey(video, remove);
    commit({ ...current, video }, key);
  };

  return {
    clock,
    playing,
    scrubbing,
    muted,
    loop,
    busy,
    total,
    setMuted,
    setLoop,
    play() {
      setScrubbing(false);
      setPlaying(true);
    },
    pause() {
      setPlaying(false);
      followPlayhead();
    },
    toggle() {
      if (playing) {
        setPlaying(false);
        followPlayhead();
      } else setPlaying(true);
    },
    seek(time: number, scrub: boolean) {
      clock.set(Math.max(0, Math.min(time, total)));
      setScrubbing(scrub);
      if (!scrub) followPlayhead();
    },
    selectScene(id: string) {
      const current = docRef.current;
      if (!current) return;
      setPlaying(false);
      const scene = timelineOf(current).scenes.find(entry => entry.id === id);
      if (scene) clock.set(scene.start);
      if (id !== panelRef.current) selectPanel(id);
    },
    selectElement(target: string, elementId: string) {
      if (target !== panelRef.current) selectPanel(target);
      setPlaying(false);
      setSelection([elementId]);
    },
    /** Spielt die aktuelle Szene von vorn ab. */
    previewScene() {
      const current = docRef.current;
      if (!current) return;
      const scene = timelineOf(current).scenes.find(entry => entry.id === panelRef.current);
      clock.set(scene ? scene.start : 0);
      setPlaying(true);
    },
    setScene(target: string, patch: Partial<Scene>, key = "") {
      mapPanels(panel => {
        if (panel.id !== target) return panel;
        const scene: Scene = { duration: sceneDuration(panel), ...panel.scene, ...patch };
        if (scene.transition === undefined) delete scene.transition;
        if (scene.transitionDuration === undefined) delete scene.transitionDuration;
        return { ...panel, scene };
      }, key);
    },
    setSceneAll(patch: Partial<Scene>) {
      mapPanels((panel, index) => {
        const scene: Scene = { ...panel.scene, duration: patch.duration ?? sceneDuration(panel) };
        if (index > 0 && patch.transition) scene.transition = patch.transition;
        if (index > 0 && patch.transitionDuration) scene.transitionDuration = patch.transitionDuration;
        return { ...panel, scene };
      });
      toast(t("Für alle Szenen übernommen."));
    },
    setMotion(patches: Record<string, Partial<Motion>>, key = "", target = panelRef.current) {
      mapElements(
        target,
        element => {
          const patch = patches[element.id];
          if (!patch) return element;
          const motion = tidyMotion({ ...element.motion, ...patch });
          const next = { ...element } as FlyerElement;
          if (motion) next.motion = motion;
          else delete next.motion;
          return next;
        },
        key,
      );
    },
    setClip(elementId: string, patch: Partial<Clip>, key = "") {
      mapElements(
        panelRef.current,
        element => {
          if (element.id !== elementId || element.type !== "image" || !element.video) return element;
          const video = { ...element.video, ...patch } as Clip;
          for (const name of Object.keys(video) as (keyof Clip)[]) if (video[name] === undefined) delete video[name];
          return { ...element, video };
        },
        key,
      );
    },
    clipToScene(elementId: string) {
      const current = docRef.current;
      const panel = current?.panels.find(entry => entry.id === panelRef.current);
      const element = panel?.elements.find(entry => entry.id === elementId);
      if (!panel || element?.type !== "image" || !element.video) return;
      const length = clipLength(element.video);
      if (!length) return toast(t("Die Länge des Clips ist unbekannt."), true);
      const duration = Math.min(120, Math.max(0.5, round(length + motionDefaults(element.motion).delay, 1)));
      mapPanels(entry => (entry.id === panel.id ? { ...entry, scene: { ...entry.scene, duration } } : entry));
      toast(t("Szene ist jetzt {duration} s lang.", { duration: String(duration).replace(".", ",") }));
    },
    clipToImage(elementId: string) {
      mapElements(panelRef.current, element =>
        element.id === elementId && element.type === "image" ? (withoutKey(element, "video") as FlyerElement) : element,
      );
    },
    setCaptions(captions: Captions | undefined, key = "") {
      if (captions) setVideo({ captions }, undefined, key);
      else setVideo({}, "captions");
    },
    setMusic(music: Music | undefined, key = "") {
      if (music) setVideo({ music }, undefined, key);
      else setVideo({}, "music");
    },
    setFps(fps: 24 | 25 | 30 | 60) {
      setVideo({ fps });
    },
    enableVideo() {
      const current = docRef.current;
      if (!current || current.video) return;
      commit({ ...current, video: { fps: 30 } });
      clock.set(0);
      toast(t("Videomodus an: Jede Seite ist eine Szene. Unten ist die Zeitleiste – Leertaste spielt ab."));
    },
    disableVideo() {
      const current = docRef.current;
      if (!current?.video) return;
      setPlaying(false);
      commit(withoutKey(current, "video") as FlyerDocument);
      toast(t("Videomodus aus. Animationen bleiben gespeichert, falls Sie ihn wieder einschalten."));
    },
    autoAnimateDoc(style: AnimationStyle | "aus") {
      const current = docRef.current;
      if (!current || !spec) return;
      if (style === "aus") {
        commit({
          ...current,
          panels: current.panels.map(panel => ({
            ...panel,
            elements: panel.elements.map(element => withoutKey(element, "motion") as FlyerElement),
          })),
        });
        toast(t("Alle Animationen entfernt."));
        return;
      }
      commit(autoAnimate(current, style, { width: spec.width, height: spec.height }));
      clock.set(0);
      setPlaying(true);
      toast(t("Animiert – so sieht es aus. Einzelne Elemente können Sie rechts anpassen."));
    },
    /** Video hochladen, Vorschaubild erzeugen und als Clip in die aktuelle Szene setzen. */
    async addClipFile(file: File) {
      const current = docRef.current;
      if (!current?.video || !spec) return;
      const target = panelRef.current;
      try {
        const { uploadAvFile } = await import("./dialogs");
        setBusy(t("Video wird geladen … {percent} %", { percent: 0 }));
        const asset = await uploadAvFile(file, fraction =>
          setBusy(t("Video wird geladen … {percent} %", { percent: Math.round(fraction * 100) })),
        );
        onMediaUploaded(asset);
        setBusy(t("Video wird geprüft …"));
        const { inspectClip, posterOf } = await import("./clips");
        const info = await inspectClip(asset.url);
        const poster = await posterOf(asset.url, Math.min(0.5, info.length / 3));
        const base = asset.name.replace(/\.[^.]+$/, "");
        const posterAsset = await uploadToMediaLibrary(
          new File([poster.blob], `${base}-vorschau.jpg`, { type: "image/jpeg" }),
        );
        onMediaUploaded(posterAsset);
        const natural = { w: poster.width, h: poster.height };
        const pageRatio = spec.width / spec.height;
        const clipRatio = natural.w / natural.h;
        // Hochkant-Clip auf hohem Format (oder ähnliches Verhältnis): füllt die Seite, der Rand wird beschnitten.
        // Querformat-Clip auf Hochformat: volle Breite, mittig.
        const fill = clipRatio <= pageRatio * 1.2;
        const w = spec.width;
        const h = fill ? spec.height : round(Math.min(spec.height, spec.width / clipRatio), 2);
        const element: FlyerElement = {
          id: `clip-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`,
          type: "image",
          x: 0,
          y: fill ? 0 : round((spec.height - h) / 2, 2),
          w,
          h,
          rotation: 0,
          opacity: 1,
          src: posterAsset.url,
          natural,
          crop: { zoom: 1, x: 0.5, y: 0.5 },
          radius: 0,
          alt: base.slice(0, 300),
          video: { src: asset.url, length: round(info.length, 2), ...(info.audio ? {} : { muted: true }) },
        };
        const latest = docRef.current ?? current;
        commit({
          ...latest,
          panels: latest.panels.map(panel => {
            if (panel.id !== target) return panel;
            // Füllt der Clip die Seite, kommt er nach hinten (Texte bleiben lesbar darüber).
            const elements = fill ? [element, ...panel.elements] : [...panel.elements, element];
            // Szene ohne eigene Länge: so lang wie der Clip (höchstens 60 s).
            const scene = panel.scene ?? { duration: Math.min(60, Math.max(1, round(info.length, 1))) };
            return { ...panel, elements, scene };
          }),
        });
        setSelection([element.id]);
        toast(
          fill
            ? t("Clip eingefügt – füllt die Szene. Rechts: zuschneiden, Ton, Tempo.")
            : t("Clip eingefügt. Rechts: zuschneiden, Ton, Tempo."),
        );
      } catch (problem) {
        toast(problem instanceof Error ? t(problem.message) : String(problem), true);
      } finally {
        setBusy(null);
      }
    },
    /** Musik aus einer Datei (z. B. per Drag & Drop). */
    async addMusicFile(file: File) {
      try {
        const { uploadAvFile } = await import("./dialogs");
        setBusy(t("Musik wird geladen …"));
        const asset = await uploadAvFile(file, fraction =>
          setBusy(t("Musik wird geladen … {percent} %", { percent: Math.round(fraction * 100) })),
        );
        onMediaUploaded(asset);
        const { audioLength } = await import("./clips");
        const length = round(await audioLength(asset.url), 2);
        setVideo({
          music: { src: asset.url, name: asset.name, length, volume: 0.8, fadeIn: 0.5, fadeOut: 1.5, duck: true },
        });
        toast(t("Musik hinzugefügt. Lautstärke und Ausblenden: unten „Musik“."));
      } catch (problem) {
        toast(problem instanceof Error ? t(problem.message) : String(problem), true);
      } finally {
        setBusy(null);
      }
    },
  };
}
