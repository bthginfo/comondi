"use client";

import { useState, type ReactNode } from "react";
import { ArrowUpRight, ChevronDown, FileCog, FilePlus2, History, MessageSquareText, Trash2 } from "lucide-react";
import { hasBilingualHomepage, languageForSlug } from "@/lib/site-languages";
import type { PageContent, WebsiteContent } from "@/lib/types";
import { SearchField } from "../admin-ui";
import { useAdminLanguage } from "../admin-language";
import { SiteMiniature } from "../site-miniature";
import { Flyout } from "./tools";
import styles from "./page-menu.module.css";

const SEARCH_FROM = 9;

/** The name of the page being edited. It opens the other pages and what concerns the page as a whole. */
export function PageMenu({
  page,
  content,
  template,
  onSelect,
  onCreate,
  onSettings,
  onHistory,
  viewHref,
  onAssistant,
  onDelete,
  extra,
}: {
  page: PageContent;
  content: WebsiteContent;
  /** The pages are layouts for posts and products. */
  template: boolean;
  onSelect: (id: string) => void;
  onCreate?: () => void;
  onSettings: () => void;
  onHistory: () => void;
  viewHref?: string;
  onAssistant?: () => void;
  onDelete?: () => void;
  extra?: ReactNode;
}) {
  const { t } = useAdminLanguage();
  const [query, setQuery] = useState("");
  const bilingual = !template && hasBilingualHomepage(content.pages);
  const wanted = query.trim().toLowerCase();
  const pages = content.pages.filter(
    entry => !wanted || (entry.title + " " + entry.slug).toLowerCase().includes(wanted),
  );
  return (
    <Flyout
      label={template ? t("Vorlage wechseln") : t("Seite wechseln")}
      name={`${page.title}, ${template ? t("Vorlage wechseln") : t("Seite wechseln")}`}
      align="start"
      wide
      help="editor-page-menu"
      onClose={() => setQuery("")}
      trigger={
        <span className={styles.name}>
          <strong>{page.title}</strong>
          <ChevronDown size={16} strokeWidth={1.8} aria-hidden="true" />
        </span>
      }
    >
      {close => {
        const run = (action: () => void) => () => {
          close();
          action();
        };
        return (
          <div className={styles.menu}>
            {content.pages.length >= SEARCH_FROM && (
              <SearchField
                value={query}
                onChange={setQuery}
                label={t("Seite finden")}
                placeholder={t("Seite finden")}
              />
            )}
            <ul className={styles.pages}>
              {pages.map(entry => (
                <li key={entry.id}>
                  <button
                    type="button"
                    data-page-link={entry.id}
                    aria-current={entry.id === page.id ? "page" : undefined}
                    onClick={run(() => onSelect(entry.id))}
                  >
                    <span className={styles.picture}>
                      <SiteMiniature
                        content={content}
                        page={template ? entry : undefined}
                        pageId={template ? undefined : entry.id}
                        device="tablet"
                        aspect="16 / 11"
                      />
                    </span>
                    <span className={styles.words}>
                      <span>{entry.title}</span>
                      {!template && (
                        <small>
                          /{entry.slug}
                          {bilingual ? " · " + languageForSlug(entry.slug).toUpperCase() : ""}
                        </small>
                      )}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            {!pages.length && <p className={styles.none}>{t("Keine Seite mit diesem Namen.")}</p>}
            <div className={styles.actions}>
              {onCreate && (
                <button type="button" onClick={run(onCreate)}>
                  <FilePlus2 size={17} strokeWidth={1.7} aria-hidden="true" />
                  {t("Neue Seite")}
                </button>
              )}
              <button type="button" onClick={run(onSettings)}>
                <FileCog size={17} strokeWidth={1.7} aria-hidden="true" />
                {template ? t("Vorlage einrichten") : t("Diese Seite einrichten")}
              </button>
              <button type="button" onClick={run(onHistory)}>
                <History size={17} strokeWidth={1.7} aria-hidden="true" />
                {t("Verlauf und frühere Fassungen")}
              </button>
              {viewHref && (
                <a href={viewHref} target="_blank" rel="noopener noreferrer" onClick={close}>
                  <ArrowUpRight size={17} strokeWidth={1.7} aria-hidden="true" />
                  {t("Online ansehen")}
                </a>
              )}
              {onAssistant && (
                <button type="button" onClick={run(onAssistant)}>
                  <MessageSquareText size={17} strokeWidth={1.7} aria-hidden="true" />
                  {t("Assistent fragen")}
                </button>
              )}
              {onDelete && (
                <button type="button" data-tone="danger" onClick={run(onDelete)}>
                  <Trash2 size={17} strokeWidth={1.7} aria-hidden="true" />
                  {t("Seite löschen")}
                </button>
              )}
              {extra && (
                <div className={styles.extra} onClick={close}>
                  {extra}
                </div>
              )}
            </div>
          </div>
        );
      }}
    </Flyout>
  );
}
