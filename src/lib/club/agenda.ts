import { CLUB_TIME_ZONE, dayIndex, mondayOf } from "./clock";
import type { ClubMatch, ClubTraining, ClubWorkspace } from "./model";

/** Trainings and matches of a workspace in one row, and the same row by weeks and days. */

export type ClubEvent =
  | { kind: "training"; id: string; startsAt: string; teamId: string; value: ClubTraining }
  | { kind: "match"; id: string; startsAt: string; teamId: string; value: ClubMatch };

const HOUR = 3_600_000;
/** A match without an entered result counts as running for this long after kick-off. */
export const MATCH_LENGTH = 2 * HOUR;

export const eventEnd = (event: ClubEvent) =>
  event.kind === "training"
    ? Math.max(Date.parse(event.value.endsAt) || 0, Date.parse(event.startsAt))
    : Date.parse(event.startsAt) + MATCH_LENGTH;

export function clubEvents({ trainings, matches }: Pick<ClubWorkspace, "trainings" | "matches">): ClubEvent[] {
  return [
    ...trainings.map(value => ({
      kind: "training" as const,
      id: value.id,
      startsAt: value.startsAt,
      teamId: value.teamId,
      value,
    })),
    ...matches.map(value => ({
      kind: "match" as const,
      id: value.id,
      startsAt: value.startsAt,
      teamId: value.teamId,
      value,
    })),
  ].sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt) || a.id.localeCompare(b.id));
}

/** What still lies ahead or is under way. Cancelled matches stay in the list, so nobody drives to an empty pitch. */
export const upcomingEvents = (events: readonly ClubEvent[], now: number) =>
  events.filter(event => eventEnd(event) > now && (event.kind === "training" || event.value.status !== "final"));

/** Trainings of the own teams that have not started and still wait for an answer, the next one first. */
export const openQuestions = (events: readonly ClubEvent[], teamIds: readonly string[], now: number) =>
  events.flatMap(event =>
    event.kind === "training" &&
    !event.value.response &&
    teamIds.includes(event.teamId) &&
    Date.parse(event.startsAt) > now
      ? [event.value]
      : [],
  );

export type AgendaDay = { index: number; events: ClubEvent[] };
export type AgendaWeek = {
  monday: number;
  /** 0 is the current week, 1 the next one, -1 the last one. */
  offset: number;
  days: AgendaDay[];
};

/** Weeks begin on Monday; days without events are left out. */
export function agendaWeeks(events: readonly ClubEvent[], now: number, timeZone = CLUB_TIME_ZONE): AgendaWeek[] {
  const current = mondayOf(dayIndex(now, timeZone));
  const weeks: AgendaWeek[] = [];
  for (const event of events) {
    const index = dayIndex(event.startsAt, timeZone);
    if (Number.isNaN(index)) continue;
    const monday = mondayOf(index);
    let week = weeks.at(-1);
    if (week?.monday !== monday) weeks.push((week = { monday, offset: Math.round((monday - current) / 7), days: [] }));
    const day = week.days.at(-1);
    if (day?.index === index) day.events.push(event);
    else week.days.push({ index, events: [event] });
  }
  return weeks;
}
