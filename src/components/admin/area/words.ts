import type { AdminLanguage } from "@/lib/admin-i18n/locale";

const german = [
  "Kein",
  "Ein",
  "Zwei",
  "Drei",
  "Vier",
  "Fünf",
  "Sechs",
  "Sieben",
  "Acht",
  "Neun",
  "Zehn",
  "Elf",
  "Zwölf",
];
const englishNumbers = [
  "No",
  "One",
  "Two",
  "Three",
  "Four",
  "Five",
  "Six",
  "Seven",
  "Eight",
  "Nine",
  "Ten",
  "Eleven",
  "Twelve",
];

/** A number at the start of a sentence: written out up to twelve, "Eine" for feminine German words. */
export function countWord(count: number, language: AdminLanguage, feminine = true) {
  if (count > 12) return new Intl.NumberFormat(language === "en" ? "en-GB" : "de-DE").format(count);
  if (language === "en") return englishNumbers[count];
  return count < 2 && feminine ? german[count] + "e" : german[count];
}

export const localeOf = (language: AdminLanguage) => (language === "en" ? "en-GB" : "de-DE");

const zone = "Europe/Berlin";
const formats = new Map<string, Intl.DateTimeFormat>();
/** A moment in German local time. Each format is made once: a list of versions asks for dozens at a time. */
export function inBerlin(locale: string, options: Intl.DateTimeFormatOptions) {
  const key = locale + JSON.stringify(options);
  let format = formats.get(key);
  if (!format) formats.set(key, (format = new Intl.DateTimeFormat(locale, { timeZone: zone, ...options })));
  return format;
}
const dayKey = (date: Date) => inBerlin("sv-SE", { year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
const dayNumber = (date: Date) => Math.round(Date.parse(dayKey(date) + "T00:00:00Z") / 86_400_000);

/** Whole days between two moments in German local time: 0 is today, 1 is yesterday. */
export function daysAgo(value: string, now = new Date()) {
  return dayNumber(now) - dayNumber(new Date(value));
}

/** The time of a message in a list: hour today, weekday this week, otherwise the day. */
export function shortTime(value: string, language: AdminLanguage, now = new Date()) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "–";
  const days = daysAgo(value, now);
  const format = (options: Intl.DateTimeFormatOptions) => inBerlin(localeOf(language), options).format(date);
  if (days <= 1) return format({ hour: "2-digit", minute: "2-digit" });
  if (days < 7) return format({ weekday: "long" });
  return date.getFullYear() === now.getFullYear()
    ? format({ day: "numeric", month: "short" })
    : format({ day: "numeric", month: "short", year: "numeric" });
}

/** The same moment inside a sentence: "heute um 09:04", "gestern um 17:05", "am 12. Dezember um 09:14". */
export function spokenTime(value: string, language: AdminLanguage, now = new Date()) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "–";
  const days = daysAgo(value, now);
  const time = inBerlin(localeOf(language), { hour: "2-digit", minute: "2-digit" }).format(date);
  const day = inBerlin(localeOf(language), {
    day: "numeric",
    month: "long",
    ...(date.getFullYear() === now.getFullYear() ? {} : { year: "numeric" }),
  }).format(date);
  if (language === "en")
    return days === 0 ? `today at ${time}` : days === 1 ? `yesterday at ${time}` : `on ${day} at ${time}`;
  return days === 0 ? `heute um ${time} Uhr` : days === 1 ? `gestern um ${time} Uhr` : `am ${day} um ${time} Uhr`;
}

/** The heading a message is listed under. */
export function dayGroup(value: string, language: AdminLanguage, now = new Date()) {
  const days = daysAgo(value, now);
  const english = language === "en";
  if (days <= 0) return english ? "Today" : "Heute";
  if (days === 1) return english ? "Yesterday" : "Gestern";
  // Monday starts the week.
  const weekday = (new Date(dayKey(now) + "T00:00:00Z").getUTCDay() + 6) % 7;
  if (days <= weekday) return english ? "This week" : "Diese Woche";
  if (days <= weekday + 7) return english ? "Last week" : "Letzte Woche";
  const date = new Date(value);
  return inBerlin(localeOf(language), {
    month: "long",
    ...(date.getFullYear() === now.getFullYear() ? {} : { year: "numeric" }),
  }).format(date);
}
