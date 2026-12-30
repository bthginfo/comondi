"use client";

import { useState, type FormEvent } from "react";
import type { StaffRole } from "@/lib/auth-session";
import { staffRoleLabels, type StaffView } from "@/lib/team/model";
import { useAdminLanguage } from "../admin-language";
import { Button, Field, Input, api, errorMessage } from "../admin-ui";
import { RoleView, type AreasFor } from "./role-view";
import { suggestedLogin, taskChoices } from "./words";
import styles from "./people.module.css";

const roles = Object.keys(staffRoleLabels) as StaffRole[];

/** Name, user name and task of somebody new. Beside the task stands what that person will see. */
export function NewAccess({
  start,
  areasFor,
  onCreated,
}: {
  start: StaffRole;
  areasFor?: AreasFor;
  onCreated: (account: StaffView, password: string) => void;
}) {
  const { t } = useAdminLanguage();
  const [name, setName] = useState("");
  // The user name follows the name until somebody writes one.
  const [login, setLogin] = useState<string>();
  const [role, setRole] = useState(start);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const user = login ?? suggestedLogin(name);
  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const { account, password } = await api<{ account: StaffView; password: string }>("/api/admin/team", {
        method: "POST",
        body: JSON.stringify({ name, login: user, role }),
      });
      onCreated(account, password);
    } catch (reason) {
      setError(errorMessage(reason, t));
      setBusy(false);
    }
  }
  return (
    <form className={styles.form} method="post" onSubmit={create}>
      <Field label={t("Name")}>
        <Input
          value={name}
          required
          autoFocus
          autoComplete="off"
          minLength={2}
          maxLength={80}
          onChange={event => setName(event.target.value)}
        />
      </Field>
      <Field label={t("Benutzername")} hint={t("Damit meldet sich die Person an. Zum Beispiel anna.redaktion.")}>
        <Input
          value={user}
          required
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          pattern="[A-Za-z0-9][A-Za-z0-9._\-]{2,63}"
          // The browser shows this next to the field when the name does not fit.
          title={t("Buchstaben, Ziffern, Punkt, Bindestrich oder Unterstrich, 3 bis 64 Zeichen, ohne Leerzeichen")}
          onChange={event => setLogin(event.target.value)}
        />
      </Field>
      <fieldset className={styles.task}>
        <legend>{t("Aufgabe")}</legend>
        <div className={styles.taskPair}>
          <div className={styles.choices}>
            {roles.map(option => (
              <label key={option}>
                <input
                  type="radio"
                  name="role"
                  value={option}
                  checked={role === option}
                  onChange={() => setRole(option)}
                />
                <span>
                  <strong>{t(staffRoleLabels[option])}</strong>
                  <span>{t(taskChoices[option])}</span>
                </span>
              </label>
            ))}
          </div>
          {areasFor && <RoleView role={role} areasFor={areasFor} small />}
        </div>
        <p>
          {t(
            areasFor
              ? "Rechts steht alles, was diese Person im CMS sieht. Online geht die Website nur durch Sie."
              : "Online geht die Website nur durch Sie.",
          )}
        </p>
      </fieldset>
      {error && (
        <p className={styles.problem} role="alert">
          {error}
        </p>
      )}
      <div className={styles.steps} data-end="">
        <Button type="submit" variant="primary" busy={busy}>
          {t("Zugang anlegen")}
        </Button>
      </div>
    </form>
  );
}
