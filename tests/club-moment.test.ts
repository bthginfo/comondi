import test from "node:test";
import assert from "node:assert/strict";
import { agendaWeeks, clubEvents, openQuestions, upcomingEvents } from "../src/lib/club/agenda";
import { clockTime, dayIndex, dayTitle, mondayOf, spokenCount, spokenDay } from "../src/lib/club/clock";
import { clubMoment, eventSentence, momentPoster } from "../src/lib/club/moment";
import type { ClubMatch, ClubRsvp, ClubTraining } from "../src/lib/club/model";

// The first screen of the member area follows the day, on the club's clock. Every state is checked with a fixed time:
// Thursday, 24 December 2026, 12:00 in Berlin.
const now = Date.parse("2026-12-24T11:00:00Z");
const mine = "team-a";
const training = (id: string, startsAt: string, more: Partial<ClubTraining> = {}): ClubTraining => ({
  id,
  revision: 1,
  teamId: mine,
  title: "Training",
  startsAt,
  endsAt: new Date(Date.parse(startsAt) + 90 * 60_000).toISOString(),
  location: "Kunstrasen",
  details: "",
  equipment: "",
  response: null,
  ...more,
});
const match = (id: string, startsAt: string, more: Partial<ClubMatch> = {}): ClubMatch => ({
  id,
  revision: 1,
  teamId: mine,
  opponent: "SG Probstadt",
  startsAt,
  venue: "",
  home: true,
  status: "scheduled",
  ourScore: null,
  theirScore: null,
  public: false,
  notes: "",
  ...more,
});
const tonight = "2026-12-24T17:30:00Z";
const at = (trainings: ClubTraining[], matches: ClubMatch[] = [], options: { focus?: string; now?: number } = {}) =>
  clubMoment(clubEvents({ trainings, matches }), { teamIds: [mine], now, ...options });
const poster = (moment: ReturnType<typeof at>, language: "de" | "en" = "de", time = now) =>
  momentPoster(moment, { language, now: time, welcome: "Hallo, Jonas." });

test("an open training asks its question, and the answer becomes the state", () => {
  const ask = at([training("t", tonight)]);
  assert(ask.kind === "training" && ask.asks);
  assert.equal(poster(ask).sentence, "Training heute, 18:30. Bist du dabei?");
  assert.equal(poster(ask, "en").sentence, "Training today, 18:30. Are you in?");
  const state = (response: ClubRsvp) => poster(at([training("t", tonight, { response })])).sentence;
  assert.equal(state("yes"), "Training heute, 18:30. Du bist dabei.");
  assert.equal(state("no"), "Training heute, 18:30. Du bist nicht dabei.");
  assert.equal(state("maybe"), "Training heute, 18:30. Vielleicht dabei.");
});

test("a match day belongs to the match, the result follows, then the next question", () => {
  const evening = match("m", "2026-12-24T19:00:00Z");
  const day = at([training("t", tonight)], [evening]);
  assert.equal(day.kind, "match");
  assert.deepEqual(
    poster(day).rows.map(row => row.text),
    ["Spieltag", "20:00", "gegen SG Probstadt"],
  );
  const running = at([], [evening], { now: Date.parse("2026-12-24T19:40:00Z") });
  assert(running.kind === "match" && running.running);
  const final = { ...evening, status: "final" as const, ourScore: 3, theirScore: 1 };
  const later = Date.parse("2026-12-24T21:30:00Z");
  const result = at([training("t", "2026-12-29T18:00:00Z")], [final], { now: later });
  assert.equal(result.kind, "result");
  assert.equal(poster(result, "de", later).sentence, "Gewonnen, 3:1 gegen SG Probstadt");
  // Yesterday's result makes room for a training today, and is old news after a day and a half.
  assert.equal(at([training("t", "2026-12-25T17:30:00Z")], [final], { now: now + 86_400_000 }).kind, "training");
  assert.equal(at([], [final], { now: now + 3 * 86_400_000 }).kind, "quiet");
  assert.equal(at([], [{ ...evening, status: "cancelled" }]).kind, "quiet", "a cancelled match is no match day");
});

test("a quiet day says until when nothing is on", () => {
  const answered = at([training("t", "2026-12-29T18:00:00Z", { response: "yes" })]);
  assert(answered.kind === "quiet" && answered.next?.id === "t");
  assert.equal(poster(answered).sentence, "Frei bis Dienstag");
  assert.equal(poster(at([training("t", "2026-12-25T18:00:00Z", { response: "no" })])).sentence, "Heute ist frei.");
  assert.equal(
    poster(at([training("t", "2027-01-05T18:00:00Z", { response: "yes" })])).sentence,
    "Frei bis zum 5. Januar",
  );
  assert.equal(poster(at([])).sentence, "Hallo, Jonas.");
  // Questions more than a week away wait on the agenda.
  assert.equal(at([training("t", "2027-01-05T18:00:00Z")]).kind, "quiet");
});

test("two trainings on one day are asked one after the other, each for its team", () => {
  // A parent looks after two children in two teams, or somebody plays in two.
  const early = training("early", "2026-12-24T16:00:00Z", { teamId: "team-b" });
  const late = training("late", tonight);
  const both = (first: ClubRsvp | null, second: ClubRsvp | null) =>
    clubMoment(
      clubEvents({
        trainings: [
          { ...early, response: first },
          { ...late, response: second },
        ],
        matches: [],
      }),
      {
        teamIds: [mine, "team-b"],
        now,
      },
    );
  const shown = (moment: ReturnType<typeof both>) => (moment.kind === "training" ? moment.training.id : moment.kind);
  assert.equal(shown(both(null, null)), "early");
  assert.equal(shown(both("yes", null)), "late", "the next open question follows");
  assert.equal(shown(both("yes", "no")), "early", "with all answers given the day starts at the beginning");
  const { sentence } = momentPoster(both(null, null), { language: "de", now, welcome: "", team: "U13" });
  assert.equal(sentence, "U13: Training heute, 17:00. Bist du dabei?");
});

test("a training that was just answered stays on the screen", () => {
  const list = [training("near", "2026-12-26T18:00:00Z"), training("far", "2026-12-29T18:00:00Z", { response: "yes" })];
  const next = at(list);
  assert(next.kind === "training" && next.training.id === "near");
  const kept = at(list, [], { focus: "far" });
  assert(kept.kind === "training" && kept.training.id === "far");
});

test("without an own team the day of the club is shown, and nobody is asked", () => {
  const moment = clubMoment(clubEvents({ trainings: [training("t", tonight)], matches: [] }), { teamIds: [], now });
  assert(moment.kind === "training" && !moment.asks);
  assert.equal(poster(moment).sentence, "Training heute, 18:30.");
  const both = clubMoment(
    clubEvents({ trainings: [training("t", tonight), training("o", tonight, { teamId: "team-b" })], matches: [] }),
    { teamIds: ["team-b"], now },
  );
  assert(both.kind === "training" && both.training.id === "o", "the own team comes first");
});

test("days and weeks follow the club's clock, not the device or UTC", () => {
  // Half past midnight in Berlin is still the day before in London.
  const night = Date.parse("2026-12-24T23:30:00Z");
  assert.equal(spokenDay("2026-12-24T23:45:00Z", night, "de"), "heute");
  assert.equal(spokenDay("2026-12-24T23:45:00Z", night, "de", "Europe/London"), "heute");
  assert.equal(spokenDay("2026-12-24T22:45:00Z", night, "de"), "gestern");
  assert.equal(clockTime(tonight, "de"), "18:30");
  assert.equal(clockTime(tonight, "de", "Europe/London"), "17:30");
  assert.equal(spokenDay("2026-12-29T18:00:00Z", now, "en"), "on Tuesday");
  assert.equal(spokenDay("2027-01-05T18:00:00Z", now, "de"), "am 5. Januar");
  assert.equal(dayTitle("2026-12-26T18:00:00Z", now, "de"), "Samstag, 26. Dezember");
  assert.equal(
    dayIndex("2026-12-28T12:00:00Z"),
    mondayOf(dayIndex("2027-01-03T12:00:00Z")),
    "the week starts on Monday",
  );
  assert.deepEqual([spokenCount(1, "de", "eine"), spokenCount(3, "de"), spokenCount(14, "en")], ["eine", "drei", "14"]);
});

test("the agenda groups by weeks, keeps cancelled matches and knows the open questions", () => {
  const events = clubEvents({
    trainings: [
      training("past", "2026-12-22T18:00:00Z"),
      training("today", tonight),
      training("next", "2026-12-29T18:00:00Z", { response: "yes" }),
      training("other", "2026-12-29T18:00:00Z", { teamId: "team-b" }),
    ],
    matches: [
      match("off", "2026-12-26T13:30:00Z", { status: "cancelled" }),
      match("done", "2026-12-24T09:00:00Z", { status: "final", ourScore: 1, theirScore: 1 }),
    ],
  });
  const weeks = agendaWeeks(upcomingEvents(events, now), now);
  assert.deepEqual(
    weeks.map(week => [week.offset, week.days.map(day => day.events.map(event => event.id))]),
    [
      [0, [["today"], ["off"]]],
      [1, [["next", "other"]]],
    ],
  );
  assert.deepEqual(
    openQuestions(events, [mine], now).map(entry => entry.id),
    ["today"],
  );
  assert.equal(eventSentence(events.at(-1)!, now, "de"), "Am Dienstag um 19:00: Training");
});
