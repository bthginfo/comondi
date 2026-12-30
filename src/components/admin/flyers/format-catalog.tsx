"use client";

// Every format there is, as outlines to scale on the same shelf the start shows its templates on. Beside it stands what
// matters for the chosen one. Used by "Neues Design" (Andere Größe) and "Format ändern".

import { useMemo, useState } from "react";
import { Check, Play, Search } from "lucide-react";
import {
  PLATFORMS,
  PLATFORM_BY_ID,
  PRESET_BY_ID,
  choiceOf,
  searchPresets,
  type FormatPreset,
} from "@/lib/flyers/format-catalog";
import {
  MM_PER_PX,
  formatInfo,
  sizeLabel,
  type CustomSize,
  type FlyerType,
  type Orientation,
} from "@/lib/flyers/formats";
import { Segmented } from "../admin-kit";
import { Field, Input } from "../admin-ui";
import { Segments } from "../area/area";
import { fitInto } from "../studio/start";
import { useFlyerText } from "./i18n";
import css from "./format-catalog.module.css";

export interface CatalogChoice {
  type: FlyerType;
  orientation: Orientation;
  size?: CustomSize;
  preset?: string;
}
type Filter = "beliebt" | "social" | "video" | "print" | "screen" | "eigene";
const FILTERS: { value: Filter; label: string }[] = [
  { value: "beliebt", label: "Beliebt" },
  { value: "social", label: "Social Media" },
  { value: "video", label: "Video" },
  { value: "print", label: "Druck" },
  { value: "screen", label: "Bildschirm" },
  { value: "eigene", label: "Eigene Größe" },
];
const belongs = (preset: FormatPreset, filter: Filter) =>
  filter === "beliebt"
    ? Boolean(preset.popular)
    : filter === "video"
      ? Boolean(preset.video)
      : !preset.video && PLATFORM_BY_ID[preset.platform].kind === filter;

/** The formats of a filter, those of one platform side by side. */
function shelfOf(query: string, filter: Filter): FormatPreset[] {
  const found = searchPresets(query).filter(preset => query || belongs(preset, filter));
  return PLATFORMS.flatMap(platform => found.filter(preset => preset.platform === platform.id));
}
/** Width and height of a format: pixels for screens, millimetres for print. */
function sidesOf(preset: FormatPreset): { w: number; h: number; mm: boolean } {
  if (preset.size) {
    const per = preset.size.unit === "px" ? MM_PER_PX : 1;
    return { w: preset.size.width / per, h: preset.size.height / per, mm: preset.size.unit === "mm" };
  }
  const info = formatInfo[preset.type];
  if (info.px) return { w: info.px.width, h: info.px.height, mm: false };
  const [w = 1, h = 1] = preset.dims.replace(/,/g, ".").split(" × ").map(Number.parseFloat);
  const turned = info.orientable && choiceOf(preset).orientation === "landscape" && w < h;
  return { w: turned ? h : w, h: turned ? w : h, mm: true };
}
/** The size of an outline on the shelf. A business card stays small and a poster large, but both can be recognised. */
function outlineOf({ w, h, mm }: { w: number; h: number; mm: boolean }) {
  const real = Math.sqrt(w * h) / (mm ? 250 : 1080);
  const edge = Math.min(122, Math.max(40, 82 * Math.sqrt(real)));
  const ratio = w / h;
  return fitInto(
    { width: Math.min(132, edge * Math.sqrt(ratio)), height: Math.min(140, edge / Math.sqrt(ratio)) },
    w,
    h,
  );
}

export function FormatCatalog({ value, onChange }: { value: CatalogChoice; onChange: (value: CatalogChoice) => void }) {
  const { t } = useFlyerText();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>(value.type === "custom" && !value.preset ? "eigene" : "beliebt");
  const selected = value.preset ? PRESET_BY_ID[value.preset] : null;
  const own = filter === "eigene" && !query;
  const formats = useMemo(() => shelfOf(query, filter), [query, filter]);
  const show = (next: Filter) => {
    setQuery("");
    setFilter(next);
    if (next === "eigene" && value.preset)
      onChange({ type: "custom", orientation: "portrait", size: { width: 270, height: 270, unit: "px" } });
    // What is chosen is always one of the outlines on the shelf.
    const there = next === "eigene" ? [] : shelfOf("", next);
    if (there.length && !there.some(preset => preset.id === value.preset)) onChange(choiceOf(there[0]));
  };

  return (
    <div className={css.catalog}>
      <div className={css.tools}>
        <label className="cms-search">
          <Search size={17} aria-hidden="true" />
          <input
            type="search"
            enterKeyHint="search"
            autoComplete="off"
            value={query}
            placeholder={t("TikTok, A4, 16:9 …")}
            aria-label={t("Format suchen")}
            onChange={event => setQuery(event.target.value)}
            data-format-search=""
          />
        </label>
        <Segments
          label={t("Formate filtern")}
          value={query ? ("" as Filter) : filter}
          options={FILTERS.map(entry => ({ value: entry.value, label: t(entry.label) }))}
          onChange={show}
        />
      </div>
      <div className={css.body}>
        {own ? (
          <OwnSize value={value} onChange={onChange} />
        ) : formats.length ? (
          <ul className={css.shelf} role="radiogroup" aria-label={t("Formate")}>
            {formats.map(preset => (
              <li key={preset.id} role="presentation">
                <Outline
                  preset={preset}
                  checked={value.preset === preset.id}
                  onPick={() => onChange(choiceOf(preset))}
                />
              </li>
            ))}
          </ul>
        ) : (
          <p className={css.none}>
            {t("Dieses Format ist nicht dabei.")}{" "}
            <button type="button" onClick={() => show("eigene")}>
              {t("Eigene Größe eingeben")}
            </button>
          </p>
        )}
        <About value={value} selected={selected} onChange={onChange} />
      </div>
    </div>
  );
}

function Outline({ preset, checked, onPick }: { preset: FormatPreset; checked: boolean; onPick: () => void }) {
  const { t } = useFlyerText();
  const size = outlineOf(sidesOf(preset));
  const small = Math.min(size.width, size.height) < 30;
  return (
    <button
      type="button"
      role="radio"
      aria-checked={checked}
      className={css.format}
      data-preset={preset.id}
      onClick={onPick}
    >
      <span className={css.stand}>
        <span
          className={css.outline}
          style={size}
          data-stack={(preset.multi && !preset.video && !small) || undefined}
          data-folds={formatInfo[preset.type].folded || undefined}
        >
          {checked ? (
            <Check size={small ? 14 : 20} strokeWidth={2.2} aria-hidden="true" />
          ) : (
            preset.video && <Play size={small ? 11 : 15} fill="currentColor" strokeWidth={0} aria-hidden="true" />
          )}
        </span>
      </span>
      <strong>{t(preset.name)}</strong>
      <small>{preset.dims}</small>
    </button>
  );
}

/** Name, size and three sentences on what the platform or the print shop expects. */
function About({
  value,
  selected,
  onChange,
}: {
  value: CatalogChoice;
  selected: FormatPreset | null;
  onChange: (value: CatalogChoice) => void;
}) {
  const { t, locale } = useFlyerText();
  const hints = useMemo(() => {
    if (!selected) return [];
    const all = [
      ...(selected.video ? [selected.video.note] : []),
      ...selected.tips,
      ...PLATFORM_BY_ID[selected.platform].tips,
    ].filter((hint, index, list) => list.indexOf(hint) === index);
    // Short ones first; the long ones are there on request.
    return [...all.filter(hint => hint.length <= 110), ...all.filter(hint => hint.length > 110)];
  }, [selected]);
  if (!selected)
    return (
      <aside className={css.about} aria-label={t("Zum gewählten Format")}>
        <h3>{t("Eigene Größe")}</h3>
        <p>{t(sizeLabel(value.type, value.orientation, locale, value.size))}</p>
        <ul>
          {value.size?.unit === "mm" ? (
            <>
              <li>{t("Eine Seite misst höchstens 1.200 mm.")}</li>
              <li>{t("Größere Banner legen Sie im Maßstab 1:2 an.")}</li>
              <li>{t("Sagen Sie der Druckerei den Maßstab dazu.")}</li>
            </>
          ) : (
            <>
              <li>{t("Eine Seite misst höchstens 4.000 Pixel.")}</li>
              <li>{t("Beim Herunterladen lässt sich das Bild verdoppeln.")}</li>
            </>
          )}
        </ul>
      </aside>
    );
  return (
    <aside className={css.about} aria-label={t("Zum gewählten Format")}>
      <h3>{t(selected.name)}</h3>
      <p>
        {[
          t(selected.use),
          selected.video &&
            t("{from} bis {to} Sekunden", { from: selected.video.ideal[0], to: selected.video.ideal[1] }),
        ]
          .filter(Boolean)
          .join(", ")}
      </p>
      {formatInfo[selected.type].orientable && (
        <Segmented
          label={t("Seitenausrichtung")}
          value={value.orientation}
          options={[
            { value: "portrait", label: t("Hochformat") },
            { value: "landscape", label: t("Querformat") },
          ]}
          onChange={orientation => onChange({ ...value, orientation })}
        />
      )}
      {hints.length > 0 && (
        <ul>
          {hints.slice(0, 3).map(hint => (
            <li key={hint}>{t(hint)}</li>
          ))}
        </ul>
      )}
      {hints.length > 3 && (
        <details key={selected.id} className="cms-details">
          <summary>{t("Mehr dazu")}</summary>
          <ul>
            {hints.slice(3).map(hint => (
              <li key={hint}>{t(hint)}</li>
            ))}
          </ul>
        </details>
      )}
    </aside>
  );
}

/** Width and height in pixels or millimetres, with the page they make. */
function OwnSize({ value, onChange }: { value: CatalogChoice; onChange: (value: CatalogChoice) => void }) {
  const { t } = useFlyerText();
  const [unit, setUnit] = useState<"px" | "mm">(value.size?.unit ?? "px");
  const [sides, setSides] = useState(() => {
    const per = value.size?.unit === "mm" ? 1 : MM_PER_PX;
    return {
      width: String(value.size ? Math.round(value.size.width / per) : 1080),
      height: String(value.size ? Math.round(value.size.height / per) : 1080),
    };
  });
  const sizeOf = (width: string, height: string, as: "px" | "mm"): CustomSize => {
    const factor = as === "px" ? MM_PER_PX : 1;
    const clamp = (side: string) => Math.min(as === "px" ? 1000 : 1200, Math.max(10, (Number(side) || 1) * factor));
    return { width: clamp(width), height: clamp(height), unit: as };
  };
  const send = (next: { width: string; height: string }, as = unit) =>
    onChange({ type: "custom", orientation: "portrait", size: sizeOf(next.width, next.height, as) });
  const change = (side: "width" | "height", text: string) => {
    const next = { ...sides, [side]: text.replace(/[^\d]/g, "").slice(0, 5) };
    setSides(next);
    send(next);
  };
  const size = sizeOf(sides.width, sides.height, unit);
  const drawn = fitInto({ width: 320, height: 240 }, size.width, size.height);
  return (
    <div className={css.shelf} data-own="">
      <span
        className={css.page}
        style={{ width: Math.max(4, drawn.width), height: Math.max(4, drawn.height) }}
        aria-hidden="true"
      />
      <div className={css.sides}>
        <Field label={t("Breite")}>
          <Input
            inputMode="numeric"
            value={sides.width}
            data-custom-width=""
            onChange={event => change("width", event.target.value)}
          />
        </Field>
        <Field label={t("Höhe")}>
          <Input
            inputMode="numeric"
            value={sides.height}
            data-custom-height=""
            onChange={event => change("height", event.target.value)}
          />
        </Field>
        <Segmented
          label={t("Einheit")}
          value={unit}
          options={[
            { value: "px", label: t("Pixel") },
            { value: "mm", label: t("Millimeter") },
          ]}
          onChange={next => {
            setUnit(next);
            send(sides, next);
          }}
        />
      </div>
    </div>
  );
}
