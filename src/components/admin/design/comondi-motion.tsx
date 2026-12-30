"use client";

import { useContext } from "react";
import { isStageDesign } from "@/lib/comondi-designs";
import { comondiMotion } from "@/lib/comondi-motion";
import type { ComondiMotionSettings, SiteConfig } from "@/lib/types";
import { useAdminLanguage } from "../admin-language";
import { Toggle } from "../admin-ui";
import { localeOf } from "../area/words";
import { TryContext } from "./choices";
import { comondiDesignOf, withMotion } from "./comondi";
import { Slide } from "./slide";
import { Steps } from "./steps";
import styles from "./topics.module.css";

const stars = [
  { id: "sparse", name: "Wenige" },
  { id: "balanced", name: "Ausgewogen" },
  { id: "dense", name: "Viele" },
] as const;

/** Space, planets and movement of co:mondi. The page in the design area stands still; visitors see it move. */
export function ComondiMotion({ config }: { config: SiteConfig }) {
  const { t, language } = useAdminLanguage();
  const { keep } = useContext(TryContext);
  const settings = comondiMotion(config.comondiMotion);
  const kosmos = comondiDesignOf(config) === "kosmos";
  // Gipfel, Miniwelten and Kugelbahn have a scene and a timing of their own: only what they follow is offered.
  const ownScene = isStageDesign(comondiDesignOf(config));
  const change = (patch: Partial<ComondiMotionSettings>) => withMotion(config, patch);
  const set = (patch: Partial<ComondiMotionSettings>) => keep({ config: change(patch) });
  const share = (value: number) => `${value} %`;
  return (
    <>
      <div className={styles.setting}>
        <h3>{t("Bewegung")}</h3>
      </div>
      <Toggle
        label={t("Bewegung auf der Website")}
        hint={t("Ihre Besucher sehen sie, hier bleibt die Seite still. „Bewegung reduzieren“ am Gerät geht immer vor.")}
        checked={settings.enabled}
        onChange={enabled => set({ enabled })}
      />
      {settings.enabled && (
        <>
          {kosmos && (
            <Toggle
              label={t("Scroll-Reise durch die Welten")}
              hint={t(
                "Beim Scrollen fliegt die Startseite von Planet zu Planet und zeigt dazu die Themen aus dem Abschnitt „Leistungswelten“.",
              )}
              checked={settings.heroJourney !== false}
              onChange={heroJourney => set({ heroJourney })}
            />
          )}
          {!ownScene && (
            <Toggle
              label={t("Planeten beim Scrollen bewegen")}
              checked={settings.planetScroll}
              onChange={planetScroll => set({ planetScroll })}
            />
          )}
          {!ownScene && settings.planetScroll && (
            <Slide
              label={t("Weg der Planeten")}
              value={settings.parallaxStrength}
              text={share}
              wish={parallaxStrength => change({ parallaxStrength })}
            />
          )}
          <Toggle
            label={t("Inhalte sanft einblenden")}
            hint={t("Einzelne Abschnitte nehmen Sie im Editor unter „Gestaltung“ davon aus.")}
            checked={settings.textReveal}
            onChange={textReveal => set({ textReveal })}
          />
          {!ownScene && settings.textReveal && (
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
            checked={settings.interactionFeedback}
            onChange={interactionFeedback => set({ interactionFeedback })}
          />
        </>
      )}
      {kosmos && (
        <>
          <Toggle
            label={t("Weltraum im Hintergrund")}
            hint={t("Sterne, Lichtnebel und ruhige Umlaufbahnen hinter dem Inhalt.")}
            checked={settings.background}
            onChange={background => set({ background })}
          />
          {settings.background && (
            <>
              <Steps
                label={t("Sterne")}
                choices={stars.map(({ id, name }) => ({
                  key: id,
                  name,
                  config: change({ starDensity: id }),
                  chosen: settings.starDensity === id,
                }))}
              />
              <Slide
                label={t("Leuchtkraft")}
                value={settings.intensity}
                text={share}
                wish={intensity => change({ intensity })}
              />
              {settings.enabled && (
                <Slide label={t("Tempo")} value={settings.speed} text={share} wish={speed => change({ speed })} />
              )}
            </>
          )}
        </>
      )}
    </>
  );
}
