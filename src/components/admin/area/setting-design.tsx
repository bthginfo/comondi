"use client";

import type { SiteConfig } from "@/lib/types";
import { useAdminLanguage } from "../admin-language";
import { Button } from "../admin-ui";
import { SiteMiniature } from "../site-miniature";
import { useSiteContent } from "./site-context";
import { headingFace } from "./setting-values";
import styles from "./setting-parts.module.css";

/** The start page in its colours and its typeface, and the way to where both are chosen. */
export function DesignPreview({ config, onOpen }: { config: SiteConfig; onOpen?: () => void }) {
  const { t } = useAdminLanguage();
  const site = useSiteContent();
  const home = site?.content.pages.find(page => page.slug === "") ?? site?.content.pages[0];
  const { primary, accent, background } = config.theme;
  const colors = [
    { name: t("Hauptfarbe"), value: primary },
    { name: t("Akzentfarbe"), value: accent },
    { name: t("Hintergrund"), value: background },
  ];
  return (
    <div className={styles.design}>
      {site && home && (
        <div className={styles.designPage} aria-hidden="true">
          <SiteMiniature content={site.content} pageId={home.id} device="desktop" aspect="16 / 10" eager />
        </div>
      )}
      <div className={styles.designFacts}>
        <ul>
          {colors.map(color => (
            <li key={color.name}>
              <i style={{ background: color.value }} aria-hidden="true" />
              <span>{color.name}</span>
            </li>
          ))}
        </ul>
        <p>{headingFace(config)}</p>
        {onOpen && (
          <Button variant="primary" onClick={onOpen}>
            {t("Design öffnen")}
          </Button>
        )}
      </div>
    </div>
  );
}
