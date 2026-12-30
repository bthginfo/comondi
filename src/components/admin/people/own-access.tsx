"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { useAdminLanguage } from "../admin-language";
import { useConfirmed } from "../admin-kit";
import { Button, Field, Input, api, errorMessage } from "../admin-ui";
import { Area, AreaHead } from "../area/area";
import { SecondFactorForm } from "../second-factor";
import styles from "./people.module.css";

/**
 * The own access of a team member: password and second step, then how the workspace looks and reports on this device.
 * Owners find the same under "Einstellungen, Zugang" and "App & Benachrichtigungen".
 */
export function PersonalAccount({ name, children }: { name?: string; children?: ReactNode }) {
  const { t } = useAdminLanguage();
  const [currentPassword, setCurrent] = useState("");
  const [newPassword, setNext] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, confirm] = useConfirmed();
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await api("/api/admin/password", { method: "POST", body: JSON.stringify({ currentPassword, newPassword }) });
      setCurrent("");
      setNext("");
      confirm(t("Ihr Passwort wurde geändert."));
    } catch (reason) {
      setError(errorMessage(reason, t));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Area className={styles.own}>
      <AreaHead title={t("Mein Zugang")}>{name && <p>{t("Angemeldet als {name}.", { name })}</p>}</AreaHead>
      <h2 className="cms-visually-hidden">{t("Ihre Anmeldung")}</h2>
      <form className={styles.ownBlock} data-help="password-form" method="post" onSubmit={submit}>
        <h3>{t("Passwort ändern")}</h3>
        <Field label={t("Aktuelles Passwort")}>
          <Input
            type="password"
            autoComplete="current-password"
            required
            value={currentPassword}
            onChange={event => setCurrent(event.target.value)}
          />
        </Field>
        <Field label={t("Neues Passwort")} hint={t("Mindestens 12 Zeichen")}>
          <Input
            type="password"
            autoComplete="new-password"
            required
            minLength={12}
            maxLength={200}
            value={newPassword}
            onChange={event => setNext(event.target.value)}
          />
        </Field>
        {error && (
          <p className={styles.problem} role="alert">
            {error}
          </p>
        )}
        <div className={styles.steps}>
          <Button type="submit" variant="primary" busy={busy} done={saved} doneLabel={t("Passwort geändert")}>
            {t("Passwort ändern")}
          </Button>
        </div>
      </form>
      <SecondFactorForm className={styles.ownBlock} />
      <div className={styles.device}>{children}</div>
    </Area>
  );
}
