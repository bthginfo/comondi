import type { AdminLanguage, AdminTranslator } from "@/lib/admin-i18n/locale";
import { isPendingExpired, RESERVATION_DAYS, type Booking, type ReservationSettings } from "@/lib/reservations/model";
import { countWord } from "../area/words";
import { clockOf, minutesOf, spokenDay, weekdayOf } from "./clock";

/** What the evening of a restaurant is made of, without anything that draws. */

export type BookingAction = "confirm" | "decline" | "cancel" | "retry-email";

const byTime = (a: Booking, b: Booking) =>
  (a.date + a.time).localeCompare(b.date + b.time) || a.name.localeCompare(b.name);

/** Whether a reservation holds its table: agreed to, or still waiting within its time. */
export const holdsTable = (booking: Booking, now: Date) =>
  booking.status === "confirmed" || (booking.status === "pending" && !isPendingExpired(booking, now));

export const windowsOf = (settings: ReservationSettings, date: string) =>
  settings.windows
    .filter(entry => entry.day === RESERVATION_DAYS[weekdayOf(date)])
    .sort((a, b) => a.start.localeCompare(b.start));

export const closureOn = (settings: ReservationSettings, date: string) =>
  settings.closures.find(closure => date >= closure.from && date <= closure.to);

export type ServiceRow = {
  minute: number;
  /** Who comes at this time. */
  arrivals: Booking[];
  /** Tables that are taken at this time, also by guests who came earlier. */
  taken: number;
  tables: number;
};

/**
 * One row for every time a table can be booked, and one for everybody whose time is no longer among them because the
 * opening hours have changed since.
 */
export function serviceRows(
  settings: ReservationSettings,
  bookings: readonly Booking[],
  date: string,
  now: Date,
): ServiceRow[] {
  const day = bookings.filter(booking => booking.date === date && holdsTable(booking, now)).sort(byTime);
  const step = Math.max(5, settings.interval);
  const starts = new Set<number>();
  if (!closureOn(settings, date))
    for (const window of windowsOf(settings, date))
      for (let at = minutesOf(window.start); at < minutesOf(window.end); at += step) starts.add(at);
  const rowOf = (time: number) => [...starts].find(start => time >= start && time < start + step);
  for (const booking of day) if (rowOf(minutesOf(booking.time)) === undefined) starts.add(minutesOf(booking.time));
  const tables = settings.tables.filter(table => table.active).length;
  return [...starts]
    .sort((a, b) => a - b)
    .map(minute => ({
      minute,
      arrivals: day.filter(booking => rowOf(minutesOf(booking.time)) === minute),
      taken: new Set(
        day
          .filter(booking => {
            const from = minutesOf(booking.time);
            return from < minute + step && from + booking.duration > minute;
          })
          .map(booking => booking.tableId),
      ).size,
      tables,
    }));
}

export const guestsOf = (bookings: readonly Booking[]) => bookings.reduce((sum, booking) => sum + booking.party, 0);

export const peopleText = (party: number, t: AdminTranslator) =>
  party === 1 ? t("1 Person") : t("{p1} Personen", { p1: party });

/** Requests that wait for an answer, the nearest evening first. */
export const waiting = (bookings: readonly Booking[]) =>
  bookings.filter(booking => booking.status === "pending").sort(byTime);

export function reservationHeadline(
  settings: ReservationSettings,
  bookings: readonly Booking[],
  { date: today, time }: { date: string; time: number },
  language: AdminLanguage,
  t: AdminTranslator,
): { title: string; state: string } {
  const agreed = bookings.filter(booking => booking.status === "confirmed").sort(byTime);
  const list = agreed.filter(booking => booking.date === today);
  const open = waiting(bookings).length;
  const asks = !open
    ? ""
    : open === 1
      ? t("Eine Anfrage wartet auf Ihre Antwort.")
      : t("{p1} Anfragen warten auf Ihre Antwort.", { p1: countWord(open, language) });
  const next = list.find(booking => minutesOf(booking.time) >= time);
  const following = agreed.find(booking => booking.date > today);
  const people = (booking: Booking) => peopleText(booking.party, t);
  const later = following
    ? t("Als Nächstes kommt {p1} um {p2} {p3}, {p4}.", {
        p1: spokenDay(following.date, today, language),
        p2: following.time,
        p3: following.name,
        p4: people(following),
      })
    : t("In den nächsten Tagen ist noch nichts zugesagt.");
  const closed = closureOn(settings, today);
  if (list.length) {
    const guests = guestsOf(list);
    const title =
      list.length === 1
        ? t("Heute eine Reservierung, {p1}.", { p1: people(list[0]) })
        : t("Heute {p1} Reservierungen, {p2} Gäste.", { p1: list.length, p2: guests });
    const first = list[0];
    const state = !next
      ? later
      : next === first
        ? t("Um {p1} kommt {p2}, {p3}.", { p1: next.time, p2: next.name, p3: people(next) })
        : t("Als Nächstes kommt um {p1} {p2}, {p3}.", { p1: next.time, p2: next.name, p3: people(next) });
    return { title, state: [asks, state].filter(Boolean).join(" ") };
  }
  return {
    title: closed
      ? closed.name
        ? t("Heute ist zu: {p1}.", { p1: closed.name })
        : t("Heute ist geschlossen.")
      : !windowsOf(settings, today).length
        ? t("Heute ist Ruhetag.")
        : t("Heute ist kein Tisch reserviert."),
    state: [asks, later].filter(Boolean).join(" "),
  };
}

/** Until when a waiting request keeps its table, as a time today or with its day. */
export function holdText(
  booking: Booking,
  now: Date,
  clock: (instant: string) => { date: string; time: number },
  language: AdminLanguage,
  t: AdminTranslator,
) {
  if (isPendingExpired(booking, now)) return t("{p1} ist nicht mehr freigehalten.", { p1: booking.tableName });
  const { date, time } = clock(booking.holdUntil);
  // The request outlives the evening: "until 22:51" would say nothing about a table at 19:00.
  if (`${date} ${clockOf(time)}` >= `${booking.date} ${booking.time}`)
    return t("{p1} ist dafür freigehalten.", { p1: booking.tableName });
  const today = clock(now.toISOString()).date;
  return t("{p1} ist bis {p2} um {p3} freigehalten.", {
    p1: booking.tableName,
    p2: spokenDay(date, today, language).replace(/^(am|on) /, ""),
    p3: clockOf(time),
  });
}
