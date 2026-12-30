import type { AdminLanguage, AdminTranslator } from "@/lib/admin-i18n/locale";
import { appointmentWallTime, type AppointmentSlot } from "@/lib/consultations/format";
import type { Appointment } from "@/lib/consultations/model";
import { countWord } from "../area/words";
import { addDays, clockOf, minutesOf, spokenDay, weekdayOf } from "./clock";

/** What the calendar of appointments is made of, without anything that draws. */

export type Booking = Omit<Appointment, "tokenHash">;
export type AppointmentSnapshot = { slots: AppointmentSlot[]; bookings: Booking[]; smtp: boolean };

/** One time in the calendar, taken or free. `from` and `to` are minutes since midnight in Berlin. */
export type DayEntry = {
  id: string;
  slot: AppointmentSlot;
  day: string;
  from: number;
  to: number;
  booking?: Booking;
};

const entryOf = (slot: AppointmentSlot, booking?: Booking): DayEntry => {
  const wall = appointmentWallTime(slot.start);
  const from = minutesOf(wall.slice(11));
  return { id: booking?.id ?? slot.id, slot, day: wall.slice(0, 10), from, to: from + slot.minutes, booking };
};

const byStart = (a: { slot: AppointmentSlot }, b: { slot: AppointmentSlot }) =>
  a.slot.start.localeCompare(b.slot.start);

/** Booked and free times in their order. Cancelled bookings hold no time any more and are left out. */
export function entriesOf({ slots, bookings }: Pick<AppointmentSnapshot, "slots" | "bookings">): DayEntry[] {
  const booked = bookings.filter(booking => booking.status === "confirmed");
  const taken = new Set(booked.map(booking => booking.slot.id));
  return [
    ...booked.map(booking => entryOf(booking.slot, booking)),
    ...slots.filter(slot => !taken.has(slot.id)).map(slot => entryOf(slot)),
  ].sort(byStart);
}

export const bookingEntry = (booking: Booking) => entryOf(booking.slot, booking);

/** What a day needs to be drawn: stretches in their true length, and folds where nothing happens for long. */
export type DayPiece = { kind: "stretch" | "fold"; from: number; to: number; top: number; height: number };

/** A break up to this height is drawn as long as it is, a longer one is folded. */
const TRUE_BREAK = 96;
export const FOLD_HEIGHT = 44;

export function dayPieces(entries: readonly Pick<DayEntry, "from" | "to">[], scale: number): DayPiece[] {
  const pieces: DayPiece[] = [];
  let top = 0;
  const add = (kind: DayPiece["kind"], from: number, to: number) => {
    const height = kind === "fold" ? FOLD_HEIGHT : Math.round((to - from) * scale);
    pieces.push({ kind, from, to, top, height });
    top += height;
  };
  let open: { from: number; to: number } | undefined;
  for (const { from, to } of [...entries].sort((a, b) => a.from - b.from)) {
    if (open && (from - open.to) * scale > TRUE_BREAK) {
      add("stretch", open.from, open.to);
      add("fold", open.to, from);
      open = undefined;
    }
    open = open ? { from: open.from, to: Math.max(open.to, to) } : { from, to };
  }
  if (open) add("stretch", open.from, open.to);
  return pieces;
}

export const piecesHeight = (pieces: readonly DayPiece[]) => {
  const last = pieces.at(-1);
  return last ? last.top + last.height : 0;
};

/** Where a minute lies on the axis; undefined before the first and after the last piece. */
export function placeOf(minute: number, pieces: readonly DayPiece[]) {
  const piece = pieces.find(({ from, to }) => minute >= from && minute <= to);
  return piece && piece.top + ((minute - piece.from) / Math.max(1, piece.to - piece.from)) * piece.height;
}

/** The way back: the minute at a height of the axis, only where it is drawn in its true length. */
export function minuteAt(y: number, pieces: readonly DayPiece[]) {
  const piece = pieces.find(({ top, height }) => y >= top && y <= top + height);
  if (!piece || piece.kind === "fold") return undefined;
  return piece.from + ((y - piece.top) / piece.height) * (piece.to - piece.from);
}

/** A free place for a new time near `minute`: as long as asked for, beside its neighbours and not in the past. */
export function roomFor(
  minute: number,
  minutes: number,
  entries: readonly Pick<DayEntry, "from" | "to">[],
  earliest: number,
): number | undefined {
  const step = 5;
  const wanted = Math.round((minute - minutes / 2) / step) * step;
  const before = Math.max(earliest, ...entries.filter(entry => entry.to <= minute).map(entry => entry.to));
  const after = Math.min(24 * 60, ...entries.filter(entry => entry.from >= minute).map(entry => entry.from));
  if (entries.some(entry => entry.from < minute && entry.to > minute)) return;
  const from = Math.ceil(before / step) * step;
  if (after - from < minutes) return;
  return Math.max(from, Math.min(wanted, after - minutes));
}

/* ---------- Opening several times at once ---------- */

export type Plan = {
  /** 0 is Monday. */
  weekdays: number[];
  spans: { from: string; to: string }[];
  minutes: number;
  /** Minutes between two appointments. */
  pause: number;
  start: string;
  weeks: number;
};
export type PlannedSlot = { time: string; minutes: number };
export const MAX_SLOTS = 180;

/** The times a plan stands for. Those that lie in the past or touch an existing one are counted, not opened. */
export function planSlots(plan: Plan, entries: readonly DayEntry[], now: string) {
  const planned: PlannedSlot[] = [];
  let existing = 0;
  const taken = new Map<string, { from: number; to: number }[]>();
  for (const { day, from, to } of entries) taken.set(day, [...(taken.get(day) ?? []), { from, to }]);
  for (let index = 0; index < plan.weeks * 7; index++) {
    const day = addDays(plan.start, index);
    if (!plan.weekdays.includes(weekdayOf(day))) continue;
    const busy = [...(taken.get(day) ?? [])];
    for (const span of [...plan.spans].sort((a, b) => a.from.localeCompare(b.from))) {
      if (!span.from || !span.to) continue;
      const end = minutesOf(span.to);
      for (let from = minutesOf(span.from); from + plan.minutes <= end; from += plan.minutes + plan.pause) {
        const time = `${day}T${clockOf(from)}`;
        if (time <= now) continue;
        const to = from + plan.minutes;
        if (busy.some(entry => entry.from < to && from < entry.to)) {
          existing++;
          continue;
        }
        busy.push({ from, to });
        planned.push({ time, minutes: plan.minutes });
      }
    }
  }
  const upcoming = entries.filter(entry => `${entry.day}T${clockOf(entry.from)}` > now).length;
  const room = Math.max(0, MAX_SLOTS - upcoming);
  return { slots: planned.slice(0, room), existing, beyond: Math.max(0, planned.length - room) };
}

/** The most common value, for a first suggestion that fits the house. */
export function usual<Value>(values: readonly Value[]): Value | undefined {
  const counts = new Map<Value, number>();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0];
}

/** The day whose times suit an empty day: the same weekday first, otherwise the closest one before or after. */
export function patternDay(day: string, entries: readonly DayEntry[]) {
  const days = [...new Set(entries.map(entry => entry.day))].filter(other => other !== day);
  const distance = (other: string) => Math.abs(Date.parse(other) - Date.parse(day));
  const same = days.filter(other => weekdayOf(other) === weekdayOf(day));
  return [...(same.length ? same : days)].sort((a, b) => distance(a) - distance(b))[0] as string | undefined;
}

/* ---------- What is going on, in one sentence ---------- */

export function appointmentHeadline(
  entries: readonly DayEntry[],
  now: string,
  language: AdminLanguage,
  t: AdminTranslator,
): { title: string; state: string } {
  const today = now.slice(0, 10),
    minute = minutesOf(now.slice(11));
  const booked = entries.filter(entry => entry.booking);
  const here = booked.find(entry => entry.day === today && entry.from <= minute && entry.to > minute);
  const later = booked.filter(entry => entry.day === today && entry.from > minute);
  const [next, ...rest] = later;
  const following = booked.find(entry => entry.day > today);
  const free = entries.filter(entry => !entry.booking && `${entry.day}T${clockOf(entry.from)}` > now).length;
  const nextDay = following
    ? t("Der nächste Termin ist {p1} um {p2}: {p3}.", {
        p1: spokenDay(following.day, today, language),
        p2: clockOf(following.from),
        p3: following.booking!.name,
      })
    : free
      ? t("Es ist nichts gebucht. {p1} Zeiten sind frei.", { p1: free })
      : t("Es ist nichts gebucht, und es sind keine Zeiten frei.");
  if (here)
    return {
      title: t("{p1} ist gerade da.", { p1: here.booking!.name }),
      state: next
        ? t("Bis {p1}. Danach kommt um {p2} {p3}.", {
            p1: clockOf(here.to),
            p2: clockOf(next.from),
            p3: next.booking!.name,
          })
        : t("Bis {p1}. Das ist der letzte Termin für heute.", { p1: clockOf(here.to) }),
    };
  if (next)
    return {
      title: t("Um {p1} kommt {p2}.", { p1: clockOf(next.from), p2: next.booking!.name }),
      state: !rest.length
        ? t("Das ist der letzte Termin für heute.")
        : rest.length === 1
          ? t("Danach kommt um {p1} noch {p2}.", { p1: clockOf(rest[0].from), p2: rest[0].booking!.name })
          : t("Danach sind es heute noch {p1} Termine, der letzte um {p2}.", {
              p1: countWord(rest.length, language).toLowerCase(),
              p2: clockOf(rest.at(-1)!.from),
            }),
    };
  if (booked.some(entry => entry.day === today))
    return { title: t("Für heute sind alle Termine vorbei."), state: nextDay };
  return { title: t("Heute ist nichts eingetragen."), state: nextDay };
}
