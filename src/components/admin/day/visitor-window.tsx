"use client";

import { useMemo, type CSSProperties } from "react";
import { CalendarDays, Clock3 } from "lucide-react";
import booking from "@/components/site/appointment-booking.module.css";
import { appointmentWallTime, type AppointmentSlot } from "@/lib/consultations/format";
import { studioLanguage } from "@/lib/site-languages";
import { paletteFor } from "@/lib/theme";
import { useAdminLanguage } from "../admin-language";
import { siteFace } from "../area/post-face";
import { useSiteContent } from "../area/site-context";
import { dayText } from "./clock";
import styles from "./visitor-window.module.css";

/**
 * The booking window of the website with the times of this calendar. It uses the stylesheet of the public one
 * (src/components/site/appointment-booking.tsx), so both look the same; here it only shows, nothing can be booked.
 */
export function VisitorWindow({
  slots,
  day,
  caption,
}: {
  slots: readonly AppointmentSlot[];
  day?: string;
  caption: string;
}) {
  const { language } = useAdminLanguage();
  const site = useSiteContent();
  const config = site?.content.config;
  const spoken = config ? studioLanguage(config) : language;
  const say = (de: string, en: string) => (spoken === "en" ? en : de);
  const look = useMemo(() => {
    if (!config) return undefined;
    const { text, surface, background } = paletteFor(config, config.designVariant ?? 1);
    return {
      ...siteFace(config),
      "--ws-palette-text": text,
      "--ws-palette-surface": surface,
      background,
    } as CSSProperties;
  }, [config]);
  const days = [...new Set(slots.map(slot => appointmentWallTime(slot.start).slice(0, 10)))];
  const open = day && days.includes(day) ? day : days[0];
  return (
    <figure className={styles.window}>
      <div className={styles.page} style={look} inert>
        <section className={booking.booking}>
          <div className={booking.heading}>
            <CalendarDays size={26} aria-hidden="true" />
            <div>
              <h3>{say("Such dir einen Termin aus.", "Choose a time.")}</h3>
              <p>{say("Die Uhrzeiten sind in der Zeitzone Berlin angegeben.", "Times are shown in Berlin time.")}</p>
            </div>
          </div>
          {open ? (
            <>
              <div className={booking.choices}>
                {days.map(entry => (
                  <button key={entry} type="button" aria-pressed={entry === open}>
                    {dayText(entry, spoken, { weekday: "short", day: "numeric", month: "short" })}
                  </button>
                ))}
              </div>
              <div className={booking.choices}>
                {slots
                  .map(slot => ({ ...slot, wall: appointmentWallTime(slot.start) }))
                  .filter(slot => slot.wall.startsWith(open))
                  .map(slot => (
                    <button key={slot.id} type="button">
                      <Clock3 size={15} aria-hidden="true" />
                      {slot.wall.slice(11)} · {slot.minutes} min
                    </button>
                  ))}
              </div>
            </>
          ) : (
            <p>
              {say(
                "Gerade sind keine Termine freigegeben. Schreib mir gern über das Kontaktformular.",
                "There are no times available right now. Feel free to use the contact form.",
              )}
            </p>
          )}
        </section>
      </div>
      <figcaption>{caption}</figcaption>
    </figure>
  );
}
