"use client";

import { useState } from "react";
import { Copy, Eye, EyeOff } from "lucide-react";
import { MCP_LIFETIMES, MCP_SCOPE_LABELS, MCP_SCOPES, type McpScope, type McpWorkspace } from "@/lib/agents/model";
import { useAdminLanguage } from "../admin-language";
import { useConfirmed } from "../admin-kit";
import { Button, Field, Input, Select, Toggle, errorMessage } from "../admin-ui";
import { SecretLine } from "./copy";
import { rightNotes } from "./words";
import styles from "./connections.module.css";

type Result = { key: string | null; replayed: boolean };

/** Rights the key can have here: those of a module only while it is switched on. */
const offered = (capabilities: readonly string[]) =>
  MCP_SCOPES.filter(
    scope =>
      (scope !== "social:draft" || capabilities.some(text => text.includes("Social-Entwürfe"))) &&
      (!scope.startsWith("presentations:") || capabilities.some(text => text.includes("Präsentationen"))),
  );

/** A key for programs that cannot open the window of this CMS. It is shown once; the server only keeps its hash. */
export function NewKey({
  data,
  onCreate,
  onDone,
}: {
  data: McpWorkspace;
  onCreate: (payload: Record<string, unknown>) => Promise<Result>;
  onDone: () => void;
}) {
  const { t } = useAdminLanguage();
  const [operationId] = useState(() => crypto.randomUUID());
  const [label, setLabel] = useState(() => t("Mein Agent"));
  const [lifetime, setLifetime] = useState<string>("30");
  const [scopes, setScopes] = useState<ReadonlySet<McpScope>>(() => new Set(["cms:read", "cms:draft"]));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  if (result)
    return result.key ? (
      <Secret value={result.key} onDone={onDone} />
    ) : (
      <div className={styles.slip}>
        <p>
          {t("Der Vorgang wurde bereits ausgeführt. Der Schlüssel wird aus Sicherheitsgründen nicht erneut angezeigt.")}
        </p>
        <div className={styles.row}>
          <Button onClick={onDone}>{t("Fertig")}</Button>
        </div>
      </div>
    );
  function toggle(scope: McpScope, on: boolean) {
    const next = new Set(scopes);
    if (on) {
      next.add(scope);
      if (scope === "presentations:write") next.add("presentations:read");
    } else {
      next.delete(scope);
      if (scope === "presentations:read") next.delete("presentations:write");
    }
    setScopes(next);
  }
  return (
    <form
      className={styles.fields}
      method="post"
      onSubmit={event => {
        event.preventDefault();
        if (busy) return;
        setBusy(true);
        setError("");
        onCreate({ action: "create", operationId, label, lifetime, scopes: [...scopes] })
          .then(setResult)
          .catch(reason => setError(errorMessage(reason, t)))
          .finally(() => setBusy(false));
      }}
    >
      <Field label={t("Name")} hint={t("So steht er in der Liste der verbundenen KIs.")}>
        <Input required maxLength={80} value={label} onChange={event => setLabel(event.target.value)} />
      </Field>
      <fieldset className={styles.rights}>
        <legend>{t("Erlaubte Rechte")}</legend>
        {offered(data.capabilities).map(scope => (
          <Toggle
            key={scope}
            label={t(MCP_SCOPE_LABELS[scope])}
            hint={rightNotes[scope] && t(rightNotes[scope])}
            checked={scopes.has(scope)}
            disabled={scope === "cms:read"}
            onChange={on => toggle(scope, on)}
          />
        ))}
      </fieldset>
      <Field
        label={t("Gültigkeit")}
        hint={t(
          "Ohne Ablauf gilt der Schlüssel, bis Sie ihn beenden. Für gelegentliche Hilfe reichen meist 7 oder 30 Tage.",
        )}
      >
        <Select value={lifetime} onChange={event => setLifetime(event.target.value)}>
          {MCP_LIFETIMES.map(value => (
            <option key={value} value={value}>
              {value === "endless" ? t("Ohne Ablauf") : `${value} ${value === "1" ? t("Tag") : t("Tage")}`}
            </option>
          ))}
        </Select>
      </Field>
      {error && (
        <p className={styles.problem} role="alert">
          {error}
        </p>
      )}
      <div className={styles.row}>
        <Button type="submit" variant="primary" busy={busy}>
          {t("Schlüssel erstellen")}
        </Button>
        <Button variant="quiet" onClick={onDone}>
          {t("Abbrechen")}
        </Button>
      </div>
    </form>
  );
}

function Secret({ value, onDone }: { value: string; onDone: () => void }) {
  const { t } = useAdminLanguage();
  const [shown, setShown] = useState(false);
  const [failed, setFailed] = useState(false);
  const [done, confirm] = useConfirmed();
  return (
    <div className={styles.slip}>
      <p>
        {t(
          "Dieser Schlüssel wird nur jetzt vollständig angezeigt. Speichern Sie ihn im geschützten Schlüsselbereich Ihres Agenten.",
        )}
      </p>
      <SecretLine label={t("API-Schlüssel")} value={value} shown={shown || failed} />
      {failed && (
        <p className={styles.problem} role="alert">
          {t("Bitte den Schlüssel markieren und manuell kopieren.")}
        </p>
      )}
      <div className={styles.row}>
        <Button
          variant="primary"
          autoFocus
          done={done}
          doneLabel={t("Kopiert")}
          onClick={() =>
            void navigator.clipboard.writeText(value).then(
              () => confirm(t("Schlüssel kopiert.")),
              () => setFailed(true),
            )
          }
        >
          <Copy size={16} aria-hidden="true" />
          {t("Schlüssel kopieren")}
        </Button>
        <Button aria-pressed={shown} onClick={() => setShown(!shown)}>
          {shown ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
          {shown ? t("Verbergen") : t("Anzeigen")}
        </Button>
        <Button variant="quiet" onClick={onDone}>
          {t("Fertig")}
        </Button>
      </div>
      <p>
        {t(
          "Er gehört nicht in öffentliche Chats, Screenshots oder ein Git-Repository. Bei Verlust einen neuen Schlüssel anlegen.",
        )}
      </p>
    </div>
  );
}
