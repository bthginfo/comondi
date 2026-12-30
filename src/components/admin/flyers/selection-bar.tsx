"use client";

// The controls in the middle of the head on wide screens: for the selected element its five or six most used settings,
// without a selection those of the page. What needs more room opens as a small panel below its button (Tray), and
// "Alle Einstellungen" opens everything on the right.

import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  ArrowDownToLine,
  Blend,
  Bold,
  Check,
  Clapperboard,
  Copy,
  Crop,
  Expand,
  ImagePlus,
  Italic,
  Lock,
  Minus,
  Move,
  MoveRight,
  Palette,
  PencilLine,
  Plus,
  QrCode,
  Scaling,
  SlidersHorizontal,
  Smile,
  SquareRoundCorner,
  Trash2,
  Unlock,
} from "lucide-react";
import type { ReactNode } from "react";
import { cssFamily, FLYER_FONTS, hasBold } from "@/lib/flyers/fonts";
import { canFillPage, loadedGraphicCatalog } from "@/lib/flyers/graphics";
import type { FlyerElement, ImageElement } from "@/lib/flyers/schema";
import { isStrokeShape } from "@/lib/flyers/shapes";
import { contextActions, stepFontSize, type ContextAction } from "@/lib/flyers/touch";
import { Kbd, Menu, MenuItem, MenuLine } from "../admin-kit";
import { BarItem, BarLine, ColorDot } from "../studio/workroom";
import studio from "../studio/studio.module.css";
import { useFlyerText } from "./i18n";
import { PROPERTIES_ELEMENT_ID, type TextInfo } from "./inspector";
import { LogoGlyph, TRAY_ELEMENT_ID, type TrayId } from "./mobile-bar";
import type { FormatCommand } from "./text-editor";

const ALIGN_ICONS = { left: AlignLeft, center: AlignCenter, right: AlignRight, justify: AlignJustify } as const;
const ALIGN_LABELS = { left: "Linksbündig", center: "Zentriert", right: "Rechtsbündig", justify: "Blocksatz" } as const;
const size = 18;
const stroke = 1.75;

export interface SelectionBarProps {
  selected: FlyerElement[];
  editingText: boolean;
  text: TextInfo | null;
  tray: TrayId | null;
  cropping: boolean;
  inspectorOpen: boolean;
  mod: string;
  onTray: (id: TrayId) => void;
  onEdit: () => void;
  onFormat: (command: FormatCommand) => void;
  onSize: (size: number) => void;
  onAlign: () => void;
  onCrop: () => void;
  onCropZoom: (zoom: number, element: ImageElement) => void;
  onReplace: () => void;
  onArrange: (action: "duplicate" | "lock" | "delete") => void;
  onMore: () => void;
  onFillPage: () => void;
  onToBack: () => void;
}

export function SelectionBar(props: SelectionBarProps) {
  const { t, number } = useFlyerText();
  const { selected, editingText, text, tray } = props;
  const first = selected[0];
  const available = new Set<ContextAction>(
    contextActions(selected, editingText, id => {
      const def = loadedGraphicCatalog()?.get(id);
      return Boolean(def && canFillPage(def));
    }),
  );
  const runs = text?.styles ?? [];
  const every = <T,>(pick: (style: (typeof runs)[number]) => T) =>
    runs.length > 0 && runs.every(style => pick(style) === pick(runs[0]));
  const font = runs[0] ? FLYER_FONTS[runs[0].font] : null;
  const bold = runs.length > 0 && runs.every(style => style.weight >= 600);
  const italic = runs.length > 0 && runs.every(style => style.italic);
  const align = text?.align ?? "left";
  const AlignIcon = ALIGN_ICONS[align];
  const locked = selected.length > 0 && selected.every(element => element.locked);
  const line = first?.type === "shape" && isStrokeShape(first.shape);
  const color =
    first?.type === "text"
      ? runs[0]?.color
      : first?.type === "icon" || first?.type === "qr"
        ? first.color
        : first?.type === "shape"
          ? first.fill
          : first?.type === "graphic"
            ? first.colors[0]
            : null;
  const panel = (id: TrayId) => ({ expanded: tray === id, controls: TRAY_ELEMENT_ID, onClick: () => props.onTray(id) });
  const item = (action: ContextAction, node: ReactNode) => (available.has(action) ? node : null);
  const more = (
    <>
      <BarLine />
      {item(
        "position",
        <BarItem
          icon={<Move size={size} strokeWidth={stroke} />}
          label={t("Position")}
          text
          title={t("Ausrichten, zentrieren, verteilen und Ebenen")}
          data-help="flyer-tool-position"
          {...panel("position")}
        />,
      )}
      <BarItem
        icon={<SlidersHorizontal size={size} strokeWidth={stroke} />}
        label={t("Alle Einstellungen")}
        expanded={props.inspectorOpen}
        controls={PROPERTIES_ELEMENT_ID}
        onClick={props.onMore}
      />
      <Menu label={t("Mehr")} className={`${studio.barItem} ${studio.barMore}`} align="end">
        <MenuItem icon={Copy} end={<Kbd>{`${props.mod}+D`}</Kbd>} onSelect={() => props.onArrange("duplicate")}>
          {t("Duplizieren")}
        </MenuItem>
        <MenuItem
          icon={locked ? Unlock : Lock}
          end={<Kbd>{`${props.mod}+L`}</Kbd>}
          onSelect={() => props.onArrange("lock")}
        >
          {locked ? t("Entsperren") : t("Sperren")}
        </MenuItem>
        <MenuLine />
        <MenuItem icon={Trash2} tone="danger" end={<Kbd>{t("Entf")}</Kbd>} onSelect={() => props.onArrange("delete")}>
          {t("Löschen")}
        </MenuItem>
      </Menu>
    </>
  );
  if (props.cropping && first?.type === "image")
    return (
      <>
        <span className={studio.barNote}>{t("Bild auf der Seite ziehen")}</span>
        <label className={studio.barRange}>
          <span className={studio.srOnly}>{t("Vergrößerung")}</span>
          <input
            type="range"
            min={1}
            max={6}
            step={0.05}
            value={first.crop.zoom}
            aria-valuetext={`${number(first.crop.zoom * 100, 0)} %`}
            onChange={event => props.onCropZoom(Number(event.target.value), first)}
          />
          <output>{number(first.crop.zoom * 100, 0)} %</output>
        </label>
        <BarLine />
        <BarItem icon={<Check size={size} strokeWidth={2} />} label={t("Fertig")} text onClick={props.onCrop} />
      </>
    );
  return (
    <>
      {selected.length > 1 && (
        <span className={studio.barNote}>{t("{count} Elemente", { count: selected.length })}</span>
      )}
      {available.has("edit") && first?.type === "text" && (
        <BarItem
          icon={<PencilLine size={size} strokeWidth={stroke} />}
          label={t("Text bearbeiten (Enter)")}
          onClick={props.onEdit}
        />
      )}
      {font && (
        <>
          <BarItem
            label={t("Schrift: {name}", { name: every(style => style.font) ? font.label : t("gemischt") })}
            text={
              <span style={every(style => style.font) ? { fontFamily: cssFamily(runs[0].font) } : undefined}>
                {every(style => style.font) ? font.label : t("gemischt")}
              </span>
            }
            {...panel("font")}
          />
          <span className={studio.barGroup} role="group" aria-label={t("Schriftgröße")}>
            <BarItem
              icon={<Minus size={15} strokeWidth={2} />}
              label={t("Schrift kleiner")}
              onClick={() => props.onSize(stepFontSize(runs[0].size, -1))}
            />
            <output className={studio.barValue}>
              {every(style => style.size) ? number(runs[0].size) : "–"}
              <span className={studio.srOnly}>{" pt"}</span>
            </output>
            <BarItem
              icon={<Plus size={15} strokeWidth={2} />}
              label={t("Schrift größer")}
              onClick={() => props.onSize(stepFontSize(runs[0].size, 1))}
            />
          </span>
          <BarItem icon={<ColorDot color={color} />} label={t("Textfarbe")} {...panel("color")} />
          <BarItem
            icon={<Bold size={size} strokeWidth={2.1} />}
            label={hasBold(runs[0].font) ? t("Fett") : t("{font} hat keinen fetten Schnitt", { font: font.label })}
            aria-pressed={bold}
            disabled={!hasBold(runs[0].font) && !bold}
            onClick={() => props.onFormat("bold")}
          />
          <BarItem
            icon={<Italic size={size} strokeWidth={stroke} />}
            label={font.italic ? t("Kursiv") : t("{font} hat keine Kursive", { font: font.label })}
            aria-pressed={italic}
            disabled={!font.italic && !italic}
            onClick={() => props.onFormat("italic")}
          />
          <BarItem
            icon={<AlignIcon size={size} strokeWidth={stroke} />}
            label={t("{current}. Klicken für die nächste Ausrichtung", { current: t(ALIGN_LABELS[align]) })}
            onClick={props.onAlign}
          />
        </>
      )}
      {item(
        "replace",
        <BarItem
          icon={<ImagePlus size={size} strokeWidth={stroke} />}
          label={t("Ersetzen")}
          text
          onClick={props.onReplace}
        />,
      )}
      {item(
        "crop",
        <BarItem
          icon={<Crop size={size} strokeWidth={stroke} />}
          label={t("Ausschnitt")}
          text
          onClick={props.onCrop}
        />,
      )}
      {item("fill", <BarItem icon={<ColorDot color={color} />} label={t("Füllung")} text {...panel("fill")} />)}
      {first?.type !== "text" &&
        item("color", <BarItem icon={<ColorDot color={color} />} label={t("Farbe")} text {...panel("color")} />)}
      {item("colors", <BarItem icon={<ColorDot color={color} />} label={t("Farben")} text {...panel("colors")} />)}
      {item(
        "stroke",
        <BarItem
          icon={
            first?.type === "icon" ? (
              <SlidersHorizontal size={size} strokeWidth={stroke} />
            ) : (
              <ColorDot color={first?.type === "shape" ? first.stroke : null} ring={!line} />
            )
          }
          label={line ? t("Linie") : first?.type === "icon" ? t("Strich") : t("Kontur")}
          text
          {...panel("stroke")}
        />,
      )}
      {item(
        "ends",
        <BarItem
          icon={<MoveRight size={size} strokeWidth={stroke} />}
          label={t("Pfeilspitzen")}
          text
          {...panel("ends")}
        />,
      )}
      {item(
        "radius",
        <BarItem
          icon={<SquareRoundCorner size={size} strokeWidth={stroke} />}
          label={t("Rundung")}
          text
          {...panel("radius")}
        />,
      )}
      {item(
        "icon",
        <BarItem icon={<Smile size={size} strokeWidth={stroke} />} label={t("Symbol")} text {...panel("icon")} />,
      )}
      {item(
        "qr",
        <BarItem icon={<QrCode size={size} strokeWidth={stroke} />} label={t("Inhalt")} text {...panel("qr")} />,
      )}
      {item("logo", <BarItem icon={<LogoGlyph size={size} />} label={t("Darstellung")} text {...panel("logo")} />)}
      {item(
        "style",
        <BarItem
          icon={<Blend size={size} strokeWidth={stroke} />}
          label={t("Stil")}
          text
          title={t("Deckkraft, Spiegeln und Strichstärke")}
          {...panel("style")}
        />,
      )}
      {item(
        "fillPage",
        <BarItem
          icon={<Expand size={size} strokeWidth={stroke} />}
          label={t("Seite füllen")}
          onClick={props.onFillPage}
        />,
      )}
      {item(
        "toBack",
        <BarItem
          icon={<ArrowDownToLine size={size} strokeWidth={stroke} />}
          label={t("In den Hintergrund legen")}
          onClick={props.onToBack}
        />,
      )}
      {more}
    </>
  );
}

/** Nothing selected: what belongs to the page and to the whole design. */
export function PageBar({
  format,
  color,
  tray,
  styleOpen,
  inspectorOpen,
  video,
  onFormat,
  onStyle,
  onTray,
  onVideo,
  onMore,
}: {
  format: string;
  color: string;
  tray: TrayId | null;
  styleOpen: boolean;
  inspectorOpen: boolean;
  /** "off": can become a video, "on": is one, undefined: a print format. */
  video?: "off" | "on";
  onFormat: () => void;
  onStyle: () => void;
  onTray: (id: TrayId) => void;
  onVideo: () => void;
  onMore: () => void;
}) {
  const { t } = useFlyerText();
  return (
    <>
      <BarItem
        icon={<Scaling size={size} strokeWidth={stroke} />}
        label={t("Format ändern")}
        text={format}
        title={t("Als Kopie in einem anderen Format anlegen (z. B. Post → Story)")}
        data-action="resize"
        onClick={onFormat}
      />
      <BarLine />
      <BarItem
        icon={<ColorDot color={color} />}
        label={t("Hintergrund")}
        text
        expanded={tray === "background"}
        controls={TRAY_ELEMENT_ID}
        onClick={() => onTray("background")}
      />
      <BarItem
        icon={<Palette size={size} strokeWidth={stroke} />}
        label={t("Stil")}
        text
        title={t("Farbpalette, Markenfarben oder Schriftpaar auf das ganze Design anwenden")}
        expanded={styleOpen}
        controls="fs-style"
        data-action="style"
        onClick={onStyle}
      />
      {video === "off" && (
        <BarItem
          icon={<Clapperboard size={size} strokeWidth={stroke} />}
          label={t("Als Video")}
          text
          title={t(
            "Aus diesem Design ein Video machen: Animationen, Übergänge, Clips, Musik, Untertitel – Export als MP4",
          )}
          data-action="as-video"
          onClick={onVideo}
        />
      )}
      <BarItem
        icon={<SlidersHorizontal size={size} strokeWidth={stroke} />}
        label={video === "on" ? t("Szene einstellen") : t("Alle Einstellungen")}
        expanded={inspectorOpen}
        controls={PROPERTIES_ELEMENT_ID}
        onClick={onMore}
      />
    </>
  );
}
