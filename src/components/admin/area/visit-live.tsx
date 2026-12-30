"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ExternalLink } from "lucide-react";
import { liveMinutes, type LiveReport } from "@/lib/analytics/live";
import { useAdminLanguage } from "../admin-language";
import { Skeleton, announce } from "../admin-kit";
import { Button, api, errorMessage } from "../admin-ui";
import { PageThumb, type SitePlace } from "./page-thumb";
import { sourceName } from "./visit-words";
import { countWord, localeOf } from "./words";
import styles from "./visit-live.module.css";

/*
 * Every look asks the database; an unattended window kept it awake. So the view asks once a minute, stops after ten
 * minutes, and goes on when somebody returns to it.
 */
const livePollMs = 60_000,
  liveWatchMs = 10 * 60_000;

/** Who is on the website right now, as people on its pages. */
export function VisitLive({
  titleOf,
  placeOf,
  today,
  onPresent,
  onSetup,
}: {
  titleOf: (path: string) => string;
  placeOf: (path: string) => SitePlace;
  /** Visits counted today, for the moments when nobody is there. */
  today?: number;
  /** Who is there, in a sentence for the heading. */
  onPresent: (sentence: string) => void;
  onSetup: () => void;
}) {
  const { t, language } = useAdminLanguage();
  const [live, setLive] = useState<LiveReport | null>(null);
  const [error, setError] = useState("");
  const [paused, setPaused] = useState(false);
  const since = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const request = useRef<AbortController | null>(null);

  const stop = useCallback(() => {
    clearTimeout(timer.current);
    request.current?.abort();
  }, []);
  const look = useCallback(async () => {
    if (document.visibilityState === "hidden") return;
    stop();
    const controller = (request.current = new AbortController());
    try {
      const next = await api<LiveReport>("/api/admin/analytics?view=live", {
        signal: controller.signal,
        cache: "no-store",
      });
      if (controller.signal.aborted) return;
      setLive(next);
      setError("");
    } catch (reason) {
      if (controller.signal.aborted) return;
      setError(errorMessage(reason));
    }
    if (document.visibilityState !== "visible") return;
    if (Date.now() - since.current < liveWatchMs) timer.current = setTimeout(() => void look(), livePollMs);
    else setPaused(true);
  }, [stop]);
  const resume = useCallback(() => {
    since.current = Date.now();
    setPaused(false);
    void look();
  }, [look]);
  useEffect(() => {
    resume();
    const visibility = () => (document.visibilityState === "hidden" ? stop() : resume());
    document.addEventListener("visibilitychange", visibility);
    return () => {
      document.removeEventListener("visibilitychange", visibility);
      stop();
    };
  }, [resume, stop]);

  const visitors = live?.enabled ? live.visitors : undefined;
  const sentence =
    visitors === undefined
      ? ""
      : visitors === 0
        ? t("Gerade ist niemand auf Ihrer Website")
        : visitors === 1
          ? t("Eine Person ist gerade auf Ihrer Website")
          : t("{n} Personen sind gerade auf Ihrer Website", { n: countWord(visitors, language) });
  const told = useRef("");
  useEffect(() => {
    onPresent(sentence);
    if (sentence && told.current && told.current !== sentence) announce(sentence);
    if (sentence) told.current = sentence;
  }, [sentence, onPresent]);

  if (!live)
    return error ? (
      <div className={styles.live}>
        <p role="alert">{t(error)}</p>
        <Button onClick={resume}>{t("Erneut laden")}</Button>
      </div>
    ) : (
      <Skeleton lines={2} />
    );
  if (!live.enabled)
    return (
      <div className={styles.live}>
        <p>{t("Die Messung ist ausgeschaltet, deshalb ist hier niemand zu sehen.")}</p>
        <Button onClick={onSetup}>{t("Statistik einrichten")}</Button>
      </div>
    );
  const clock = new Intl.DateTimeFormat(localeOf(language), { hour: "2-digit", minute: "2-digit" }).format(
    new Date(live.observedAt),
  );
  const most = Math.max(1, ...live.activity.map(entry => entry.visitors));
  return (
    <div className={styles.live}>
      <p className={styles.state}>
        {paused
          ? t("Stand {0} Uhr. Nach zehn Minuten hält die Ansicht an.", { 0: clock })
          : t("Stand {0} Uhr, jede Minute neu. Gezählt sind die letzten {n} Minuten.", {
              0: clock,
              n: liveMinutes,
            })}{" "}
        {paused && (
          <button type="button" onClick={resume}>
            {t("Weiter zusehen")}
          </button>
        )}
      </p>
      {error && <p role="alert">{t(error)}</p>}
      {live.visitors === 0 && (
        <div className={styles.quiet}>
          <p>
            {today
              ? today === 1
                ? t("Heute war schon ein Besuch da.")
                : t("Heute waren es bis jetzt {n} Besuche.", {
                    n: countWord(today, language, false).toLocaleLowerCase(localeOf(language)),
                  })
              : t("Heute war noch niemand da.")}{" "}
            {t("Sobald jemand kommt, stehen hier die Seiten, die gerade offen sind.")}
          </p>
          {!today && (
            <>
              <p>
                {t(
                  "Zum Ausprobieren: Website öffnen und der Statistik zustimmen. Dann sehen Sie hier Ihren eigenen Besuch.",
                )}
              </p>
              <a className="cms-button cms-button--default" href="/" target="_blank" rel="noreferrer">
                <ExternalLink size={17} strokeWidth={1.75} aria-hidden="true" />
                {t("Website öffnen")}
              </a>
            </>
          )}
        </div>
      )}
      {live.pages.length > 0 && (
        <ul className={styles.pages}>
          {live.pages.map(page => (
            <li key={page.name}>
              <PageThumb place={placeOf(page.name)} aspect="16 / 10" />
              <strong>{titleOf(page.name)}</strong>
              <span>{page.value === 1 ? t("Eine Person") : t("{n} Personen", { n: page.value })}</span>
            </li>
          ))}
        </ul>
      )}
      {live.visitors > 0 && (
        <div className={styles.last}>
          <figure>
            <figcaption>{t("Zuletzt gesehen")}</figcaption>
            <ol>
              {live.activity.map(entry => (
                <li key={entry.minutesAgo}>
                  <b>{entry.visitors || ""}</b>
                  <i style={{ height: `${(entry.visitors / most) * 100}%` }} aria-hidden="true" />
                  <span>{entry.minutesAgo ? t("vor {n} Min.", { n: entry.minutesAgo }) : t("Jetzt")}</span>
                </li>
              ))}
            </ol>
          </figure>
          <p>
            {t("Gekommen über {sources}.", {
              sources: new Intl.ListFormat(localeOf(language)).format(
                live.sources.map(source => sourceName(source.name, t)),
              ),
            })}
          </p>
        </div>
      )}
    </div>
  );
}
