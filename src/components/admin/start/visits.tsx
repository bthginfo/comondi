"use client";

import { useEffect, useId, useState, type PointerEvent } from "react";
import type { AnalyticsReport } from "@/lib/analytics/report";
import type { AnalyticsSettings } from "@/lib/analytics/model";
import { api } from "../admin-ui";
import { useAdminLanguage } from "../admin-language";
import { localeOf } from "../area/words";
import styles from "./start.module.css";

type Answer = { settings: Pick<AnalyticsSettings, "enabled">; report: AnalyticsReport };
type Visits = { days: { date: string; visits: number }[]; total: number; source?: string; entry?: string };
const DAYS = 28;
const day = (offset: number) => new Date(Date.now() - offset * 86_400_000).toISOString().slice(0, 10);

let kept: { at: number; visits: Visits | null } | undefined;
/** Asked once and kept for five minutes; the start view never polls. */
async function loadVisits(): Promise<Visits | null> {
  if (kept && Date.now() - kept.at < 300_000) return kept.visits;
  const { settings, report } = await api<Answer>(
    "/api/admin/analytics?" + new URLSearchParams({ from: day(DAYS - 1), to: day(0), compare: "false" }),
  );
  const visits: Visits | null =
    settings.enabled && report.current.visits > 0
      ? {
          days: report.days.map(entry => ({ date: entry.date, visits: entry.visits })),
          total: report.current.visits,
          source: report.sources[0]?.name,
          entry: report.entries[0]?.name,
        }
      : null;
  kept = { at: Date.now(), visits };
  return visits;
}

const known: Record<string, string> = {
  google: "Google",
  bing: "Bing",
  duckduckgo: "DuckDuckGo",
  ecosia: "Ecosia",
  instagram: "Instagram",
  facebook: "Facebook",
  linkedin: "LinkedIn",
  youtube: "YouTube",
  tiktok: "TikTok",
};
/** "www.google.de" is Google to everybody. */
function sourceName(source: string) {
  const parts = source.toLowerCase().split(".");
  return known[parts.at(-2) ?? ""] ?? known[parts[0]] ?? source.replace(/^www\./, "");
}

const WIDTH = 288,
  HEIGHT = 72,
  INSET = 5;

/** The visits of the last 28 days as one line; without real numbers the whole part is missing. */
export function VisitsBlock({ titleOf, onOpen }: { titleOf: (path: string) => string; onOpen: () => void }) {
  const { t, language } = useAdminLanguage();
  const [visits, setVisits] = useState<Visits | null>(() => kept?.visits ?? null);
  const [at, setAt] = useState<number | null>(null);
  const heading = useId();
  useEffect(() => {
    let current = true;
    // After the first picture: the numbers are the last thing somebody looks for.
    const timer = setTimeout(() => {
      loadVisits().then(
        result => current && setVisits(result),
        () => {
          /* The area "Besuche" says what is wrong; here the part is simply missing. */
        },
      );
    }, 600);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, []);
  if (!visits) return null;
  const number = new Intl.NumberFormat(localeOf(language));
  const date = (value: string, options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(localeOf(language), { timeZone: "UTC", ...options }).format(new Date(value + "T12:00:00Z"));
  const started = visits.days.findIndex(entry => entry.visits > 0);
  // A handful of days is no curve yet.
  const counted = visits.days.length - started;
  const top = Math.max(...visits.days.map(entry => entry.visits), 1);
  const points = visits.days.map((entry, index) => ({
    ...entry,
    x: INSET + (index / (visits.days.length - 1)) * (WIDTH - 2 * INSET),
    y: HEIGHT - 2 - (entry.visits / top) * (HEIGHT - 10),
  }));
  const line = points.map((point, index) => `${index ? "L" : "M"}${point.x.toFixed(1)} ${point.y.toFixed(1)}`).join("");
  const last = points.at(-1)!;
  const shown = at === null ? null : points[at];
  const amount = (count: number) => (count === 1 ? t("1 Besuch") : t("{p1} Besuche", { p1: number.format(count) }));
  const source = visits.source && visits.source !== "unbekannt" ? visits.source : undefined;
  const page = visits.entry ? titleOf(visits.entry) : "";
  const sentence = !page
    ? ""
    : !source || source === "direkt"
      ? t("Die meisten beginnen auf „{p1}“.", { p1: page })
      : t("Die meisten kommen über {p1} und beginnen auf „{p2}“.", { p1: sourceName(source), p2: page });
  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    const share = (((event.clientX - box.left) / box.width) * WIDTH - INSET) / (WIDTH - 2 * INSET);
    setAt(Math.max(0, Math.min(points.length - 1, Math.round(share * (points.length - 1)))));
  }
  return (
    <section className={styles.block} aria-labelledby={heading}>
      <header className={styles.blockHead}>
        <h2 id={heading}>{t("Besuche")}</h2>
        <button type="button" className={styles.blockLink} onClick={onOpen}>
          {t("28 Tage")}
        </button>
      </header>
      {counted < 7 ? (
        <p className={styles.quiet}>
          <strong>{amount(visits.total)}.</strong>{" "}
          {t("Gezählt wird seit {p1}.", { p1: date(visits.days[started].date, { weekday: "long" }) })}
        </p>
      ) : (
        <>
          <div
            className={styles.chart}
            role="img"
            aria-label={t("Besuche je Tag in den letzten 28 Tagen, insgesamt {p1}, höchstens {p2} an einem Tag", {
              p1: number.format(visits.total),
              p2: number.format(top),
            })}
            onPointerMove={onPointerMove}
            onPointerLeave={() => setAt(null)}
          >
            <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} aria-hidden="true">
              <path className={styles.chartArea} d={`${line}V${HEIGHT}H${points[0].x}Z`} />
              <path className={styles.chartBase} d={`M0 ${HEIGHT - 0.5}H${WIDTH}`} />
              <path className={styles.chartLine} d={line} />
              {shown && <path className={styles.chartRule} d={`M${shown.x} 0V${HEIGHT}`} />}
              <circle className={styles.chartDot} cx={(shown ?? last).x} cy={(shown ?? last).y} r={4.5} />
            </svg>
            {shown && (
              <span
                className={styles.chartTip}
                style={{ left: `clamp(56px, ${((shown.x / WIDTH) * 100).toFixed(1)}%, calc(100% - 56px))` }}
              >
                <strong>{amount(shown.visits)}</strong> {date(shown.date, { day: "numeric", month: "short" })}
              </span>
            )}
          </div>
          <p className={styles.quiet}>
            <strong>{amount(visits.total)}.</strong> {sentence}
          </p>
        </>
      )}
    </section>
  );
}
