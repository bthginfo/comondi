"use client";

/** The start view on a phone: the pages of the website as phones side by side, the home page first. */
import { ViewTransition, type MouseEvent } from "react";
import type { WebsiteContent } from "@/lib/types";
import { viewAddress } from "@/lib/workspace-views";
import { useAdminLanguage } from "../admin-language";
import { pageTransitionName } from "../cms-motion";
import { SiteMiniature } from "../site-miniature";
import type { StartPage } from "./state";
import styles from "./stage.module.css";

export function Deck({
  content,
  pages,
  celebrating,
  onOpen,
  onShown,
}: {
  content: WebsiteContent;
  pages: readonly StartPage[];
  celebrating: boolean;
  onOpen: (pageId: string) => void;
  onShown: () => void;
}) {
  const { t } = useAdminLanguage();
  return (
    <ul className={styles.deck} aria-label={t("Seiten Ihrer Website")}>
      {pages.map(({ page, changes }, index) => (
        <li key={page.id} data-celebrating={(celebrating && index === 0) || undefined}>
          <a
            href={viewAddress("editor", { page: page.id })}
            onClick={(event: MouseEvent) => {
              if (event.metaKey || event.ctrlKey || event.shiftKey) return;
              event.preventDefault();
              onOpen(page.id);
            }}
          >
            <ViewTransition name={pageTransitionName(page.id)} share="cms-page" default="none">
              <span className={styles.card}>
                <SiteMiniature
                  content={content}
                  pageId={page.id}
                  device="mobile"
                  aspect="fill"
                  eager={index === 0}
                  onShown={index === 0 ? onShown : undefined}
                />
              </span>
            </ViewTransition>
            <span className={styles.caption}>
              <strong>{page.title}</strong>
              {changes > 0 && <small>{changes === 1 ? t("1 Änderung") : t("{p1} Änderungen", { p1: changes })}</small>}
            </span>
          </a>
        </li>
      ))}
    </ul>
  );
}
