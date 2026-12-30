"use client";

import { ArrowRight, RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";
import type { OperationAction, OperationCheck } from "@/lib/operations/model";
import { useAdminLanguage } from "@/components/admin/admin-language";
import { Skeleton } from "./admin-kit";
import { Button, Notice, api, errorMessage, formatDate } from "./admin-ui";
import styles from "./start/start.module.css";

const stateLabels = { confirmed: "Bestätigt", waiting: "Einrichten oder prüfen", attention: "Aktion nötig" };
const tones = { confirmed: "online", waiting: "waiting", attention: "problem" } as const;
const actionLabels = {
  email: "E-Mail-Einstellungen",
  commerce: "Shop öffnen",
  planner: "Kalender öffnen",
  channels: "Kanäle prüfen",
};

/** Reads the operations once when opened and again only on "Aktualisieren"; no polling. */
export function OperationsCheck({ onAction }: { onAction: (action: OperationAction) => void }) {
  const { language, t } = useAdminLanguage();
  const [checks, setChecks] = useState<OperationCheck[]>();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    if (!refresh) return;
    const abort = new AbortController();
    setLoading(true);
    setError("");
    void api<{ checks: OperationCheck[] }>("/api/admin/operations", { signal: abort.signal })
      .then(data => setChecks(data.checks))
      .catch(error => {
        if (!abort.signal.aborted) setError(errorMessage(error));
      })
      .finally(() => {
        if (!abort.signal.aborted) setLoading(false);
      });
    return () => abort.abort();
  }, [refresh]);
  const open = checks?.filter(check => check.state !== "confirmed").length ?? 0;
  return (
    <details
      className="cms-details"
      onToggle={event => {
        if (event.currentTarget.open) setRefresh(value => value || 1);
      }}
    >
      <summary>
        {t("Betriebscheck")}
        <small>
          {!checks
            ? t("Versand, Bestellungen, Kanäle")
            : open === 0
              ? t("Alles bestätigt")
              : open === 1
                ? t("Ein Punkt offen")
                : t("{p1} Punkte offen", { p1: open })}
        </small>
      </summary>
      {error && <Notice tone="error">{t(error)}</Notice>}
      {loading && !checks && (
        <div role="status">
          <Skeleton lines={4} />
          <span className="cms-visually-hidden">{t("Betriebsdaten werden geladen …")}</span>
        </div>
      )}
      {checks && (
        <>
          <ul className={styles.checks}>
            {checks.map(check => (
              <li key={check.id}>
                <h3>{t(check.label)}</h3>
                <span className="cms-state" data-tone={tones[check.state]}>
                  {t(stateLabels[check.state])}
                </span>
                <p>
                  {t(check.detail)}
                  {check.at && <small> {formatDate(check.at, true, language)}</small>}
                </p>
                <Button size="small" variant="quiet" onClick={() => onAction(check.action)}>
                  {t(actionLabels[check.action])}
                  <ArrowRight size={15} aria-hidden="true" />
                </Button>
              </li>
            ))}
          </ul>
          <Button size="small" onClick={() => setRefresh(value => value + 1)} busy={loading}>
            <RefreshCw size={15} aria-hidden="true" />
            {t("Aktualisieren")}
          </Button>
        </>
      )}
    </details>
  );
}
