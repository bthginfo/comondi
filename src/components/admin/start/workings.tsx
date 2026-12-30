"use client";

import { useId, useMemo } from "react";
import type { OperationAction } from "@/lib/operations/model";
import { searchReadinessIssues } from "@/lib/search-readiness.mjs";
import type { AdminBootstrap } from "@/lib/types";
import { Button } from "../admin-ui";
import { useAdminLanguage } from "../admin-language";
import { OperationsCheck } from "../operations-check";
import styles from "./start.module.css";

/** What runs behind the website. Folded, because on a good day nobody needs it. */
export function Workings({
  data,
  onOperation,
  onOpenPages,
  onOpenSettings,
}: {
  data: AdminBootstrap;
  onOperation: (action: OperationAction) => void;
  onOpenPages: () => void;
  onOpenSettings: () => void;
}) {
  const { t } = useAdminLanguage();
  const heading = useId();
  const search = useMemo(() => searchReadinessIssues(data.state.published, t), [data.state.published, t]);
  const { system, settings } = data;
  const connections = [
    {
      label: t("Datenbank"),
      ready: system.database,
      detail: system.database ? settings.databaseRegion || t("Verbunden") : t("Noch nicht verbunden"),
    },
    {
      label: t("Medienspeicher"),
      ready: system.blob,
      detail: system.blob ? t("Verbunden") : t("Noch nicht verbunden"),
    },
    {
      label: t("E-Mail-Versand"),
      ready: system.smtp,
      detail: system.smtp ? t("Zugang hinterlegt") : t("Noch nicht eingerichtet"),
    },
  ];
  const missing = connections.filter(connection => !connection.ready).length;
  return (
    <section className={styles.workings} aria-labelledby={heading}>
      <h2 id={heading}>{t("Technik")}</h2>
      <details className="cms-details">
        <summary>
          {t("Verbindungen")}
          <small>
            {missing === 0
              ? t("Alle bereit")
              : missing === 1
                ? t("Eine fehlt noch")
                : t("{p1} fehlen noch", { p1: missing })}
          </small>
        </summary>
        <ul className={styles.facts}>
          {connections.map(connection => (
            <li key={connection.label}>
              <span className="cms-state" data-tone={connection.ready ? "online" : "waiting"}>
                {connection.label}
              </span>
              <small>{connection.detail}</small>
            </li>
          ))}
        </ul>
        {missing > 0 && (
          <Button size="small" onClick={onOpenSettings}>
            {t("Einstellungen öffnen")}
          </Button>
        )}
      </details>
      <OperationsCheck onAction={onOperation} />
      <details className="cms-details">
        <summary>
          {t("Texte für Google")}
          <small>{search.length ? t("{p1} offen", { p1: search.length }) : t("Vollständig")}</small>
        </summary>
        {search.length ? (
          <>
            <ul className={styles.plainList}>
              {search.map(issue => (
                <li key={issue}>{issue}</li>
              ))}
            </ul>
            <Button size="small" onClick={onOpenPages}>
              {t("Seiten öffnen")}
            </Button>
          </>
        ) : (
          <p>{t("Die veröffentlichten Seiten und Beiträge haben eigene Titel und Beschreibungen.")}</p>
        )}
      </details>
    </section>
  );
}
