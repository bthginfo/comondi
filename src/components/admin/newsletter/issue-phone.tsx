"use client";

import { useCallback, useDeferredValue, useMemo } from "react";
import type { Brand, CampaignDraft } from "@/lib/newsletter/model";
import { renderCampaign } from "@/lib/newsletter/render";
import { useAdminLanguage } from "../admin-language";
import { Mail } from "../papers/mail";
import { appears, firstWords, type Spot } from "./issues";
import styles from "./newsletter.module.css";

/** Marks each part of the finished message with the block it comes from, so a click leads back to its words. */
function markBlocks(page: Document, draft: CampaignDraft, origin: string) {
  const parts = [...page.querySelectorAll<HTMLElement>("table table tr:nth-child(2) > td > *")];
  let next = 0;
  for (const block of draft.blocks) {
    if (!appears(block, origin)) continue;
    const count = block.type === "text" ? Number(!!block.heading.trim()) + Number(!!block.body.trim()) : 1;
    for (const part of parts.slice(next, next + count)) {
      part.dataset.place = block.id;
      part.style.cursor = "pointer";
    }
    next += count;
  }
}

/** The issue on a phone: the line in the mailbox and the open message, the real one that will be sent. */
export function IssuePhone({
  draft,
  brand,
  onPick,
}: {
  draft: CampaignDraft;
  brand: Brand;
  onPick?: (spot: Spot) => void;
}) {
  const { t } = useAdminLanguage();
  // Typing never waits for the message beside it.
  const calm = useDeferredValue(draft);
  // Pictures of the website come from the address this page was opened with, also on a computer without the domain.
  const here = useMemo(() => ({ ...brand, origin: window.location.origin }), [brand]);
  const html = useMemo(() => renderCampaign(calm, here, "#").html, [calm, here]);
  const ready = useCallback((page: Document) => markBlocks(page, calm, here.origin), [calm, here]);
  return (
    <Mail
      className={styles.phone}
      sender={brand.name}
      address={brand.email || "newsletter@example.invalid"}
      colour={draft.design.accent}
      subject={draft.subject.trim() || t("Ohne Betreff")}
      teaser={firstWords(calm, brand)}
      html={html}
      width="phone"
      title={t("Vorschau der Newsletter-Ausgabe")}
      lineLabel={t("Zum Betreff")}
      onLine={onPick && (() => onPick("subject"))}
      onReady={onPick && ready}
      onPick={onPick}
    />
  );
}
