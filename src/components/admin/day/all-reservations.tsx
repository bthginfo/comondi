"use client";

import { useMemo, useState } from "react";
import type { Booking, ReservationSettings, ReservationStatus } from "@/lib/reservations/model";
import { useAdminLanguage } from "../admin-language";
import { AreaTools, Segments } from "../area/area";
import { EntryRow, rowStyles } from "./entry-row";
import { peopleText, type BookingAction } from "./reservations";
import { TableGlyph } from "./table-glyph";
import type { Held } from "./use-held";
import styles from "./all-bookings.module.css";

type Choice = "all" | "pending" | "confirmed" | "off";
const inChoice = (status: ReservationStatus, choice: Choice) =>
  choice === "all" || (choice === "off" ? status === "declined" || status === "cancelled" : status === choice);
const PAGE = 40;

/** Every reservation from today on, to look a name up. */
export function AllReservations({
  bookings,
  settings,
  today,
  selected,
  held,
  onSelect,
}: {
  bookings: readonly Booking[];
  settings: ReservationSettings;
  today: string;
  selected?: string | null;
  held: ReadonlyMap<string, Held<BookingAction>>;
  onSelect: (booking: Booking) => void;
}) {
  const { t } = useAdminLanguage();
  const [choice, setChoice] = useState<Choice>("all"),
    [query, setQuery] = useState(""),
    [open, setOpen] = useState(false),
    [shown, setShown] = useState(PAGE);
  const seats = new Map(settings.tables.map(table => [table.id, table.capacity]));
  const found = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    return bookings
      .filter(
        booking =>
          inChoice(booking.status, choice) &&
          words.every(word => `${booking.name} ${booking.email} ${booking.note}`.toLowerCase().includes(word)),
      )
      .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  }, [bookings, choice, query]);
  const words: Record<ReservationStatus, string> = {
    pending: t("wartet auf Antwort"),
    confirmed: t("zugesagt"),
    declined: t("abgelehnt"),
    cancelled: t("storniert"),
  };
  return (
    <div className={styles.all}>
      <AreaTools
        help="reservation-filters"
        search={{
          value: query,
          onChange: value => {
            setQuery(value);
            setShown(PAGE);
          },
          label: t("Reservierungen durchsuchen"),
          placeholder: t("Name, E-Mail oder Anmerkung"),
          open,
          onOpen: setOpen,
        }}
      >
        <Segments
          label={t("Welche Reservierungen")}
          value={choice}
          onChange={value => {
            setChoice(value);
            setShown(PAGE);
          }}
          options={[
            { value: "all", label: t("Alle") },
            { value: "pending", label: t("Offen"), count: bookings.filter(entry => entry.status === "pending").length },
            { value: "confirmed", label: t("Zugesagt") },
            { value: "off", label: t("Abgesagt") },
          ]}
        />
      </AreaTools>
      {!found.length && (
        <p className={styles.none}>
          {bookings.length ? t("Dazu gibt es keine Reservierung.") : t("Noch hat niemand reserviert.")}
        </p>
      )}
      <ul className={rowStyles.rows}>
        {found.slice(0, shown).map((booking, index) => {
          const off = booking.status === "declined" || booking.status === "cancelled";
          return (
            <EntryRow
              key={booking.id}
              data-reservation={booking.id}
              tabIndex={-1}
              day={booking.date}
              sameDay={found[index - 1]?.date === booking.date}
              today={today}
              time={booking.time}
              sign={
                <TableGlyph
                  seats={seats.get(booking.tableId) ?? booking.party}
                  party={booking.party}
                  waiting={booking.status !== "confirmed"}
                />
              }
              title={
                <button
                  type="button"
                  className={styles.open}
                  data-off={off || undefined}
                  aria-pressed={selected === booking.id}
                  onClick={() => onSelect(booking)}
                >
                  {booking.name}
                </button>
              }
            >
              <span>
                {t("{p1}, {p2}, {p3}", {
                  p1: peopleText(booking.party, t),
                  p2: booking.tableName,
                  p3: held.has(booking.id) ? t("wird gerade geändert") : words[booking.status],
                })}
              </span>
            </EntryRow>
          );
        })}
      </ul>
      {found.length > shown && (
        <button type="button" className="cms-button cms-button--default" onClick={() => setShown(shown + PAGE)}>
          {t("Mehr zeigen")}
        </button>
      )}
    </div>
  );
}
