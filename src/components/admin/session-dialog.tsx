"use client";

import { useRef, useState, type FormEvent } from "react";
import { LOGIN_URL } from "@/lib/admin-request";
import { useAdminLanguage } from "./admin-language";
import { ApiError, Button, Eye, EyeOff, Field, IconButton, Input, Modal, Notice } from "./admin-ui";
import { SignInCode } from "./sign-in-code";
import { SignInPauseNotice, useSignInPause } from "./sign-in-pause";

/** Sign in again without leaving the workspace. The interrupted request continues afterwards. */
export function SessionDialog({
  staffLogin,
  onDone,
  onBackup,
}: {
  staffLogin?: string;
  onDone: (signedIn: boolean) => void;
  onBackup?: () => void;
}) {
  const { t } = useAdminLanguage();
  const [login, setLogin] = useState(staffLogin ?? "");
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [needCode, setNeedCode] = useState(false);
  const [code, setCode] = useState("");
  const pause = useSignInPause();
  const form = useRef<HTMLFormElement>(null);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || pause.until) return;
    // What has to be typed again after a refusal: the code in the second step, otherwise the password.
    const field = event.currentTarget.elements.namedItem(needCode ? "code" : "password");
    setBusy(true);
    setError("");
    try {
      const response = await fetch(LOGIN_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          password,
          login: staffLogin !== undefined ? login.trim() : undefined,
          code: needCode ? code.trim() : undefined,
        }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok)
        throw new ApiError(
          typeof result.error === "string"
            ? result.error
            : "Die Anmeldung ist fehlgeschlagen. Bitte versuchen Sie es erneut.",
          response.status,
          undefined,
          result,
        );
      if (result.secondFactor) {
        setNeedCode(true);
        setBusy(false);
        return;
      }
      onDone(true);
    } catch (reason) {
      setBusy(false);
      if (pause.begin(reason)) return;
      setError(
        reason instanceof TypeError
          ? "Die Verbindung konnte nicht hergestellt werden. Bitte prüfen Sie Ihr Netz und versuchen Sie es erneut."
          : reason instanceof Error
            ? reason.message
            : String(reason),
      );
      // The button was switched off meanwhile and lost the focus; the next thing to do is to type it again.
      if (field instanceof HTMLInputElement) {
        field.focus();
        field.select();
      }
    }
  }
  return (
    <Modal
      title={needCode ? t("Zweiter Schritt") : t("Bitte erneut anmelden")}
      description={
        needCode
          ? undefined
          : t(
              "Ihre Sitzung ist abgelaufen. Ihre Änderungen sind noch in diesem Fenster und werden nach der Anmeldung gespeichert.",
            )
      }
      busy={busy}
      onClose={() => onDone(false)}
    >
      <form ref={form} className="cms-session-form" method="post" onSubmit={submit}>
        {needCode ? (
          <SignInCode
            code={code}
            onCode={setCode}
            onComplete={() => {
              if (!busy && !pause.until) form.current?.requestSubmit();
            }}
          />
        ) : (
          <>
            {staffLogin !== undefined && (
              <Field label={t("Benutzername")}>
                <Input
                  name="username"
                  autoComplete="username"
                  data-autofocus={staffLogin === "" || undefined}
                  required
                  value={login}
                  onChange={event => setLogin(event.target.value)}
                />
              </Field>
            )}
            <Field label={t("Passwort")}>
              <span className="cms-password">
                <Input
                  type={visible ? "text" : "password"}
                  name="password"
                  autoComplete="current-password"
                  autoFocus
                  // The dialog starts where something is missing: an empty user name comes first.
                  data-autofocus={staffLogin !== "" || undefined}
                  required
                  value={password}
                  onChange={event => setPassword(event.target.value)}
                />
                <IconButton
                  label={visible ? t("Passwort verbergen") : t("Passwort anzeigen")}
                  onClick={() => setVisible(!visible)}
                >
                  {visible ? <EyeOff size={18} /> : <Eye size={18} />}
                </IconButton>
              </span>
            </Field>
          </>
        )}
        {pause.until ? <SignInPauseNotice until={pause.until} /> : error && <Notice tone="error">{t(error)}</Notice>}
        <div className="cms-session-actions">
          {onBackup && (
            <Button variant="quiet" disabled={busy} onClick={onBackup}>
              {t("Änderungen als Datei sichern")}
            </Button>
          )}
          <Button type="submit" variant="primary" busy={busy} disabled={Boolean(pause.until)}>
            {pause.label ?? t("Anmelden und fortfahren")}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
