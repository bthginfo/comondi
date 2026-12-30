"use client";

import { Mail, PenLine } from "lucide-react";
import { useAdminLanguage } from "../admin-language";
import { Button } from "../admin-ui";
import { spokenTime } from "../area/words";
import type { Booking } from "./appointments";
import { bookingEntry } from "./appointments";
import { capital, clockOf, dayText, spokenDay } from "./clock";
import { HeldMark } from "./held-mark";
import type { Held } from "./use-held";
import styles from "./booking-detail.module.css";

/** Everything about one appointment: who, when, how to reach them, and the way to call it off. */
export function BookingDetail({
  booking,
  bookings,
  now,
  smtp,
  held,
  problem,
  heading,
  onCancel,
  onUndo,
  onSeen,
}: {
  booking: Booking;
  bookings: readonly Booking[];
  now: number;
  smtp: boolean;
  held?: Held<"cancel">;
  problem?: string;
  /** The name as a heading; a panel with a title of its own leaves it out. */
  heading?: boolean;
  onCancel: () => void;
  onUndo: () => void;
  onSeen: () => void;
}) {
  const { language, t } = useAdminLanguage();
  const { day, from, to } = bookingEntry(booking);
  const start = Date.parse(booking.slot.start);
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Berlin" }).format(now);
  const others = bookings.filter(
    other => other.id !== booking.id && other.email.toLowerCase() === booking.email.toLowerCase(),
  );
  const before = others
    .filter(other => other.status === "confirmed" && Date.parse(other.slot.start) < Math.min(start, now))
    .sort((a, b) => b.slot.start.localeCompare(a.slot.start))[0];
  // The guest reads this subject, so it follows the language of the booking.
  const date = dayText(day, booking.language, { day: "numeric", month: "long" });
  const subject =
    booking.language === "en"
      ? `Our appointment on ${date} at ${clockOf(from)}`
      : `Unser Termin am ${date} um ${clockOf(from)}`;
  const deliveries = {
    sent: t("verschickt"),
    failed: t("nicht angekommen"),
    pending: t("noch unterwegs"),
    unconfigured: t("nicht verschickt"),
  };
  const both = {
    sent: t("An Gast und Sie verschickt"),
    failed: t("Beide nicht angekommen"),
    pending: t("Noch unterwegs"),
    unconfigured: t("Keine, der Versand ist nicht eingerichtet"),
  };
  return (
    <div className={styles.detail}>
      {heading && <h2 className="cms-title">{booking.name}</h2>}
      <p className={styles.when}>
        {t("{p1}, {p2} bis {p3}", {
          p1: capital(
            Math.abs(Date.parse(day) - Date.parse(today)) <= 86_400_000
              ? spokenDay(day, today, language)
              : dayText(day, language, { weekday: "long", day: "numeric", month: "long" }),
          ),
          p2: clockOf(from),
          p3: clockOf(to),
        })}
      </p>
      {booking.status === "cancelled" && <p className={styles.off}>{t("Dieser Termin ist abgesagt.")}</p>}
      <p className={styles.mail}>
        <a href={`mailto:${booking.email}?subject=${encodeURIComponent(subject)}`}>
          <Mail size={17} strokeWidth={1.8} aria-hidden="true" />
          {booking.email}
        </a>
      </p>
      {before && (
        <p>
          {t("War schon einmal da, zuletzt am {p1}.", {
            p1: dayText(bookingEntry(before).day, language, { day: "numeric", month: "long", year: "numeric" }),
          })}
        </p>
      )}
      <dl>
        <div>
          <dt>{booking.version > 1 ? t("Zuletzt geändert") : t("Gebucht")}</dt>
          <dd>
            {capital(spokenTime(booking.version > 1 ? booking.updatedAt : booking.createdAt, language, new Date(now)))}
          </dd>
        </div>
        {booking.delivery.guest === booking.delivery.host ? (
          <div>
            <dt>{t("E-Mails")}</dt>
            <dd>{both[booking.delivery.guest]}</dd>
          </div>
        ) : (
          <>
            <div>
              <dt>{t("E-Mail an {p1}", { p1: booking.name })}</dt>
              <dd>{deliveries[booking.delivery.guest]}</dd>
            </div>
            <div>
              <dt>{t("E-Mail an Sie")}</dt>
              <dd>{deliveries[booking.delivery.host]}</dd>
            </div>
          </>
        )}
      </dl>
      {problem && (
        <p className={styles.problem} role="alert">
          {problem}
        </p>
      )}
      {held ? (
        <HeldMark
          text={t("Termin wird abgesagt")}
          hint={
            smtp
              ? t("Gleich geht eine E-Mail an {p1}. Die Zeit bleibt geschlossen.", { p1: booking.name })
              : t("Bitte sagen Sie {p1} selbst Bescheid. Die Zeit bleibt geschlossen.", { p1: booking.name })
          }
          sending={held.state === "sending"}
          onUndo={onUndo}
        />
      ) : (
        <div className={styles.actions}>
          {booking.unread && (
            <Button variant="primary" onClick={onSeen}>
              {t("Gesehen")}
            </Button>
          )}
          <a
            className="cms-button cms-button--default"
            href={`mailto:${booking.email}?subject=${encodeURIComponent(subject)}`}
          >
            <PenLine size={16} strokeWidth={1.8} aria-hidden="true" />
            {t("Schreiben")}
          </a>
          {booking.status === "confirmed" && start > now && (
            <Button
              variant="danger"
              data-cancel-booking=""
              aria-label={t("Termin mit {p1} absagen", { p1: booking.name })}
              onClick={onCancel}
            >
              {t("Absagen")}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
