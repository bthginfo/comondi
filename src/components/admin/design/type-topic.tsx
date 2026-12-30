"use client";

import { memo, useContext, useEffect, useMemo, useState } from "react";
import { cmsTitleType } from "@/lib/cms-title";
import { cmsTypeface } from "@/lib/cms-typefaces";
import { currentPairing, FONT_PAIRINGS, TYPE_SCALES } from "@/lib/site-style";
import type { PageContent, SiteConfig } from "@/lib/types";
import { useAdminLanguage } from "../admin-language";
import { Choices, TryContext, type Choice } from "./choices";
import { sampleHeading, settingChoices, withTheme } from "./design-model";
import { Steps } from "./steps";
import styles from "./topics.module.css";

/** Pairs people find their way with; the other ones are one click further. */
const FEW = 5;
const short: Record<string, string> = {
  design: "Original",
  modern: "Klar",
  friendly: "Freundlich",
  elegant: "Elegant",
  warm: "Warm",
  refined: "Fein",
  strong: "Kräftig",
  technical: "Technisch",
  factual: "Nüchtern",
};

/** The own heading in every pair of typefaces. */
export const TypeTopic = memo(function TypeTopic({
  config,
  page,
}: {
  config: SiteConfig;
  page: PageContent | undefined;
}) {
  const { t } = useAdminLanguage();
  const { show } = useContext(TryContext);
  const chosen = currentPairing(config.theme);
  const [all, setAll] = useState(() => FONT_PAIRINGS.findIndex(pair => pair.id === chosen) >= FEW);
  const pairs = useMemo(
    () =>
      FONT_PAIRINGS.map((pair): Choice => ({
        key: pair.id,
        name: t(short[pair.id] ?? pair.name),
        config: withTheme(config, { headingFont: pair.heading, bodyFont: pair.body }),
        chosen: pair.id === chosen,
      })),
    [config, chosen, t],
  );
  const text = sampleHeading(page, config.name, 18);
  // Headings load with the list below; the faces of running text are fetched ahead, so a look arrives complete.
  useEffect(() => {
    for (const face of new Set(FONT_PAIRINGS.map(pair => pair.body)))
      if (face) void document.fonts?.load(`400 16px ${cmsTypeface(face)}`).catch(() => {});
  }, []);
  return (
    <>
      <Choices
        label={t("Schrift der Überschriften")}
        choices={all ? pairs : pairs.slice(0, FEW)}
        className={styles.faces}
      >
        {choice => {
          const face = cmsTitleType(choice.config)!;
          return (
            <>
              <span
                style={{
                  fontFamily: face.family,
                  fontWeight: face.weight,
                  letterSpacing: face.tracking,
                  fontSize: 21 * face.scale,
                  textTransform: face.case,
                }}
              >
                {text}
              </span>
              <small>{choice.name}</small>
            </>
          );
        }}
      </Choices>
      {!all && (
        <button
          type="button"
          className={styles.link}
          onClick={() => {
            setAll(true);
            show(null);
          }}
        >
          {t("Weitere Schriften")}
        </button>
      )}
      <Steps label={t("Schriftgröße")} choices={settingChoices(config, "typeScale", "balanced", TYPE_SCALES)} />
    </>
  );
});
