"use client";

import { useState } from "react";
import { Download, KeyRound, Plus } from "lucide-react";
import { mcpConnectionExample, type McpScope } from "@/lib/agents/model";
import type { OAuthAppSummary, OAuthEndpoints } from "@/lib/agents/oauth";
import { useAdminLanguage } from "../admin-language";
import { Button } from "../admin-ui";
import { countWord } from "../area/words";
import { CopyLine, Snippet } from "./copy";
import styles from "./connections.module.css";

export type Apps = { apps: OAuthAppSummary[]; endpoints: OAuthEndpoints; scopes: McpScope[] };

/** Keys, client IDs, addresses and ready-made commands: for programs without the window of this CMS. */
export function Developers({
  endpoint,
  enabled,
  apps,
  onNewKey,
  onNewApp,
  onEditApp,
  onRevokeApp,
}: {
  endpoint: string;
  enabled: boolean;
  apps: Apps | null;
  onNewKey: () => void;
  onNewApp: () => void;
  onEditApp: (app: OAuthAppSummary) => void;
  onRevokeApp: (app: OAuthAppSummary) => Promise<unknown>;
}) {
  const { t } = useAdminLanguage();
  const active = apps?.apps.filter(app => app.status === "active") ?? [];
  function template() {
    const address = URL.createObjectURL(new Blob([mcpConnectionExample(endpoint)], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = address;
    link.download = "cms-mcp.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(address), 1000);
  }
  return (
    <div className={styles.developers}>
      <section>
        <h3>{t("Mit einem Schlüssel verbinden")}</h3>
        <p>
          {t(
            "Programme ohne Browser-Anmeldung verbinden sich mit einem API-Schlüssel als Bearer-Token. Er wird einmal angezeigt, gilt mit den gewählten Rechten und lässt sich unter „Verbundene KIs“ trennen. Programme mit OAuth-Unterstützung finden die Anmeldung selbst über die Serveradresse.",
          )}
        </p>
        <div className={styles.row}>
          <Button disabled={!enabled} onClick={onNewKey}>
            <KeyRound size={16} aria-hidden="true" />
            {t("Schlüssel erstellen")}
          </Button>
          <Button variant="quiet" onClick={template}>
            <Download size={16} aria-hidden="true" />
            {t("JSON-Vorlage herunterladen")}
          </Button>
        </div>
        {!enabled && <p>{t("Schalten Sie oben zuerst den Zugang ein.")}</p>}
        <CopyLine label={t("MCP-Serveradresse")} value={endpoint} />
        <Snippet
          label="Claude Code"
          code={`claude mcp add --transport http website ${endpoint} --header "Authorization: Bearer <API-KEY>"`}
        />
        <Snippet
          label="Gemini CLI (settings.json)"
          code={JSON.stringify(
            { mcpServers: { website: { httpUrl: endpoint, headers: { Authorization: "Bearer <API-KEY>" } } } },
            null,
            2,
          )}
        />
        <Snippet
          label={t("OpenAI Responses API (Werkzeug)")}
          code={JSON.stringify(
            {
              type: "mcp",
              server_label: "website",
              server_url: endpoint,
              authorization: "<API-KEY>",
              require_approval: "always",
            },
            null,
            2,
          )}
        />
        <p>
          {t(
            "Gemini-API und andere SDKs: Öffnen Sie mit dem offiziellen MCP-SDK eine Sitzung zur Serveradresse mit dem Header „Authorization: Bearer <API-Schlüssel>“ und übergeben Sie deren Werkzeuge an das Modell.",
          )}
        </p>
      </section>
      <section>
        <h3>{t("Mit Client-ID und Secret verbinden")}</h3>
        {active.length ? (
          <ul className={styles.apps}>
            {active.map(app => (
              <App key={app.clientId} app={app} onEdit={() => onEditApp(app)} onRevoke={() => onRevokeApp(app)} />
            ))}
          </ul>
        ) : (
          <p>{t("Noch keine OAuth-App angelegt. Nur nötig, wenn der Anbieter Client-ID und Secret verlangt.")}</p>
        )}
        <div className={styles.row}>
          <Button disabled={!enabled} onClick={onNewApp}>
            <Plus size={16} aria-hidden="true" />
            {t("OAuth-App anlegen")}
          </Button>
        </div>
      </section>
      {apps && (
        <section>
          <h3>{t("Adressen für die manuelle Einrichtung")}</h3>
          {(
            [
              ["Autorisierungs-URL", apps.endpoints.authorization],
              ["Token-URL (auch für Refresh)", apps.endpoints.token],
              ["Widerrufs-URL", apps.endpoints.revocation],
              ["Aussteller (Issuer)", apps.endpoints.issuer],
              ["MCP-Serveradresse (Resource)", apps.endpoints.resource],
              ["Scopes", apps.scopes.join(" ")],
            ] as const
          ).map(([label, value]) => (
            <CopyLine key={label} label={t(label)} value={value} />
          ))}
        </section>
      )}
    </div>
  );
}

function App({
  app,
  onEdit,
  onRevoke,
}: {
  app: OAuthAppSummary;
  onEdit: () => void;
  onRevoke: () => Promise<unknown>;
}) {
  const { t, language } = useAdminLanguage();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  return (
    <li>
      <strong>{app.name}</strong>
      <p>
        {app.connections === 1
          ? t("Eine Verbindung nutzt diese Client-ID.")
          : t("{count} Verbindungen nutzen diese Client-ID.", { count: countWord(app.connections, language) })}{" "}
        {!app.redirectUris.length && t("Rückleitungsadresse fehlt – bitte ergänzen.")}
      </p>
      <CopyLine label={t("Client-ID")} value={app.clientId} />
      {app.redirectUris.map(address => (
        <CopyLine key={address} label={t("Rückleitung")} value={address} />
      ))}
      {asking ? (
        <div className={styles.ask} role="group" aria-label={t("Widerrufen")}>
          <p>
            {t("Die OAuth-App „{0}“ jetzt widerrufen? Alle damit freigegebenen Verbindungen enden sofort.", {
              0: app.name,
            })}
          </p>
          <Button
            variant="danger"
            busy={busy}
            autoFocus
            onClick={() => {
              setBusy(true);
              void onRevoke().finally(() => {
                setBusy(false);
                setAsking(false);
              });
            }}
          >
            {t("Widerrufen")}
          </Button>
          <Button variant="quiet" disabled={busy} onClick={() => setAsking(false)}>
            {t("Abbrechen")}
          </Button>
        </div>
      ) : (
        <div className={styles.row}>
          <Button size="small" onClick={onEdit}>
            {t("Rückleitungsadressen")}
          </Button>
          <Button size="small" variant="quiet" onClick={() => setAsking(true)}>
            {t("Widerrufen")}
          </Button>
        </div>
      )}
    </li>
  );
}
