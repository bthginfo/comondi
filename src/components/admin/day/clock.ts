import type { AdminLanguage } from "@/lib/admin-i18n/locale";
import { datePlus, formatTime, minutes } from "@/lib/reservations/model";
import { localeOf } from "../area/words";

/**
 * Days as "2027-01-15" and times as minutes since midnight: the wall clock of the house. Nothing in here converts
 * between time zones, so a day in the calendar never slips by an hour.
 */
export { datePlus as addDays, formatTime as clockOf, minutes as minutesOf };

/** 0 is Monday. */
export const weekdayOf = (day: string) => (new Date(day + "T00:00:00Z").getUTCDay() + 6) % 7;

export const daysBetween = (from: string, to: string) =>
  Math.round((Date.parse(to + "T00:00:00Z") - Date.parse(from + "T00:00:00Z")) / 86_400_000);

export const dayText = (day: string, language: AdminLanguage, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(localeOf(language), { timeZone: "UTC", ...options }).format(new Date(day + "T12:00:00Z"));

/** The day inside a sentence: "heute", "morgen", "am Montag", "am 4. Januar". */
export function spokenDay(day: string, today: string, language: AdminLanguage) {
  const ahead = daysBetween(today, day);
  const english = language === "en";
  if (ahead === 0) return english ? "today" : "heute";
  if (ahead === 1) return english ? "tomorrow" : "morgen";
  if (ahead === -1) return english ? "yesterday" : "gestern";
  const near = ahead > 1 && ahead < 7;
  const text = dayText(day, language, near ? { weekday: "long" } : { day: "numeric", month: "long" });
  return (english ? "on " : "am ") + text;
}

/** The day as a heading: "Heute", "Morgen", "Montag, 28. Dezember". */
export function dayTitle(day: string, today: string, language: AdminLanguage) {
  const ahead = daysBetween(today, day);
  if (Math.abs(ahead) <= 1) return capital(spokenDay(day, today, language));
  return dayText(day, language, { weekday: "long", day: "numeric", month: "long" });
}

export const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
