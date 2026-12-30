import type { AdminLanguage, AdminMessageValues } from "@/lib/admin-i18n/locale";
import type { AnalyticsReport } from "@/lib/analytics/report";
import { localeOf } from "./words";

/** The words of the visitor statistics: what the numbers of a period say, in sentences. */
type Translate = (message: string, values?: AdminMessageValues) => string;

const DAY = 86_400_000;
export const dayAt = (offset: number, now = new Date()) =>
  new Date(now.getTime() - offset * DAY).toISOString().slice(0, 10);
/** The last days including today. */
export const lastDays = (count: number, now?: Date) => ({ from: dayAt(count - 1, now), to: dayAt(0, now) });
export const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / DAY) + 1;

const forms = {
  /** Dienstag, 8. Dezember */
  long: { weekday: "long", day: "numeric", month: "long" },
  /** 8. Dezember */
  day: { day: "numeric", month: "long" },
  /** 8. Dez. */
  short: { day: "numeric", month: "short" },
} satisfies Record<string, Intl.DateTimeFormatOptions>;
/** A counted day in words. Days are counted in UTC, so they are also written in UTC. */
export function spokenDay(date: string, language: AdminLanguage, form: keyof typeof forms = "long") {
  return new Intl.DateTimeFormat(localeOf(language), { timeZone: "UTC", ...forms[form] }).format(
    new Date(date + "T12:00:00Z"),
  );
}

/** "in 30 Tagen" up to today, otherwise "vom 12. November bis 18. November". */
export function spokenPeriod(
  { from, to }: { from: string; to: string },
  t: Translate,
  language: AdminLanguage,
  now?: Date,
) {
  const days = daysBetween(from, to);
  if (to === dayAt(0, now)) return days === 1 ? t("heute") : t("in {n} Tagen", { n: days });
  if (days === 1) return t("am {day}", { day: spokenDay(from, language, "day") });
  return t("vom {from} bis {to}", { from: spokenDay(from, language, "day"), to: spokenDay(to, language, "day") });
}

/** The same days as a name for the legend: there "in 30 Tagen" would sound like a day to come. */
export function periodName(range: { from: string; to: string }, t: Translate, language: AdminLanguage, now?: Date) {
  if (range.to !== dayAt(0, now)) return spokenPeriod(range, t, language, now);
  const days = daysBetween(range.from, range.to);
  return days === 1 ? t("Heute") : t("Letzte {n} Tage", { n: days });
}

/** The heading of the statistics: how many visits, and what changed against the same time before. */
export function visitsHeading(report: AnalyticsReport, t: Translate, language: AdminLanguage, now?: Date) {
  const format = new Intl.NumberFormat(localeOf(language));
  const period = spokenPeriod(report.filters, t, language, now);
  const { visits } = report.current;
  const base =
    visits === 0
      ? t("Kein Besuch {period}", { period })
      : visits === 1
        ? t("Ein Besuch {period}", { period })
        : t("{count} Besuche {period}", { count: format.format(visits), period });
  if (!report.previous) return base;
  const change = visits - report.previous.visits;
  if (change === 0) return visits === 0 ? base : `${base}, ${t("genauso viele wie davor")}`;
  const amount = format.format(Math.abs(change));
  return `${base}, ${change > 0 ? t("{n} mehr als davor", { n: amount }) : t("{n} weniger als davor", { n: amount })}`;
}

/** The day with the most visits, as long as it stands out: at least three days and more than one visit. */
export function busiestDay(days: AnalyticsReport["days"]) {
  if (days.length < 3) return null;
  const top = days.reduce((best, day) => (day.visits > best.visits ? day : best), days[0]);
  return top.visits > 1 && days.some(day => day.visits < top.visits) ? top : null;
}

const known: Record<string, string> = {
  google: "Google",
  bing: "Bing",
  duckduckgo: "DuckDuckGo",
  ecosia: "Ecosia",
  qwant: "Qwant",
  instagram: "Instagram",
  facebook: "Facebook",
  linkedin: "LinkedIn",
  pinterest: "Pinterest",
  youtube: "YouTube",
  tiktok: "TikTok",
  whatsapp: "WhatsApp",
  chatgpt: "ChatGPT",
  perplexity: "Perplexity",
  claude: "Claude",
};
/** Where a visit came from, as people call it: "www.google.de" is Google to everybody. */
export function sourceName(source: string, t: Translate) {
  if (source === "direkt") return t("Direkt aufgerufen");
  if (source === "newsletter") return t("Newsletter");
  if (source === "unbekannt") return t("Unbekannt");
  const parts = source.toLowerCase().split(".");
  if (source.toLowerCase() === "t.co") return "X";
  return known[parts.at(-2) ?? ""] ?? known[parts[0]] ?? source.replace(/^www\./, "");
}

/** "1 Min. 24 Sek." */
export function spokenSeconds(seconds: number, t: Translate) {
  const whole = Math.round(seconds);
  if (whole < 60) return t("{n} Sek.", { n: whole });
  const rest = whole % 60;
  return rest ? t("{m} Min. {s} Sek.", { m: Math.floor(whole / 60), s: rest }) : t("{n} Min.", { n: whole / 60 });
}

/** A share of a whole for people: no decimals, and never "0 %" for something that happened. */
export function spokenShare(part: number, whole: number, language: AdminLanguage) {
  if (!whole) return "";
  const share = (part / whole) * 100;
  const text = (value: number) =>
    new Intl.NumberFormat(localeOf(language), { style: "percent", maximumFractionDigits: 0 }).format(value / 100);
  return part > 0 && share < 1 ? "< " + text(1) : text(share);
}

/** The numbers of the curve for a spreadsheet; semicolons and the mark at the start are what German Excel expects. */
export function reportCsv(report: AnalyticsReport) {
  const head = ["Datum (UTC)", "Seitenaufrufe", "Besuche", "Vorzeitraum Aufrufe", "Vorzeitraum Besuche"];
  const rows = report.days.map(day => [
    day.date,
    day.views,
    day.visits,
    report.previous ? day.previousViews : "",
    report.previous ? day.previousVisits : "",
  ]);
  return "\uFEFF" + [head, ...rows].map(row => row.join(";")).join("\r\n");
}
