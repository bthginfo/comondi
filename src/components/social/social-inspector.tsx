"use client";

// Every setting of the selected layers, or of the page when nothing is selected. Opens on the right on request; the
// most used ones stand in the bar (studio-bar.tsx).

import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDownToLine,
  ArrowUpToLine,
  Copy,
  Eye,
  EyeOff,
  Italic,
  Lock,
  Trash2,
  Underline,
  Unlock,
} from "lucide-react";
import { Toggle } from "@/components/admin/admin-ui";
import { useAdminLanguage } from "@/components/admin/admin-language";
import { ANIMATION_NAMES, paletteOf, TRANSITION_NAMES } from "@/lib/social/editing";
import { FONTS } from "@/lib/social/fonts";
import { ANIMATIONS, TRANSITIONS, type SocialElement, type SocialSlide } from "@/lib/social/model";
import { WeightOptions } from "./studio-bar";
import type { StudioApi } from "./studio-api";
import { ButtonRow, ColorRow, MiniButton, NumberBox, PickRow, RangeRow } from "./studio-fields";
import styles from "./social.module.css";

const glyph = { size: 18, strokeWidth: 1.75, "aria-hidden": true } as const;

export function inspectorTitle(
  selected: SocialElement[],
  t: (text: string, values?: Record<string, string | number>) => string,
) {
  if (!selected.length) return t("Diese Seite");
  if (selected.length > 1) return t("{count} Elemente", { count: selected.length });
  return t(
    { text: "Text", image: "Bild", video: "Video", logo: "Logo", shape: "Form", artwork: "Zeichnung" }[
      selected[0].type
    ],
  );
}

export function SocialInspector({ api }: { api: StudioApi }) {
  const { t } = useAdminLanguage();
  const { project, slide, selected } = api;
  const element = selected[0];
  const palette = paletteOf(project.brand);
  const patch = api.patchSelected;
  if (!element)
    return (
      <fieldset className={styles.plain} disabled={api.readonly}>
        <label className={styles.field}>
          <span>{t("Name der Seite")}</span>
          <input
            className={styles.input}
            value={slide.name}
            maxLength={100}
            onChange={event => api.patchSlide({ name: event.target.value || t("Seite") })}
          />
        </label>
        <ColorRow
          label={t("Hintergrund")}
          value={slide.background}
          palette={palette}
          transparent
          onChange={background => api.patchSlide({ background })}
        />
        <PageTiming api={api} />
      </fieldset>
    );
  const locked = selected.every(item => item.locked);
  const text = element.type === "text";
  return (
    <fieldset className={styles.plain} disabled={api.readonly}>
      {text && selected.length === 1 && (
        <label className={styles.field}>
          <span>{t("Text")}</span>
          <textarea
            className={styles.input}
            value={element.text || ""}
            maxLength={5000}
            rows={4}
            onChange={event => patch({ text: event.target.value }, "text")}
          />
        </label>
      )}
      {text && (
        <>
          <PickRow
            label={t("Schrift")}
            value={element.fontId || project.brand.headlineFont}
            onChange={value => patch({ fontId: value as SocialElement["fontId"] })}
          >
            {FONTS.map(font => (
              <option key={font.id} value={font.id}>
                {font.name}
              </option>
            ))}
          </PickRow>
          <div className={styles.grid}>
            <NumberBox
              label={t("Größe")}
              min={6}
              max={600}
              value={element.fontSize || 70}
              onChange={fontSize => patch({ fontSize }, "fontSize")}
            />
            <PickRow
              label={t("Strichstärke")}
              value={element.fontWeight || 500}
              onChange={value => patch({ fontWeight: Number(value) })}
            >
              <WeightOptions />
            </PickRow>
            <NumberBox
              label={t("Zeilenabstand")}
              min={0.6}
              max={3}
              step={0.05}
              value={element.lineHeight || 1.12}
              onChange={lineHeight => patch({ lineHeight }, "lineHeight")}
            />
            <NumberBox
              label={t("Buchstabenabstand")}
              min={-30}
              max={100}
              step={0.5}
              value={element.letterSpacing || 0}
              onChange={letterSpacing => patch({ letterSpacing }, "letterSpacing")}
            />
          </div>
          <ButtonRow label={t("Text ausrichten")}>
            <MiniButton
              label={t("Linksbündig")}
              pressed={!element.align || element.align === "left"}
              onClick={() => patch({ align: "left" })}
            >
              <AlignLeft {...glyph} />
            </MiniButton>
            <MiniButton
              label={t("Zentriert")}
              pressed={element.align === "center"}
              onClick={() => patch({ align: "center" })}
            >
              <AlignCenter {...glyph} />
            </MiniButton>
            <MiniButton
              label={t("Rechtsbündig")}
              pressed={element.align === "right"}
              onClick={() => patch({ align: "right" })}
            >
              <AlignRight {...glyph} />
            </MiniButton>
            <MiniButton
              label={t("Kursiv")}
              pressed={Boolean(element.italic)}
              onClick={() => patch({ italic: !element.italic })}
            >
              <Italic {...glyph} />
            </MiniButton>
            <MiniButton
              label={t("Unterstrichen")}
              pressed={Boolean(element.underline)}
              onClick={() => patch({ underline: !element.underline })}
            >
              <Underline {...glyph} />
            </MiniButton>
          </ButtonRow>
        </>
      )}
      {element.type === "image" && (
        <>
          <PickRow
            label={t("Bildausschnitt")}
            value={element.fit || "cover"}
            onChange={value => patch({ fit: value as "cover" | "contain" })}
          >
            <option value="cover">{t("Fläche füllen")}</option>
            <option value="contain">{t("Ganzes Bild")}</option>
          </PickRow>
          <RangeRow
            label={t("Nach links und rechts")}
            min={0}
            max={1}
            step={0.01}
            value={element.cropX ?? 0.5}
            text={`${Math.round((element.cropX ?? 0.5) * 100)} %`}
            onChange={cropX => patch({ cropX }, "cropX")}
          />
          <RangeRow
            label={t("Nach oben und unten")}
            min={0}
            max={1}
            step={0.01}
            value={element.cropY ?? 0.5}
            text={`${Math.round((element.cropY ?? 0.5) * 100)} %`}
            onChange={cropY => patch({ cropY }, "cropY")}
          />
        </>
      )}
      {element.type === "logo" && (
        <PickRow
          label={t("Darstellung")}
          value={element.variant || "wordmark"}
          onChange={value => patch({ variant: value as "wordmark" | "mark" })}
        >
          <option value="wordmark">{t("Schriftzug")}</option>
          <option value="mark">{t("Zeichen")}</option>
        </PickRow>
      )}
      {element.type !== "image" && element.type !== "video" && (
        <ColorRow
          label={element.type === "shape" ? t("Füllung") : t("Farbe")}
          value={element.type === "shape" ? element.fill || project.brand.accent : element.color || project.brand.ink}
          palette={palette}
          transparent={element.type === "shape"}
          onChange={value => patch(element.type === "shape" ? { fill: value } : { color: value }, "color")}
        />
      )}
      {element.type === "artwork" && (
        <ColorRow
          label={t("Akzent")}
          value={element.fill || project.brand.accent}
          palette={palette}
          onChange={fill => patch({ fill }, "fill")}
        />
      )}
      {element.type === "shape" && (
        <>
          <PickRow
            label={t("Verlauf")}
            value={element.gradient || "none"}
            onChange={value => patch({ gradient: value as SocialElement["gradient"] })}
          >
            <option value="none">{t("Eine Farbe")}</option>
            <option value="linear">{t("Gerader Verlauf")}</option>
            <option value="radial">{t("Kreisförmiger Verlauf")}</option>
          </PickRow>
          {element.gradient && element.gradient !== "none" && (
            <ColorRow
              label={t("Zweite Farbe")}
              value={element.gradientColor || project.brand.paper}
              palette={palette}
              onChange={gradientColor => patch({ gradientColor }, "gradientColor")}
            />
          )}
          <ColorRow
            label={t("Kontur")}
            value={element.stroke || project.brand.ink}
            palette={palette}
            transparent
            onChange={stroke => patch({ stroke }, "stroke")}
          />
          <NumberBox
            label={t("Stärke der Kontur")}
            min={0}
            max={100}
            value={element.strokeWidth || 0}
            onChange={strokeWidth => patch({ strokeWidth }, "strokeWidth")}
          />
        </>
      )}
      {(element.type === "shape" || element.type === "image") && (
        <NumberBox
          label={t("Rundung der Ecken")}
          value={element.radius || 0}
          min={0}
          max={1000}
          onChange={radius => patch({ radius }, "radius")}
        />
      )}
      <Toggle checked={Boolean(element.shadow)} label={t("Schatten")} onChange={shadow => patch({ shadow })} />
      <section className={styles.group}>
        <h3 className={styles.subtitle}>{t("Platz und Größe")}</h3>
        <div className={styles.grid}>
          <NumberBox label={t("Von links")} value={element.x} onChange={x => patch({ x }, "x")} />
          <NumberBox label={t("Von oben")} value={element.y} onChange={y => patch({ y }, "y")} />
          <NumberBox label={t("Breite")} min={1} value={element.width} onChange={width => patch({ width }, "width")} />
          <NumberBox
            label={t("Höhe")}
            min={1}
            value={element.height}
            onChange={height => patch({ height }, "height")}
          />
          <NumberBox
            label={t("Drehung")}
            unit="°"
            min={-3600}
            max={3600}
            value={element.rotation}
            onChange={rotation => patch({ rotation }, "rotation")}
          />
          <NumberBox
            label={t("Deckkraft")}
            unit="%"
            min={0}
            max={100}
            value={element.opacity * 100}
            onChange={value => patch({ opacity: value / 100 }, "opacity")}
          />
        </div>
        <ButtonRow label={t("Ebene")}>
          <MiniButton label={t("Ganz nach vorne")} onClick={() => api.reorder("front")}>
            <ArrowUpToLine {...glyph} />
          </MiniButton>
          <MiniButton label={t("Ganz nach hinten")} onClick={() => api.reorder("back")}>
            <ArrowDownToLine {...glyph} />
          </MiniButton>
          <MiniButton label={t("Duplizieren")} onClick={api.duplicateSelected}>
            <Copy {...glyph} />
          </MiniButton>
          <MiniButton label={locked ? t("Entsperren") : t("Sperren")} onClick={() => patch({ locked: !locked })}>
            {locked ? <Unlock {...glyph} /> : <Lock {...glyph} />}
          </MiniButton>
          <MiniButton
            label={element.hidden ? t("Einblenden") : t("Ausblenden")}
            onClick={() => patch({ hidden: !element.hidden })}
          >
            {element.hidden ? <Eye {...glyph} /> : <EyeOff {...glyph} />}
          </MiniButton>
          <MiniButton label={t("Löschen")} disabled={locked} onClick={api.removeSelected}>
            <Trash2 {...glyph} />
          </MiniButton>
        </ButtonRow>
      </section>
      {element.type === "video" && selected.length === 1 && (
        <section className={styles.group}>
          <h3 className={styles.subtitle}>{t("Video")}</h3>
          <NumberBox
            label={t("Beginnt bei (Sekunden)")}
            min={0}
            max={89.9}
            step={0.1}
            value={(element.clipStartMs ?? 0) / 1000}
            onChange={seconds => patch({ clipStartMs: Math.round(seconds * 1000) }, "clipStartMs")}
          />
          <p className={styles.help}>{t("Wie lange der Ausschnitt läuft, bestimmt die Dauer der Seite.")}</p>
        </section>
      )}
      {project.kind === "reel" && (
        <section className={styles.group}>
          <h3 className={styles.subtitle}>{t("Bewegung")}</h3>
          <PickRow
            label={t("Auftritt")}
            value={element.animation || "none"}
            onChange={value => {
              const animation = value as SocialElement["animation"];
              patch({ animation, ...(animation?.startsWith("pan-") ? { fit: "cover" as const } : {}) });
            }}
          >
            {ANIMATIONS.filter(value => !value.startsWith("pan-") || selected.every(item => item.type === "image")).map(
              value => (
                <option key={value} value={value}>
                  {t(ANIMATION_NAMES[value])}
                </option>
              ),
            )}
          </PickRow>
          <div className={styles.grid}>
            <NumberBox
              label={t("Beginnt nach (Sekunden)")}
              min={0}
              max={30}
              step={0.1}
              value={(element.animationDelayMs || 0) / 1000}
              onChange={seconds => patch({ animationDelayMs: Math.round(seconds * 1000) }, "animationDelayMs")}
            />
            <NumberBox
              label={t("Dauert (Sekunden)")}
              min={0.1}
              max={10}
              step={0.1}
              value={(element.animationDurationMs || 800) / 1000}
              onChange={seconds => patch({ animationDurationMs: Math.round(seconds * 1000) }, "animationDurationMs")}
            />
          </div>
          {element.type === "image" && (
            <p className={styles.help}>
              {t(
                "Bildschwenks zeigen ein langes oder breites Bild Stück für Stück. Die Fläche ist dabei immer gefüllt.",
              )}
            </p>
          )}
        </section>
      )}
      <section className={styles.group}>
        <label className={styles.field}>
          <span>{t("Name in der Ebenenliste")}</span>
          <input
            className={styles.input}
            value={element.name}
            maxLength={100}
            onChange={event => patch({ name: event.target.value }, "name")}
          />
        </label>
      </section>
    </fieldset>
  );
}

function PageTiming({ api }: { api: StudioApi }) {
  const { t } = useAdminLanguage();
  const { slide } = api;
  return (
    <section className={styles.group}>
      <h3 className={styles.subtitle}>{t("Im Video")}</h3>
      <NumberBox
        label={t("Dauer der Seite (Sekunden)")}
        value={slide.durationMs / 1000}
        min={0.5}
        max={30}
        step={0.5}
        onChange={seconds =>
          api.patchSlide({
            durationMs: Math.round(seconds * 1000),
            transitionMs: Math.min(slide.transitionMs, Math.round(seconds * 500)),
          })
        }
      />
      <PickRow
        label={t("Übergang zur nächsten Seite")}
        value={slide.transition}
        onChange={value => api.patchSlide({ transition: value as SocialSlide["transition"] })}
      >
        {TRANSITIONS.map(value => (
          <option key={value} value={value}>
            {t(TRANSITION_NAMES[value])}
          </option>
        ))}
      </PickRow>
      {slide.transition !== "none" && (
        <NumberBox
          label={t("Dauer des Übergangs (Sekunden)")}
          value={slide.transitionMs / 1000}
          min={0}
          max={Math.min(2, slide.durationMs / 2000)}
          step={0.1}
          onChange={seconds => api.patchSlide({ transitionMs: Math.round(seconds * 1000) })}
        />
      )}
    </section>
  );
}
