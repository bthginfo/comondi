"use client";

// „Stil“ im Editor – wie Canvas Stile: eine Farbpalette oder die Marke auf das ganze Design anwenden, Farben mischen
// und Schriftpaare tauschen. Jede Anwendung ist ein Schritt, der sich mit ⌘ Z rückgängig machen lässt.

import { useMemo, useRef, useState } from "react";
import { Shuffle, Undo2 } from "lucide-react";
import { cssFamily, FLYER_FONTS } from "@/lib/flyers/fonts";
import {
  applyFontPair,
  applyPalette,
  documentColors,
  documentFonts,
  paletteGroupsOf,
  type FontPair,
} from "@/lib/flyers/palettes";
import type { FlyerDocument } from "@/lib/flyers/schema";
import { Segmented } from "../admin-kit";
import { FloorSheet } from "../studio/workroom";
import { useFlyerBrand } from "./brand-context";
import { useFlyerText } from "./i18n";
import css from "./style-panel.module.css";
import { useAllFontPairs, useAllPalettes } from "./use-bausteine";

export function StylePanel({
  doc,
  onApply,
  onClose,
}: {
  doc: FlyerDocument;
  onApply: (next: FlyerDocument, key: string) => void;
  onClose: () => void;
}) {
  const { t } = useFlyerText();
  const palettes = useAllPalettes();
  const fontPairs = useAllFontPairs();
  const brand = useFlyerBrand();
  const [tab, setTab] = useState<"farben" | "schriften">("farben");
  const [keep, setKeep] = useState(true);
  // Ausgangsstand, damit wiederholtes Anwenden und Mischen immer vom Original ausgeht (nicht Farbe auf Farbe).
  const [base, setBase] = useState(doc);
  const [chosen, setChosen] = useState<{ id: string; colors: string[]; shift: number } | null>(null);
  const brandColors = useMemo(() => [...new Set(brand.swatches.map(swatch => swatch.value))].slice(0, 6), [brand]);
  const current = useMemo(() => documentColors(doc).slice(0, 8), [doc]);
  const fonts = useMemo(() => documentFonts(doc), [doc]);
  const [heading, body = heading] = brand.siteFonts;

  // Zuletzt von hier angewendeter Stand. Ist das Design inzwischen anders (es wurde weitergearbeitet),
  // gilt der aktuelle Stand als neuer Ausgangspunkt – so geht keine Änderung verloren.
  const applied = useRef<FlyerDocument | null>(null);
  const origin = () => {
    if (doc === applied.current) return base;
    setBase(doc);
    return doc;
  };
  function palette(id: string, colors: string[], shift = 0) {
    const from = origin();
    setChosen({ id, colors, shift });
    const next = applyPalette(from, colors, { keepBlackWhite: keep, shift });
    applied.current = next;
    onApply(next, "style-colors");
  }
  function shuffle() {
    if (!chosen) return;
    palette(chosen.id, chosen.colors, chosen.shift + 1);
  }
  function fontPair(entry: Pick<FontPair, "heading" | "body">) {
    applied.current = null;
    setChosen(null);
    onApply(applyFontPair(doc, entry.heading, entry.body), "style-fonts");
  }
  function restore() {
    if (doc !== applied.current) return setChosen(null);
    setChosen(null);
    applied.current = null;
    onApply(base, "style-colors");
  }

  return (
    <FloorSheet side="right" id="fs-style" title={t("Stil")} focus={false} onClose={onClose}>
      <div className={css.tabs}>
        <Segmented
          label={t("Stil")}
          value={tab}
          options={[
            { value: "farben", label: t("Farben") },
            { value: "schriften", label: t("Schriften") },
          ]}
          onChange={setTab}
        />
      </div>

      {tab === "farben" ? (
        <div className={css.body}>
          <p className={css.hint}>
            {t(
              "Ein Klick auf eine Palette färbt das ganze Design um. Hell und Dunkel bleiben erhalten, damit alles lesbar bleibt.",
            )}
          </p>
          <div className={css.row}>
            <span className={css.label}>{t("Jetzt im Design")}</span>
            <Strip colors={current} />
          </div>
          <div className={css.actions}>
            <button type="button" className={css.action} disabled={!chosen} onClick={shuffle}>
              <Shuffle size={16} strokeWidth={1.75} aria-hidden="true" /> {t("Mischen")}
            </button>
            <button type="button" className={css.action} disabled={!chosen} onClick={restore}>
              <Undo2 size={16} strokeWidth={1.75} aria-hidden="true" /> {t("Ursprüngliche Farben")}
            </button>
            <label className={css.check}>
              <input type="checkbox" checked={keep} onChange={event => setKeep(event.target.checked)} />
              {t("Schwarz & Weiß behalten")}
            </label>
          </div>
          {brandColors.length > 1 && (
            <section>
              <h3 className={css.group}>{t("Ihre Marke")}</h3>
              <PaletteButton
                name={t("Markenfarben")}
                colors={brandColors}
                active={chosen?.id === "marke"}
                onClick={() => palette("marke", brandColors)}
              />
            </section>
          )}
          {paletteGroupsOf(palettes).map(group => (
            <section key={group}>
              <h3 className={css.group}>{t(group)}</h3>
              <div className={css.grid}>
                {palettes
                  .filter(entry => entry.group === group)
                  .map(entry => (
                    <PaletteButton
                      key={entry.id}
                      name={t(entry.name)}
                      colors={entry.colors}
                      active={chosen?.id === entry.id}
                      onClick={() => palette(entry.id, entry.colors)}
                    />
                  ))}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <div className={css.body}>
          <p className={css.hint}>
            {t("Große Texte bekommen die Überschriftenschrift, alle anderen die Textschrift.")}{" "}
            {fonts.length > 0 && (
              <>
                {t("Jetzt:")} {fonts.map(font => FLYER_FONTS[font]?.label ?? font).join(", ")}
              </>
            )}
          </p>
          {heading && (
            <section>
              <h3 className={css.group}>{t("Ihre Marke")}</h3>
              <PairButton
                name={t("Markenschriften")}
                mood=""
                heading={heading}
                body={body}
                onClick={() => fontPair({ heading, body })}
              />
            </section>
          )}
          <section>
            <h3 className={css.group}>{t("Beliebte Kombinationen")}</h3>
            {fontPairs.map(entry => (
              <PairButton
                key={entry.id}
                {...entry}
                name={t(entry.name)}
                mood={t(entry.mood)}
                onClick={() => fontPair(entry)}
              />
            ))}
          </section>
        </div>
      )}
    </FloorSheet>
  );
}

function Strip({ colors }: { colors: string[] }) {
  return (
    <span className={css.strip} aria-hidden="true">
      {colors.map(color => (
        <span key={color} style={{ background: color }} />
      ))}
    </span>
  );
}

function PaletteButton({
  name,
  colors,
  active,
  onClick,
}: {
  name: string;
  colors: string[];
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className={css.palette}
      aria-pressed={active}
      title={`${name}: ${colors.join(" ")}`}
      onClick={onClick}
    >
      <Strip colors={colors} />
      <span>{name}</span>
    </button>
  );
}

function PairButton({
  name,
  mood,
  heading,
  body,
  onClick,
}: {
  name: string;
  mood: string;
  heading: FontPair["heading"];
  body: FontPair["body"];
  onClick: () => void;
}) {
  return (
    <button type="button" className={css.pair} onClick={onClick}>
      <span className={css.pairHeading} style={{ fontFamily: cssFamily(heading) }}>
        {name}
      </span>
      <span className={css.pairBody} style={{ fontFamily: cssFamily(body) }}>
        {FLYER_FONTS[heading]?.label} + {FLYER_FONTS[body]?.label}
        {mood ? `, ${mood}` : ""}
      </span>
    </button>
  );
}
