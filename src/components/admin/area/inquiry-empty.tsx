"use client";

import { useState } from "react";
import { ArrowUpRight, Send } from "lucide-react";
import { hasBilingualHomepage, publishedPagePath } from "@/lib/site-languages";
import { useAdminLanguage } from "../admin-language";
import { Button, api, errorMessage } from "../admin-ui";
import { SiteMiniature } from "../site-miniature";
import { AreaEmpty, areaStyles } from "./area";
import { useSiteContent } from "./site-context";
import styles from "./inquiry-empty.module.css";

const formSections = ["contact", "navy-contact", "contact-dock"];

/**
 * Before the first message: the website's own contact form and a test message that takes the same way as one of a
 * visitor. `onReload` fetches the messages again; without it the button leads to the form on the website.
 */
export function InquiryEmpty({
  emailReady,
  onOpenEmailSettings,
  onReload,
}: {
  emailReady: boolean;
  onOpenEmailSettings?: () => void;
  onReload?: () => Promise<void>;
}) {
  const { t } = useAdminLanguage();
  const site = useSiteContent();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const content = site?.published ?? site?.content;
  const pages = content?.pages ?? [];
  const page =
    pages.find(candidate =>
      candidate.sections.some(section => section.visible && formSections.includes(section.type)),
    ) ?? undefined;
  const section = page?.sections.find(candidate => candidate.visible && formSections.includes(candidate.type));
  const address = page
    ? publishedPagePath(page.slug, hasBilingualHomepage(pages)) + (section ? "#" + (section.anchor || section.id) : "")
    : "/";
  async function send() {
    if (!content || !onReload || busy) return;
    setBusy(true);
    setError("");
    try {
      await api("/api/contact", {
        method: "POST",
        body: JSON.stringify({
          name: t("Testnachricht"),
          email: content.config.email,
          subject: t("So kommt eine Anfrage bei Ihnen an"),
          message: t(
            "Diese Nachricht haben Sie sich selbst geschickt. Echte Anfragen aus Ihrem Kontaktformular sehen genauso aus. Zum Aufräumen können Sie sie über das Menü oben rechts löschen.",
          ),
          consent: true,
        }),
      });
      await onReload();
    } catch (reason) {
      setError(errorMessage(reason, t));
      setBusy(false);
    }
  }
  const direct = Boolean(onReload && content?.config.email);
  return (
    <AreaEmpty
      level="h1"
      className={areaStyles.whole}
      title={t("Noch keine Anfragen")}
      figure={
        page && content ? (
          <a className={styles.form} href={address} target="_blank" rel="noopener noreferrer">
            <SiteMiniature
              content={content}
              pageId={page.id}
              sections={section ? [section.id] : undefined}
              aspect="4 / 3"
              eager
              label={t("Ihr Kontaktformular auf der Seite {page}", { page: page.title })}
            />
            <span>
              {t("Ihr Kontaktformular auf der Seite {page}", { page: page.title })}
              <ArrowUpRight size={15} aria-hidden="true" />
            </span>
          </a>
        ) : undefined
      }
      action={
        <>
          {direct ? (
            <Button variant="primary" busy={busy} onClick={() => void send()}>
              {!busy && <Send size={16} />}
              {t("Testnachricht senden")}
            </Button>
          ) : (
            <a className="cms-button cms-button--primary" href={address} target="_blank" rel="noopener noreferrer">
              {t("Kontaktformular öffnen")}
              <ArrowUpRight size={16} aria-hidden="true" />
            </a>
          )}
          {!emailReady && onOpenEmailSettings && (
            <Button variant="quiet" onClick={onOpenEmailSettings}>
              {t("Auch per E-Mail benachrichtigen lassen")}
            </Button>
          )}
        </>
      }
    >
      <p>
        {t(
          "Was Besucher über Ihr Kontaktformular schreiben, liegt hier. Auch wenn der E-Mail-Versand noch nicht eingerichtet ist, geht nichts verloren.",
        )}
      </p>
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
    </AreaEmpty>
  );
}
