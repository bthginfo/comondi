"use client";

import { useState } from "react";
import type { McpKeyView } from "@/lib/agents/model";
import { useAdminLanguage } from "../admin-language";
import { Button } from "../admin-ui";
import { spokenTime } from "../area/words";
import { dayOf, rightsSentence, wayIn } from "./words";
import styles from "./connections.module.css";

/** The programs that were let in: what each may do, when it was last here, and the way to end it. */
export function ProgramList({
  keys,
  fresh,
  onRevoke,
}: {
  keys: readonly McpKeyView[];
  /** Connections that were not there a moment ago. */
  fresh: ReadonlySet<string>;
  onRevoke?: (key: McpKeyView) => Promise<unknown>;
}) {
  return (
    <ul className={styles.programs}>
      {keys.map(key => (
        <Program key={key.id} entry={key} fresh={fresh.has(key.id)} onRevoke={onRevoke} />
      ))}
    </ul>
  );
}

function Program({
  entry: key,
  fresh,
  onRevoke,
}: {
  entry: McpKeyView;
  fresh: boolean;
  onRevoke?: (key: McpKeyView) => Promise<unknown>;
}) {
  const { t, language } = useAdminLanguage();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const via = wayIn(key, t);
  const live = key.status === "active" || key.status === "paused";
  const lines = [
    via !== key.label && `${via}.`,
    key.status === "paused" && t("Gerade pausiert."),
    key.lastUsedAt
      ? t("Zuletzt benutzt {time}.", { time: spokenTime(key.lastUsedAt, language) })
      : t("Noch nicht benutzt."),
    key.status === "revoked"
      ? key.revokedAt && t("Getrennt am {day}.", { day: dayOf(key.revokedAt, language) })
      : key.status === "expired"
        ? key.expiresAt && t("Abgelaufen am {day}.", { day: dayOf(key.expiresAt, language) })
        : key.expiresAt
          ? t("Gilt bis {day}.", { day: dayOf(key.expiresAt, language) })
          : t("Gilt, bis Sie sie trennen."),
  ].filter(Boolean);
  return (
    <li className={styles.program} data-state={key.status} data-fresh={fresh || undefined}>
      <span className={styles.sign} aria-hidden="true">
        {key.label.trim().slice(0, 1).toLocaleUpperCase("de")}
      </span>
      <div>
        <strong>{key.label}</strong>
        <span>{rightsSentence(key.scopes, language, t)}</span>
        <small>{lines.join(" ")}</small>
      </div>
      {live && onRevoke && !asking && (
        <Button variant="quiet" onClick={() => setAsking(true)}>
          {t("Verbindung trennen")}
        </Button>
      )}
      {asking && (
        <div className={styles.ask} role="group" aria-label={t("Verbindung trennen")}>
          <p>
            {t("{name} verliert sofort den Zugriff. Für eine neue Verbindung erlauben Sie ihn später wieder neu.", {
              name: key.label,
            })}
          </p>
          <Button
            variant="danger"
            busy={busy}
            autoFocus
            onClick={() => {
              setBusy(true);
              void onRevoke?.(key).finally(() => {
                setBusy(false);
                setAsking(false);
              });
            }}
          >
            {t("Trennen")}
          </Button>
          <Button variant="quiet" disabled={busy} onClick={() => setAsking(false)}>
            {t("Verbunden lassen")}
          </Button>
        </div>
      )}
    </li>
  );
}
