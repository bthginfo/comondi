import { CLUB_TIME_ZONE, clockInput, clockInstant, dayIndex, dayNoon } from "./clock";
import type { ClubTraining } from "./model";

/** A training like the ones before, ready to be entered with one tap. */
export type TrainingIdea = Pick<ClubTraining, "title" | "startsAt" | "endsAt" | "location">;

const WEEK = 7;
const RECENT = 42;
/** "2026-12-24" of a day counted by dayIndex. */
export const dayValue = (index: number) => new Date(dayNoon(index)).toISOString().slice(0, 10);

/**
 * Teams train on the same evenings week after week. From the last six weeks and what is planned already, this finds the
 * next evening of each rhythm that still has no training, the nearest first.
 */
export function trainingIdeas(
  trainings: readonly ClubTraining[],
  teamId: string,
  now: number,
  timeZone = CLUB_TIME_ZONE,
  most = 3,
): TrainingIdea[] {
  const today = dayIndex(now, timeZone);
  const own = trainings
    .filter(training => training.teamId === teamId && dayIndex(training.startsAt, timeZone) >= today - RECENT)
    .sort((a, b) => Date.parse(b.startsAt) - Date.parse(a.startsAt));
  const taken = new Set(own.map(training => dayIndex(training.startsAt, timeZone)));
  const rhythms = new Map<string, ClubTraining>();
  for (const training of own) {
    const weekday = dayIndex(training.startsAt, timeZone) % WEEK;
    const key = weekday + clockInput(training.startsAt, timeZone).slice(10);
    // The latest one knows the current title and place.
    if (!rhythms.has(key)) rhythms.set(key, training);
  }
  const ideas: TrainingIdea[] = [];
  for (const training of rhythms.values()) {
    const length = Date.parse(training.endsAt) - Date.parse(training.startsAt);
    // Camps and weekends are no rhythm.
    if (!(length > 0) || length > 12 * 3_600_000) continue;
    let day = dayIndex(training.startsAt, timeZone);
    while (day < today || taken.has(day) || Date.parse(startOn(day, training, timeZone)) <= now) day += WEEK;
    const startsAt = startOn(day, training, timeZone);
    if (!startsAt) continue;
    ideas.push({
      title: training.title,
      location: training.location,
      startsAt,
      endsAt: new Date(Date.parse(startsAt) + length).toISOString(),
    });
  }
  return ideas.sort((a, b) => a.startsAt.localeCompare(b.startsAt)).slice(0, most);
}

const startOn = (day: number, training: ClubTraining, timeZone: string) =>
  clockInstant(dayValue(day) + clockInput(training.startsAt, timeZone).slice(10), timeZone);

/** The usual times of a team, for a day somebody has already chosen. */
export function usualTimes(trainings: readonly ClubTraining[], teamId: string, timeZone = CLUB_TIME_ZONE) {
  const [last] = trainings
    .filter(training => training.teamId === teamId)
    .sort((a, b) => b.startsAt.localeCompare(a.startsAt));
  if (!last) return undefined;
  return {
    from: clockInput(last.startsAt, timeZone).slice(11),
    to: clockInput(last.endsAt, timeZone).slice(11),
    location: last.location,
    title: last.title,
  };
}
