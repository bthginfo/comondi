"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import {
  Image as ImageIcon,
  Moon,
  PanelBottom,
  PanelLeft,
  PanelRight,
  PanelTop,
  RectangleHorizontal,
  RectangleVertical,
  Shuffle,
  Square,
  Sun,
  Undo2,
} from "lucide-react";
import { rgbToHex } from "@/lib/motif/color.mjs";
import { describeMotif, motifLabel, offeredKinds, offeredVariants } from "@/lib/motif/describe.mjs";
import { motifFocus } from "@/lib/motif/images.mjs";
import { motifGrounds, type MotifPalette } from "@/lib/motif/palette.mjs";
import { createRandom } from "@/lib/motif/random.mjs";
import { paletteFor } from "@/lib/theme";
import type { MediaAsset, WebsiteContent } from "@/lib/types";
import { Button, IconButton, Modal, Notice, errorMessage } from "./admin-ui";
import { Segmented } from "./admin-kit";
import { useAdminLanguage } from "./admin-language";
import { DURATION, prefersReducedMotion } from "./cms-motion";
import { useSiteContent } from "./area/site-context";
import {
  MotifCancelled,
  createMotifPress,
  motifFile,
  motifSample,
  paintMotif,
  type MotifPicture,
  type MotifPress,
  type Motive,
} from "./motif-press";
import styles from "./motif-studio.module.css";

type Calm = NonNullable<Motive["calm"]>;
type Tone = NonNullable<Motive["tone"]>;
type Composition = Omit<Motive, "width" | "height" | "calm" | "colors"> & { calm: Calm; colors: MotifPalette };
interface Size {
  width: number;
  height: number;
}
type Drawn = MotifPicture & { draft?: boolean; motive: Composition; size: Size };

const formats = {
  wide: { width: 1920, height: 1200 },
  square: { width: 1600, height: 1600 },
  tall: { width: 1440, height: 1800 },
} satisfies Record<string, Size>;
/** Names of the grounds (`motifGrounds`); the circle itself shows the colour. */
const grounds: Partial<Record<Tone, string>> = {
  light: "Heller Grund",
  primary: "Hauptfarbe",
  accent: "Akzentfarbe",
  dark: "Dunkler Grund",
};
const places: Record<Calm, string> = {
  left: "Links",
  right: "Rechts",
  top: "Oben",
  bottom: "Unten",
  none: "Kein Text",
};
const neutral = { primary: "#142b27", accent: "#d6f07d", background: "#f6f4ed" };

/** Same proportions with about this many pixels. */
const sized = ({ width, height }: Size, pixels: number): Size => {
  const factor = Math.min(1, Math.sqrt(pixels / (width * height)));
  return { width: Math.round(width * factor), height: Math.round(height * factor) };
};

/** Colours, name and first headline of the website, so that the pictures belong to it from the first moment. */
function useBrand(content: WebsiteContent | undefined) {
  return useMemo(() => {
    const config = content?.config;
    const { primary, accent, background } = config ? paletteFor(config, config.designVariant ?? 1) : neutral;
    const start = content?.pages.find(page => page.slug === "");
    return {
      name: config?.name || "Website",
      theme: { primary, accent, background },
      headline: start?.sections.find(section => section.content.heading)?.content.heading ?? "",
      language: start?.locale?.startsWith("en") ? ("en" as const) : ("de" as const),
    };
  }, [content]);
}

/**
 * Draws the motif in steps: at once a quick picture for every change, a fine one as soon as nothing changes any more,
 * and then the final one in full size, so that saving takes a moment only.
 */
function useMotif(motive: Composition, size: Size, onError: (reason: unknown) => void) {
  /** What stands on the table: the picture with its motif and format, until the next one is drawn. */
  const [picture, setPicture] = useState<Drawn>();
  const presses = useRef<{ quick: MotifPress; fine: MotifPress }>(null);
  const final = useRef<{ key: string; picture: Promise<MotifPicture> }>(null);
  const rounds = useRef({ asked: 0, shown: 0 });
  const report = useRef(onError);
  report.current = onError;
  const key = JSON.stringify([motive, size]);

  useEffect(() => {
    const own = { quick: createMotifPress(), fine: createMotifPress() };
    presses.current = own;
    return () => {
      own.quick.close();
      own.fine.close();
      presses.current = null;
    };
  }, []);

  function finish(): Promise<MotifPicture> {
    if (final.current?.key !== key) {
      const drawing = presses.current
        ? presses.current.fine.draw({ ...motive, ...size })
        : Promise.reject(new MotifCancelled());
      final.current = { key, picture: drawing };
      drawing.catch(() => {
        if (final.current?.picture === drawing) final.current = null;
      });
    }
    return final.current.picture;
  }

  useEffect(() => {
    const { quick, fine } = presses.current!;
    const round = ++rounds.current.asked;
    // A quick picture of an earlier position of the slider is still welcome, as long as nothing newer stands there.
    const show = (next: MotifPicture, draft?: boolean) => {
      if (round < rounds.current.shown) return;
      rounds.current.shown = round;
      setPicture({ ...next, draft, motive, size });
    };
    const fail = (reason: unknown) => {
      if (!(reason instanceof MotifCancelled)) report.current(reason);
    };
    quick
      .latest({ ...motive, ...sized(size, 100_000), draft: true })
      .then(next => show(next, true))
      .catch(fail);
    const pause = setTimeout(() => {
      const ready = final.current?.key === key ? finish() : fine.draw({ ...motive, ...sized(size, 620_000) });
      ready
        .then(next => {
          show(next);
          return finish();
        })
        .then(next => show(next))
        .catch(fail);
    }, 280);
    return () => {
      clearTimeout(pause);
      fine.cancel();
    };
    // `key` stands for the motif and its size.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return { picture, finish };
}

/** Two canvases on top of each other: the next picture fades in over the last one. */
function Sheet({ picture }: { picture?: Drawn }) {
  const sheets = useRef<(HTMLCanvasElement | null)[]>([]);
  const front = useRef(0);
  useLayoutEffect(() => {
    if (!picture) return;
    const below = sheets.current[front.current];
    front.current = 1 - front.current;
    const above = sheets.current[front.current];
    if (!below || !above) return;
    for (const animation of below.getAnimations()) animation.finish();
    below.style.zIndex = "0";
    above.style.zIndex = "1";
    paintMotif(above, picture);
    if (!prefersReducedMotion())
      above.animate([{ opacity: 0 }, { opacity: 1 }], { duration: picture.draft ? DURATION.press : DURATION.view });
  }, [picture]);
  return [0, 1].map(index => (
    <canvas
      key={index}
      ref={node => {
        sheets.current[index] = node;
      }}
      aria-hidden="true"
    />
  ));
}

/** A small picture of a material in the chosen colours, for the choice of materials. */
function Sample({ kind, palette }: { kind: string; palette: MotifPalette }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let current = true;
    motifSample(kind, palette).then(
      picture => current && canvas.current && paintMotif(canvas.current, picture),
      // Without the small picture the tile shows the colour and its name.
      () => {},
    );
    return () => {
      current = false;
    };
  }, [kind, palette]);
  return <canvas ref={canvas} aria-hidden="true" />;
}

/**
 * "Motiv gestalten": a picture of their own for everybody who has no good photo yet. The material studies are
 * calculated on this device in the colours of the website (src/lib/motif) and end as an ordinary picture in the library.
 */
export function MotifStudio({
  onUpload,
  onCreated,
  onClose,
  action,
}: {
  /** Sends the finished picture to the library; the second value is its description. */
  onUpload: (file: File, alt: string) => Promise<MediaAsset>;
  /** The picture with its description and the point that narrow crops should keep. */
  onCreated?: (asset: MediaAsset) => void;
  onClose: () => void;
  /** Words on the main button, where the picture goes to a place on the website at once. */
  action?: string;
}) {
  const { language, t } = useAdminLanguage();
  const brand = useBrand(useSiteContent()?.content);
  const palettes = useMemo(() => motifGrounds(brand.theme), [brand.theme]);
  const [kind, setKind] = useState(() => createRandom(`${brand.name}:kind`).pick(offeredKinds) as string);
  const [tone, setTone] = useState<Tone>(() => (palettes.find(entry => entry.dark) ?? palettes[0]).tone);
  const [calm, setCalm] = useState<Calm>("left");
  const [format, setFormat] = useState<keyof typeof formats>("wide");
  const [light, setLight] = useState(0.75);
  /** Which mixture of the name is shown; every number stands for one picture and always the same one. */
  const [mix, setMix] = useState(0);
  /** After the main button: the final picture is still being drawn, or it is on its way. */
  const [saving, setSaving] = useState<"" | "draw" | "send">("");
  const [error, setError] = useState("");

  const palette = palettes.find(entry => entry.tone === tone) ?? palettes[0];
  const size = formats[format];
  const motive = useMemo((): Composition => {
    const seed = mix ? `${brand.name}:${mix}` : brand.name;
    const variant = createRandom(`${seed}:${kind}:composition`).pick(offeredVariants(kind)) as string;
    return { kind, variant, seed, colors: palette, calm, light };
  }, [brand.name, calm, kind, light, mix, palette]);
  const alt = describeMotif({ kind, variant: motive.variant, language: brand.language });
  const { picture, finish } = useMotif(motive, size, reason => setError(errorMessage(reason, t)));

  // On a phone the materials are a row to swipe. It starts at the chosen one, which could be out of sight otherwise.
  const row = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const chosen = row.current?.querySelector("input:checked")?.parentElement?.getBoundingClientRect();
    if (!row.current || !chosen) return;
    const around = row.current.getBoundingClientRect();
    row.current.scrollLeft += chosen.left + chosen.width / 2 - around.left - around.width / 2;
  }, []);

  const left = useRef(false);
  useEffect(() => {
    left.current = false;
    return () => {
      left.current = true;
    };
  }, []);
  async function save() {
    setSaving("draw");
    setError("");
    try {
      const file = await motifFile(await finish(), `${t("Motiv")} ${motifLabel(kind, language)}`);
      if (left.current) return;
      setSaving("send");
      const asset = await onUpload(file, alt);
      onClose();
      // Narrow places on the website crop to the motif, not to the free side beside it.
      onCreated?.({ ...asset, alt, position: motifFocus[calm] });
    } catch (reason) {
      if (!(reason instanceof MotifCancelled)) setError(errorMessage(reason, t));
      setSaving("");
    }
  }

  const colour = rgbToHex(palette.base);
  // The headline and the format change together with the picture, so the type never stands on the motif in between.
  const shown = picture ?? { motive, size };
  const probe = brand.headline && shown.motive.calm !== "none";
  return (
    <Modal
      title={t("Motiv gestalten")}
      description={t("Ein Bild in Ihren Farben, ganz ohne Foto.")}
      onClose={onClose}
      busy={saving === "send"}
      wide
      help="motif-studio"
      footer={
        <>
          <Button data-dialog-close disabled={saving === "send"}>
            {t("Abbrechen")}
          </Button>
          <Button variant="primary" busy={saving !== ""} onClick={() => void save()}>
            {saving === "draw"
              ? t("Wird fertig gezeichnet …")
              : saving === "send"
                ? t("Wird gesichert …")
                : (action ?? t("In die Medien legen"))}
          </Button>
        </>
      }
    >
      <fieldset className={styles.studio} disabled={saving !== ""}>
        <legend className={styles.hidden}>{t("Motiv gestalten")}</legend>
        <div className={styles.view}>
          <div className={styles.table}>
            <div
              className={styles.picture}
              role="img"
              aria-label={alt}
              aria-busy={!picture || undefined}
              style={{ "--ratio": shown.size.width / shown.size.height, backgroundColor: colour } as CSSProperties}
            >
              <Sheet picture={picture} />
              {probe && (
                <p
                  className={styles.headline}
                  data-calm={shown.motive.calm}
                  style={shown.motive.colors.dark ? undefined : { color: brand.theme.primary }}
                  lang={brand.language}
                  aria-hidden="true"
                >
                  {brand.headline}
                </p>
              )}
            </div>
          </div>
          <div className={styles.mix}>
            <p>{probe ? t("Ihre Überschrift steht nur zur Probe im Bild.") : alt}</p>
            <IconButton label={t("Vorige Mischung")} disabled={!mix} onClick={() => setMix(before => before - 1)}>
              <Undo2 size={18} strokeWidth={1.75} />
            </IconButton>
            <Button onClick={() => setMix(before => before + 1)}>
              <Shuffle size={17} strokeWidth={1.75} aria-hidden="true" />
              {t("Neu mischen")}
            </Button>
          </div>
        </div>

        <div ref={row} className={styles.kinds} role="radiogroup" aria-label={t("Material")}>
          {offeredKinds.map(which => (
            <label key={which}>
              <input
                type="radio"
                name="motif-kind"
                value={which}
                checked={which === kind}
                onChange={() => setKind(which)}
              />
              <span className={styles.sample} style={{ backgroundColor: colour }}>
                <Sample kind={which} palette={palette} />
              </span>
              <span>{motifLabel(which, language)}</span>
            </label>
          ))}
        </div>

        <div className={styles.controls}>
          <div className={styles.control}>
            <span className={styles.label}>
              {t("Farbe")}
              <span>{t(grounds[palette.tone] ?? "")}</span>
            </span>
            <div className={styles.swatches} role="radiogroup" aria-label={t("Farbe")}>
              {palettes.map(entry => (
                <label key={entry.tone} title={t(grounds[entry.tone] ?? "")}>
                  <input
                    type="radio"
                    name="motif-ground"
                    value={entry.tone}
                    checked={entry.tone === palette.tone}
                    aria-label={t(grounds[entry.tone] ?? "")}
                    onChange={() => setTone(entry.tone)}
                  />
                  <span
                    style={{ backgroundColor: rgbToHex(entry.base), color: rgbToHex(entry.signal) }}
                    aria-hidden="true"
                  />
                </label>
              ))}
            </div>
          </div>
          <label className={styles.control}>
            <span className={styles.label}>{t("Licht")}</span>
            <span className={styles.light}>
              <Moon size={17} strokeWidth={1.75} aria-hidden="true" />
              <input
                className="cms-range"
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={light}
                onChange={event => setLight(Number(event.target.value))}
              />
              <Sun size={17} strokeWidth={1.75} aria-hidden="true" />
            </span>
          </label>
          <div className={styles.control}>
            <span className={styles.label}>
              {t("Platz für Text")}
              <span>{t(places[calm])}</span>
            </span>
            <Segmented
              label={t("Platz für Text")}
              value={calm}
              options={[
                { value: "left", label: t(places.left), icon: PanelLeft, iconOnly: true },
                { value: "right", label: t(places.right), icon: PanelRight, iconOnly: true },
                { value: "top", label: t(places.top), icon: PanelTop, iconOnly: true },
                { value: "bottom", label: t(places.bottom), icon: PanelBottom, iconOnly: true },
                { value: "none", label: t(places.none), icon: ImageIcon, iconOnly: true },
              ]}
              onChange={setCalm}
            />
          </div>
          <div className={`${styles.control} ${styles.format}`}>
            <span className={styles.label}>{t("Format")}</span>
            <Segmented
              label={t("Format")}
              value={format}
              options={[
                { value: "wide", label: t("Quer"), icon: RectangleHorizontal },
                { value: "square", label: t("Quadrat"), icon: Square },
                { value: "tall", label: t("Hochkant"), icon: RectangleVertical },
              ]}
              onChange={setFormat}
            />
          </div>
        </div>
      </fieldset>
      {error && <Notice tone="error">{t(error)}</Notice>}
    </Modal>
  );
}
