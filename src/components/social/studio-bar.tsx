"use client";

// The controls in the middle of the head: for the selected layer its most used settings, without a selection those of
// the page. The same entries stand in the dock on phones. What needs room opens as a small panel (StudioTray).

import { useEffect, type ReactNode } from "react";
import {
  AlignCenter,
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignHorizontalDistributeCenter,
  AlignLeft,
  AlignRight,
  AlignStartHorizontal,
  AlignStartVertical,
  ArrowDownToLine,
  ArrowUpToLine,
  Bold,
  Check,
  Clapperboard,
  Copy,
  Crop,
  Expand,
  Eye,
  EyeOff,
  Group,
  ImagePlus,
  Italic,
  Lock,
  Minus,
  Move,
  PencilLine,
  Plus,
  Scaling,
  Scissors,
  SlidersHorizontal,
  Sparkles,
  SquareRoundCorner,
  Timer,
  Trash2,
  Ungroup,
  Unlock,
} from "lucide-react";
import { Kbd, Menu, MenuItem, MenuLine, Segmented } from "@/components/admin/admin-kit";
import { useAdminLanguage } from "@/components/admin/admin-language";
import { BarItem, BarLine, ColorDot, DockItem, DockRow } from "@/components/admin/studio/workroom";
import studio from "@/components/admin/studio/studio.module.css";
import { ANIMATION_NAMES, paletteOf, TRANSITION_NAMES, uid } from "@/lib/social/editing";
import { familyOf, FONTS, loadFont } from "@/lib/social/fonts";
import { ANIMATIONS, FORMATS, TRANSITIONS, type FormatId, type SocialElement } from "@/lib/social/model";
import { PROPERTIES_ELEMENT_ID, TRAY_ELEMENT_ID, type StudioApi, type TrayId } from "./studio-api";
import { ButtonRow, ColorRow, MiniButton, PickRow, RangeRow } from "./studio-fields";
import styles from "./social.module.css";

const icon = { size: 18, strokeWidth: 1.75 } as const;
/** The formats in plain words, the most wanted first. */
export const PLAIN_FORMATS: Record<FormatId, string> = {
  portrait: "Beitrag",
  square: "Quadrat",
  tall: "Beitrag, hoch",
  story: "Story und Reel",
  landscape: "Querformat",
};

interface Entry {
  id: string;
  label: string;
  icon: ReactNode;
  /** Beside the icon on wide screens; the label itself with `true`. */
  text?: ReactNode | true;
  tray?: TrayId;
  pressed?: boolean;
  disabled?: boolean;
  onClick?: () => void;
}
const stepSize = (size: number, direction: 1 | -1) => {
  const step = size < 40 ? 2 : size < 120 ? 4 : size < 240 ? 8 : 16;
  return Math.max(
    6,
    Math.min(600, direction > 0 ? Math.floor(size / step + 1) * step : Math.ceil(size / step - 1) * step),
  );
};

/** What the selected layers offer, in the order of use. */
function useEntries(api: StudioApi): Entry[] {
  const { t } = useAdminLanguage();
  const first = api.selected[0];
  if (!first) return [];
  const same = api.selected.every(item => item.type === first.type);
  const one = api.selected.length === 1;
  const entries: Entry[] = [];
  const colour = (value: string | undefined, ring = false) => (
    <ColorDot color={value === "transparent" ? null : value} ring={ring} />
  );
  if (same && first.type === "text") {
    const align = first.align || "left";
    const AlignIcon = align === "center" ? AlignCenter : align === "right" ? AlignRight : AlignLeft;
    if (one)
      entries.push({
        id: "edit",
        label: t("Text bearbeiten (Enter)"),
        icon: <PencilLine {...icon} />,
        onClick: () => api.edit(first.id),
      });
    const font = FONTS.find(entry => entry.id === (first.fontId || api.project.brand.headlineFont)) ?? FONTS[0];
    entries.push(
      {
        id: "font",
        label: t("Schrift: {name}", { name: font.name }),
        icon: undefined,
        text: <span style={{ fontFamily: `"${familyOf(font.id)}"` }}>{font.name}</span>,
        tray: "font",
      },
      { id: "size", label: t("Schriftgröße"), icon: undefined },
      { id: "color", label: t("Textfarbe"), icon: colour(first.color || api.project.brand.ink), tray: "color" },
      {
        id: "bold",
        label: t("Fett"),
        icon: <Bold size={18} strokeWidth={2.1} />,
        pressed: (first.fontWeight || 500) >= 650,
        onClick: () => api.patchSelected({ fontWeight: (first.fontWeight || 500) >= 650 ? 400 : 700 }),
      },
      {
        id: "italic",
        label: t("Kursiv"),
        icon: <Italic {...icon} />,
        pressed: Boolean(first.italic),
        onClick: () => api.patchSelected({ italic: !first.italic }),
      },
      {
        id: "align",
        label: t("{current}. Klicken für die nächste Ausrichtung", {
          current: t({ left: "Linksbündig", center: "Zentriert", right: "Rechtsbündig" }[align]),
        }),
        icon: <AlignIcon {...icon} />,
        onClick: () =>
          api.patchSelected({ align: align === "left" ? "center" : align === "center" ? "right" : "left" }),
      },
    );
  }
  if (same && (first.type === "image" || first.type === "video") && one)
    entries.push({
      id: "replace",
      label: t("Ersetzen"),
      icon: <ImagePlus {...icon} />,
      text: true,
      disabled: first.locked,
      onClick: api.replaceMedia,
    });
  if (same && first.type === "image")
    entries.push({ id: "crop", label: t("Ausschnitt"), icon: <Crop {...icon} />, text: true, tray: "crop" });
  if (same && first.type === "video" && one)
    entries.push({ id: "clip", label: t("Anfang"), icon: <Scissors {...icon} />, text: true, tray: "clip" });
  if (same && first.type === "shape")
    entries.push(
      {
        id: "color",
        label: t("Füllung"),
        icon: colour(first.fill || api.project.brand.accent),
        text: true,
        tray: "color",
      },
      {
        id: "stroke",
        label: t("Kontur"),
        icon: colour(first.strokeWidth ? first.stroke : undefined, true),
        text: true,
        tray: "stroke",
      },
    );
  if (same && (first.type === "logo" || first.type === "artwork"))
    entries.push({
      id: "color",
      label: t("Farbe"),
      icon: colour(first.color || api.project.brand.ink),
      text: true,
      tray: "color",
    });
  if (same && first.type === "artwork")
    entries.push({
      id: "accent",
      label: t("Akzent"),
      icon: colour(first.fill || api.project.brand.accent),
      text: true,
      tray: "accent",
    });
  if (same && first.type === "logo")
    entries.push({
      id: "logo",
      label: first.variant === "mark" ? t("Als Schriftzug") : t("Als Zeichen"),
      icon: <Sparkles {...icon} />,
      text: true,
      onClick: () => api.patchSelected({ variant: first.variant === "mark" ? "wordmark" : "mark" }),
    });
  if (same && (first.type === "shape" || first.type === "image"))
    entries.push({
      id: "corners",
      label: t("Rundung"),
      icon: <SquareRoundCorner {...icon} />,
      text: true,
      tray: "corners",
    });
  if (one && first.type === "image" && !(first.width >= api.format.width && first.height >= api.format.height))
    entries.push({ id: "fill", label: t("Seite füllen"), icon: <Expand {...icon} />, onClick: api.fillPage });
  if (api.project.kind === "reel")
    entries.push({
      id: "motion",
      label: t("Animieren"),
      icon: <Sparkles {...icon} />,
      text: true,
      tray: "motion",
      pressed: Boolean(first.animation && first.animation !== "none") || undefined,
    });
  return entries;
}

export function SelectionBar({
  api,
  tray,
  inspectorOpen,
  mod,
  onTray,
  onMore,
}: {
  api: StudioApi;
  tray: TrayId | null;
  inspectorOpen: boolean;
  mod: string;
  onTray: (id: TrayId) => void;
  onMore: () => void;
}) {
  const { t, language } = useAdminLanguage();
  const entries = useEntries(api);
  const first = api.selected[0];
  if (!first) return null;
  const size = first.fontSize || 70;
  return (
    <>
      {api.selected.length > 1 && (
        <span className={studio.barNote}>{t("{count} Elemente", { count: api.selected.length })}</span>
      )}
      {entries.map(entry =>
        entry.id === "size" ? (
          <span key={entry.id} className={studio.barGroup} role="group" aria-label={entry.label}>
            <BarItem
              icon={<Minus size={15} strokeWidth={2} />}
              label={t("Schrift kleiner")}
              onClick={() => api.patchSelected({ fontSize: stepSize(size, -1) }, "fontSize")}
            />
            <output className={studio.barValue}>
              {new Intl.NumberFormat(language === "en" ? "en-GB" : "de-DE", { maximumFractionDigits: 0 }).format(size)}
            </output>
            <BarItem
              icon={<Plus size={15} strokeWidth={2} />}
              label={t("Schrift größer")}
              onClick={() => api.patchSelected({ fontSize: stepSize(size, 1) }, "fontSize")}
            />
          </span>
        ) : (
          <BarItem
            key={entry.id}
            icon={entry.icon}
            label={entry.label}
            text={entry.text}
            disabled={entry.disabled || (first.locked && entry.id !== "edit")}
            data-entry={entry.id}
            aria-pressed={entry.tray ? undefined : entry.pressed}
            {...(entry.tray
              ? { expanded: tray === entry.tray, controls: TRAY_ELEMENT_ID, onClick: () => onTray(entry.tray!) }
              : { onClick: entry.onClick })}
          />
        ),
      )}
      <BarLine />
      <BarItem
        icon={<Move {...icon} />}
        label={t("Position")}
        text
        title={t("Ausrichten, zentrieren, verteilen und Ebenen")}
        expanded={tray === "position"}
        controls={TRAY_ELEMENT_ID}
        data-entry="position"
        onClick={() => onTray("position")}
      />
      <BarItem
        icon={<SlidersHorizontal {...icon} />}
        label={t("Alle Einstellungen")}
        expanded={inspectorOpen}
        controls={PROPERTIES_ELEMENT_ID}
        data-entry="all"
        onClick={onMore}
      />
      <Menu label={t("Mehr")} className={`${studio.barItem} ${studio.barMore}`} align="end">
        <ArrangeItems api={api} mod={mod} />
      </Menu>
    </>
  );
}

/** Copy, lock, hide, group, delete: the same words in the bar and in the dock. */
function ArrangeItems({ api, mod }: { api: StudioApi; mod: string }) {
  const { t } = useAdminLanguage();
  const locked = api.selected.length > 0 && api.selected.every(item => item.locked);
  const hidden = api.selected.length > 0 && api.selected.every(item => item.hidden);
  return (
    <>
      <MenuItem icon={Copy} end={<Kbd>{`${mod}+D`}</Kbd>} onSelect={api.duplicateSelected}>
        {t("Duplizieren")}
      </MenuItem>
      <MenuItem icon={locked ? Unlock : Lock} onSelect={() => api.patchSelected({ locked: !locked })}>
        {locked ? t("Entsperren") : t("Sperren")}
      </MenuItem>
      <MenuItem icon={hidden ? Eye : EyeOff} onSelect={() => api.patchSelected({ hidden: !hidden })}>
        {hidden ? t("Einblenden") : t("Ausblenden")}
      </MenuItem>
      {api.selected.length > 1 &&
        !api.selected.every(item => item.groupId && item.groupId === api.selected[0].groupId) && (
          <MenuItem icon={Group} onSelect={() => api.patchSelected({ groupId: uid() })}>
            {t("Gruppieren")}
          </MenuItem>
        )}
      {api.selected.some(item => item.groupId) && (
        <MenuItem icon={Ungroup} onSelect={() => api.patchSelected({ groupId: undefined })}>
          {t("Gruppierung lösen")}
        </MenuItem>
      )}
      <MenuLine />
      <MenuItem
        icon={Trash2}
        tone="danger"
        disabled={locked}
        end={<Kbd>{t("Entf")}</Kbd>}
        onSelect={api.removeSelected}
      >
        {t("Löschen")}
      </MenuItem>
    </>
  );
}

/** Nothing selected: what belongs to the page and to the whole design. */
export function PageBar({
  api,
  tray,
  inspectorOpen,
  onTray,
  onMore,
}: {
  api: StudioApi;
  tray: TrayId | null;
  inspectorOpen: boolean;
  onTray: (id: TrayId) => void;
  onMore: () => void;
}) {
  const { t, language } = useAdminLanguage();
  const panel = (id: TrayId) => ({ expanded: tray === id, controls: TRAY_ELEMENT_ID, onClick: () => onTray(id) });
  const reel = api.project.kind === "reel";
  return (
    <>
      <BarItem
        icon={reel ? <Clapperboard {...icon} /> : <Scaling {...icon} />}
        label={t("Format ändern")}
        text={reel ? t("Reel") : t(PLAIN_FORMATS[api.project.formatId])}
        data-entry="format"
        {...panel("format")}
      />
      <BarLine />
      <BarItem
        icon={<ColorDot color={api.slide.background === "transparent" ? null : api.slide.background} />}
        label={t("Hintergrund")}
        text
        data-entry="background"
        {...panel("background")}
      />
      {(reel || api.project.slides.length > 1) && (
        <BarItem
          icon={<Timer {...icon} />}
          label={t("Dauer und Übergang")}
          text={t("{seconds} Sek.", {
            seconds: (api.slide.durationMs / 1000).toLocaleString(language === "en" ? "en-GB" : "de-DE"),
          })}
          data-entry="timing"
          {...panel("timing")}
        />
      )}
      <BarLine />
      <BarItem
        icon={<SlidersHorizontal {...icon} />}
        label={t("Alle Einstellungen")}
        expanded={inspectorOpen}
        controls={PROPERTIES_ELEMENT_ID}
        data-entry="all"
        onClick={onMore}
      />
    </>
  );
}

/** Phones and tablets: the entries of the selection as a row within reach of the thumb. */
export function SelectionDock({
  api,
  tray,
  onTray,
  onMore,
  onDone,
}: {
  api: StudioApi;
  tray: TrayId | null;
  onTray: (id: TrayId) => void;
  onMore: () => void;
  onDone: () => void;
}) {
  const { t } = useAdminLanguage();
  const entries = useEntries(api);
  const first = api.selected[0];
  if (!first) return null;
  const locked = api.selected.every(item => item.locked);
  const short: Record<string, string> = {
    edit: t("Bearbeiten"),
    font: t("Schrift"),
    color: first.type === "shape" ? t("Füllung") : t("Farbe"),
    align: t("Ausrichten"),
    fill: t("Seite füllen"),
  };
  return (
    <div className={studio.dockBar}>
      <DockRow label={t("Ausgewähltes Element")}>
        {entries.map(entry =>
          entry.id === "size" ? (
            <DockItem
              key={entry.id}
              icon={<Scaling size={21} strokeWidth={1.75} />}
              label={t("Größe")}
              expanded={tray === "font"}
              controls={TRAY_ELEMENT_ID}
              onClick={() => onTray("font")}
            />
          ) : (
            <DockItem
              key={entry.id}
              icon={entry.id === "font" ? <span className={styles.aa}>Aa</span> : entry.icon}
              label={short[entry.id] ?? entry.label}
              disabled={entry.disabled || first.locked}
              aria-pressed={entry.tray ? undefined : entry.pressed}
              {...(entry.tray
                ? { expanded: tray === entry.tray, controls: TRAY_ELEMENT_ID, onClick: () => onTray(entry.tray!) }
                : { onClick: entry.onClick })}
            />
          ),
        )}
        <DockItem
          icon={<Move size={21} strokeWidth={1.75} />}
          label={t("Position")}
          expanded={tray === "position"}
          controls={TRAY_ELEMENT_ID}
          onClick={() => onTray("position")}
        />
        <DockItem
          icon={<Copy size={21} strokeWidth={1.75} />}
          label={t("Duplizieren")}
          onClick={api.duplicateSelected}
        />
        <DockItem
          icon={locked ? <Unlock size={21} strokeWidth={1.75} /> : <Lock size={21} strokeWidth={1.75} />}
          label={locked ? t("Entsperren") : t("Sperren")}
          onClick={() => api.patchSelected({ locked: !locked })}
        />
        <DockItem icon={<SlidersHorizontal size={21} strokeWidth={1.75} />} label={t("Alles")} onClick={onMore} />
        <DockItem
          icon={<Trash2 size={21} strokeWidth={1.75} />}
          label={t("Löschen")}
          danger
          disabled={locked}
          onClick={api.removeSelected}
        />
      </DockRow>
      <div className={studio.dockEnd}>
        <DockItem icon={<Check size={21} strokeWidth={2} />} label={t("Fertig")} onClick={onDone} />
      </div>
    </div>
  );
}

/* ---------- What the entries open ------------------------------------------------------------------------------------ */

export const TRAY_TITLES: Record<TrayId, string> = {
  format: "Format",
  background: "Hintergrund",
  timing: "Dauer und Übergang",
  font: "Schrift",
  color: "Farbe",
  accent: "Akzentfarbe",
  stroke: "Kontur",
  corners: "Rundung",
  crop: "Bildausschnitt",
  clip: "Anfang im Video",
  motion: "Bewegung",
  position: "Position",
  logo: "Logo",
  pages: "Seiten",
};

export function TrayContent({ id, api }: { id: TrayId; api: StudioApi }) {
  const { t, language } = useAdminLanguage();
  const { selected, slide, project } = api;
  const first = selected[0] as SocialElement | undefined;
  const palette = paletteOf(project.brand);
  const number = (value: number, digits = 1) =>
    value.toLocaleString(language === "en" ? "en-GB" : "de-DE", { maximumFractionDigits: digits });
  if (id === "format") return <FormatTray api={api} />;
  if (id === "background")
    return (
      <ColorRow
        label={t("Hintergrund")}
        quiet
        value={slide.background}
        palette={palette}
        transparent
        onChange={background => api.patchSlide({ background })}
      />
    );
  if (id === "timing")
    return (
      <div className={styles.stack}>
        <RangeRow
          label={t("Diese Seite zeigt sich")}
          value={slide.durationMs / 1000}
          min={0.5}
          max={15}
          step={0.5}
          text={t("{seconds} Sekunden", { seconds: number(slide.durationMs / 1000) })}
          onChange={seconds =>
            api.patchSlide({
              durationMs: Math.round(seconds * 1000),
              transitionMs: Math.min(slide.transitionMs, Math.round(seconds * 500)),
            })
          }
        />
        <div className={styles.field} role="radiogroup" aria-label={t("Übergang zur nächsten Seite")}>
          <span>{t("Übergang zur nächsten Seite")}</span>
          <span className={styles.chips}>
            {TRANSITIONS.map(value => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={slide.transition === value}
                onClick={() => api.patchSlide({ transition: value })}
              >
                {t(TRANSITION_NAMES[value])}
              </button>
            ))}
          </span>
        </div>
      </div>
    );
  if (!first) return null;
  if (id === "font") return <FontTray api={api} first={first} />;
  if (id === "color") {
    const shape = first.type === "shape";
    return (
      <div className={styles.stack}>
        <ColorRow
          label={shape ? t("Füllung") : t("Farbe")}
          quiet
          value={(shape ? first.fill || project.brand.accent : first.color) || project.brand.ink}
          palette={palette}
          transparent={shape}
          onChange={value => api.patchSelected(shape ? { fill: value } : { color: value }, "color")}
        />
        {first.type !== "shape" ? null : (
          <Segmented
            label={t("Verlauf")}
            value={first.gradient || "none"}
            options={[
              { value: "none", label: t("Eine Farbe") },
              { value: "linear", label: t("Verlauf") },
              { value: "radial", label: t("Kreisförmig") },
            ]}
            onChange={gradient => api.patchSelected({ gradient })}
          />
        )}
        {first.type === "shape" && first.gradient && first.gradient !== "none" && (
          <ColorRow
            label={t("Zweite Farbe")}
            value={first.gradientColor || project.brand.paper}
            palette={palette}
            onChange={gradientColor => api.patchSelected({ gradientColor }, "gradientColor")}
          />
        )}
      </div>
    );
  }
  if (id === "accent")
    return (
      <ColorRow
        label={t("Akzent")}
        quiet
        value={first.fill || project.brand.accent}
        palette={palette}
        onChange={fill => api.patchSelected({ fill }, "fill")}
      />
    );
  if (id === "stroke")
    return (
      <div className={styles.stack}>
        <RangeRow
          label={t("Stärke")}
          value={first.strokeWidth || 0}
          min={0}
          max={60}
          step={1}
          text={number(first.strokeWidth || 0, 0)}
          onChange={strokeWidth =>
            api.patchSelected({ strokeWidth, ...(first.stroke ? {} : { stroke: project.brand.ink }) }, "strokeWidth")
          }
        />
        <ColorRow
          label={t("Farbe")}
          value={first.stroke || project.brand.ink}
          palette={palette}
          onChange={stroke => api.patchSelected({ stroke, ...(first.strokeWidth ? {} : { strokeWidth: 6 }) }, "stroke")}
        />
      </div>
    );
  if (id === "corners")
    return (
      <RangeRow
        label={t("Rundung der Ecken")}
        value={Math.min(first.radius || 0, 200)}
        min={0}
        max={200}
        step={2}
        text={number(first.radius || 0, 0)}
        onChange={radius => api.patchSelected({ radius }, "radius")}
      />
    );
  if (id === "crop")
    return (
      <div className={styles.stack}>
        <Segmented
          label={t("Bild einpassen")}
          value={first.fit || "cover"}
          options={[
            { value: "cover", label: t("Fläche füllen") },
            { value: "contain", label: t("Ganzes Bild") },
          ]}
          onChange={fit => api.patchSelected({ fit })}
        />
        {(first.fit || "cover") === "cover" && (
          <>
            <RangeRow
              label={t("Nach links und rechts")}
              value={first.cropX ?? 0.5}
              min={0}
              max={1}
              step={0.01}
              text={`${number((first.cropX ?? 0.5) * 100, 0)} %`}
              onChange={cropX => api.patchSelected({ cropX }, "cropX")}
            />
            <RangeRow
              label={t("Nach oben und unten")}
              value={first.cropY ?? 0.5}
              min={0}
              max={1}
              step={0.01}
              text={`${number((first.cropY ?? 0.5) * 100, 0)} %`}
              onChange={cropY => api.patchSelected({ cropY }, "cropY")}
            />
          </>
        )}
      </div>
    );
  if (id === "clip")
    return (
      <RangeRow
        label={t("Das Video beginnt bei")}
        value={(first.clipStartMs ?? 0) / 1000}
        min={0}
        max={89.5}
        step={0.5}
        text={t("{seconds} Sekunden", { seconds: number((first.clipStartMs ?? 0) / 1000) })}
        onChange={seconds => api.patchSelected({ clipStartMs: Math.round(seconds * 1000) }, "clipStartMs")}
      />
    );
  if (id === "motion")
    return (
      <div className={styles.stack}>
        <div className={styles.field} role="radiogroup" aria-label={t("Bewegung")}>
          <span className={styles.chips}>
            {ANIMATIONS.filter(value => !value.startsWith("pan-") || selected.every(item => item.type === "image")).map(
              value => (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={(first.animation || "none") === value}
                  onClick={() =>
                    api.patchSelected({
                      animation: value,
                      ...(value.startsWith("pan-") ? { fit: "cover" as const } : {}),
                    })
                  }
                >
                  {t(ANIMATION_NAMES[value])}
                </button>
              ),
            )}
          </span>
        </div>
        {first.animation && first.animation !== "none" && (
          <>
            <RangeRow
              label={t("Beginnt nach")}
              value={(first.animationDelayMs || 0) / 1000}
              min={0}
              max={Math.max(1, slide.durationMs / 1000)}
              step={0.1}
              text={t("{seconds} Sekunden", { seconds: number((first.animationDelayMs || 0) / 1000) })}
              onChange={seconds => api.patchSelected({ animationDelayMs: Math.round(seconds * 1000) }, "delay")}
            />
            <RangeRow
              label={t("Dauert")}
              value={(first.animationDurationMs || 800) / 1000}
              min={0.1}
              max={6}
              step={0.1}
              text={t("{seconds} Sekunden", { seconds: number((first.animationDurationMs || 800) / 1000) })}
              onChange={seconds => api.patchSelected({ animationDurationMs: Math.round(seconds * 1000) }, "duration")}
            />
          </>
        )}
      </div>
    );
  if (id === "position") {
    const glyph = { size: 18, strokeWidth: 1.75, "aria-hidden": true } as const;
    const free = selected.filter(item => !item.locked).length;
    return (
      <div className={styles.stack}>
        <div className={styles.field}>
          <span>{selected.length > 1 ? t("Zueinander ausrichten") : t("Auf der Seite ausrichten")}</span>
          <ButtonRow label={t("Ausrichten")}>
            <MiniButton label={language === "en" ? "Left" : "Links"} disabled={!free} onClick={() => api.align("left")}>
              <AlignStartVertical {...glyph} />
            </MiniButton>
            <MiniButton label={t("Waagerecht mittig")} disabled={!free} onClick={() => api.align("center-x")}>
              <AlignCenterVertical {...glyph} />
            </MiniButton>
            <MiniButton label={t("Rechts")} disabled={!free} onClick={() => api.align("right")}>
              <AlignEndVertical {...glyph} />
            </MiniButton>
            <MiniButton label={t("Oben")} disabled={!free} onClick={() => api.align("top")}>
              <AlignStartHorizontal {...glyph} />
            </MiniButton>
            <MiniButton label={t("Senkrecht mittig")} disabled={!free} onClick={() => api.align("center-y")}>
              <AlignCenterHorizontal {...glyph} />
            </MiniButton>
            <MiniButton label={t("Unten")} disabled={!free} onClick={() => api.align("bottom")}>
              <AlignEndHorizontal {...glyph} />
            </MiniButton>
          </ButtonRow>
        </div>
        {free > 2 && (
          <MiniButton label={t("Gleichmäßig verteilen")} text onClick={api.distribute}>
            <AlignHorizontalDistributeCenter {...glyph} />
          </MiniButton>
        )}
        <div className={styles.field}>
          <span>{t("Reihenfolge")}</span>
          <ButtonRow label={t("Reihenfolge")}>
            <MiniButton label={t("Ganz nach vorne")} text disabled={!free} onClick={() => api.reorder("front")}>
              <ArrowUpToLine {...glyph} />
            </MiniButton>
            <MiniButton label={t("Ganz nach hinten")} text disabled={!free} onClick={() => api.reorder("back")}>
              <ArrowDownToLine {...glyph} />
            </MiniButton>
          </ButtonRow>
        </div>
        <RangeRow
          label={t("Deckkraft")}
          value={Math.round(first.opacity * 100)}
          min={0}
          max={100}
          step={1}
          text={`${Math.round(first.opacity * 100)} %`}
          onChange={value => api.patchSelected({ opacity: value / 100 }, "opacity")}
        />
      </div>
    );
  }
  return null;
}

/** The formats as their shapes. A post may change its own; another format is a copy, so the first one stays. */
function FormatTray({ api }: { api: StudioApi }) {
  const { t } = useAdminLanguage();
  const reel = api.project.kind === "reel";
  return (
    <div className={styles.stack}>
      <div className={styles.shapes} role="group" aria-label={t("Kopie in einem anderen Format")}>
        {FORMATS.map(item => {
          const current = item.id === api.project.formatId;
          const scale = 54 / Math.max(item.width, item.height);
          return (
            <button
              key={item.id}
              type="button"
              data-format={item.id}
              aria-pressed={current}
              disabled={api.readonly}
              onClick={() => !current && api.copyInFormat(item.id, false)}
            >
              <i style={{ width: item.width * scale, height: item.height * scale }} />
              <span>
                <strong>{t(PLAIN_FORMATS[item.id])}</strong>
                <small>{item.ratio}</small>
              </span>
            </button>
          );
        })}
      </div>
      <p className={styles.help}>
        {t("Ein anderes Format wird als Kopie angelegt. Bilder und Texte rücken an die passende Stelle.")}
      </p>
      <div className={styles.rows}>
        <MiniButton
          label={reel ? t("In einen Beitrag umwandeln") : t("In ein Reel umwandeln")}
          text
          disabled={api.readonly}
          onClick={api.toggleKind}
        >
          <Clapperboard size={18} strokeWidth={1.75} aria-hidden="true" />
        </MiniButton>
      </div>
    </div>
  );
}

/** Every typeface shows itself. */
function FontTray({ api, first }: { api: StudioApi; first: SocialElement }) {
  const { t, language } = useAdminLanguage();
  useEffect(() => {
    for (const font of FONTS) void loadFont(font.id).catch(() => undefined);
  }, []);
  const current = first.fontId || api.project.brand.headlineFont;
  const size = first.fontSize || 70;
  return (
    <div className={styles.stack}>
      <div className={styles.fonts} role="radiogroup" aria-label={t("Schrift")}>
        {FONTS.map(font => (
          <button
            key={font.id}
            type="button"
            role="radio"
            aria-checked={font.id === current}
            style={{ fontFamily: `"${familyOf(font.id)}"` }}
            onClick={() => api.patchSelected({ fontId: font.id })}
          >
            {font.name}
            {font.id === current && <Check size={17} strokeWidth={2} aria-hidden="true" />}
          </button>
        ))}
      </div>
      <RangeRow
        label={t("Größe")}
        value={Math.min(400, size)}
        min={12}
        max={400}
        step={2}
        text={size.toLocaleString(language === "en" ? "en-GB" : "de-DE", { maximumFractionDigits: 0 })}
        onChange={fontSize => api.patchSelected({ fontSize }, "fontSize")}
      />
      <PickRow
        label={t("Strichstärke")}
        value={first.fontWeight || 500}
        onChange={value => api.patchSelected({ fontWeight: Number(value) })}
      >
        <WeightOptions />
      </PickRow>
    </div>
  );
}
export const WEIGHTS: [number, string][] = [
  [300, "Leicht"],
  [400, "Normal"],
  [500, "Mittel"],
  [600, "Halbfett"],
  [700, "Fett"],
  [800, "Extrafett"],
  [900, "Schwarz"],
];
export function WeightOptions() {
  const { t } = useAdminLanguage();
  return WEIGHTS.map(([value, label]) => (
    <option key={value} value={value}>
      {t(label)}
    </option>
  ));
}
