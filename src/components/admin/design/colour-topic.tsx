"use client";

import { memo, useContext, useMemo, useRef, useState, type CSSProperties, type RefObject } from "react";
import { Check, ImageIcon, Pipette, TriangleAlert } from "lucide-react";
import { isHexColor, normalizeHex } from "@/lib/cms-accent";
import type { AdminTranslator } from "@/lib/admin-i18n/locale";
import type { SiteConfig, WebsiteContent } from "@/lib/types";
import { useAdminLanguage } from "../admin-language";
import { SiteMiniature } from "../site-miniature";
import { Choices, TryContext, type Choice, type Wish } from "./choices";
import { hasOwnPaper } from "./comondi";
import {
  brandColour,
  hasOriginalColours,
  moods,
  originalColours,
  paletteOf,
  reading,
  variantOf,
  wishBrand,
  wishColour,
  type PaletteColour,
} from "./design-model";
import { colourName } from "./shades";
import styles from "./topics.module.css";
import { ColourWheel } from "./wheel";

type Part = "brand" | PaletteColour;
type Names = { first: readonly (readonly [Part, string])[]; single: readonly (readonly [PaletteColour, string])[] };
/** The colours people ask for by name; the other ones follow them and wait one level below. */
const usual: Names = {
  first: [
    ["brand", "Ihre Farbe"],
    ["accent", "Knöpfe"],
    ["background", "Hintergrund"],
    ["text", "Text"],
  ],
  single: [
    ["primary", "Hauptfarbe"],
    ["accent", "Knöpfe und Akzente"],
    ["background", "Hintergrund"],
    ["text", "Text"],
    ["surface", "Flächen"],
    ["border", "Linien"],
  ],
};
/** A design with paper of its own takes the accent only. */
const onOwnPaper: Names = {
  first: [
    ["brand", "Ihre Farbe"],
    ["accent", "Knöpfe"],
  ],
  single: [["accent", "Knöpfe und Akzente"]],
};
/** Fotobühne stands on the darkest colour and writes with the lightest one. */
const onPhotos: Names = {
  first: [
    ["brand", "Ihre Farbe"],
    ["accent", "Knöpfe"],
    ["primary", "Hintergrund"],
    ["background", "Text"],
  ],
  single: [
    ["primary", "Hintergrund"],
    ["accent", "Knöpfe und Akzente"],
    ["background", "Text und helle Flächen"],
    ["text", "Text auf hellen Flächen"],
    ["surface", "Flächen"],
    ["border", "Linien"],
  ],
};

const wishFor = (config: SiteConfig, part: Part, colour: string): Wish =>
  part === "brand" ? wishBrand(config, colour) : wishColour(config, part, colour);
const colourOf = (config: SiteConfig, part: Part) => (part === "brand" ? brandColour(config) : paletteOf(config)[part]);
function inWords(hex: string, t: AdminTranslator) {
  const { message, noun } = colourName(hex);
  return t(message, noun ? { p1: t(noun) } : undefined);
}

type EyeDropperWindow = { EyeDropper?: new () => { open: () => Promise<{ sRGBHex: string }> } };

export function ColourTopic({
  config,
  shown,
  note,
  content,
  homeId,
  phone,
  found,
  fromPicture,
  onPicture,
}: {
  /** The settings as they are, and as the page shows them right now. */
  config: SiteConfig;
  shown: SiteConfig;
  /** What had to be adjusted for the colour that is shown. */
  note?: string;
  content: WebsiteContent;
  homeId: string;
  phone: boolean;
  /** Colours from the pictures of the page, or from the one that was chosen. */
  found: readonly string[];
  fromPicture: boolean;
  onPicture: () => void;
}) {
  const { t } = useAdminLanguage();
  const { show, keep } = useContext(TryContext);
  const [asked, setPart] = useState<Part>("brand");
  const { first, single } = hasOwnPaper(config) ? onOwnPaper : variantOf(config) === 3 ? onPhotos : usual;
  const part = [...first, ...single].some(([id]) => id === asked) ? asked : "brand";
  const mix = useRef<HTMLDivElement>(null);
  const wish = (colour: string) => wishFor(config, part, colour);
  const words = (hex: string) => inWords(hex, t);
  // Not again for every step of the wheel.
  const dots = useMemo(
    () =>
      found.map((colour): Choice => ({
        ...wishFor(config, part, colour),
        key: colour,
        name: inWords(colour, t),
        chosen: normalizeHex(colour) === normalizeHex(colourOf(config, part)),
      })),
    [found, config, part, t],
  );
  const state = reading(shown);
  const title = [...first, ...single].find(([id]) => id === part)![1];
  const dropper = typeof window === "undefined" ? undefined : (window as unknown as EyeDropperWindow).EyeDropper;
  return (
    <>
      <div className={styles.parts} role="group" aria-label={t("Welche Farbe Sie ändern")}>
        {first.map(([id, name]) => (
          <button
            key={id}
            type="button"
            aria-pressed={part === id}
            style={{ "--swatch": colourOf(shown, id) } as CSSProperties}
            onClick={() => setPart(id)}
          >
            <i aria-hidden="true" />
            {t(name)}
          </button>
        ))}
      </div>
      <div ref={mix} className={styles.mix}>
        <ColourWheel
          key={part}
          value={colourOf(config, part)}
          name={words}
          onTry={colour => show(wish(colour))}
          onChoose={colour => keep(wish(colour))}
        />
        <div className={styles.beside}>
          <p className={styles.current}>
            {part !== "brand" && !first.some(([id]) => id === part) && <span>{t(title)}</span>}
            <b>{words(colourOf(shown, part))}</b>
          </p>
          {dots.length > 0 && (
            <>
              <p>{fromPicture ? t("Aus dem Bild") : t("Aus Ihren Bildern")}</p>
              <Choices
                label={fromPicture ? t("Farben aus dem Bild") : t("Farben aus Ihren Bildern")}
                choices={dots}
                className={styles.dots}
              >
                {choice => <i style={{ background: choice.key }} />}
              </Choices>
            </>
          )}
          <div className={styles.sources}>
            <button
              type="button"
              aria-label={t("Farbe aus einem Bild")}
              title={t("Farbe aus einem Bild")}
              onClick={onPicture}
            >
              <ImageIcon size={18} strokeWidth={1.8} aria-hidden="true" />
            </button>
            {dropper && !phone && (
              <button
                type="button"
                aria-label={t("Farbe vom Bildschirm aufnehmen")}
                title={t("Farbe vom Bildschirm aufnehmen")}
                onClick={() => {
                  // Escape ends it without a colour.
                  new dropper().open().then(
                    ({ sRGBHex }) => keep(wish(sRGBHex)),
                    () => {},
                  );
                }}
              >
                <Pipette size={18} strokeWidth={1.8} aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </div>
      <p className={styles.reading} data-weak={state.repair ? "" : undefined} role="status">
        {state.repair ? <TriangleAlert size={17} aria-hidden="true" /> : <Check size={17} aria-hidden="true" />}
        <span>
          {t(note ?? state.message)}{" "}
          {state.repair && (
            <button type="button" onClick={() => keep({ config: state.repair! })}>
              {t("Lesbar machen")}
            </button>
          )}
        </span>
      </p>
      <Moods config={config} content={content} homeId={homeId} />
      <details className={styles.more}>
        <summary>{t("Farben im Einzelnen")}</summary>
        <ul className={styles.singles}>
          {single.map(([id, name]) => (
            <li key={id}>
              <button
                type="button"
                aria-pressed={part === id}
                style={{ "--swatch": colourOf(shown, id) } as CSSProperties}
                onClick={() => {
                  setPart(id);
                  mix.current?.scrollIntoView({ block: "center" });
                }}
              >
                <i aria-hidden="true" />
                {t(name)}
              </button>
              <Code
                label={t("{p1} als Zahl", { p1: t(name) })}
                value={colourOf(config, id)}
                onChange={colour => keep(wishColour(config, id, colour))}
              />
            </li>
          ))}
        </ul>
        {!hasOriginalColours(config) && (
          <button type="button" className={styles.link} onClick={() => keep({ config: originalColours(config) })}>
            {t("Zurück zu den Farben des Designs")}
          </button>
        )}
      </details>
    </>
  );
}

/** The colour in other moods, each on the own start page. They stay as they are while the wheel turns. */
const Moods = memo(function Moods({
  config,
  content,
  homeId,
}: {
  config: SiteConfig;
  content: WebsiteContent;
  homeId: string;
}) {
  const { t } = useAdminLanguage();
  const choices = useMemo(() => moods(config), [config]);
  const looks = useMemo(
    () => new Map(choices.map(choice => [choice.key, { ...content, config: choice.config }])),
    [choices, content],
  );
  // Noir and Navy know the night only.
  if (choices.length < 2) return null;
  return (
    <div className={styles.setting}>
      <h3>{t("Stimmung")}</h3>
      <Choices label={t("Stimmung")} choices={choices} className={styles.moods}>
        {choice => (
          <>
            <span className={styles.picture}>
              <SiteMiniature content={looks.get(choice.key)!} pageId={homeId} aspect="16 / 10" dressed />
            </span>
            {t(choice.name)}
          </>
        )}
      </Choices>
    </div>
  );
});

/** For everyone who has the exact number from a brand book. */
function Code({ label, value, onChange }: { label: string; value: string; onChange: (colour: string) => void }) {
  const field = useRef<HTMLInputElement>(null) as RefObject<HTMLInputElement>;
  const settle = () => {
    const text = field.current.value.trim();
    const colour = text.startsWith("#") ? text : "#" + text;
    if (isHexColor(colour) && normalizeHex(colour) !== normalizeHex(value)) onChange(normalizeHex(colour));
    else field.current.value = value;
  };
  return (
    <input
      ref={field}
      key={value}
      className={styles.code}
      aria-label={label}
      defaultValue={value}
      maxLength={7}
      spellCheck={false}
      autoCapitalize="off"
      autoComplete="off"
      onBlur={settle}
      onKeyDown={event => {
        if (event.key === "Enter") settle();
      }}
    />
  );
}
