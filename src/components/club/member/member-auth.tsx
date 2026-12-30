"use client";

import Link from "next/link";
import { Eye, EyeOff } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { flushSync } from "react-dom";
import { useAdminLanguage } from "@/components/admin/admin-language";
import type { ClubTheme } from "@/lib/club/appearance-model";
import { nameRows } from "@/lib/club/poster";
import { waitUntil } from "@/lib/sign-in-wait";
import { useClubScheme } from "../club-scheme";
import { memberThemeStyle } from "./member-appearance";
import { StageCover } from "./member-screen";
import {
  MemberCrest,
  MemberLanguageToggle,
  MemberPoster,
  MemberRequestError,
  memberWrite,
  type MemberLanguage,
} from "./member-shared";

type AuthMode = "login" | "join";
type AuthIssue = "invalid" | "invite" | "network";
const PASSWORD_MIN = 12;

function invitationToken() {
  const hash = window.location.hash.slice(1);
  if (!hash) return "";
  try {
    const value = hash.startsWith("token=") ? new URLSearchParams(hash).get("token") : decodeURIComponent(hash);
    return value && value.length <= 120 && /^[A-Za-z0-9._~-]+$/u.test(value) ? value : "";
  } catch {
    return "";
  }
}

const authFeedback = {
  de: {
    invalid: "E-Mail-Adresse oder Passwort stimmen nicht.",
    invite: "Dieser Link ist abgelaufen oder schon benutzt. Bitte deinen Verein um einen neuen.",
    network: "Der Mitgliederbereich ist gerade nicht erreichbar. Versuch es gleich noch einmal.",
  },
  en: {
    invalid: "The email address or password doesn’t match.",
    invite: "This link has expired or was already used. Ask your club for a new one.",
    network: "The member area can’t be reached right now. Try again in a moment.",
  },
} as const;

/** After too many attempts: what is left of the pause, in whole minutes and at the end in seconds. */
function waitText(seconds: number, language: MemberLanguage) {
  const minutes = Math.ceil(seconds / 60);
  if (language === "en")
    return seconds < 60 ? `Again in ${seconds} s` : `Again in ${minutes} ${minutes === 1 ? "minute" : "minutes"}`;
  return seconds < 60 ? `Weiter in ${seconds} s` : `Weiter in ${minutes} ${minutes === 1 ? "Minute" : "Minuten"}`;
}

/** What is still missing in a new password, said while typing instead of after sending. */
function passwordHint(length: number, language: MemberLanguage) {
  const missing = PASSWORD_MIN - length;
  if (!length)
    return language === "en"
      ? "At least 12 characters. A sentence works well."
      : "Mindestens 12 Zeichen. Ein kurzer Satz geht gut.";
  if (missing > 0)
    return language === "en"
      ? `${missing} more ${missing === 1 ? "character" : "characters"}`
      : `Noch ${missing} Zeichen`;
  return language === "en" ? "Long enough." : "Lang genug.";
}

/**
 * Sign-in and invitation: the name of the club as a poster, and one field after the other. Both fields are in the form
 * from the start, so a password manager fills them together and the second step is skipped.
 */
export function MemberAuth({
  mode,
  brandName,
  logo,
  theme = "pitch",
  lines = true,
}: {
  mode: AuthMode;
  brandName: string;
  logo?: string;
  theme?: ClubTheme;
  /** Field markings behind the name, like on the first screen of the member area. */
  lines?: boolean;
}) {
  const { language } = useAdminLanguage();
  const { scheme } = useClubScheme();
  const joining = mode === "join";
  const text = (de: string, en: string) => (language === "en" ? en : de);
  const [token, setToken] = useState<string | null>(null);
  const [step, setStep] = useState<"email" | "password">(joining ? "password" : "email");
  const [email, setEmail] = useState("");
  const [length, setLength] = useState(0);
  const [showPassword, setShowPassword] = useState(false);
  const [pending, setPending] = useState(false);
  const [issue, setIssue] = useState<AuthIssue | null>(null);
  const [ready, setReady] = useState(false);
  const [pause, setPause] = useState<{ until: number; left: number }>();
  const writing = useRef(false);
  const emailInput = useRef<HTMLInputElement>(null);
  const passwordInput = useRef<HTMLInputElement>(null);

  // The button wakes up with the script. Until then Enter does nothing, and typed characters stay in their fields.
  useEffect(() => {
    setEmail(emailInput.current?.value ?? "");
    setReady(true);
  }, []);

  const pausedUntil = pause?.until;
  useEffect(() => {
    if (!pausedUntil) return;
    const timer = window.setInterval(() => {
      const left = Math.ceil((pausedUntil - Date.now()) / 1000);
      setPause(left > 0 ? { until: pausedUntil, left } : undefined);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [pausedUntil]);

  useEffect(() => {
    if (!joining) return;
    const read = () => setToken(invitationToken());
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, [joining]);

  // The field gets the focus inside the tap, otherwise the keyboard of a phone closes between the two steps.
  function show(next: "email" | "password") {
    flushSync(() => {
      setStep(next);
      setIssue(null);
    });
    (next === "email" ? emailInput : passwordInput).current?.focus();
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (writing.current || pause || (joining && !token)) return;
    const form = new FormData(event.currentTarget);
    const password = String(form.get("password") ?? "");
    if (step === "email" && !password) {
      show("password");
      return;
    }
    writing.current = true;
    setPending(true);
    setIssue(null);
    try {
      await memberWrite(
        joining ? "/join" : "/login",
        "POST",
        joining ? { token, password } : { email: String(form.get("email") ?? "").trim(), password },
      );
      window.location.replace("/members");
    } catch (error) {
      const { status, wait } = error instanceof MemberRequestError ? error : { status: 0, wait: 0 };
      if (wait) setPause({ until: Date.now() + wait * 1000, left: wait });
      else setIssue(status >= 400 && status < 500 ? (joining ? "invite" : "invalid") : "network");
      setStep("password");
      writing.current = false;
      setPending(false);
    }
  }

  const missingInvite = joining && token === "";
  const onEmail = !joining && step === "email";
  return (
    <div
      className="club-member club-member-auth club-tokens"
      data-scheme={scheme}
      lang={language}
      style={memberThemeStyle(theme)}
    >
      <header className="club-member-auth-stage">
        <StageCover cover={{ lines }} />
        <MemberCrest name={brandName} logo={logo} size={56} />
        <p className="club-member-auth-name">
          <MemberPoster rows={nameRows(brandName)} />
        </p>
      </header>
      <main className="club-member-auth-main">
        <div className="club-member-auth-inner">
          <h1>
            {joining
              ? text("Du bist eingeladen.", "You’re invited.")
              : onEmail
                ? text("Schön, dass du da bist.", "Good to see you.")
                : text("Und dein Passwort?", "And your password?")}
          </h1>
          {missingInvite ? (
            <p role="status" className="club-member-auth-intro">
              {text(
                "In der Adresse fehlt der Einladungscode. Öffne den ganzen Link aus der Nachricht deines Vereins.",
                "The address is missing the invitation code. Open the full link from your club’s message.",
              )}
            </p>
          ) : joining && token === null ? (
            <p role="status" className="club-member-auth-intro">
              {text("Einladung wird geöffnet …", "Opening your invitation…")}
            </p>
          ) : (
            <>
              <p className="club-member-auth-intro">
                {joining
                  ? text("Denk dir ein Passwort aus, dann bist du drin.", "Choose a password and you’re in.")
                  : onEmail
                    ? text(
                        "Melde dich mit der E-Mail-Adresse an, an die deine Einladung ging.",
                        "Sign in with the email address your invitation was sent to.",
                      )
                    : email}
              </p>
              {/* Should a browser ever send the form by itself, the password travels in the body and never in the address. */}
              <form method="post" onSubmit={submit} className="club-member-form" data-step={step}>
                {!joining && (
                  <label data-off={!onEmail || undefined}>
                    {text("E-Mail-Adresse", "Email address")}
                    <input
                      ref={emailInput}
                      name="email"
                      type="email"
                      autoComplete="username"
                      autoCapitalize="none"
                      spellCheck={false}
                      required
                      maxLength={254}
                      readOnly={pending || !onEmail}
                      tabIndex={onEmail ? undefined : -1}
                      aria-hidden={!onEmail || undefined}
                      onChange={event => setEmail(event.target.value)}
                    />
                  </label>
                )}
                <div className="club-member-password-field" data-off={onEmail || undefined}>
                  <label htmlFor="club-member-password">
                    {joining ? text("Neues Passwort", "New password") : text("Passwort", "Password")}
                  </label>
                  <div className="club-member-password">
                    <input
                      ref={passwordInput}
                      id="club-member-password"
                      name="password"
                      type={showPassword ? "text" : "password"}
                      autoComplete={joining ? "new-password" : "current-password"}
                      required={!onEmail}
                      minLength={joining ? PASSWORD_MIN : 1}
                      maxLength={200}
                      readOnly={pending}
                      tabIndex={onEmail ? -1 : undefined}
                      aria-hidden={onEmail || undefined}
                      aria-invalid={issue === "invalid" || undefined}
                      aria-describedby={joining ? "club-member-password-hint" : undefined}
                      onChange={event => setLength(Array.from(event.target.value).length)}
                    />
                    <button
                      type="button"
                      className="club-member-icon-button"
                      tabIndex={onEmail ? -1 : undefined}
                      aria-pressed={showPassword}
                      aria-label={
                        showPassword
                          ? text("Passwort verbergen", "Hide password")
                          : text("Passwort anzeigen", "Show password")
                      }
                      onClick={() => setShowPassword(value => !value)}
                    >
                      {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                    </button>
                  </div>
                  {joining && (
                    <small id="club-member-password-hint" data-met={length >= PASSWORD_MIN || undefined}>
                      {passwordHint(length, language)}
                    </small>
                  )}
                </div>
                {(issue || pause) && (
                  <p className="club-member-problem" role="alert">
                    {pause
                      ? text(
                          `Das waren zu viele Versuche. Ab ${waitUntil(pause.until, language)} Uhr geht es weiter.`,
                          `That was too often. You can try again from ${waitUntil(pause.until, language)}.`,
                        )
                      : authFeedback[language][issue!]}
                  </p>
                )}
                <noscript>
                  <p className="club-member-problem">
                    {text(
                      "Zum Anmelden muss JavaScript in deinem Browser eingeschaltet sein.",
                      "JavaScript has to be switched on in your browser to sign in.",
                    )}
                  </p>
                </noscript>
                <button
                  type="submit"
                  className="club-member-button club-member-button-primary"
                  disabled={!ready || pending || Boolean(pause)}
                >
                  {pause
                    ? waitText(pause.left, language)
                    : pending
                      ? text("Einen Moment …", "One moment…")
                      : joining
                        ? text("Zugang aktivieren", "Activate my account")
                        : onEmail
                          ? text("Weiter", "Next")
                          : text("Anmelden", "Sign in")}
                </button>
                {!joining && !onEmail && (
                  <button type="button" className="club-member-button" disabled={pending} onClick={() => show("email")}>
                    {text("Andere E-Mail-Adresse", "Use another email address")}
                  </button>
                )}
              </form>
            </>
          )}
          <div className="club-member-auth-foot">
            {joining ? (
              <Link href="/members/login">{text("Ich habe schon einen Zugang", "I already have an account")}</Link>
            ) : (
              <p>
                {text(
                  "Passwort vergessen oder neu hier? Dein Verein schickt dir einen Link.",
                  "Forgot your password, or new here? Your club can send you a link.",
                )}
              </p>
            )}
            <Link href="/">{text("Zur Vereinswebsite", "To the club website")}</Link>
            <MemberLanguageToggle />
          </div>
        </div>
      </main>
    </div>
  );
}
