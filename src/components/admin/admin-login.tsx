"use client";
import type React from "react";

import { AdminLanguageSwitch, useAdminLanguage } from "./admin-language";

import { useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { Button, Eye, EyeOff, Field, IconButton, Input, Notice, api, errorMessage } from "./admin-ui";
import { SignInCode } from "./sign-in-code";
import { SignInPauseNotice, useSignInPause } from "./sign-in-pause";

/** What the website shows first: its picture and its first sentence, from the published version. */
export type SignInScene = { heading?: string; image?: { src: string; srcSet?: string; position: string } };

/**
 * The website itself, still and full size, and in front of it the sheet of the workspace, still narrow: one field for
 * the owner, two for a team access. A second step takes the place of the first.
 */
export function AdminLogin({
  siteName = "Website",
  teamLogin,
  accentStyle,
  scene,
  scheme = "auto",
  returnTo,
  unavailable = false,
}: {
  siteName?: string;
  teamLogin?: string;
  accentStyle?: Record<string, string>;
  scene?: SignInScene;
  scheme?: "auto" | "light" | "dark";
  returnTo?: string;
  unavailable?: boolean;
}) {
  const { t: adminText } = useAdminLanguage();
  const [team, setTeam] = useState(Boolean(teamLogin));
  const [login, setLogin] = useState(teamLogin ?? "");
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  // Accounts with the second step answer the password with a request for the code; both are then sent together.
  const [needCode, setNeedCode] = useState(false);
  const [code, setCode] = useState("");
  const pause = useSignInPause();
  // The page is on the screen before its code is. Until then the button is off, so Enter does nothing instead of
  // sending the form to the address of the page. What was typed or filled in meanwhile stands only in the fields: it
  // is taken over in the same step that switches the button on, otherwise the next render would empty them.
  const formElement = useRef<HTMLFormElement>(null);
  const [ready, setReady] = useState(false);
  useLayoutEffect(() => {
    const typed = (name: string) => {
      const field = formElement.current?.elements.namedItem(name);
      return field instanceof HTMLInputElement ? field.value : "";
    };
    setPassword(current => typed("password") || current);
    setLogin(current => typed("username") || current);
    setReady(true);
  }, []);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pause.until) return;
    // A password manager may fill the fields before the page is interactive, so the form values count.
    const form = new FormData(event.currentTarget);
    const value = String(form.get("password") || password),
      user = String(form.get("username") || login).trim();
    if (team && !user) {
      setError("Bitte geben Sie Ihren Benutzernamen ein.");
      return;
    }
    if (!value) {
      setError("Bitte geben Sie Ihr Passwort ein.");
      return;
    }
    // What has to be typed again after a refusal: the code in the second step, otherwise the password.
    const field = event.currentTarget.elements.namedItem(needCode ? "code" : "password");
    setBusy(true);
    setError("");
    try {
      if (needCode && !code.trim()) {
        setError("Bitte geben Sie den Code aus Ihrer Authenticator-App ein.");
        setBusy(false);
        return;
      }
      const result = await api<{ secondFactor?: boolean }>("/api/admin/login", {
        method: "POST",
        body: JSON.stringify({
          password: value,
          login: team ? user : undefined,
          code: needCode ? code.trim() : undefined,
        }),
      });
      if (result?.secondFactor) {
        // The first step leaves the form; what a password manager filled in stands only there.
        setPassword(value);
        setLogin(user);
        setNeedCode(true);
        setBusy(false);
        return;
      }
      window.location.assign(returnTo ?? "/admin");
    } catch (error) {
      setBusy(false);
      if (pause.begin(error)) return;
      setError(errorMessage(error));
      // The button was switched off meanwhile and lost the focus; the next thing to do is to type it again.
      if (field instanceof HTMLInputElement) {
        field.focus();
        field.select();
      }
    }
  }
  const firstStep = () => {
    setPassword("");
    setError("");
    setNeedCode(false);
    setCode("");
  };
  return (
    <main
      className="cms-root cms-login cms-app--glass"
      data-scheme={scheme}
      style={accentStyle as React.CSSProperties | undefined}
    >
      <div className="cms-login-site" aria-hidden="true">
        {scene?.image && (
          // eslint-disable-next-line @next/next/no-img-element -- the website's own picture with its own addresses
          <img
            src={scene.image.src}
            srcSet={scene.image.srcSet}
            sizes="100vw"
            alt=""
            fetchPriority="high"
            decoding="async"
            style={{ objectPosition: scene.image.position }}
          />
        )}
        {scene?.heading && <p>{scene.heading}</p>}
      </div>
      <a href="/" className="cms-login-brand" title={adminText("Zur öffentlichen Website")}>
        {siteName}
      </a>
      <section className="cms-login-panel">
        <AdminLanguageSwitch className="cms-login-language" />
        <h1>{needCode ? adminText("Zweiter Schritt") : adminText("Anmelden")}</h1>
        {returnTo && <p>{adminText("Nach der Anmeldung geht es weiter zur Freigabe für den KI-Agenten.")}</p>}
        {unavailable ? (
          <Notice>
            {adminText(
              "Diese Vorschau läuft ohne Datenbank und zeigt die Startinhalte. Anmelden und Speichern sind hier nicht möglich.",
            )}
          </Notice>
        ) : (
          <>
            {/* `post`: should a browser ever send the form by itself, the password travels in the body, never in the
                address, where histories and server logs would keep it. */}
            <form ref={formElement} method="post" onSubmit={submit}>
              {needCode ? (
                <SignInCode
                  code={code}
                  onCode={setCode}
                  onComplete={() => {
                    if (!busy && !pause.until) formElement.current?.requestSubmit();
                  }}
                />
              ) : (
                <>
                  {team && (
                    <Field label={adminText("Benutzername")}>
                      <Input
                        name="username"
                        required
                        autoComplete="username"
                        autoCapitalize="none"
                        spellCheck={false}
                        maxLength={64}
                        autoFocus={!teamLogin}
                        value={login}
                        onChange={event => setLogin(event.target.value)}
                      />
                    </Field>
                  )}
                  <Field label={adminText("Passwort")}>
                    <span className="cms-password">
                      <Input
                        required
                        type={visible ? "text" : "password"}
                        name="password"
                        autoComplete="current-password"
                        autoFocus={!team || Boolean(teamLogin)}
                        value={password}
                        onChange={event => setPassword(event.target.value)}
                      />
                      <IconButton
                        label={visible ? adminText("Passwort verbergen") : adminText("Passwort anzeigen")}
                        onClick={() => setVisible(!visible)}
                      >
                        {visible ? <EyeOff size={20} /> : <Eye size={20} />}
                      </IconButton>
                    </span>
                  </Field>
                </>
              )}
              {pause.until ? (
                <SignInPauseNotice until={pause.until} />
              ) : (
                error && <Notice tone="error">{adminText(error)}</Notice>
              )}
              <noscript>
                <Notice tone="warning">
                  {adminText("Zum Anmelden muss JavaScript in Ihrem Browser eingeschaltet sein.")}
                </Notice>
              </noscript>
              <Button
                type="submit"
                variant="primary"
                busy={busy}
                disabled={!ready || Boolean(pause.until)}
                data-waiting={!ready || undefined}
              >
                {pause.label ?? adminText("Anmelden")}
              </Button>
            </form>
            <button
              className="cms-text-link"
              type="button"
              disabled={busy}
              onClick={() => {
                if (!needCode) setTeam(!team);
                firstStep();
              }}
            >
              {needCode
                ? adminText("Zurück zum Passwort")
                : team
                  ? adminText("Als Inhaber anmelden")
                  : adminText("Mit Teamzugang anmelden")}
            </button>
          </>
        )}
        <a href="/" className="cms-text-link">
          {adminText("Zur öffentlichen Website")}
        </a>
      </section>
    </main>
  );
}
