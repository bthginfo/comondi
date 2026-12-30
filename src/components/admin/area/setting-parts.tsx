"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { ChevronLeft } from "lucide-react";
import type { SiteConfig, WebsiteContent } from "@/lib/types";
import { previewHost } from "@/lib/preview-host";
import { descriptionSnippet, searchTitle } from "@/lib/search-readiness.mjs";
import { shareImage, shareText } from "@/lib/share";
import { useAdminLanguage } from "../admin-language";
import { Button } from "../admin-ui";
import { SiteMiniature } from "../site-miniature";
import { useSiteContent } from "./site-context";
import styles from "./setting-parts.module.css";

/** The parts every page of the settings is made of. */

const join = (...names: (string | false | undefined)[]) => names.filter(Boolean).join(" ");

/** One subject: its name, one sentence, the fields, and beside them what they do to the website. */
export function SettingTopic({
  title,
  intro,
  aside,
  wide,
  onBack,
  children,
}: {
  title: string;
  intro?: ReactNode;
  aside?: ReactNode;
  /** The subject lays itself out over the whole width. */
  wide?: boolean;
  /** The way back to the list, where list and subject do not stand side by side. */
  onBack?: () => void;
  children: ReactNode;
}) {
  const { t } = useAdminLanguage();
  return (
    <section className={styles.topic} data-single={onBack ? "" : undefined}>
      {onBack && (
        <>
          {/* On its own the subject keeps its rank below the area, so its parts follow in order. */}
          <h1 className="cms-visually-hidden">{t("Einstellungen")}</h1>
          <button type="button" className={styles.back} onClick={onBack}>
            <ChevronLeft size={20} strokeWidth={1.8} aria-hidden="true" />
            {t("Einstellungen")}
          </button>
        </>
      )}
      <header className={styles.topicHead}>
        <h2 className={join("cms-title", styles.topicTitle)} tabIndex={-1} data-topic-title="">
          {title}
        </h2>
        {intro && <p>{intro}</p>}
      </header>
      <div className={styles.topicBody} data-aside={aside ? "" : undefined} data-wide={wide ? "" : undefined}>
        {aside && <div className={styles.aside}>{aside}</div>}
        <div className={styles.fields}>{children}</div>
      </div>
    </section>
  );
}

/** Fields that belong together. Room and one line set them apart, no box. */
export function SettingBlock({
  title,
  hint,
  action,
  children,
  id,
  help,
}: {
  title?: string;
  hint?: ReactNode;
  action?: ReactNode;
  children?: ReactNode;
  id?: string;
  help?: string;
}) {
  return (
    <section className={styles.block} data-setting={id} data-help={help}>
      {(title || action) && (
        <div className={styles.blockHead}>
          {title && <h3>{title}</h3>}
          {action}
        </div>
      )}
      {hint && <p className={styles.blockHint}>{hint}</p>}
      {children}
    </section>
  );
}

/** Gives a field the name the search finds it by. */
export function Setting({ id, children, className }: { id: string; children: ReactNode; className?: string }) {
  return (
    <div className={join(styles.setting, className)} data-setting={id}>
      {children}
    </div>
  );
}

/** The start page, in the asked language if it has one. */
export const homeOf = (content: WebsiteContent, language?: string) =>
  content.pages.find(page => page.slug === (language === "en" ? "en" : "")) ??
  content.pages.find(page => page.slug === "") ??
  content.pages[0];

/** The website itself while its settings are typed, as it looks on a phone: the top of the start page. */
export function SitePreview({ caption }: { caption?: ReactNode }) {
  const site = useSiteContent();
  const home = site && homeOf(site.content);
  if (!site || !home) return null;
  return (
    <figure className={styles.preview}>
      <div className={styles.previewFrame} aria-hidden="true">
        <SiteMiniature content={site.content} pageId={home.id} device="mobile" aspect="390 / 480" eager />
      </div>
      {caption && <figcaption>{caption}</figcaption>}
    </figure>
  );
}

/** A link to the website the way a messenger shows it. Everything in it is what the public page really sends. */
export function SharedLink({ config, siteUrl }: { config: SiteConfig; siteUrl?: string }) {
  const { t } = useAdminLanguage();
  const site = useSiteContent();
  const home = site && homeOf(site.content, config.defaultWebsiteLanguage);
  if (!site || !home) return null;
  const { title, description } = shareText(
    home,
    searchTitle(home.seo.title, home.title, config.name),
    descriptionSnippet(home.seo.description || ""),
  );
  return (
    <figure className={styles.link} role="img" aria-label={t("Vorschau eines geteilten Links")}>
      {/* eslint-disable-next-line @next/next/no-img-element -- the picture a messenger would load */}
      <img src={shareImage(home, site.content)} alt="" />
      <div>
        <strong>{title}</strong>
        {description && <p>{description}</p>}
        <small>{previewHost(siteUrl)}</small>
      </div>
    </figure>
  );
}

/**
 * Stands at the lower edge as long as something is not saved. The button itself confirms, then the bar leaves.
 */
export function SaveBar({
  shown,
  where,
  busy,
  done,
  error,
  onSave,
  onDiscard,
}: {
  shown: boolean;
  /** The areas with changes, as the list names them. */
  where: string;
  busy: boolean;
  done: boolean;
  error?: ReactNode;
  onSave: () => void;
  onDiscard: () => void;
}) {
  const { t } = useAdminLanguage();
  const last = useRef(where);
  useEffect(() => {
    if (where) last.current = where;
  }, [where]);
  return (
    <div className={styles.savePlace}>
      <div className={styles.save} data-shown={shown || undefined} data-error={error ? "" : undefined} inert={!shown}>
        <div className={styles.saveText} role={error ? "alert" : undefined}>
          {error ?? (
            <>
              <strong>{t("Noch nicht gesichert")}</strong>
              <span>{where || last.current}</span>
            </>
          )}
        </div>
        <Button variant="quiet" onClick={onDiscard} disabled={busy || done}>
          {t("Verwerfen")}
        </Button>
        <Button variant="primary" onClick={onSave} busy={busy} done={done} doneLabel={t("Gesichert")}>
          {t("Sichern")}
        </Button>
      </div>
    </div>
  );
}
