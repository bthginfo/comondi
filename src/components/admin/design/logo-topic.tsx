"use client";

import { useContext, useMemo } from "react";
import type { SiteConfig, WebsiteContent } from "@/lib/types";
import { useAdminLanguage } from "../admin-language";
import { Button, Field, Input, Toggle } from "../admin-ui";
import { SiteMiniature } from "../site-miniature";
import { BrowserSymbol } from "./browser-symbol";
import { TryContext } from "./choices";
import { isComondiSite } from "./comondi";
import { shapesOf, withTheme } from "./design-model";
import styles from "./topics.module.css";

/** The logo where it stands: in the header of the own website. */
export function LogoTopic({
  config,
  content,
  homeId,
  creator,
  onPick,
  onType,
}: {
  config: SiteConfig;
  /** The website as the page shows it right now. */
  content: WebsiteContent;
  homeId: string;
  creator: boolean;
  onPick: () => void;
  /** Typing changes the draft letter by letter, like every other field. */
  onType: (config: SiteConfig) => void;
}) {
  const { t } = useAdminLanguage();
  const { keep } = useContext(TryContext);
  const { logo } = config.theme;
  const visible = shapesOf(config, creator).logo;
  const change = (next: SiteConfig["theme"]["logo"]) => withTheme(config, { logo: next });
  const bare = useMemo(() => {
    const home = content.pages.find(page => page.id === homeId);
    return home && { ...home, sections: home.sections.filter(section => section.visible).slice(0, 1) };
  }, [content.pages, homeId]);
  return (
    <>
      {visible && bare && (
        <div className={styles.header} aria-hidden="true">
          <SiteMiniature content={content} page={bare} device="mobile" aspect="390 / 150" dressed />
        </div>
      )}
      {!visible && (
        <p className={styles.words}>
          {t(
            "Dieses Design setzt den Namen Ihrer Website als Schriftzug. Ein Logo zeigen die Designs Panorama, Schaufenster, Verzeichnis, Ausgabe und Liquid Glass.",
          )}
        </p>
      )}
      {isComondiSite(config) && (
        <p className={styles.words}>
          {t(
            "Steht oben links und im Fußbereich jeder Seite. Ohne eigenes Logo zeigt die Website das co:mondi-Zeichen.",
          )}
        </p>
      )}
      <div className={styles.buttons}>
        <Button variant="primary" onClick={onPick}>
          {logo?.url ? t("Anderes Logo wählen") : t("Logo wählen")}
        </Button>
        {logo?.url && (
          <Button variant="quiet" onClick={() => keep({ config: change(undefined) })}>
            {t("Entfernen")}
          </Button>
        )}
      </div>
      {logo?.url && (
        <>
          <Toggle
            label={t("Name neben dem Logo")}
            hint={t("Ausschalten, wenn der Name schon im Logo steht.")}
            checked={logo.showName !== false}
            onChange={showName => keep({ config: change({ ...logo, showName }) })}
          />
          <Field
            label={t("Was das Logo zeigt")}
            hint={t("Wird vorgelesen, wenn jemand die Seite nicht sieht. Meist der Name Ihres Betriebs.")}
          >
            <Input
              value={logo.alt}
              maxLength={300}
              onChange={event => onType(change({ ...logo, alt: event.target.value }))}
            />
          </Field>
          {/* co:mondi's sign in the browser tab belongs to the website itself (app/layout.tsx). */}
          {!isComondiSite(config) && (
            <details className={styles.more}>
              <summary>{t("Symbol im Browser-Tab")}</summary>
              <BrowserSymbol url={logo.url} config={config} />
            </details>
          )}
        </>
      )}
    </>
  );
}
