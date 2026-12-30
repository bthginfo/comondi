"use client";

// Abschnitte der Seitenleiste im Videomodus: „Animation“ (Element), „Videoclip“ (Clip) und „Szene“ (nichts ausgewählt).

import { Film, ImageIcon, ListOrdered, Play, Timer } from "lucide-react";
import type { FlyerDocument, FlyerElement, FlyerPanel } from "@/lib/flyers/schema";
import {
  CAMERA_LABELS,
  CAMERA_MOVES,
  ENTER_ANIMATIONS,
  ENTER_LABELS,
  EXIT_ANIMATIONS,
  EXIT_LABELS,
  LOOP_ANIMATIONS,
  LOOP_LABELS,
  TRANSITIONS,
  TRANSITION_LABELS,
  clipLength,
  formatTime,
  motionDefaults,
  round,
  sceneDuration,
  timelineOf,
  type Clip,
  type Motion,
  type Scene,
} from "@/lib/flyers/video";
import { Toggle } from "../../admin-ui";
import { NumberField, SelectField, SliderField } from "../controls";
import { useFlyerText } from "../i18n";
import fs from "../flyers.module.css";

export interface VideoInspectorProps {
  doc: FlyerDocument;
  panel: FlyerPanel;
  selected: FlyerElement[];
  onMotion: (patches: Record<string, Partial<Motion>>, key?: string) => void;
  onClip: (elementId: string, patch: Partial<Clip>, key?: string) => void;
  onScene: (patch: Partial<Scene>, key?: string) => void;
  onSceneAll: (patch: Partial<Scene>) => void;
  onPreviewScene: () => void;
  onFps: (fps: 24 | 25 | 30 | 60) => void;
  onClipToScene: (elementId: string) => void;
  onClipToImage: (elementId: string) => void;
  onDisableVideo: () => void;
}

const SPEEDS = ["0.25", "0.5", "0.75", "1", "1.25", "1.5", "2", "3"] as const;

export function VideoInspector(props: VideoInspectorProps) {
  const { selected } = props;
  const single = selected.length === 1 ? selected[0] : null;
  if (!selected.length) return <SceneSection {...props} />;
  return (
    <>
      {single?.type === "image" && single.video && <ClipSection {...props} element={single} clip={single.video} />}
      <MotionSection {...props} />
    </>
  );
}

function MotionSection({ selected, panel, onMotion, onPreviewScene }: VideoInspectorProps) {
  const { t } = useFlyerText();
  const first = motionDefaults(selected[0].motion);
  const same = <K extends keyof typeof first>(key: K) =>
    selected.every(element => motionDefaults(element.motion)[key] === first[key]);
  const length = sceneDuration(panel);
  const patchAll = (patch: Partial<Motion>, key?: string) =>
    onMotion(Object.fromEntries(selected.map(element => [element.id, patch])), key);
  const images = selected.every(element => element.type === "image" || element.type === "logo");
  return (
    <section className={fs.group} data-help="video-animation">
      <h3>{t("Animation")}</h3>
      <SelectField
        label="Erscheinen"
        value={first.in}
        mixed={!same("in")}
        options={ENTER_ANIMATIONS.map(value => ({ value, label: ENTER_LABELS[value] }))}
        onChange={value => patchAll({ in: value })}
      />
      <div className={fs.numberRow}>
        <NumberField
          label="Ab Sekunde"
          unit="s"
          value={first.delay}
          mixed={!same("delay")}
          min={0}
          max={Math.max(0, length - 0.2)}
          step={0.1}
          onChange={value => patchAll({ delay: round(value, 2) }, "motion-delay")}
        />
        <NumberField
          label="Dauer"
          unit="s"
          value={first.duration}
          mixed={!same("duration")}
          min={0.1}
          max={10}
          step={0.1}
          disabled={first.in === "none"}
          onChange={value => patchAll({ duration: round(value, 2) }, "motion-duration")}
        />
      </div>
      <SelectField
        label="Bewegung dazwischen"
        value={first.loop}
        mixed={!same("loop")}
        options={LOOP_ANIMATIONS.map(value => ({ value, label: LOOP_LABELS[value] }))}
        onChange={value => patchAll({ loop: value })}
      />
      {images && (
        <SelectField
          label="Kamerafahrt im Bild"
          value={first.camera}
          mixed={!same("camera")}
          options={CAMERA_MOVES.map(value => ({ value, label: CAMERA_LABELS[value] }))}
          onChange={value => patchAll({ camera: value })}
        />
      )}
      <SelectField
        label="Verschwinden am Szenenende"
        value={first.out}
        mixed={!same("out")}
        options={EXIT_ANIMATIONS.map(value => ({ value, label: EXIT_LABELS[value] }))}
        onChange={value => patchAll({ out: value })}
      />
      <div className={fs.buttonRow}>
        <button type="button" className={fs.small} onClick={onPreviewScene} data-action="preview-scene">
          <Play size={14} aria-hidden="true" /> {t("Szene ansehen")}
        </button>
        {selected.length > 1 && (
          <button
            type="button"
            className={fs.small}
            title={t("Die ausgewählten Elemente erscheinen nacheinander (von oben nach unten)")}
            onClick={() => {
              const order = [...selected].sort((a, b) => a.y - b.y || a.x - b.x);
              const base = first.delay;
              onMotion(
                Object.fromEntries(
                  order.map((element, index) => [
                    element.id,
                    {
                      delay: round(base + index * 0.25, 2),
                      in: motionDefaults(element.motion).in === "none" ? "rise" : motionDefaults(element.motion).in,
                    },
                  ]),
                ),
              );
            }}
          >
            <ListOrdered size={14} aria-hidden="true" /> {t("Nacheinander")}
          </button>
        )}
        {(first.in !== "none" ||
          first.out !== "none" ||
          first.loop !== "none" ||
          first.camera !== "none" ||
          first.delay > 0) && (
          <button
            type="button"
            className={fs.small}
            onClick={() => patchAll({ in: "none", out: "none", loop: "none", camera: "none", delay: 0 })}
          >
            {t("Keine Animation")}
          </button>
        )}
      </div>
      <p className={fs.hint}>
        {t("Tipp: Pro Szene 2–4 Bewegungen reichen. Wichtiges zuerst, ruhig 0,2–0,4 s versetzt.")}
      </p>
    </section>
  );
}

function ClipSection({
  element,
  clip,
  onClip,
  onClipToScene,
  onClipToImage,
}: VideoInspectorProps & { element: Extract<FlyerElement, { type: "image" }>; clip: Clip }) {
  const { t } = useFlyerText();
  const length = clip.length;
  const start = clip.start ?? 0;
  const end = clip.end ?? length ?? 0;
  const playing = clipLength(clip);
  return (
    <section className={fs.group} data-help="video-clip">
      <h3>
        <Film size={15} aria-hidden="true" style={{ verticalAlign: "-2px" }} /> {t("Videoclip")}
      </h3>
      <p className={fs.hint}>
        {length !== undefined
          ? t("Die Datei ist {length} lang, zu sehen sind {time}.", {
              length: formatTime(length),
              time: playing ? formatTime(playing) : "–",
            })
          : t("Länge unbekannt")}
      </p>
      <div className={fs.numberRow}>
        <NumberField
          label="Start bei"
          unit="s"
          value={start}
          min={0}
          max={Math.max(0, end - 0.1)}
          step={0.1}
          onChange={value => onClip(element.id, { start: round(Math.max(0, value), 2) }, "clip-start")}
        />
        <NumberField
          label="Ende bei"
          unit="s"
          value={end}
          min={start + 0.1}
          max={length ?? 3600}
          step={0.1}
          onChange={value => onClip(element.id, { end: round(value, 2) }, "clip-end")}
        />
      </div>
      <SliderField
        label="Lautstärke"
        value={clip.muted ? 0 : (clip.volume ?? 1)}
        min={0}
        max={1}
        step={0.05}
        format={value => `${Math.round(value * 100)} %`}
        onChange={value => onClip(element.id, { volume: value, muted: value === 0 ? true : undefined }, "clip-volume")}
      />
      <SelectField
        label="Tempo"
        value={String(clip.speed ?? 1) as (typeof SPEEDS)[number]}
        options={SPEEDS.map(value => ({
          value,
          label:
            value === "1"
              ? t("Normal")
              : Number(value) < 1
                ? t("{speed}× (Zeitlupe)", { speed: value.replace(".", ",") })
                : `${value.replace(".", ",")}×`,
        }))}
        onChange={value => onClip(element.id, { speed: Number(value) === 1 ? undefined : Number(value) })}
      />
      <Toggle
        label={t("Ton aus")}
        checked={Boolean(clip.muted)}
        onChange={value => onClip(element.id, { muted: value || undefined })}
      />
      <Toggle
        label={t("Wiederholen, solange die Szene läuft")}
        checked={Boolean(clip.loop)}
        onChange={value => onClip(element.id, { loop: value || undefined })}
      />
      <div className={fs.buttonRow}>
        <button
          type="button"
          className={fs.small}
          onClick={() => onClipToScene(element.id)}
          title={t("Szenenlänge = Länge des Clips")}
        >
          <Timer size={14} aria-hidden="true" /> {t("Szene so lang wie Clip")}
        </button>
        <button
          type="button"
          className={fs.small}
          onClick={() => onClipToImage(element.id)}
          title={t("Nur das Standbild behalten")}
        >
          <ImageIcon size={14} aria-hidden="true" /> {t("Als Standbild")}
        </button>
      </div>
      <p className={fs.hint}>{t("Ausschnitt und Zoom wie bei Bildern: doppelklicken und ziehen.")}</p>
    </section>
  );
}

function SceneSection({ doc, panel, onScene, onSceneAll, onPreviewScene, onFps, onDisableVideo }: VideoInspectorProps) {
  const { t } = useFlyerText();
  const timeline = timelineOf(doc);
  const index = doc.panels.findIndex(entry => entry.id === panel.id);
  const scene = timeline.scenes[index];
  return (
    <>
      <section className={fs.group} data-help="video-scene">
        <h3>{t("Szene {number} im Video", { number: index + 1 })}</h3>
        <NumberField
          label="Länge der Szene"
          unit="s"
          value={scene.duration}
          min={0.5}
          max={120}
          step={0.5}
          onChange={value => onScene({ duration: Math.max(0.5, Math.min(120, round(value, 1))) }, "scene-duration")}
        />
        {index > 0 ? (
          <>
            <SelectField
              label="Übergang von der Szene davor"
              value={scene.transition}
              options={TRANSITIONS.map(value => ({ value, label: TRANSITION_LABELS[value] }))}
              onChange={value => onScene({ transition: value })}
            />
            {scene.transition !== "none" && (
              <NumberField
                label="Dauer des Übergangs"
                unit="s"
                value={panel.scene?.transitionDuration ?? 0.4}
                min={0.1}
                max={2}
                step={0.1}
                onChange={value => onScene({ transitionDuration: round(value, 2) }, "scene-transition")}
              />
            )}
          </>
        ) : (
          <p className={fs.hint}>{t("Die erste Szene braucht keinen Übergang.")}</p>
        )}
        <div className={fs.buttonRow}>
          <button type="button" className={fs.small} onClick={onPreviewScene}>
            <Play size={14} aria-hidden="true" /> {t("Szene ansehen")}
          </button>
          <button
            type="button"
            className={fs.small}
            title={t("Länge und Übergang dieser Szene für alle Szenen übernehmen")}
            onClick={() =>
              onSceneAll({
                duration: scene.duration,
                transition: index > 0 ? scene.transition : undefined,
                transitionDuration: panel.scene?.transitionDuration,
              })
            }
          >
            {t("Für alle Szenen")}
          </button>
        </div>
      </section>
      <section className={fs.group}>
        <h3>{t("Video")}</h3>
        <p className={fs.hint}>
          {timeline.scenes.length === 1
            ? t("Eine Szene, {time}", { time: formatTime(timeline.total) })
            : t("{count} Szenen, zusammen {time}", { count: timeline.scenes.length, time: formatTime(timeline.total) })}
        </p>
        <SelectField
          label="Bilder pro Sekunde"
          value={String(doc.video?.fps ?? 30) as "24" | "25" | "30" | "60"}
          options={[
            { value: "30", label: "30 – Standard für Social Media" },
            { value: "25", label: "25 – PAL/TV" },
            { value: "24", label: "24 – Kino-Look" },
            { value: "60", label: "60 – sehr flüssig (größere Datei)" },
          ]}
          onChange={value => onFps(Number(value) as 24 | 25 | 30 | 60)}
        />
        <p className={fs.hint}>
          {t("Jede Seite ist eine Szene. Neue Szene: links „+ Seite“. Elemente anklicken, um sie zu animieren.")}
        </p>
        <button type="button" className={fs.linkButton} onClick={onDisableVideo}>
          {t("Videomodus ausschalten (wieder normales Design)")}
        </button>
      </section>
    </>
  );
}
