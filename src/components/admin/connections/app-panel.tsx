"use client";

import { useState } from "react";
import { Copy, Eye, EyeOff } from "lucide-react";
import type { OAuthAppSummary } from "@/lib/agents/oauth";
import { useAdminLanguage } from "../admin-language";
import { useConfirmed } from "../admin-kit";
import { Button, Field, Input, Textarea, errorMessage } from "../admin-ui";
import { CopyLine, SecretLine } from "./copy";
import styles from "./connections.module.css";

type Result = { app: OAuthAppSummary; clientSecret?: string | null };

/**
 * Client ID and secret for a product whose form asks for them (Gemini Enterprise, Copilot Studio). With `app` only its
 * return addresses are changed. The secret is shown once; the server only keeps its hash.
 */
export function AppForm({
  app,
  suggestion,
  onSave,
  onDone,
}: {
  app?: OAuthAppSummary;
  suggestion?: string;
  onSave: (payload: Record<string, unknown>) => Promise<Result>;
  onDone: () => void;
}) {
  const { t } = useAdminLanguage();
  const [operationId] = useState(() => crypto.randomUUID());
  const [name, setName] = useState(app?.name ?? suggestion ?? "");
  const [addresses, setAddresses] = useState(app?.redirectUris.join("\n") ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  if (result) return <NewApp {...result} onDone={onDone} />;
  return (
    <form
      className={styles.fields}
      method="post"
      onSubmit={event => {
        event.preventDefault();
        if (busy) return;
        setBusy(true);
        setError("");
        const redirectUris = addresses.split(/\s+/).filter(Boolean);
        onSave(
          app
            ? { action: "update", clientId: app.clientId, redirectUris }
            : { action: "create", operationId, name, redirectUris },
        )
          .then(answer => (app ? onDone() : setResult(answer)))
          .catch(reason => setError(errorMessage(reason, t)))
          .finally(() => setBusy(false));
      }}
    >
      <Field label={t("Name")}>
        <Input
          required
          maxLength={80}
          disabled={Boolean(app)}
          value={name}
          onChange={event => setName(event.target.value)}
        />
      </Field>
      <Field
        label={t("Rückleitungsadressen (eine pro Zeile)")}
        hint={t(
          "Die Rückleitungsadresse (Redirect- oder Callback-URL) nennt die Oberfläche des Anbieters; sie muss exakt übereinstimmen. Zeigt der Anbieter sie erst später an, lassen Sie das Feld leer und ergänzen es danach.",
        )}
      >
        <Textarea
          rows={3}
          placeholder="https://…"
          value={addresses}
          onChange={event => setAddresses(event.target.value)}
        />
      </Field>
      {error && (
        <p className={styles.problem} role="alert">
          {error}
        </p>
      )}
      <div className={styles.row}>
        <Button type="submit" variant="primary" busy={busy}>
          {app ? t("Speichern") : t("Client-ID und Secret anlegen")}
        </Button>
        <Button variant="quiet" onClick={onDone}>
          {t("Abbrechen")}
        </Button>
      </div>
    </form>
  );
}

function NewApp({ app, clientSecret, onDone }: Result & { onDone: () => void }) {
  const { t } = useAdminLanguage();
  const [shown, setShown] = useState(false);
  const [failed, setFailed] = useState(false);
  const [done, confirm] = useConfirmed();
  if (!clientSecret)
    return (
      <div className={styles.slip}>
        <p>
          {t("Der Vorgang wurde bereits ausgeführt. Das Secret wird aus Sicherheitsgründen nicht erneut angezeigt.")}
        </p>
        <div className={styles.row}>
          <Button onClick={onDone}>{t("Fertig")}</Button>
        </div>
      </div>
    );
  return (
    <div className={styles.slip}>
      <p>
        {t(
          "Tragen Sie Client-ID und Client-Secret in der Oberfläche des Anbieters ein. Das Secret wird nur jetzt vollständig angezeigt.",
        )}
      </p>
      <CopyLine label={t("Client-ID")} value={app.clientId} />
      <SecretLine label={t("Client-Secret")} value={clientSecret} shown={shown || failed} />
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
            void navigator.clipboard.writeText(clientSecret).then(
              () => confirm(t("Client-Secret kopiert.")),
              () => setFailed(true),
            )
          }
        >
          <Copy size={16} aria-hidden="true" />
          {t("Client-Secret kopieren")}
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
        {t("Am Token-Endpunkt gilt client_secret_post oder client_secret_basic; PKCE mit S256 ist immer erforderlich.")}
      </p>
    </div>
  );
}
