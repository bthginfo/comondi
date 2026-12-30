"use client";

import { useMemo, type CSSProperties } from "react";
import { CalendarDays } from "lucide-react";
import widget from "@/components/site/reservation-widget.module.css";
import { availableReservations, reservationRange, type ReservationSettings } from "@/lib/reservations/model";
import { studioLanguage } from "@/lib/site-languages";
import { paletteFor } from "@/lib/theme";
import { useAdminLanguage } from "../admin-language";
import { siteFace } from "../area/post-face";
import { useSiteContent } from "../area/site-context";
import { addDays, dayText, daysBetween } from "./clock";
import styles from "./visitor-table.module.css";

/**
 * The form guests ask for a table with, filled with the times these settings lead to on the next open day. It uses the
 * stylesheet of the public one (src/components/site/reservation-widget.tsx) and only shows.
 */
export function VisitorTable({
  settings,
  enabled,
  now,
}: {
  settings: ReservationSettings;
  enabled: boolean;
  now: number;
}) {
  const { language, t } = useAdminLanguage();
  const site = useSiteContent();
  const config = site?.content.config;
  const spoken = config ? studioLanguage(config) : language;
  const say = (de: string, en: string) => (spoken === "en" ? en : de);
  const look = useMemo(() => {
    if (!config) return undefined;
    const { text, background, primary } = paletteFor(config, config.designVariant ?? 1);
    return {
      ...siteFace(config),
      "--section-bg": background,
      "--section-fg": text,
      "--section-radius": `${config.theme.radius}px`,
      "--visitor-button": primary,
      background,
      color: text,
    } as CSSProperties;
  }, [config]);
  // The first day on which two people get a table; a broken zone or time gives none.
  const day = useMemo(() => {
    try {
      const { minDate, maxDate } = reservationRange(settings, new Date(now));
      for (let offset = 0; offset <= Math.min(60, daysBetween(minDate, maxDate)); offset++) {
        const date = addDays(minDate, offset);
        const times = availableReservations(settings, [], date, 2, new Date(now));
        if (times.length) return { date, times: times.map(entry => entry.time) };
      }
    } catch {
      return undefined;
    }
  }, [settings, now]);
  return (
    <figure className={styles.window}>
      <div className={styles.page} style={look} inert>
        <div className={widget.widget} data-layout="card">
          {!enabled || !day ? (
            <p>
              {say(
                "Online sind gerade keine Tischanfragen möglich.",
                "Online reservation requests are currently unavailable.",
              )}
            </p>
          ) : (
            <div className={widget.form}>
              <div className={widget.details}>
                <span className={widget.field}>
                  {say("Personen", "Guests")}
                  <input readOnly value={say("2 Personen", "2 Guests")} />
                </span>
                <span className={widget.field}>
                  {say("Datum", "Date")}
                  <input
                    readOnly
                    value={dayText(day.date, spoken, { day: "2-digit", month: "2-digit", year: "numeric" })}
                  />
                </span>
              </div>
              <div className={widget.timeField}>
                <span className={styles.legend}>
                  <CalendarDays size={16} aria-hidden="true" />
                  {say("Uhrzeit", "Time")}
                </span>
                <div className={widget.slots}>
                  {day.times.map(time => (
                    <span className={widget.slot} key={time}>
                      <span>{time}</span>
                    </span>
                  ))}
                </div>
              </div>
              <span className={styles.submit}>{say("Tisch anfragen", "Request a table")}</span>
            </div>
          )}
        </div>
      </div>
      <figcaption>
        {!enabled
          ? t("Das sehen Gäste, solange die Online-Reservierung aus ist.")
          : day
            ? t("Diese Zeiten sehen zwei Gäste für {p1}, wenn noch alles frei ist.", {
                p1: dayText(day.date, language, { weekday: "long", day: "numeric", month: "long" }),
              })
            : t("Mit diesen Angaben gibt es noch keine Zeit, die Gäste wählen können.")}
      </figcaption>
    </figure>
  );
}
