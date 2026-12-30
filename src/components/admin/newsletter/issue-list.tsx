"use client";

import type { CSSProperties } from "react";
import { Copy, Trash2 } from "lucide-react";
import type { Block, CampaignView, Design } from "@/lib/newsletter/model";
import { useAdminLanguage } from "../admin-language";
import { MoreMenu } from "../area/area";
import { countWord, spokenTime } from "../area/words";
import styles from "./newsletter.module.css";

/** An issue drawn small, in its own colours: enough to know it again. */
export function IssueThumb({
  design,
  blocks,
  brand,
  className = "",
}: {
  design: Design;
  blocks: readonly Block[];
  brand: string;
  className?: string;
}) {
  const colours = {
    "--around": design.background,
    "--paper": design.paper,
    "--ink": design.ink,
    "--accent": design.accent,
    "--round": design.radius === "soft" ? "0.5em" : "0",
  } as CSSProperties;
  return (
    <span className={`${styles.thumb} ${className}`} style={colours} aria-hidden="true">
      <span>
        <b>{brand}</b>
        {blocks.slice(0, 6).map(block =>
          block.type === "text" ? (
            <span key={block.id}>
              {block.heading.trim() && <i data-title="" />}
              {block.body.trim() && <i data-lines="" />}
            </span>
          ) : block.type === "image" ? (
            block.src && <img key={block.id} src={block.src} alt="" loading="lazy" />
          ) : (
            <i
              key={block.id}
              data-button={block.type === "button" ? "" : undefined}
              data-rule={block.type === "rule" ? "" : undefined}
            />
          ),
        )}
      </span>
    </span>
  );
}

/** All issues: what is being written first, below it what was sent, each group with the latest on top. */
export function IssueList({
  issues,
  brand,
  unsaved,
  onOpen,
  onCopy,
  onRemove,
}: {
  issues: readonly CampaignView[];
  brand: string;
  /** Issues with words that are only in this window. */
  unsaved: (id: string) => boolean;
  onOpen: (id: string) => void;
  onCopy: (issue: CampaignView) => void;
  onRemove: (issue: CampaignView) => void;
}) {
  const { t, language } = useAdminLanguage();
  const time = (issue: CampaignView) => issue.queuedAt ?? issue.updatedAt;
  const sorted = [...issues].sort((first, second) => time(second).localeCompare(time(first)));
  const written = sorted.filter(issue => issue.status === "draft");
  const sent = sorted.filter(issue => issue.status !== "draft");
  const state = (issue: CampaignView) => {
    const at = spokenTime(time(issue), language);
    if (issue.status === "draft")
      return unsaved(issue.id) ? t("Noch nicht gesichert") : t("Zuletzt gesichert {time}", { time: at });
    if (issue.status === "queued")
      return t("Freigegeben, {0} von {1} verschickt", { 0: issue.counts.sent, 1: issue.audience });
    if (issue.status === "stopped")
      return t("Angehalten nach {0} von {1}", { 0: issue.counts.sent, 1: issue.audience });
    if (issue.counts.sent === 0) return t("Bei niemandem angekommen, {time}", { time: at });
    return issue.counts.sent === 1
      ? t("An einen Menschen, {time}", { time: at })
      : t("An {count} Menschen, {time}", {
          count: countWord(issue.counts.sent, language).toLowerCase(),
          time: at,
        });
  };
  const group = (title: string, entries: CampaignView[]) =>
    entries.length > 0 && (
      <section className={styles.issues}>
        <h2>{title}</h2>
        <ul>
          {entries.map(issue => (
            <li key={issue.id}>
              <IssueThumb design={issue.design} blocks={issue.blocks} brand={brand} />
              <div>
                <button type="button" onClick={() => onOpen(issue.id)}>
                  {issue.subject}
                </button>
                <p data-live={issue.status === "queued" || undefined}>{state(issue)}</p>
              </div>
              <MoreMenu
                label={t("Mehr zu „{0}“", { 0: issue.subject })}
                items={[
                  { label: t("Als neue Ausgabe kopieren"), icon: Copy, onSelect: () => onCopy(issue) },
                  issue.status !== "queued" && {
                    label: issue.status === "draft" ? t("Entwurf löschen") : t("Aus der Liste löschen"),
                    icon: Trash2,
                    danger: true,
                    separated: true,
                    onSelect: () => onRemove(issue),
                  },
                ]}
              />
            </li>
          ))}
        </ul>
      </section>
    );
  return (
    <>
      {group(t("In Arbeit"), written)}
      {group(t("Verschickt"), sent)}
    </>
  );
}
