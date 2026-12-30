import type { AdminLanguage, AdminMessage } from "./admin-i18n/locale";

/**
 * After too many attempts the sign-in pauses. The server says for how long (`retryAfter` in seconds, src/lib/http.ts);
 * the forms name the time of day and count down on the button, and what was typed stays in its field.
 */

/** The seconds a refused answer asks to wait; 0 when it was refused for another reason. */
export function signInWait(status: number, answer: unknown): number {
  if (status !== 429) return 0;
  const seconds = typeof answer === "object" && answer !== null && "retryAfter" in answer ? answer.retryAfter : 0;
  // An answer without a time (an older server, a proxy in between): a short pause, then the next attempt decides.
  return typeof seconds === "number" && Number.isFinite(seconds) && seconds > 0 ? Math.ceil(seconds) : 60;
}

/** What is left, as it stands on the button: whole minutes, the last one in seconds. */
export function waitLabel(seconds: number): AdminMessage {
  if (seconds <= 1) return { message: "Noch 1 Sekunde" };
  if (seconds < 60) return { message: "Noch {p1} Sekunden", values: { p1: seconds } };
  const minutes = Math.ceil(seconds / 60);
  return minutes === 1 ? { message: "Noch 1 Minute" } : { message: "Noch {p1} Minuten", values: { p1: minutes } };
}

/** The time of day from which it works again, rounded up to the full minute, so nobody comes back too early. */
export function waitUntil(until: number, language: AdminLanguage): string {
  const time = new Date(Math.ceil(until / 60000) * 60000);
  return new Intl.DateTimeFormat(language === "en" ? "en-GB" : "de-DE", { hour: "2-digit", minute: "2-digit" }).format(
    time,
  );
}
