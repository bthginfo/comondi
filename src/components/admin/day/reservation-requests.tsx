"use client";

import type { Booking, ReservationSettings } from "@/lib/reservations/model";
import { useAdminLanguage } from "../admin-language";
import { Button } from "../admin-ui";
import { clockOf, minutesOf } from "./clock";
import { EntryRow, rowStyles } from "./entry-row";
import { HeldMark } from "./held-mark";
import { answerHref, canSend } from "./reservation-mail";
import { peopleText, type BookingAction } from "./reservations";
import { TableGlyph } from "./table-glyph";
import type { Held } from "./use-held";
import styles from "./reservation-requests.module.css";

/**
 * Requests that wait for an answer, and answers nobody has heard of yet. Two large buttons each; for six seconds the
 * decision can be taken back, then the message to the guest goes out.
 */
export function ReservationRequests({
  bookings,
  told,
  settings,
  today,
  now,
  smtp,
  brand,
  held,
  problem,
  hold,
  onOpen,
  onDecide,
  onUndo,
  onDone,
}: {
  bookings: readonly Booking[];
  /** Decided just now, but no message went out. */
  told: readonly Booking[];
  settings: ReservationSettings;
  today: string;
  now: number;
  smtp: boolean;
  brand: string;
  held: ReadonlyMap<string, Held<BookingAction>>;
  problem?: { id: string; text: string };
  hold: (booking: Booking) => string;
  onOpen: (booking: Booking) => void;
  onDecide: (booking: Booking, action: BookingAction) => void;
  onUndo: (id: string) => void;
  /** The guest has been told in another way. */
  onDone: (id: string) => void;
}) {
  const { t } = useAdminLanguage();
  const row = (booking: Booking, actions: React.ReactNode, line: React.ReactNode, waiting: boolean) => (
    <EntryRow
      key={booking.id}
      data-help="reservation-entry"
      data-reservation={booking.id}
      tabIndex={-1}
      day={booking.date}
      today={today}
      time={booking.time}
      until={t("bis {p1}", { p1: clockOf((minutesOf(booking.time) + booking.duration) % 1440) })}
      sign={
        <TableGlyph
          seats={settings.tables.find(table => table.id === booking.tableId)?.capacity ?? booking.party}
          party={booking.party}
          waiting={waiting}
        />
      }
      title={
        <button type="button" className={styles.name} onClick={() => onOpen(booking)}>
          {booking.name}
        </button>
      }
      actions={
        <span className={styles.decision} data-help="reservation-decision">
          {actions}
        </span>
      }
    >
      {line}
      {problem?.id === booking.id && (
        <span className={styles.problem} role="alert">
          {problem.text}
        </span>
      )}
    </EntryRow>
  );
  return (
    <section className={styles.requests} aria-labelledby="reservation-requests">
      <h2 id="reservation-requests">
        {bookings.length ? t("Diese Anfragen warten") : t("Diese Gäste wissen noch nichts")}
      </h2>
      <ul className={rowStyles.rows}>
        {bookings.map(booking => {
          const waiting = held.get(booking.id);
          return row(
            booking,
            waiting ? (
              <HeldMark
                text={waiting.decision === "confirm" ? t("Wird zugesagt") : t("Wird abgelehnt")}
                hint={smtp ? t("Gleich geht eine E-Mail raus.") : t("Danach schreiben Sie dem Gast.")}
                sending={waiting.state === "sending"}
                onUndo={() => onUndo(booking.id)}
              />
            ) : (
              <>
                <Button
                  aria-label={t("{p1} ablehnen", { p1: booking.name })}
                  onClick={() => onDecide(booking, "decline")}
                >
                  {t("Ablehnen")}
                </Button>
                <Button
                  variant="primary"
                  aria-label={t("{p1} zusagen", { p1: booking.name })}
                  onClick={() => onDecide(booking, "confirm")}
                >
                  {t("Zusagen")}
                </Button>
              </>
            ),
            <>
              <span>{t("{p1}. {p2}", { p1: peopleText(booking.party, t), p2: hold(booking) })}</span>
              {booking.note && <q className={styles.note}>{booking.note}</q>}
            </>,
            waiting?.decision !== "confirm",
          );
        })}
        {told.map(booking =>
          row(
            booking,
            <>
              <Button onClick={() => onDone(booking.id)}>{t("Erledigt")}</Button>
              {canSend(booking, smtp, now) ? (
                <Button variant="primary" onClick={() => onDecide(booking, "retry-email")}>
                  {t("E-Mail senden")}
                </Button>
              ) : (
                <a className="cms-button cms-button--primary" href={answerHref(booking, brand)}>
                  {t("Nachricht schreiben")}
                </a>
              )}
            </>,
            <span>
              {booking.status === "confirmed"
                ? t("Zugesagt, aber es ging keine E-Mail raus.")
                : t("Abgelehnt, aber es ging keine E-Mail raus.")}
            </span>,
            false,
          ),
        )}
      </ul>
    </section>
  );
}
