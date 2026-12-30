"use client";

// The panels behind the controls of the selection: one per control and element type. The same panels serve the bar in
// the head (wide screens) and the bar at the bottom (tablets and phones).

import type { SwatchColor } from "@/lib/flyers/brand";
import { FLYER_FONTS, WEIGHT_LABELS, type FlyerFontId } from "@/lib/flyers/fonts";
import type { RunPatch } from "@/lib/flyers/rich-text";
import type { FlyerElement, GraphicElement, ShapeElement } from "@/lib/flyers/schema";
import { isLineShape, isStrokeShape } from "@/lib/flyers/shapes";
import { stepFontSize } from "@/lib/flyers/touch";
import { useFlyerBrand } from "./brand-context";
import type { ElementUpdates } from "./canvas";
import { ColorField, SelectField, SliderField } from "./controls";
import { FontPicker } from "./font-picker";
import { GraphicColorFields, GraphicStyleFields } from "./graphic-fields";
import { useGraphicCatalog } from "./graphic-view";
import { useFlyerText } from "./i18n";
import { IconChooser, LineEndFields, LogoFields, QrFields, StrokeFields, type TextInfo } from "./inspector";
import { Stepper, Tray, type TrayId } from "./mobile-bar";
import styles from "./flyers.module.css";

/** The panel a context bar button opened for one element (or several shapes). */
export function ElementTray({
  tray,
  element,
  shapes,
  text,
  usedFonts,
  editing,
  extraSwatches,
  onClose,
  onUpdate,
  onTextStyle,
  cropping,
  onStopCrop,
}: {
  tray: TrayId | null;
  element: FlyerElement;
  shapes?: ShapeElement[];
  text: TextInfo | null;
  usedFonts: FlyerFontId[];
  editing: boolean;
  extraSwatches: SwatchColor[];
  onClose: () => void;
  onUpdate: (updates: ElementUpdates, key?: string) => void;
  onTextStyle: (patch: RunPatch) => void;
  cropping: boolean;
  onStopCrop: () => void;
}) {
  const { t, number: fmt } = useFlyerText();
  const { siteFonts } = useFlyerBrand();
  if (cropping && element.type === "image")
    return (
      <Tray title={t("Bildausschnitt")} onClose={onStopCrop}>
        <p className={styles.hint}>{t("Ziehen Sie das Bild mit dem Finger, um den sichtbaren Teil zu wählen.")}</p>
        <SliderField
          label={t("Vergrößerung")}
          value={element.crop.zoom}
          min={1}
          max={6}
          step={0.05}
          format={value => `${fmt(value * 100)} %`}
          onChange={zoom => onUpdate({ [element.id]: { crop: { ...element.crop, zoom } } }, `zoom-${element.id}`)}
        />
      </Tray>
    );
  if (!tray) return null;
  const key = `${tray}-${element.id}`;
  if (element.type === "text" && text && (tray === "font" || tray === "color")) {
    const pick = <T,>(values: T[]) => ({ value: values[0], mixed: values.some(value => value !== values[0]) });
    const font = pick(text.styles.map(style => style.font));
    const weight = pick(text.styles.map(style => style.weight));
    const size = pick(text.styles.map(style => style.size));
    const color = pick(text.styles.map(style => style.color));
    const scope = t(
      text.scope === "selection"
        ? "Gilt für den markierten Text."
        : text.scope === "caret"
          ? "Gilt für das Wort an der Einfügemarke."
          : "Gilt für das ganze Textfeld.",
    );
    if (tray === "color")
      return (
        <Tray title={t("Textfarbe")} onClose={onClose} keepTextFocus={editing}>
          <p className={styles.hint}>{scope}</p>
          <ColorField
            label={t("Farbe")}
            value={color.value}
            mixed={color.mixed}
            extra={extraSwatches}
            onChange={value => value && onTextStyle({ color: value })}
          />
        </Tray>
      );
    return (
      <Tray title={t("Schrift")} onClose={onClose} keepTextFocus={editing} wide>
        <p className={styles.hint}>{scope}</p>
        <div className={styles.numberRow}>
          <SelectField
            label={t("Stärke")}
            value={String(weight.value)}
            mixed={weight.mixed}
            options={FLYER_FONTS[font.value].weights.map(value => ({
              value: String(value),
              label: WEIGHT_LABELS[value] ?? String(value),
            }))}
            onChange={value => onTextStyle({ weight: Number(value) })}
          />
          <div className={styles.field}>
            <span>{t("Größe")}</span>
            <Stepper
              label={t("Schriftgröße")}
              value={size.mixed ? t("gemischt") : fmt(size.value)}
              unit={size.mixed ? undefined : "pt"}
              onStep={direction => onTextStyle({ size: stepFontSize(size.value, direction) })}
            />
          </div>
        </div>
        <FontPicker
          value={font.value}
          mixed={font.mixed}
          used={usedFonts}
          site={siteFonts}
          onChange={value => onTextStyle({ font: value })}
          inline
          touch
        />
      </Tray>
    );
  }
  if (element.type === "image" && tray === "radius")
    return (
      <Tray title={t("Ecken abrunden")} onClose={onClose}>
        <SliderField
          label={t("Rundung")}
          value={element.radius}
          min={0}
          max={Math.floor(Math.min(element.w, element.h) / 2)}
          step={0.5}
          format={value => `${fmt(value)} mm`}
          onChange={radius => onUpdate({ [element.id]: { radius } }, key)}
        />
      </Tray>
    );
  if (element.type === "shape" && (tray === "fill" || tray === "stroke" || tray === "ends" || tray === "radius")) {
    const all = shapes ?? [element];
    const strokes = all.every(shape => isStrokeShape(shape.shape));
    if (tray === "fill")
      return (
        <Tray title={t("Füllung")} onClose={onClose}>
          <ColorField
            label={t("Farbe")}
            value={element.fill}
            allowNone
            extra={extraSwatches}
            onChange={fill =>
              onUpdate(
                Object.fromEntries(all.map(shape => [shape.id, { fill }])),
                `fill-${all.map(shape => shape.id).join()}`,
              )
            }
          />
        </Tray>
      );
    if (tray === "ends")
      return (
        <Tray title={t("Pfeilspitzen und Enden")} onClose={onClose}>
          <LineEndFields shapes={all.filter(shape => isLineShape(shape.shape))} onUpdate={onUpdate} touch />
        </Tray>
      );
    if (tray === "radius")
      return (
        <Tray title={t("Ecken abrunden")} onClose={onClose}>
          <SliderField
            label={t("Rundung")}
            value={element.radius}
            min={0}
            max={Math.max(1, Math.floor(Math.min(element.w, element.h) / 2))}
            step={0.5}
            format={value => `${fmt(value)} mm`}
            onChange={radius =>
              onUpdate(Object.fromEntries(all.map(shape => [shape.id, { radius }])), `radius-${element.id}`)
            }
          />
        </Tray>
      );
    const widthField = (set: (strokeWidth: number) => void) => (
      <div className={styles.field}>
        <span>{t("Stärke")}</span>
        <Stepper
          label={t("Linienstärke")}
          value={fmt(element.strokeWidth)}
          unit="pt"
          onStep={direction =>
            set(
              Math.max(
                strokes ? 0.25 : 0,
                Math.min(
                  60,
                  Math.round((element.strokeWidth + direction * (element.strokeWidth < 2 ? 0.25 : 1)) * 100) / 100,
                ),
              ),
            )
          }
        />
      </div>
    );
    return (
      <Tray title={strokes ? t("Linie") : t("Kontur")} onClose={onClose}>
        <StrokeFields shapes={all} onUpdate={onUpdate} extraSwatches={extraSwatches} widthField={widthField} />
      </Tray>
    );
  }
  if (element.type === "icon") {
    if (tray === "icon")
      return (
        <Tray title={t("Symbol wählen")} onClose={onClose} wide>
          <IconChooser value={element.icon} onPick={icon => onUpdate({ [element.id]: { icon } })} />
        </Tray>
      );
    if (tray === "color")
      return (
        <Tray title={t("Farbe")} onClose={onClose}>
          <ColorField
            label={t("Farbe des Symbols")}
            value={element.color}
            extra={extraSwatches}
            onChange={color => color && onUpdate({ [element.id]: { color } }, key)}
          />
        </Tray>
      );
    if (tray === "stroke")
      return (
        <Tray title={t("Strichstärke")} onClose={onClose}>
          <SliderField
            label={t("Stärke")}
            value={element.strokeWidth}
            min={0.5}
            max={4}
            step={0.25}
            format={value => fmt(value)}
            onChange={strokeWidth => onUpdate({ [element.id]: { strokeWidth } }, key)}
          />
        </Tray>
      );
  }
  if (element.type === "qr") {
    if (tray === "qr")
      return (
        <Tray title={t("Inhalt des QR-Codes")} onClose={onClose}>
          <QrFields element={element} onUpdate={onUpdate} />
        </Tray>
      );
    if (tray === "color")
      return (
        <Tray title={t("Farben des QR-Codes")} onClose={onClose}>
          <ColorField
            label={t("Farbe")}
            value={element.color}
            extra={extraSwatches}
            onChange={color => color && onUpdate({ [element.id]: { color } }, key)}
          />
          <ColorField
            label={t("Hintergrund")}
            value={element.background}
            allowNone
            extra={extraSwatches}
            onChange={background => onUpdate({ [element.id]: { background } }, key)}
          />
        </Tray>
      );
  }
  if (element.type === "logo" && tray === "logo")
    return (
      <Tray title={t("Logo")} onClose={onClose}>
        <LogoFields element={element} onUpdate={onUpdate} />
      </Tray>
    );
  if (element.type === "graphic" && (tray === "colors" || tray === "style"))
    return (
      <GraphicTray tray={tray} element={element} extraSwatches={extraSwatches} onClose={onClose} onUpdate={onUpdate} />
    );
  return null;
}

/** The "Farben" and "Stil" panels of a graphic on touch screens. */
function GraphicTray({
  tray,
  element,
  extraSwatches,
  onClose,
  onUpdate,
}: {
  tray: "colors" | "style";
  element: GraphicElement;
  extraSwatches: SwatchColor[];
  onClose: () => void;
  onUpdate: (updates: ElementUpdates, key?: string) => void;
}) {
  const { t } = useFlyerText();
  const def = useGraphicCatalog()?.get(element.graphic);
  if (!def) return null;
  return tray === "colors" ? (
    <Tray title={t("Farben der Grafik")} onClose={onClose}>
      <GraphicColorFields element={element} def={def} onUpdate={onUpdate} extraSwatches={extraSwatches} touch />
    </Tray>
  ) : (
    <Tray title={t("Stil der Grafik")} onClose={onClose}>
      <GraphicStyleFields element={element} def={def} onUpdate={onUpdate} touch />
    </Tray>
  );
}
