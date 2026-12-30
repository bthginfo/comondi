"use client";

import { memo, useContext, type CSSProperties } from "react";
import { liquidGlassSettings } from "@/lib/liquid-glass.mjs";
import { BUTTON_SHAPES, DENSITIES, IMAGE_STYLES, RADIUS_PRESETS, radiusPreset } from "@/lib/site-style";
import type { LiquidGlassSettings, PageContent, SiteConfig } from "@/lib/types";
import { useAdminLanguage } from "../admin-language";
import { Toggle } from "../admin-ui";
import { localeOf } from "../area/words";
import { Choices, TryContext, type Choice } from "./choices";
import { hasOwnColours, isComondiSite } from "./comondi";
import { ComondiMotion } from "./comondi-motion";
import {
  buttonInk,
  isGlass,
  paletteOf,
  sampleButton,
  settingChoices,
  shapesOf,
  variantOf,
  withTheme,
} from "./design-model";
import { Slide } from "./slide";
import { Steps } from "./steps";
import styles from "./topics.module.css";

/** Corners, buttons, pictures and spacing, each shown on what the website already has. */
export const ShapeTopic = memo(function ShapeTopic({
  config,
  page,
  creator,
  photo,
}: {
  config: SiteConfig;
  page: PageContent | undefined;
  creator: boolean;
  /** A photo of the page. */
  photo?: string;
}) {
  const { t } = useAdminLanguage();
  const palette = paletteOf(config);
  const shapes = shapesOf(config, creator);
  const { radius } = config.theme;
  // Sections of Panorama bring gentle corners of their own; square and round count for all of them.
  const panorama = variantOf(config) === 1;
  const corner = panorama ? (config.theme.corners ?? "soft") : radiusPreset(radius);
  const corners = RADIUS_PRESETS.map(({ id, name, radius }): Choice => ({
    key: id,
    name: t(name),
    config: withTheme(config, { radius, corners: id === "soft" ? undefined : id }),
    chosen: corner === id,
  }));
  // The buttons of co:mondi are capsules from the start; there are no corners they could follow.
  const buttons = isComondiSite(config)
    ? settingChoices(
        config,
        "buttonShape",
        "pill",
        BUTTON_SHAPES.filter(shape => shape.id !== "rounded").map(shape =>
          hasOwnColours(config) && shape.id === "pill" ? { ...shape, name: "Wie im Entwurf" } : shape,
        ),
      )
    : settingChoices(config, "buttonShape", "rounded", BUTTON_SHAPES);
  const pictures = settingChoices(config, "imageStyle", "natural", IMAGE_STYLES);
  const word = sampleButton(page, config) ?? t("Kontakt");
  const surface = { "--photo": photo ? `url("${photo}")` : "none", "--ground": palette.accent } as CSSProperties;
  const roundness = isGlass(config) ? 22 : panorama && corner === "soft" ? 5 : radius;
  return (
    <>
      {shapes.corners && (
        <div className={styles.setting}>
          <h3>{t("Ecken")}</h3>
          <Choices label={t("Ecken")} choices={corners} className={styles.tiles} style={surface}>
            {choice => (
              <>
                <span className={styles.tile}>
                  <i className={styles.corner} style={{ borderTopLeftRadius: choice.config.theme.radius }} />
                </span>
                {choice.name}
              </>
            )}
          </Choices>
        </div>
      )}
      <div className={styles.setting}>
        <h3>{t("Knöpfe")}</h3>
        <Choices label={t("Knöpfe")} choices={buttons} className={styles.tiles}>
          {choice => (
            <>
              <span className={styles.tile} style={{ background: palette.background }}>
                <b
                  className={styles.button}
                  style={{
                    background: palette.accent,
                    color: buttonInk(palette),
                    borderRadius: { rounded: Math.min(roundness, 14), pill: 99, square: 2 }[
                      choice.key.split("-")[1] as "rounded" | "pill" | "square"
                    ],
                  }}
                >
                  {word}
                </b>
              </span>
              {t(choice.name)}
            </>
          )}
        </Choices>
      </div>
      {shapes.pictures && (
        <div className={styles.setting}>
          <h3>{t("Bilder")}</h3>
          <Choices label={t("Bilder")} choices={pictures} className={styles.tiles} style={surface}>
            {choice => (
              <>
                <span className={styles.tile} data-picture={choice.key.split("-")[1]}>
                  <i className={styles.photo} />
                </span>
                {t(choice.name)}
              </>
            )}
          </Choices>
        </div>
      )}
      {shapes.spacing && (
        <Steps label={t("Abstände")} choices={settingChoices(config, "density", "balanced", DENSITIES)} />
      )}
      {isGlass(config) && !isComondiSite(config) && <GlassSettings config={config} />}
      {isComondiSite(config) && <ComondiMotion config={config} />}
    </>
  );
});

const grounds = [
  { id: "aurora", name: "Lichtnebel" },
  { id: "space", name: "Sterne" },
  { id: "none", name: "Ruhig" },
] as const;

/** Light and depth behind the panes; only Liquid Glass has them. */
function GlassSettings({ config }: { config: SiteConfig }) {
  const { t, language } = useAdminLanguage();
  const { keep } = useContext(TryContext);
  const settings = liquidGlassSettings(config.theme.glass) as LiquidGlassSettings;
  const change = (patch: Partial<LiquidGlassSettings>) =>
    withTheme(config, { glass: { ...settings, ...patch } as LiquidGlassSettings });
  return (
    <>
      <Steps
        label={t("Hinter dem Glas")}
        choices={grounds.map(({ id, name }) => ({
          key: id,
          name,
          config: change({ background: id }),
          chosen: settings.background === id,
        }))}
      />
      {settings.background !== "none" && (
        <Slide
          label={t("Leuchtkraft")}
          value={settings.intensity}
          text={value => `${value} %`}
          wish={intensity => change({ intensity })}
        />
      )}
      <Toggle
        label={t("Bewegung")}
        hint={t("Ihre Besucher sehen das Licht wandern. Hier bleibt die Seite still.")}
        checked={settings.enabled}
        onChange={enabled => keep({ config: change({ enabled }) })}
      />
      {settings.enabled && (
        <>
          {settings.background !== "none" && (
            <Slide
              label={t("Tempo des Lichts")}
              value={settings.speed}
              text={value => `${value} %`}
              wish={speed => change({ speed })}
            />
          )}
          <Slide
            label={t("Tiefe beim Scrollen")}
            value={settings.depth}
            text={value => `${value} %`}
            wish={depth => change({ depth })}
          />
          <Toggle
            label={t("Inhalte sanft einblenden")}
            checked={settings.reveal}
            onChange={reveal => keep({ config: change({ reveal }) })}
          />
          {settings.reveal && (
            <Slide
              label={t("Dauer der Einblendung")}
              value={settings.revealDuration}
              min={350}
              max={1400}
              step={50}
              text={value => t("{p1} Sekunden", { p1: (value / 1000).toLocaleString(localeOf(language)) })}
              wish={revealDuration => change({ revealDuration })}
            />
          )}
          <Toggle
            label={t("Auf Berührung antworten")}
            checked={settings.feedback}
            onChange={feedback => keep({ config: change({ feedback }) })}
          />
        </>
      )}
    </>
  );
}
