"use client";

import { useMemo, useState } from "react";
import { useAdminLanguage } from "../admin-language";
import { AreaTools } from "../area/area";
import { bookingEntry, type Booking } from "./appointments";
import { capital, clockOf, dayText } from "./clock";
import { EntryRow, rowStyles } from "./entry-row";
import styles from "./all-bookings.module.css";

const PAGE = 40;

/** Everybody who ever booked: those to come first, then the past month by month. */
export function AllBookings({
  bookings,
  today,
  now,
  selected,
  leaving,
  onSelect,
}: {
  bookings: readonly Booking[];
  today: string;
  now: number;
  selected?: string | null;
  leaving: (id: string) => boolean;
  onSelect: (booking: Booking) => void;
}) {
  const { language, t } = useAdminLanguage();
  const [open, setOpen] = useState(false),
    [query, setQuery] = useState(""),
    [shown, setShown] = useState(PAGE);
  const groups = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    const found = bookings.filter(({ name, email }) =>
      words.every(word => (name + " " + email).toLowerCase().includes(word)),
    );
    const coming = found
      .filter(({ slot }) => Date.parse(slot.start) + slot.minutes * 60_000 > now)
      .sort((a, b) => a.slot.start.localeCompare(b.slot.start));
    const past = found
      .filter(booking => !coming.includes(booking))
      .sort((a, b) => b.slot.start.localeCompare(a.slot.start));
    const months = new Map<string, Booking[]>();
    for (const booking of past) {
      const month = bookingEntry(booking).day.slice(0, 7);
      months.set(month, [...(months.get(month) ?? []), booking]);
    }
    return [{ key: "coming", list: coming }, ...[...months].map(([key, list]) => ({ key, list }))].filter(
      group => group.list.length,
    );
  }, [bookings, query, now]);
  let left = shown;
  const total = groups.reduce((sum, group) => sum + group.list.length, 0);
  return (
    <div className={styles.all}>
      <AreaTools
        search={{
          value: query,
          onChange: value => {
            setQuery(value);
            setShown(PAGE);
          },
          label: t("Nach Name oder E-Mail suchen"),
          placeholder: t("Name oder E-Mail"),
          open,
          onOpen: setOpen,
        }}
      >
        <h2>{query ? (total === 1 ? t("Ein Treffer") : t("{p1} Treffer", { p1: total })) : t("Alle Buchungen")}</h2>
      </AreaTools>
      {!bookings.length && <p className={styles.none}>{t("Noch hat niemand gebucht. Neue Buchungen stehen hier.")}</p>}
      {groups.map(({ key, list }) => {
        const part = list.slice(0, Math.max(0, left));
        left -= part.length;
        if (!part.length) return null;
        return (
          <section key={key}>
            <h3>
              {key === "coming"
                ? t("Kommende")
                : capital(dayText(key + "-15", language, { month: "long", year: "numeric" }))}
            </h3>
            <ul className={rowStyles.rows}>
              {part.map(booking => {
                const { day, from, to } = bookingEntry(booking);
                const off = booking.status === "cancelled" || leaving(booking.id);
                return (
                  <EntryRow
                    key={booking.id}
                    data-booking={booking.id}
                    tabIndex={-1}
                    day={day}
                    today={today}
                    time={clockOf(from)}
                    until={t("bis {p1}", { p1: clockOf(to) })}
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
                      {leaving(booking.id)
                        ? t("Wird gerade abgesagt")
                        : booking.status === "cancelled"
                          ? t("Abgesagt")
                          : booking.email}
                    </span>
                  </EntryRow>
                );
              })}
            </ul>
          </section>
        );
      })}
      {total > shown && (
        <button type="button" className="cms-button cms-button--default" onClick={() => setShown(shown + PAGE)}>
          {t("Ältere zeigen")}
        </button>
      )}
    </div>
  );
}
