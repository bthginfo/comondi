import assert from "node:assert/strict";
import test from "node:test";
import { DEFAULT_CLUB_APPEARANCE } from "../src/lib/club/appearance-model";
import { clockInput, clockInstant } from "../src/lib/club/clock";
import type { ClubInvite, ClubMatch, ClubPerson, ClubTeam, ClubTraining, ClubWorkspace } from "../src/lib/club/model";
import {
  areaTitle,
  clubStart,
  clubTasks,
  clubWeek,
  gapText,
  taskText,
  weekHeadline,
  type ClubReach,
} from "../src/lib/club/week";

// "This week in the club" with a fixed time: Thursday, 24 December 2026, 12:00 in Berlin.
const now = Date.parse("2026-12-24T11:00:00Z");
const team = (id: string, managerIds: string[] = ["coach"]): ClubTeam => ({
  id,
  revision: 1,
  name: "Team " + id.toUpperCase(),
  shortName: id,
  color: "#114422",
  description: "",
  managerIds,
});
const person = (id: string, teamIds: string[]): ClubPerson => ({
  id,
  revision: 1,
  name: id,
  status: "active",
  role: "member",
  teamIds,
  position: "",
  jersey: null,
  bio: "",
  avatar: false,
});
const training = (id: string, startsAt: string, more: Partial<ClubTraining> = {}): ClubTraining => ({
  id,
  revision: 1,
  teamId: "a",
  title: "Training",
  startsAt,
  endsAt: new Date(Date.parse(startsAt) + 90 * 60_000).toISOString(),
  location: "Kunstrasen",
  details: "",
  equipment: "",
  attendance: [],
  ...more,
});
const match = (id: string, startsAt: string, more: Partial<ClubMatch> = {}): ClubMatch => ({
  id,
  revision: 1,
  teamId: "a",
  opponent: "SG Probstadt",
  startsAt,
  venue: "Sportplatz",
  home: true,
  status: "scheduled",
  ourScore: null,
  theirScore: null,
  public: true,
  notes: "",
  ...more,
});
const invite = (id: string, expiresAt: string): ClubInvite => ({
  id,
  name: id,
  email: id + "@example.org",
  role: "member",
  expiresAt,
});
const club = (more: Partial<ClubWorkspace> = {}): ClubWorkspace => ({
  brandName: "TSV Musterstadt",
  actor: { id: "admin", owner: false, name: "Katrin", role: "admin", teamIds: [] },
  people: [person("one", ["a"]), person("two", ["a"]), person("three", ["b"])],
  teams: [team("a"), team("b"), team("c")],
  trainings: [],
  matches: [],
  news: [],
  assignments: [],
  plays: [],
  invites: [],
  mailAvailable: false,
  appearance: DEFAULT_CLUB_APPEARANCE,
  capabilities: { manage: true, invite: true, assign: false, news: true, design: true, coachStudio: false },
  ...more,
});
const everything = { wide: true, manages: () => true };
const headline = (workspace: ClubWorkspace, language: "de" | "en" = "de", at = now) =>
  weekHeadline(clubWeek(workspace, at), clubTasks(workspace, everything, at), { now: at, language });
const saturday = "2026-12-26T13:30:00Z";

test("the headline says what lies ahead and what is missing most", () => {
  const three = ["a", "b", "c"].map(teamId => match("m-" + teamId, saturday, { teamId }));
  const missing = match("old", "2026-12-20T13:00:00Z");
  assert.equal(headline(club({ matches: [missing, ...three] })), "Am Samstag spielen drei Teams. Ein Ergebnis fehlt.");
  assert.equal(
    headline(club({ matches: [missing, ...three] }), "en"),
    "On Saturday three teams play. One result is missing.",
  );
  assert.equal(
    headline(club({ matches: [match("m", "2026-12-24T19:00:00Z")] })),
    "Heute geht es gegen SG Probstadt. Alles ist erledigt.",
  );
  // A tournament: one team, several matches.
  const cup = [match("m1", saturday), match("m2", "2026-12-26T15:30:00Z")];
  assert.match(headline(club({ matches: cup })), /^Am Samstag stehen zwei Spiele an\./u);
  assert.equal(headline(club()), "Diese Woche ist nichts geplant. Alles ist erledigt.");
  const cancelled = match("m", saturday, { status: "cancelled" });
  assert.match(headline(club({ matches: [cancelled] })), /^Diese Woche ist nichts geplant\./u);
});

test("today's training asks for the missing answers, then the headline follows", () => {
  const tonight = training("t", "2026-12-24T17:30:00Z", { attendance: [{ personId: "one", response: "yes" }] });
  assert.equal(headline(club({ trainings: [tonight] })), "Heute ist ein Training. Für heute fehlt noch eine Antwort.");
  const both = { ...tonight, attendance: [] };
  assert.equal(
    headline(club({ trainings: [both, training("u", "2026-12-28T17:30:00Z")] })),
    "Diese Woche stehen zwei Trainings an. Für heute fehlen noch zwei Antworten.",
  );
  assert.match(headline(club({ trainings: [both] }), "en"), /Two replies missing for today\.$/u);
});

test("exactly one next step, the most urgent first, and only what this person may do", () => {
  const workspace = club({
    teams: [team("a"), team("b", [])],
    matches: [
      match("old", "2026-12-20T13:00:00Z", { teamId: "b" }),
      match("secret", "2026-12-19T13:00:00Z", { status: "final", ourScore: 2, theirScore: 1, public: false }),
      match("shown", "2026-12-12T13:00:00Z", { status: "final", ourScore: 1, theirScore: 1 }),
    ],
    trainings: [training("t", "2026-12-24T17:30:00Z"), training("later", "2026-12-28T17:30:00Z")],
    invites: [invite("late", "2026-12-20T00:00:00Z"), invite("open", "2026-12-28T00:00:00Z")],
  });
  const kinds = (reach: ClubReach = everything) => clubTasks(workspace, reach, now).map(task => task.kind);
  assert.deepEqual(kinds(), ["result", "answers", "coach", "renew", "publish", "invited"]);
  // A coach of team A: no foreign result, and nobody but the board chooses coaches.
  assert.deepEqual(kinds({ wide: false, manages: id => id === "a" }), ["answers", "renew", "publish", "invited"]);
  assert.deepEqual(
    clubTasks({ ...workspace, capabilities: { ...workspace.capabilities, manage: false } }, everything, now),
    [],
  );
  // A team that never shows a match on the website keeps its results in the club on purpose.
  const quiet = { ...workspace, matches: workspace.matches.filter(entry => entry.id !== "shown") };
  assert(!clubTasks(quiet, everything, now).some(task => task.kind === "publish"));
  const text = clubTasks(workspace, everything, now).map(task => taskText(task, workspace, { now, language: "de" }));
  assert.equal(text[0].text, "Team B gegen SG Probstadt am Sonntag: Wie\u00a0ging\u00a0es\u00a0aus?");
  assert.equal(text[0].action, "Ergebnis eintragen");
  assert.equal(text[1].text, "Team A, Training heute um 18:30: 2\u00a0von\u00a02 haben noch nicht geantwortet.");
  // One reply is missing: singular, in both languages.
  const last = club({
    trainings: [training("t", "2026-12-24T17:30:00Z", { attendance: [{ personId: "one", response: "yes" }] })],
  });
  const [open] = clubTasks(last, everything, now);
  assert.match(taskText(open, last, { now, language: "de" }).text, /1\u00a0von\u00a02 hat noch nicht geantwortet\.$/u);
  assert.match(taskText(open, last, { now, language: "en" }).text, /1\u00a0of\u00a02 hasn’t replied yet\.$/u);
});

test("seven days from today, each entry with what it still needs", () => {
  const workspace = club({
    teams: [team("a"), team("b", [])],
    trainings: [
      training("t", "2026-12-24T17:30:00Z", { attendance: [{ personId: "one", response: "yes" }] }),
      // Half past midnight on Friday in Berlin is still Thursday in UTC.
      training("night", "2026-12-24T23:30:00Z", { teamId: "b", location: "" }),
      training("next", "2026-12-31T17:30:00Z"),
    ],
    matches: [match("morning", "2026-12-24T08:00:00Z"), match("far", "2026-12-30T18:00:00Z", { venue: "" })],
  });
  const week = clubWeek(workspace, now);
  assert.deepEqual(
    week.map(day => day.entries.map(entry => entry.event.id)),
    [["morning", "t"], ["night"], [], [], [], [], ["far"]],
  );
  const gaps = (day: number, entry = 0) => week[day].entries[entry].gaps.map(gap => gapText(gap, "de"));
  assert.deepEqual(gaps(0), ["Ergebnis eintragen"]);
  assert.deepEqual(gaps(0, 1), ["1 Antwort offen"]);
  assert.deepEqual(week[0].entries[1].going, { yes: 1, total: 2 });
  assert.deepEqual(gaps(1), ["Trainer fehlt", "Ort fehlt", "1 Antwort offen"]);
  assert.deepEqual(gaps(6), ["Ort fehlt"]);
});

test("a new club gets four steps", () => {
  const empty = club({ people: [person("admin", [])], teams: [] });
  assert.deepEqual(
    clubStart(empty).map(({ step, done }) => step + ":" + done),
    ["team:false", "person:false", "training:false", "match:false"],
  );
  assert.equal(clubStart(club({ invites: [invite("one", saturday)] })).filter(entry => entry.done).length, 2);
});

test("date fields speak the club's clock, also in the nights when the clocks change", () => {
  assert.equal(clockInput("2026-12-24T17:30:00Z"), "2026-12-24T18:30");
  assert.equal(clockInstant("2026-12-24T18:30"), "2026-12-24T17:30:00.000Z");
  assert.equal(clockInstant("2026-07-04T15:00"), "2026-07-04T13:00:00.000Z");
  assert.equal(clockInstant("2026-12-24T18:30", "America/New_York"), "2026-12-24T23:30:00.000Z");
  // 02:30 does not exist on 28 March 2027 and comes twice on 25 October 2026.
  assert.equal(clockInstant("2027-03-28T02:30"), "");
  assert.equal(clockInstant("2026-10-25T02:30"), "2026-10-25T00:30:00.000Z");
  assert.equal(clockInstant("2026-02-31T10:00"), "");
  assert.equal(clockInstant("morgen"), "");
  assert.equal(clockInput(undefined), "");
});

test("every area has a title that says how things stand", () => {
  const title = (
    area: Parameters<typeof areaTitle>[0],
    more: Partial<ClubWorkspace> = {},
    language: "de" | "en" = "de",
  ) => areaTitle(area, club(more), { now, language });
  assert.equal(title("people"), "Drei Personen");
  assert.equal(title("people", { invites: [invite("open", saturday)] }), "Drei Personen, eine Einladung offen");
  const waiting = { ...person("open", ["a"]), status: "invited" as const };
  const left = { ...person("left", ["a"]), status: "disabled" as const };
  assert.equal(
    title("people", { people: [person("one", ["a"]), waiting, left], invites: [invite("open", saturday)] }),
    "Eine Person, eine Einladung offen",
    "whoever is invited is counted once, whoever has left not at all",
  );
  assert.equal(
    title("people", { invites: [invite("late", "2026-12-20T00:00:00Z")] }, "en"),
    "Three people, one invitation expired",
  );
  assert.equal(title("teams"), "Drei Teams");
  assert.equal(title("teams", { teams: [team("a"), team("b", [])] }), "Zwei Teams, eins ohne Trainer");
  assert.equal(title("teams", { teams: [team("b", [])] }), "Ein Team, ohne Trainer");
  assert.equal(title("trainings"), "Kein Training geplant");
  assert.equal(title("trainings", { trainings: [training("t", "2026-12-24T17:30:00Z")] }), "Heute ist Training");
  assert.equal(
    title("trainings", { trainings: [training("t", "2026-12-29T17:30:00Z")] }),
    "Am Dienstag ist das nächste Training",
  );
  assert.equal(title("fixtures"), "Noch keine Spiele");
  assert.equal(title("fixtures", { matches: [match("m", saturday)] }), "Ein Spiel diese Woche");
  assert.equal(
    title("fixtures", {
      matches: [match("m", saturday), match("n", saturday), match("old", "2026-12-20T13:00:00Z")],
    }),
    "Zwei Spiele diese Woche, ein Ergebnis fehlt",
  );
  assert.equal(
    title("fixtures", { matches: [match("m", "2027-01-09T13:30:00Z"), match("old", "2026-12-20T13:00:00Z")] }),
    "Nächstes Spiel am 9. Januar, ein Ergebnis fehlt",
  );
  assert.equal(title("news"), "Noch keine Neuigkeiten");
  assert.equal(title("tactics", {}, "en"), "No plays assigned yet");
});
