"use client";

import type { CSSProperties } from "react";
import type { Booking, ReservationSettings } from "@/lib/reservations/model";
import { useAdminLanguage } from "../admin-language";
import { clockOf } from "./clock";
import { peopleText, type ServiceRow } from "./reservations";
import { TableGlyph } from "./table-glyph";
import type { Held } from "./use-held";
import type { BookingAction } from "./reservations";
import styles from "./evening.module.css";

/** The evening as a handful of columns, for the week above it. */
export function EveningBars({ rows }: { rows: readonly ServiceRow[] }) {
  if (!rows.length) return null;
  return (
    <span className={styles.bars}>
      {rows.map(row => (
        <i
          key={row.minute}
          data-taken={row.taken ? "" : undefined}
          style={{ height: Math.max(10, (row.taken / Math.max(1, row.tables)) * 100) + "%" }}
        />
      ))}
    </span>
  );
}

/**
 * The evening at a glance. Every line is a time and fills with the tables that are taken then, so the lines together
 * draw how the house gets fuller and emptier. Guests stand in the line they arrive in.
 */
export function Evening({
  rows,
  settings,
  step,
  minute,
  selected,
  held,
  onSelect,
}: {
  rows: readonly ServiceRow[];
  settings: ReservationSettings;
  step: number;
  /** The present as a minute of this day: below zero for a day to come, beyond midnight for a past one. */
  minute: number;
  selected?: string | null;
  held: ReadonlyMap<string, Held<BookingAction>>;
  onSelect: (booking: Booking) => void;
}) {
  const { t } = useAdminLanguage();
  const seats = new Map(settings.tables.map(table => [table.id, table.capacity]));
  return (
    <ol className={styles.evening}>
      {rows.map((row, index) => {
        const free = Math.max(0, row.tables - row.taken);
        const present = minute >= row.minute && minute < row.minute + step;
        const before = rows[index - 1];
        return (
          <li
            key={row.minute}
            style={{ "--share": Math.min(1, row.taken / Math.max(1, row.tables)) } as CSSProperties}
            data-gone={row.minute + step <= minute || undefined}
            data-now={present || undefined}
            data-full={!free || undefined}
            // Lunch and dinner are two silhouettes.
            data-gap={(before && row.minute - before.minute > step * 1.5) || undefined}
          >
            <time>{clockOf(row.minute)}</time>
            <div className={styles.guests}>
              {row.arrivals.map(booking => {
                const decision = held.get(booking.id)?.decision;
                const open = booking.status === "pending" && decision !== "confirm";
                const off = decision === "cancel" || decision === "decline";
                return (
                  <button
                    key={booking.id}
                    type="button"
                    data-reservation={booking.id}
                    data-off={off || undefined}
                    aria-pressed={selected === booking.id}
                    onClick={() => onSelect(booking)}
                  >
                    <TableGlyph
                      seats={seats.get(booking.tableId) ?? booking.party}
                      party={booking.party}
                      waiting={open}
                    />
                    <span>
                      <strong>{booking.name}</strong>
                      <small>
                        {off
                          ? t("wird abgesagt")
                          : open
                            ? t("wartet auf Antwort")
                            : t("{p1}, {p2}", { p1: peopleText(booking.party, t), p2: booking.tableName })}
                      </small>
                    </span>
                  </button>
                );
              })}
            </div>
            <span className={styles.room}>
              {present && <b>{t("Jetzt")}</b>}
              {!row.tables
                ? ""
                : !free
                  ? t("Alles belegt")
                  : free === 1
                    ? t("1 Tisch frei")
                    : t("{p1} Tische frei", { p1: free })}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
