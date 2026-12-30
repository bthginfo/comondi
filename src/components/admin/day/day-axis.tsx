"use client";

import { useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import { Plus, X } from "lucide-react";
import { useAdminLanguage } from "../admin-language";
import { useMedia } from "../area/area";
import { dayPieces, minuteAt, piecesHeight, placeOf, roomFor, type DayEntry } from "./appointments";
import { clockOf } from "./clock";
import styles from "./day-axis.module.css";

/** A tiny picture of the day for the week above it: where it is taken and where it is still free. */
export function DayTrack({ entries, from, to }: { entries: readonly DayEntry[]; from: number; to: number }) {
  if (!entries.length) return null;
  const share = (minutes: number) => (minutes / Math.max(1, to - from)) * 100 + "%";
  return (
    <span className={styles.track}>
      {entries.map(entry => (
        <i
          key={entry.id}
          data-booked={entry.booking ? "" : undefined}
          style={{ left: share(entry.from - from), width: share(entry.to - entry.from) }}
        />
      ))}
    </span>
  );
}

/**
 * One day in true lengths. A long stretch in which nothing happens is folded, so a day with two appointments does not
 * become a long empty sheet. With the mouse a click into a gap opens a time there; the form below the axis does the
 * same for everybody.
 */
export function DayAxis({
  entries,
  minute,
  selected,
  leaving,
  usual,
  busy,
  onSelect,
  onRemove,
  onAdd,
}: {
  entries: readonly DayEntry[];
  /** The present as a minute of this day: below zero for a day to come, beyond midnight for a past one. */
  minute: number;
  selected?: string | null;
  /** Bookings whose cancellation is on its way. */
  leaving: (id: string) => boolean;
  /** The usual length of an appointment, for a click into a gap. */
  usual: number;
  busy?: boolean;
  onSelect: (entry: DayEntry) => void;
  onRemove: (entry: DayEntry) => void;
  onAdd: (from: number, minutes: number) => void;
}) {
  const { t } = useAdminLanguage();
  const coarse = useMedia("(pointer: coarse)");
  const axis = useRef<HTMLOListElement>(null);
  const [room, setRoom] = useState<number>();
  const pieces = useMemo(() => {
    const shortest = Math.min(90, ...entries.map(entry => entry.to - entry.from));
    return dayPieces(entries, Math.max((coarse ? 50 : 42) / shortest, 1.1));
  }, [entries, coarse]);
  const box = (from: number, to: number): CSSProperties => {
    const top =
      placeOf(
        from,
        pieces.filter(piece => piece.kind === "stretch"),
      ) ?? 0;
    const end =
      placeOf(
        to,
        pieces.filter(piece => piece.kind === "stretch"),
      ) ?? top;
    return { top, height: end - top };
  };
  // In a fold the present is part of its sentence, everywhere else it is a mark at the edge.
  const folded = pieces.find(piece => piece.kind === "fold" && minute > piece.from && minute < piece.to);
  const present = folded ? undefined : placeOf(minute, pieces);
  const point = (event: ReactPointerEvent) => {
    if (event.pointerType !== "mouse" || busy || event.target !== event.currentTarget) return setRoom(undefined);
    const at = minuteAt(event.clientY - event.currentTarget.getBoundingClientRect().top, pieces);
    setRoom(at === undefined ? undefined : roomFor(at, usual, entries, Math.max(0, minute + 1)));
  };
  return (
    <ol
      ref={axis}
      className={styles.axis}
      data-help="appointments-slots"
      style={{ height: piecesHeight(pieces) }}
      onPointerMove={point}
      onPointerLeave={() => setRoom(undefined)}
      onClick={event => {
        if (event.target !== event.currentTarget || room === undefined) return;
        onAdd(room, usual);
        setRoom(undefined);
      }}
      data-room={room === undefined ? undefined : ""}
    >
      {entries.map(entry => {
        const { booking } = entry;
        const time = t("{p1} bis {p2}", { p1: clockOf(entry.from), p2: clockOf(entry.to) });
        const running = entry.from <= minute && entry.to > minute;
        const gone = entry.to <= minute;
        return (
          <li key={entry.id} style={box(entry.from, entry.to)} data-gone={gone || undefined}>
            <span className={styles.hour} aria-hidden="true">
              {clockOf(entry.from)}
            </span>
            {booking ? (
              <button
                type="button"
                className={styles.booked}
                data-booking={booking.id}
                data-leaving={leaving(booking.id) || undefined}
                aria-pressed={selected === booking.id}
                onClick={() => onSelect(entry)}
              >
                {running && (
                  <i
                    className={styles.progress}
                    aria-hidden="true"
                    style={{ height: ((minute - entry.from) / (entry.to - entry.from)) * 100 + "%" }}
                  />
                )}
                <strong>{booking.name}</strong>
                {leaving(booking.id) ? (
                  <small>{t("wird abgesagt")}</small>
                ) : (
                  booking.unread && <small className={styles.fresh}>{t("neu")}</small>
                )}
                <span>{time}</span>
              </button>
            ) : (
              <div className={styles.free}>
                <strong>{t("Frei")}</strong>
                <span>{time}</span>
                <button
                  type="button"
                  aria-label={t("Freie Zeit um {p1} zurücknehmen", { p1: clockOf(entry.from) })}
                  disabled={busy}
                  data-remove={entry.id}
                  onClick={() => onRemove(entry)}
                >
                  <b>{t("Zurücknehmen")}</b>
                  <X size={17} strokeWidth={1.9} aria-hidden="true" />
                </button>
              </div>
            )}
          </li>
        );
      })}
      {pieces
        .filter(piece => piece.kind === "fold")
        .map(piece => (
          <li key={"fold" + piece.from} className={styles.fold} style={{ top: piece.top, height: piece.height }}>
            {piece === folded && <b>{t("Jetzt ist es {p1}.", { p1: clockOf(minute) })}</b>}
            {t("Bis {p1} ist nichts eingetragen.", { p1: clockOf(piece.to) })}
          </li>
        ))}
      {room !== undefined && (
        <li className={styles.room} style={box(room, room + usual)} aria-hidden="true">
          <span className={styles.hour}>{clockOf(room)}</span>
          <span>
            <Plus size={16} strokeWidth={1.9} />
            {t("Hier freigeben")}
          </span>
        </li>
      )}
      {present !== undefined && (
        <li className={styles.now} style={{ top: present }}>
          <b aria-label={t("Jetzt ist es {p1}.", { p1: clockOf(minute) })}>{clockOf(minute)}</b>
        </li>
      )}
    </ol>
  );
}
