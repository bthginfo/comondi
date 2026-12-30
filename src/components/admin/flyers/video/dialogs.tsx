"use client";

// Dialoge im Videomodus: Musik und Untertitel.

import { CircleAlert, Download, Music2, Pause, Play, Plus, Trash2, Upload } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { FlyerFontId } from "@/lib/flyers/fonts";
import type { FlyerDocument } from "@/lib/flyers/schema";
import type { MediaAsset } from "@/lib/types";
import {
  CAPTION_STYLES,
  CAPTION_STYLE_LABELS,
  DEFAULT_CAPTIONS,
  captionsFromText,
  formatTime,
  parseSubtitles,
  round,
  timelineOf,
  toSrt,
  type Captions,
  type Music,
} from "@/lib/flyers/video";
import { Button, Modal, Notice, Toggle, errorMessage } from "../../admin-ui";
import { ColorField, NumberField, SliderField } from "../controls";
import { FontPicker } from "../font-picker";
import { useFlyerText } from "../i18n";
import { SecondsInput } from "./seconds-input";
import { drawCaptions, loadCaptionFont } from "./captions";
import { audioLength } from "./clips";
import fs from "../flyers.module.css";
import styles from "./video.module.css";

export { uploadAvFile } from "./upload";
import { uploadAvFile } from "./upload";

// ---- Musik ------------------------------------------------------------------------------------------------------------
export function MusicDialog({
  doc,
  media,
  onMediaUploaded,
  onChange,
  onClose,
}: {
  doc: FlyerDocument;
  media: MediaAsset[];
  onMediaUploaded: (asset: MediaAsset) => void;
  onChange: (music: Music | undefined, key?: string) => void;
  onClose: () => void;
}) {
  const { t } = useFlyerText();
  const music = doc.video?.music;
  const total = timelineOf(doc).total;
  const tracks = media.filter(asset => asset.type.startsWith("audio/"));
  const [busy, setBusy] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [listening, setListening] = useState(false);
  const audio = useRef<HTMLAudioElement>(null);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => () => audio.current?.pause(), []);

  async function choose(src: string, name?: string) {
    setError("");
    let length: number | undefined;
    try {
      length = round(await audioLength(src), 2);
    } catch (problem) {
      setError(errorMessage(problem, t));
      return;
    }
    onChange({ volume: 0.8, fadeIn: 0.5, fadeOut: 1.5, duck: true, ...music, src, name, length, start: 0 });
  }
  async function upload(file: File) {
    setError("");
    setBusy(0);
    try {
      const asset = await uploadAvFile(file, value => setBusy(value));
      onMediaUploaded(asset);
      await choose(asset.url, asset.name);
    } catch (problem) {
      setError(errorMessage(problem, t));
    } finally {
      setBusy(null);
    }
  }
  function listen() {
    const player = audio.current;
    if (!player || !music) return;
    if (listening) {
      player.pause();
      setListening(false);
      return;
    }
    player.currentTime = music.start ?? 0;
    player.volume = music.volume ?? 0.8;
    void player.play();
    setListening(true);
  }
  const patch = (value: Partial<Music>, key?: string) => music && onChange({ ...music, ...value }, key);

  const missing = music?.length === undefined ? 0 : total - (music.length - (music.start ?? 0));
  const uploadButton = (primary: boolean) => (
    <Button variant={primary ? "primary" : "default"} onClick={() => input.current?.click()} busy={busy !== null}>
      <Upload size={17} strokeWidth={1.75} aria-hidden="true" />
      {busy !== null ? t("Lädt … {percent} %", { percent: Math.round(busy * 100) }) : t("Musikdatei hochladen")}
    </Button>
  );

  return (
    <Modal
      title={t("Musik")}
      description={t(
        "Eine Musikdatei läuft unter dem ganzen Video. Verwenden Sie nur Musik, für die Sie die Nutzungsrechte besitzen.",
      )}
      onClose={onClose}
      busy={busy !== null}
      help="flyer-music"
      footer={
        music || tracks.length ? (
          <>
            {music && (
              <Button variant="danger" onClick={() => onChange(undefined)}>
                <Trash2 size={15} aria-hidden="true" /> {t("Musik entfernen")}
              </Button>
            )}
            <Button variant="primary" onClick={onClose}>
              {t("Fertig")}
            </Button>
          </>
        ) : undefined
      }
    >
      <div className={styles.dialogGrid}>
        {error && <Notice tone="error">{error}</Notice>}
        <input
          ref={input}
          type="file"
          hidden
          accept="audio/mpeg,audio/mp4,audio/aac,audio/wav,audio/x-wav,audio/ogg,.mp3,.m4a,.aac,.wav,.ogg"
          onChange={event => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) void upload(file);
          }}
        />
        {tracks.length ? (
          <>
            <div className={styles.list} role="list" aria-label={t("Musik in der Mediathek")}>
              {tracks.map(asset => (
                <button
                  key={asset.id}
                  type="button"
                  className={styles.listItem}
                  aria-pressed={music?.src === asset.url}
                  onClick={() => void choose(asset.url, asset.name)}
                >
                  <Music2 size={20} strokeWidth={1.75} aria-hidden="true" />
                  <span>
                    <strong>{asset.name}</strong>
                    <small>
                      {(asset.size / 1024 / 1024).toFixed(1)} MB
                      {music?.src === asset.url && music.length !== undefined && `, ${formatTime(music.length)}`}
                    </small>
                  </span>
                </button>
              ))}
            </div>
            <div className={styles.under}>
              {uploadButton(false)}
              <span className={styles.muted}>{t("MP3, M4A, WAV oder OGG")}</span>
            </div>
          </>
        ) : (
          <div className={styles.blank}>
            <p>{t("Noch keine Musik in der Mediathek.")}</p>
            {uploadButton(true)}
            <span>{t("MP3, M4A, WAV oder OGG")}</span>
          </div>
        )}
        {music && (
          <section className={fs.group}>
            <audio ref={audio} src={music.src} onEnded={() => setListening(false)} />
            <div className={styles.listen}>
              <button
                type="button"
                className={styles.play}
                onClick={listen}
                aria-label={listening ? t("Stopp") : t("Probehören")}
              >
                {listening ? (
                  <Pause size={17} fill="currentColor" aria-hidden="true" />
                ) : (
                  <Play size={17} fill="currentColor" aria-hidden="true" />
                )}
              </button>
              <SliderField
                label="Lautstärke"
                value={music.volume ?? 0.8}
                min={0}
                max={1}
                step={0.05}
                format={value => `${Math.round(value * 100)} %`}
                onChange={value => patch({ volume: value }, "music-volume")}
              />
            </div>
            {missing > 0 ? (
              <p className={styles.warn}>
                <CircleAlert size={17} strokeWidth={1.75} aria-hidden="true" />
                <span>
                  {t(
                    "Die Musik endet vor dem Video ({time} fehlen). Kürzer schneiden oder ein längeres Stück wählen.",
                    {
                      time: formatTime(missing),
                    },
                  )}
                </span>
              </p>
            ) : (
              music.length !== undefined && (
                <span className={styles.muted}>
                  {t("Musik {music}, Video {video}", { music: formatTime(music.length), video: formatTime(total) })}
                </span>
              )
            )}
            <details className="cms-details">
              <summary>{t("Genauer einstellen")}</summary>
              <div className={fs.fine}>
                <div className={fs.numberRow}>
                  <NumberField
                    label="Ab Sekunde"
                    unit="s"
                    value={music.start ?? 0}
                    min={0}
                    max={Math.max(0, (music.length ?? 3600) - 1)}
                    step={0.5}
                    onChange={value => patch({ start: round(value, 2) })}
                  />
                  <NumberField
                    label="Einblenden"
                    unit="s"
                    value={music.fadeIn ?? 0}
                    min={0}
                    max={10}
                    step={0.5}
                    onChange={value => patch({ fadeIn: round(value, 2) })}
                  />
                  <NumberField
                    label="Ausblenden am Ende"
                    unit="s"
                    value={music.fadeOut ?? 1.5}
                    min={0}
                    max={10}
                    step={0.5}
                    onChange={value => patch({ fadeOut: round(value, 2) })}
                  />
                </div>
                <Toggle
                  label={t("Leiser, wenn ein Clip Ton hat")}
                  hint={t("Sprache im Video bleibt verständlich.")}
                  checked={music.duck !== false}
                  onChange={value => patch({ duck: value })}
                />
              </div>
            </details>
          </section>
        )}
        <p className={styles.muted}>
          {t(
            "Tipp: Instagram und TikTok bieten eigene lizenzierte Musik in der App – dann hier ohne Musik exportieren und dort hinzufügen.",
          )}
        </p>
      </div>
    </Modal>
  );
}

// ---- Untertitel ---------------------------------------------------------------------------------------------------------
function StylePreview({ captions, sampleText }: { captions: Captions; sampleText: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let alive = true;
    void loadCaptionFont(captions).then(() => {
      const canvas = ref.current;
      if (!canvas || !alive) return;
      const context = canvas.getContext("2d")!;
      context.clearRect(0, 0, canvas.width, canvas.height);
      // Shown larger than in the video, so the look can be told apart on a small card.
      const size = captions.style === "wort" ? 30 : captions.style === "kino" ? 40 : 34;
      const sample = { ...captions, y: 0.5, size, items: [{ start: 0, end: 1, text: sampleText }] };
      drawCaptions(context, sample, 0.45, canvas.width, canvas.height, canvas.width / 120);
    });
    return () => {
      alive = false;
    };
  });
  return <canvas ref={ref} width={240} height={150} aria-hidden="true" />;
}

export function CaptionsDialog({
  doc,
  brandFont,
  brandAccent,
  usedFonts,
  onChange,
  onClose,
}: {
  doc: FlyerDocument;
  brandFont: string;
  brandAccent: string;
  usedFonts: FlyerFontId[];
  onChange: (captions: Captions | undefined, key?: string) => void;
  onClose: () => void;
}) {
  const { t } = useFlyerText();
  const total = timelineOf(doc).total;
  const captions = doc.video?.captions ?? null;
  const base = captions ?? DEFAULT_CAPTIONS(brandFont, brandAccent);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const file = useRef<HTMLInputElement>(null);
  // `key`: typing, sliders and the colour picker become one undo step instead of one per change.
  const set = (patch: Partial<Captions>, key?: string) => onChange({ ...base, ...patch }, key);
  const setItem = (index: number, patch: Partial<Captions["items"][number]>) =>
    set(
      { items: base.items.map((entry, position) => (position === index ? { ...entry, ...patch } : entry)) },
      `cap-${Object.keys(patch).join()}-${index}`,
    );

  async function importFile(chosen: File) {
    setError("");
    const items = parseSubtitles(await chosen.text());
    if (!items.length) {
      setError(t("In der Datei wurden keine Untertitel gefunden. Erwartet wird SRT oder VTT."));
      return;
    }
    set({ items: items.filter(item => item.start < MAX).slice(0, 1000) });
  }
  const MAX = 600;
  function download() {
    const blob = new Blob([toSrt(base.items)], { type: "text/plain;charset=utf-8" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "untertitel.srt";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }

  const fromText = (
    <>
      <textarea
        className={styles.textArea}
        aria-label={t("Aus Text erzeugen")}
        value={text}
        onChange={event => setText(event.target.value)}
        placeholder={t("Heute zeigen wir Ihnen drei Tipps für …")}
      />
      <p className={styles.muted}>
        {t("Das Studio teilt den Text in kurze Häppchen und verteilt sie über das ganze Video ({time}).", {
          time: formatTime(total),
        })}
      </p>
    </>
  );
  const create = (
    <button
      type="button"
      className={fs.small}
      disabled={!text.trim()}
      onClick={() => {
        set({ items: captionsFromText(text, 0, total) });
        setText("");
      }}
    >
      {base.items.length ? t("Untertitel erzeugen (ersetzt die Liste)") : t("Untertitel erzeugen")}
    </button>
  );

  return (
    <Modal
      wide
      help="flyer-captions"
      title={t("Untertitel")}
      description={t("Untertitel werden fest ins Video gebrannt – ideal, weil viele ohne Ton schauen.")}
      onClose={onClose}
      footer={
        <>
          {captions && (
            <Button variant="danger" onClick={() => onChange(undefined)}>
              <Trash2 size={15} aria-hidden="true" /> {t("Alle Untertitel entfernen")}
            </Button>
          )}
          <Button variant="primary" onClick={onClose}>
            {t("Fertig")}
          </Button>
        </>
      }
    >
      <div className={styles.dialogGrid}>
        {error && <Notice tone="error">{error}</Notice>}
        <div className={styles.styleGrid} role="group" aria-label={t("Stil der Untertitel")}>
          {CAPTION_STYLES.map(style => (
            <button
              key={style}
              type="button"
              className={styles.styleCard}
              aria-pressed={base.style === style}
              onClick={() => set({ style })}
            >
              <StylePreview captions={{ ...base, style }} sampleText={t("So sieht es aus")} />
              {t(CAPTION_STYLE_LABELS[style])}
            </button>
          ))}
        </div>

        <section className={fs.group}>
          <h3>{base.items.length ? t("Texte ({count})", { count: base.items.length }) : t("Aus Text erzeugen")}</h3>
          {base.items.length > 0 ? (
            <div className={styles.captionRows}>
              {base.items.map((item, index) => (
                <div key={index} className={styles.captionRow}>
                  <SecondsInput
                    label={t("Start in Sekunden")}
                    value={item.start}
                    min={0}
                    max={round(Math.max(0, item.end - 0.1), 2)}
                    onChange={start => setItem(index, { start })}
                  />
                  <SecondsInput
                    label={t("Ende in Sekunden")}
                    value={item.end}
                    min={round(item.start + 0.1, 2)}
                    onChange={end => setItem(index, { end })}
                  />
                  <input
                    aria-label={t("Text")}
                    value={item.text}
                    maxLength={300}
                    onChange={event => event.target.value.trim() && setItem(index, { text: event.target.value })}
                  />
                  <button
                    type="button"
                    className={styles.iconButton}
                    aria-label={t("Untertitel löschen")}
                    onClick={() => set({ items: base.items.filter((_, position) => position !== index) })}
                  >
                    <Trash2 size={17} strokeWidth={1.75} aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          ) : (
            fromText
          )}
          <div className={fs.buttonRow}>
            {!base.items.length && create}
            <button
              type="button"
              className={fs.small}
              onClick={() => {
                const last = base.items[base.items.length - 1];
                const start = last ? Math.min(last.end, Math.max(0, total - 1)) : 0;
                set({
                  items: [
                    ...base.items,
                    { start: round(start, 2), end: round(Math.min(total, start + 2), 2), text: t("Neuer Untertitel") },
                  ],
                });
              }}
            >
              <Plus size={16} strokeWidth={1.75} aria-hidden="true" /> {t("Zeile")}
            </button>
            <input
              ref={file}
              type="file"
              hidden
              accept=".srt,.vtt,text/vtt,application/x-subrip,text/plain"
              onChange={event => {
                const chosen = event.target.files?.[0];
                event.target.value = "";
                if (chosen) void importFile(chosen);
              }}
            />
            <button type="button" className={fs.small} onClick={() => file.current?.click()}>
              <Upload size={16} strokeWidth={1.75} aria-hidden="true" /> {t("SRT/VTT laden")}
            </button>
            {base.items.length > 0 && (
              <button type="button" className={fs.small} onClick={download}>
                <Download size={16} strokeWidth={1.75} aria-hidden="true" /> {t("Als SRT speichern")}
              </button>
            )}
          </div>
          <p className={styles.muted}>
            {t(
              "Für Untertitel aus gesprochenem Ton: Datei mit einer KI oder App (z. B. CapCut, TikTok, Descript) als SRT erstellen und hier laden.",
            )}
          </p>
        </section>

        <div>
          {base.items.length > 0 && (
            <details className="cms-details">
              <summary>{t("Aus Text erzeugen")}</summary>
              <div className={styles.fromText}>
                {fromText}
                {create}
              </div>
            </details>
          )}
          <details className="cms-details">
            <summary>{t("Genauer einstellen")}</summary>
            <div className={fs.fine}>
              <div className={styles.row}>
                <div>
                  <FontPicker
                    value={base.font as FlyerFontId}
                    mixed={false}
                    used={usedFonts}
                    onChange={value => set({ font: value })}
                  />
                </div>
                <NumberField
                  label="Größe"
                  unit="pt"
                  value={base.size}
                  min={8}
                  max={120}
                  step={1}
                  onChange={value => set({ size: value }, "cap-size")}
                />
                <NumberField
                  label="Schriftstärke"
                  value={base.weight}
                  min={100}
                  max={900}
                  step={100}
                  onChange={value => set({ weight: Math.round(value / 100) * 100 })}
                />
              </div>
              <div className={styles.colors}>
                <ColorField
                  label="Textfarbe"
                  value={base.color}
                  onChange={value => value && set({ color: value }, "cap-color")}
                />
                <ColorField
                  label={base.style === "box" ? "Fläche" : "Hervorhebung"}
                  value={base.accent}
                  onChange={value => value && set({ accent: value }, "cap-accent")}
                />
              </div>
              <div>
                <SliderField
                  label="Höhe im Bild"
                  value={base.y}
                  min={0.05}
                  max={0.95}
                  step={0.01}
                  format={value => (value < 0.35 ? t("oben") : value > 0.65 ? t("unten") : t("Mitte"))}
                  onChange={value => set({ y: round(value, 2) }, "cap-y")}
                />
                <p className={styles.muted}>
                  {t(
                    "Bei Reels und TikToks liegt unten die App-Beschriftung: Untertitel etwa bei 60–75 % der Höhe sind sicher.",
                  )}
                </p>
              </div>
              <Toggle
                label={t("GROSSBUCHSTABEN")}
                checked={Boolean(base.uppercase)}
                onChange={value => set({ uppercase: value || undefined })}
              />
            </div>
          </details>
        </div>
      </div>
    </Modal>
  );
}
