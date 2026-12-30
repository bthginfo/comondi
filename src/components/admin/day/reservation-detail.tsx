"use client";

import { Mail } from "lucide-react";
import type { Booking, ReservationSettings } from "@/lib/reservations/model";
import { useAdminLanguage } from "../admin-language";
import { Button } from "../admin-ui";
import { spokenTime } from "../area/words";
import { clockOf, dayTitle, minutesOf } from "./clock";
import { HeldMark } from "./held-mark";
import { answerHref, canSend, untold } from "./reservation-mail";
import { peopleText, type BookingAction } from "./reservations";
import { TableGlyph } from "./table-glyph";
import type { Held } from "./use-held";
import styles from "./reservation-detail.module.css";

/** One reservation: when, how many, at which table, and what can still be done about it. */
export function ReservationDetail({
  booking,
  settings,
  today,
  now,
  past,
  smtp,
  brand,
  held,
  problem,
  hold,
  onDecide,
  onUndo,
}: {
  booking: Booking;
  settings: ReservationSettings;
  today: string;
  now: number;
  past: boolean;
  smtp: boolean;
  brand: string;
  held?: Held<BookingAction>;
  problem?: string;
  hold: string;
  onDecide: (action: BookingAction) => void;
  onUndo: () => void;
}) {
  const { language, t } = useAdminLanguage();
  const at = (moment: string) => spokenTime(moment, language, new Date(now));
  const decided = booking.decidedAt ? at(booking.decidedAt) : "";
  const state =
    booking.status === "pending"
      ? past
        ? t("Diese Anfrage blieb ohne Antwort.")
        : t("Wartet auf Ihre Antwort. {p1}", { p1: hold })
      : booking.status === "confirmed"
        ? t("Zugesagt {p1}.", { p1: decided })
        : booking.status === "declined"
          ? t("Abgelehnt {p1}.", { p1: decided })
          : t("Storniert {p1}.", { p1: decided });
  const mail =
    booking.status === "pending"
      ? ""
      : booking.delivery?.status === "sent"
        ? t("Der Gast hat eine E-Mail bekommen.")
        : booking.delivery?.status === "sending"
          ? t("Die E-Mail ist unterwegs.")
          : booking.delivery?.status === "failed"
            ? t("Die E-Mail kam nicht an.")
            : t("Es ging keine E-Mail raus.");
  return (
    <div className={styles.detail}>
      <div className={styles.table}>
        <TableGlyph
          seats={settings.tables.find(table => table.id === booking.tableId)?.capacity ?? booking.party}
          party={booking.party}
          waiting={booking.status === "pending"}
        />
        <p>
          <strong>
            {t("{p1}, {p2} bis {p3}", {
              p1: dayTitle(booking.date, today, language),
              p2: booking.time,
              p3: clockOf((minutesOf(booking.time) + booking.duration) % 1440),
            })}
          </strong>
          {t("{p1}, {p2}", { p1: peopleText(booking.party, t), p2: booking.tableName })}
        </p>
      </div>
      {booking.note && <blockquote>{booking.note}</blockquote>}
      <p>
        <a className={styles.mail} href={answerHref(booking, brand)}>
          <Mail size={17} strokeWidth={1.8} aria-hidden="true" />
          {booking.email}
        </a>
      </p>
      <p className={styles.state}>
        {state} {mail}
      </p>
      {problem && (
        <p className={styles.problem} role="alert">
          {problem}
        </p>
      )}
      {held ? (
        <HeldMark
          text={
            held.decision === "confirm"
              ? t("Wird zugesagt")
              : held.decision === "cancel"
                ? t("Wird storniert")
                : held.decision === "decline"
                  ? t("Wird abgelehnt")
                  : t("E-Mail wird gesendet")
          }
          hint={
            smtp ? t("Gleich geht eine E-Mail an {p1}.", { p1: booking.name }) : t("Danach schreiben Sie dem Gast.")
          }
          sending={held.state === "sending"}
          onUndo={onUndo}
        />
      ) : (
        <div className={styles.actions}>
          {booking.status === "pending" && !past && (
            <>
              <Button onClick={() => onDecide("decline")}>{t("Ablehnen")}</Button>
              <Button variant="primary" onClick={() => onDecide("confirm")}>
                {t("Zusagen")}
              </Button>
            </>
          )}
          {untold(booking) && !past && (
            <a className="cms-button cms-button--default" href={answerHref(booking, brand)}>
              {t("Nachricht schreiben")}
            </a>
          )}
          {canSend(booking, smtp, now) && !past && (
            <Button onClick={() => onDecide("retry-email")}>{t("E-Mail senden")}</Button>
          )}
          {booking.status === "confirmed" && !past && (
            <Button variant="danger" data-confirms="" onClick={() => onDecide("cancel")}>
              {t("Stornieren")}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
