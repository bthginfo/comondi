"use client";

import { useState } from "react";
import type { AppointmentSlot } from "@/lib/consultations/format";
import { useAdminLanguage } from "../admin-language";
import { Button } from "../admin-ui";
import { countWord, spokenTime } from "../area/words";
import { bookingEntry, type Booking } from "./appointments";
import { clockOf } from "./clock";
import { EntryRow, rowStyles } from "./entry-row";
import { HeldMark } from "./held-mark";
import type { Held } from "./use-held";
import styles from "./appointment-news.module.css";

const FIRST = 3;

/** What happened since somebody last looked: booked, moved or called off. Every line waits for one of two answers. */
export function AppointmentNews({
  bookings,
  slots,
  today,
  now,
  smtp,
  held,
  problem,
  onOpen,
  onSeen,
  onCancel,
  onUndo,
}: {
  /** Unread ones, the next appointment first. */
  bookings: readonly Booking[];
  slots: readonly AppointmentSlot[];
  today: string;
  now: number;
  smtp: boolean;
  held: ReadonlyMap<string, Held<"cancel">>;
  problem?: { id?: string; text: string };
  onOpen: (booking: Booking) => void;
  onSeen: (bookings: readonly Booking[]) => void;
  onCancel: (booking: Booking) => void;
  onUndo: (id: string) => void;
}) {
  const { language, t } = useAdminLanguage();
  const [all, setAll] = useState(false);
  const shown = all || bookings.length <= FIRST + 1 ? bookings : bookings.slice(0, FIRST);
  const rest = bookings.length - shown.length;
  const free = new Set(slots.map(slot => slot.id));
  const happened = (booking: Booking) => {
    // An e-mail that was tried again changes the entry too, so a new booking tells when it was made.
    const untouched = booking.status === "confirmed" && booking.version === 1;
    const at = spokenTime(untouched ? booking.createdAt : booking.updatedAt, language, new Date(now));
    if (booking.status === "cancelled")
      return free.has(booking.slot.id)
        ? t("Hat {p1} abgesagt. Die Zeit ist wieder frei.", { p1: at })
        : t("Hat {p1} abgesagt.", { p1: at });
    return booking.version > 1 ? t("Hat {p1} auf diese Zeit verlegt.", { p1: at }) : t("Hat {p1} gebucht.", { p1: at });
  };
  return (
    <section className={styles.news} aria-labelledby="appointment-news">
      <header>
        <h2 id="appointment-news">{t("Das ist neu")}</h2>
        {bookings.length > 1 && (
          <Button variant="quiet" onClick={() => onSeen(bookings)}>
            {t("Alles gesehen")}
          </Button>
        )}
      </header>
      <ul className={rowStyles.rows}>
        {shown.map(booking => {
          const { day, from, to } = bookingEntry(booking);
          const waiting = held.get(booking.id);
          return (
            <EntryRow
              key={booking.id}
              data-booking={booking.id}
              data-kind={booking.status === "cancelled" ? "off" : undefined}
              tabIndex={-1}
              day={day}
              today={today}
              time={clockOf(from)}
              until={t("bis {p1}", { p1: clockOf(to) })}
              title={
                <button type="button" className={styles.name} onClick={() => onOpen(booking)}>
                  {booking.name}
                </button>
              }
              actions={
                waiting ? (
                  <HeldMark
                    text={t("Termin wird abgesagt")}
                    hint={smtp ? t("Gleich geht eine E-Mail raus.") : t("Bitte selbst Bescheid sagen.")}
                    sending={waiting.state === "sending"}
                    onUndo={() => onUndo(booking.id)}
                  />
                ) : (
                  <>
                    {booking.status === "confirmed" && Date.parse(booking.slot.start) > now && (
                      <Button
                        data-cancel-booking=""
                        aria-label={t("Termin mit {p1} absagen", { p1: booking.name })}
                        onClick={() => onCancel(booking)}
                      >
                        {t("Absagen")}
                      </Button>
                    )}
                    <Button
                      variant="primary"
                      aria-label={t("Gesehen: {p1}", { p1: booking.name })}
                      onClick={() => onSeen([booking])}
                    >
                      {t("Gesehen")}
                    </Button>
                  </>
                )
              }
            >
              {problem?.id === booking.id ? (
                <span className={styles.problem} role="alert">
                  {problem.text}
                </span>
              ) : (
                <span>{happened(booking)}</span>
              )}
            </EntryRow>
          );
        })}
      </ul>
      {rest > 0 && (
        <Button variant="quiet" onClick={() => setAll(true)}>
          {t("{p1} weitere zeigen", { p1: countWord(rest, language) })}
        </Button>
      )}
    </section>
  );
}
