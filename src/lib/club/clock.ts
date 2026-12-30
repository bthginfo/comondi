/**
 * The club's own clock. Dates and times in the member area and in the club administration follow the club's time zone
 * (Settings, club management), not the zone of the phone somebody happens to travel with: a training at 18:30 is at
 * 18:30. Pure functions, shared by server and browser.
 */

export type ClubLanguage = "de" | "en";
export const CLUB_TIME_ZONE = "Europe/Berlin";

const formatters = new Map<string, Intl.DateTimeFormat>();
function formatter(locale: string, options: Intl.DateTimeFormatOptions) {
  const key = locale + JSON.stringify(options);
  let format = formatters.get(key);
  if (!format) formatters.set(key, (format = new Intl.DateTimeFormat(locale, options)));
  return format;
}

export function clubFormat(
  value: string | number,
  language: ClubLanguage,
  options: Intl.DateTimeFormatOptions,
  timeZone = CLUB_TIME_ZONE,
) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "–"
    : formatter(language === "en" ? "en-GB" : "de-DE", { timeZone, ...options }).format(date);
}

/** "18:30" */
export const clockTime = (value: string | number, language: ClubLanguage, timeZone = CLUB_TIME_ZONE) =>
  clubFormat(value, language, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }, timeZone);

/** "2026-12-24" on the club's calendar. */
export function dayKey(value: string | number, timeZone = CLUB_TIME_ZONE) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? ""
    : formatter("sv-SE", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
}

/** "2026-12-24T18:30", the value of a date field on the club's clock. */
export function clockInput(value: string | number | undefined, timeZone = CLUB_TIME_ZONE) {
  const date = new Date(value ?? "");
  if (Number.isNaN(date.getTime())) return "";
  const text = formatter("sv-SE", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(date);
  return text.replace(" ", "T").padStart(16, "0");
}

/**
 * The moment a date field means on the club's clock. Empty for a time that does not exist, such as 02:30 in the night
 * the clocks go forward; in the hour that comes twice in autumn the first one is meant.
 */
export function clockInstant(value: string, timeZone = CLUB_TIME_ZONE) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/u.test(value)) return "";
  const wanted = Date.parse(value + "Z");
  if (Number.isNaN(wanted)) return "";
  for (const near of [wanted - 86_400_000, wanted + 86_400_000]) {
    const instant = wanted - (Date.parse(clockInput(near, timeZone) + "Z") - near);
    if (clockInput(instant, timeZone) === value) return new Date(instant).toISOString();
  }
  return "";
}

/** Days since 1 January 1970 on the club's calendar. Differences are whole days, whatever the clocks do in between. */
export const dayIndex = (value: string | number, timeZone = CLUB_TIME_ZONE) =>
  Math.round(Date.parse(dayKey(value, timeZone) + "T00:00:00Z") / 86_400_000);
/** Noon of a day counted by dayIndex, to be formatted with the time zone UTC. */
export const dayNoon = (index: number) => index * 86_400_000 + 43_200_000;
/** The Monday of the week a day belongs to. 1 January 1970 was a Thursday. */
export const mondayOf = (index: number) => index - ((((index + 3) % 7) + 7) % 7);

/** 0 is today, 1 tomorrow, -1 yesterday. */
export const daysUntil = (value: string | number, now: number, timeZone = CLUB_TIME_ZONE) =>
  dayIndex(value, timeZone) - dayIndex(now, timeZone);

/** The day inside a sentence: "heute", "morgen", "am Dienstag", "am 5. Januar". */
export function spokenDay(value: string | number, now: number, language: ClubLanguage, timeZone = CLUB_TIME_ZONE) {
  const days = daysUntil(value, now, timeZone);
  const near = { [-1]: ["gestern", "yesterday"], 0: ["heute", "today"], 1: ["morgen", "tomorrow"] }[days];
  if (near) return near[language === "en" ? 1 : 0];
  const day = clubFormat(
    value,
    language,
    Math.abs(days) < 7 ? { weekday: "long" } : { day: "numeric", month: "long" },
    timeZone,
  );
  return (language === "en" ? "on " : "am ") + day;
}

/** The heading of a day in a list: "Heute", "Morgen", "Dienstag, 29. Dezember". */
export function dayTitle(value: string | number, now: number, language: ClubLanguage, timeZone = CLUB_TIME_ZONE) {
  const days = daysUntil(value, now, timeZone);
  if (days === 0) return language === "en" ? "Today" : "Heute";
  if (days === 1) return language === "en" ? "Tomorrow" : "Morgen";
  return clubFormat(value, language, { weekday: "long", day: "numeric", month: "long" }, timeZone);
}

/** Numbers up to twelve read better as words. */
const words = {
  de: ["null", "eins", "zwei", "drei", "vier", "fünf", "sechs", "sieben", "acht", "neun", "zehn", "elf", "zwölf"],
  en: ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"],
};
/** "drei Teams", "ein Ergebnis", "14 Antworten". `one` is the German article ("ein", "eine", "einer"). */
export function spokenCount(count: number, language: ClubLanguage, one = "ein") {
  if (count === 1 && language === "de") return one;
  return words[language][count] ?? String(count);
}
export const upperFirst = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
