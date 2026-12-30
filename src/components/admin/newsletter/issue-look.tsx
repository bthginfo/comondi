"use client";

import type { Design } from "@/lib/newsletter/model";
import { contrastRatio } from "@/lib/theme";
import { useAdminLanguage } from "../admin-language";
import { Button } from "../admin-ui";
import { Segments } from "../area/area";
import { SidePanel } from "../area/side-panel";
import { ColorField } from "../color-field";
import styles from "./newsletter.module.css";

/** Colours, typeface and corners of one issue; the letter beside it changes with every choice. */
export function IssueLook({
  design,
  site,
  onChange,
  onClose,
}: {
  design: Design;
  /** What a new issue would look like now. */
  site: Design;
  onChange: (design: Design) => void;
  onClose: () => void;
}) {
  const { t } = useAdminLanguage();
  const set = (part: Partial<Design>) => onChange({ ...design, ...part });
  const same = (["accent", "background", "paper", "ink"] as const).every(
    name => design[name].toLowerCase() === site[name].toLowerCase(),
  );
  return (
    <SidePanel title={t("Aussehen")} onClose={onClose}>
      <div className={styles.look}>
        <ColorField label={t("Akzent")} value={design.accent} onChange={value => value && set({ accent: value })} />
        <ColorField label={t("Schriftfarbe")} value={design.ink} onChange={value => value && set({ ink: value })} />
        <ColorField label={t("Papier")} value={design.paper} onChange={value => value && set({ paper: value })} />
        <ColorField
          label={t("Um das Papier herum")}
          value={design.background}
          onChange={value => value && set({ background: value })}
        />
        {contrastRatio(design.ink, design.paper) < 4.5 && (
          <p role="status">{t("Diese Schriftfarbe ist auf dem Papier schwer zu lesen.")}</p>
        )}
        {!same && (
          <Button
            onClick={() => set({ accent: site.accent, background: site.background, paper: site.paper, ink: site.ink })}
          >
            {t("Farben der Website nehmen")}
          </Button>
        )}
        <div className={styles.choiceLine}>
          <span>{t("Schrift")}</span>
          <Segments
            label={t("Schrift")}
            value={design.font}
            options={[
              { value: "modern", label: t("Modern") },
              { value: "editorial", label: t("Klassisch") },
            ]}
            onChange={font => set({ font })}
          />
        </div>
        <div className={styles.choiceLine}>
          <span>{t("Ecken")}</span>
          <Segments
            label={t("Ecken")}
            value={design.radius}
            options={[
              { value: "soft", label: t("Rund") },
              { value: "square", label: t("Eckig") },
            ]}
            onChange={radius => set({ radius })}
          />
        </div>
      </div>
    </SidePanel>
  );
}
