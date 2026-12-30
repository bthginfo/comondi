import { eventEnd, MATCH_LENGTH, type ClubEvent } from "./agenda";
import { CLUB_TIME_ZONE, clockTime, clubFormat, daysUntil, spokenDay, upperFirst, type ClubLanguage } from "./clock";
import type { ClubMatch, ClubTraining } from "./model";
import type { PosterRow } from "./poster";

/**
 * What the member area shows first. The day decides: a match is a match all day long, after it the result counts, a
 * training asks its question, and on a quiet day it says until when nothing is on.
 */
export type ClubMoment =
  | { kind: "match"; match: ClubMatch; running: boolean }
  | { kind: "result"; match: ClubMatch }
  | { kind: "training"; training: ClubTraining; running: boolean; asks: boolean }
  | { kind: "quiet"; next?: ClubEvent };

const HOUR = 3_600_000;
/** A result stays news until the evening of the next day. */
const RESULT_FRESH = 36 * HOUR;
/** Trainings further away wait on the agenda and do not ask on the first screen yet. */
const QUESTION_DAYS = 7;

export function clubMoment(
  events: readonly ClubEvent[],
  {
    teamIds,
    now,
    timeZone = CLUB_TIME_ZONE,
    focus,
  }: {
    teamIds: readonly string[];
    now: number;
    timeZone?: string;
    /** The training that was answered on this screen: it stays, so the answer can be seen and changed. */
    focus?: string;
  },
): ClubMoment {
  const own = events.filter(event => teamIds.includes(event.teamId));
  // People without a team of their own (club office, board) see the day of the whole club, without questions.
  const seen = own.length ? own : [...events];
  const training = (event: ClubEvent & { kind: "training" }): ClubMoment => {
    const running = Date.parse(event.startsAt) <= now;
    return { kind: "training", training: event.value, running, asks: !running && teamIds.includes(event.teamId) };
  };
  const today = (event: ClubEvent) => daysUntil(event.startsAt, now, timeZone) === 0;
  const ahead = seen.filter(event => eventEnd(event) > now);

  const focused = ahead.find(event => event.kind === "training" && event.id === focus);
  if (focused?.kind === "training") return training(focused);

  const played = seen.flatMap(event =>
    event.kind === "match" &&
    event.value.status === "final" &&
    Date.parse(event.startsAt) <= now &&
    Date.parse(event.startsAt) > now - RESULT_FRESH - MATCH_LENGTH
      ? [event]
      : [],
  );
  const matchToday = ahead.find(
    event => event.kind === "match" && event.value.status === "scheduled" && today(event) && eventEnd(event) > now,
  );
  if (matchToday?.kind === "match")
    return { kind: "match", match: matchToday.value, running: Date.parse(matchToday.startsAt) <= now };
  const latest = played.at(-1);
  if (latest && today(latest)) return { kind: "result", match: latest.value };
  // Two trainings on one day, for somebody in two teams: the one without an answer asks first.
  const trainingsToday = ahead.filter(event => event.kind === "training" && today(event));
  const asking = trainingsToday.find(
    event => event.kind === "training" && !event.value.response && teamIds.includes(event.teamId),
  );
  const trainingToday = asking ?? trainingsToday[0];
  if (trainingToday?.kind === "training") return training(trainingToday);
  if (latest) return { kind: "result", match: latest.value };

  const next = ahead.find(event => event.kind === "training" || event.value.status === "scheduled");
  const question = ahead.find(
    event =>
      event.kind === "training" &&
      !event.value.response &&
      teamIds.includes(event.teamId) &&
      daysUntil(event.startsAt, now, timeZone) <= QUESTION_DAYS,
  );
  if (question?.kind === "training") return training(question);
  return { kind: "quiet", next };
}

const outcome = (match: ClubMatch) => Math.sign((match.ourScore ?? 0) - (match.theirScore ?? 0));

/**
 * The lines of the poster, and the same as one sentence for page titles and screen reader messages.
 * Titles, opponents and places are the club's own words and stay as entered.
 */
export function momentPoster(
  moment: ClubMoment,
  {
    language,
    now,
    timeZone = CLUB_TIME_ZONE,
    welcome,
    team,
  }: {
    language: ClubLanguage;
    now: number;
    timeZone?: string;
    /** Name of the team, for people in more than one: a parent with two children answers for the right one. */
    team?: string;
    /** Shown when nothing at all is planned. */
    welcome: string;
  },
): { rows: PosterRow[]; sentence: string } {
  const t = (de: string, en: string) => (language === "en" ? en : de);
  const against = (match: ClubMatch) => t("gegen ", "vs ") + match.opponent;
  const join = (rows: PosterRow[]) => rows.map(row => row.text).join(" ");
  const poster = (...rows: PosterRow[]) => ({ rows, sentence: join(rows) });

  if (moment.kind === "training") {
    const { training } = moment;
    const time = clockTime(training.startsAt, language, timeZone);
    const day = spokenDay(training.startsAt, now, language, timeZone);
    const heading = (team ? team + ": " : "") + training.title + " " + day;
    const answers = {
      yes: t("Du bist dabei.", "You’re in."),
      no: t("Du bist nicht dabei.", "You’re out."),
      maybe: t("Vielleicht dabei.", "Maybe in."),
    };
    const last = moment.running
      ? t("läuft gerade.", "is on now.")
      : training.response
        ? answers[training.response]
        : moment.asks
          ? t("Bist du dabei?", "Are you in?")
          : "";
    return {
      rows: [
        { text: heading, size: 14, min: 9.4, max: 24 },
        { text: time, size: 54 },
        { text: last, size: 14, min: 9.4, max: 24 },
      ].filter(row => row.text),
      sentence: `${heading}, ${time}. ${last}`.trim(),
    };
  }
  if (moment.kind === "match") {
    const time = clockTime(moment.match.startsAt, language, timeZone);
    const opponent = against(moment.match);
    if (moment.running)
      return {
        rows: [
          { text: t("Jetzt", "Now"), size: 30, max: 44 },
          { text: opponent, size: 19, min: 11 },
        ],
        sentence: t("Jetzt ", "Now ") + opponent,
      };
    return {
      rows: [
        { text: t("Spieltag", "Match day"), size: 24 },
        { text: time, size: 54 },
        { text: opponent, size: 13, min: 9.4, max: 24 },
      ],
      sentence: t("Spieltag, ", "Match day, ") + time + ", " + opponent,
    };
  }
  if (moment.kind === "result") {
    const { match } = moment;
    const word = [t("Verloren", "Lost"), t("Unentschieden", "Draw"), t("Gewonnen", "Won")][outcome(match) + 1];
    const score = `${match.ourScore ?? 0}:${match.theirScore ?? 0}`;
    return {
      rows: [
        { text: word, size: 24, max: 34 },
        { text: score, size: 58 },
        { text: against(match), size: 13, min: 9.4, max: 24 },
      ],
      sentence: `${word}, ${score} ${against(match)}`,
    };
  }
  if (!moment.next) return poster({ text: welcome, size: 24, min: 13, max: 26 });
  const days = daysUntil(moment.next.startsAt, now, timeZone);
  // Today without a question: a match that was called off, or a training of the club on another team's pitch.
  if (days <= 0) return poster({ text: welcome, size: 24, min: 13, max: 26 });
  if (days === 1)
    return poster({ text: t("Heute", "Nothing"), size: 26 }, { text: t("ist frei.", "on today."), size: 24 });
  const date = clubFormat(
    moment.next.startsAt,
    language,
    days < 7 ? { weekday: "long" } : { day: "numeric", month: "long" },
    timeZone,
  );
  return poster(
    { text: days < 7 ? t("Frei bis", "Free until") : t("Frei bis zum", "Free until"), size: 24 },
    { text: date, size: 26 },
  );
}

/** "Dienstag um 19:00 Training" for the quiet line under a poster. */
export function eventSentence(event: ClubEvent, now: number, language: ClubLanguage, timeZone = CLUB_TIME_ZONE) {
  const day = upperFirst(spokenDay(event.startsAt, now, language, timeZone));
  const time = clockTime(event.startsAt, language, timeZone);
  const what =
    event.kind === "training"
      ? event.value.title
      : language === "en"
        ? "match vs " + event.value.opponent
        : "Spiel gegen " + event.value.opponent;
  return language === "en" ? `${day} at ${time}: ${what}` : `${day} um ${time}: ${what}`;
}
