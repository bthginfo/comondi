"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { CoachPlay } from "@/lib/coach/model";
import { coachTemplates } from "@/lib/coach/presets";
import type { CoachSport } from "@/lib/coach/sports";
import { CoachRoot } from "./coach-root";
import { CoachStage } from "./coach-stage";
import { Action, coachError, coachRequest, coachText } from "./coach-ui";
import type { CoachLocale } from "./coach-ui";
import studio from "./studio.module.css";
import views from "./views.module.css";

/** Where a shared link arrives. The key in the address is taken out of it at once and only sent when somebody opens. */
export function CoachAccess({ sport = "rugby" }: { sport?: CoachSport }) {
  const [locale, setLocale] = useState<CoachLocale>("de");
  const [ready, setReady] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const token = useRef<string | null>(null);
  const t = (de: string, en: string) => coachText(locale, de, en);

  useEffect(() => {
    if (token.current !== null) return;
    token.current = window.location.hash.slice(1);
    if (window.location.hash)
      window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
    setLocale(navigator.language.toLowerCase().startsWith("de") ? "de" : "en");
    setReady(true);
  }, []);

  // The field of the sport without anybody on it: what is shared stays behind the button.
  const field = useMemo<CoachPlay>(() => {
    const [template] = coachTemplates("de", sport);
    return { ...template, title: "", description: "", frames: [{ ...template.frames[0], items: [] }] };
  }, [sport]);

  async function open() {
    if (pending || !token.current) return;
    setPending(true);
    setError("");
    try {
      const { path } = await coachRequest<{ path: string }>("/api/coach/access", "POST", { token: token.current });
      if (!/^\/coach\/(view|edit)\/[a-z0-9-]+$/i.test(path)) throw new Error("invalid_destination");
      window.location.replace(path);
    } catch (caught) {
      setError(coachError(caught, locale));
      setPending(false);
    }
  }

  const missing = ready && !token.current;
  return (
    <CoachRoot className={views.access} lang={locale}>
      <CoachStage play={field} index={0} stand locale={locale} aria-hidden="true" />
      <main>
        <h1>
          {missing
            ? t("Der Link ist unvollständig", "This link is incomplete")
            : t("Eine Taktik für dich", "A play for you")}
        </h1>
        <p>
          {missing
            ? t(
                "Öffne ihn noch einmal aus der Nachricht oder scanne den Code neu.",
                "Open it again from the message or scan the code again.",
              )
            : t(
                "Tippe auf Öffnen. Mehr brauchst du nicht, auch kein Konto.",
                "Tap open. That’s all, no account needed.",
              )}
        </p>
        {error && (
          <p className={studio.error} role="alert">
            {error}
          </p>
        )}
        {missing ? (
          // eslint-disable-next-line @next/next/no-html-link-for-pages -- leaves the studio for the public website
          <a href="/">{t("Zur Website", "To the website")}</a>
        ) : (
          <Action variant="live" disabled={!ready || pending} onClick={open}>
            {pending ? t("Wird geöffnet …", "Opening …") : t("Taktik öffnen", "Open the play")}
          </Action>
        )}
      </main>
    </CoachRoot>
  );
}
