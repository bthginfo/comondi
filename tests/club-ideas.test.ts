import test from "node:test";
import assert from "node:assert/strict";
import { clockInput } from "../src/lib/club/clock";
import { dayValue, trainingIdeas, usualTimes } from "../src/lib/club/ideas";
import type { ClubTraining } from "../src/lib/club/model";

const training = (startsAt: string, minutes = 90, more: Partial<ClubTraining> = {}): ClubTraining => ({
  id: startsAt,
  revision: 1,
  teamId: "first",
  title: "Training",
  startsAt,
  endsAt: new Date(Date.parse(startsAt) + minutes * 60_000).toISOString(),
  location: "Kunstrasen",
  details: "",
  equipment: "",
  ...more,
});
const now = Date.parse("2026-12-24T10:00:00Z"); // a Thursday
const starts = (rows: ClubTraining[], at = now) =>
  trainingIdeas(rows, "first", at).map(idea => clockInput(idea.startsAt) + "–" + clockInput(idea.endsAt).slice(11));

test("the next evenings of each rhythm that still have no training", () => {
  const rows = [
    training("2026-12-15T17:30:00Z"),
    training("2026-12-17T18:00:00Z"),
    training("2026-12-22T17:30:00Z"),
    training("2026-12-24T18:00:00Z", 90, { title: "Abschlusstraining", location: "Halle" }),
    training("2026-12-16T18:00:00Z", 90, { teamId: "other" }),
  ];
  assert.deepEqual(starts(rows), ["2026-12-29T18:30–20:00", "2026-12-31T19:00–20:30"]);
  const [, thursday] = trainingIdeas(rows, "first", now);
  assert.deepEqual([thursday.title, thursday.location], ["Abschlusstraining", "Halle"]);
});

test("the evening keeps its time when the clocks change, camps and old habits are left out", () => {
  const march = Date.parse("2027-03-24T10:00:00Z");
  assert.deepEqual(starts([training("2027-03-22T17:30:00Z")], march), ["2027-03-29T18:30–20:00"]);
  assert.deepEqual(starts([training("2026-12-19T08:00:00Z", 60 * 30)]), []);
  assert.deepEqual(starts([training("2026-10-01T17:30:00Z")]), []);
  assert.deepEqual(trainingIdeas([], "first", now), []);
});

test("a day chosen in the week brings the usual times of the team", () => {
  assert.deepEqual(usualTimes([training("2026-12-17T18:00:00Z"), training("2026-12-15T17:30:00Z")], "first"), {
    from: "19:00",
    to: "20:30",
    location: "Kunstrasen",
    title: "Training",
  });
  assert.equal(usualTimes([], "first"), undefined);
  assert.equal(dayValue(Math.round(Date.parse("2026-12-24T00:00:00Z") / 86_400_000)), "2026-12-24");
});
