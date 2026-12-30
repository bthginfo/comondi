import test from "node:test";
import assert from "node:assert/strict";
import type { ClubPerson } from "../src/lib/club/model";
import { rosterGroups, teamSquad } from "../src/lib/club/roster";

const person = (
  name: string,
  position: string,
  jersey: number | null,
  extra: Partial<ClubPerson> = {},
): ClubPerson => ({
  id: name,
  revision: 1,
  name,
  role: "member",
  status: "active",
  teamIds: ["a"],
  position,
  jersey,
  bio: "",
  avatar: false,
  ...extra,
});

test("a squad is printed by position from the goal forward and by shirt number", () => {
  const people = [
    person("Sturm 9", "Sturm", 9),
    person("Tor 12", "Tor", 12),
    person("Abwehr ohne", "Abwehr", null),
    person("Mitte 6", "Mittelfeld", 6),
    person("Tor 1", "tor", 1),
    person("Abwehr 2", "Abwehr", 2),
    person("Sturm 7", "Sturm", 7),
    person("Mitte 8", "Mittelfeld", 8),
    person("Neu", "", 30),
    person("Anderes Team", "Tor", 3, { teamIds: ["b"] }),
    person("Eingeladen", "Tor", 4, { status: "invited" }),
  ];
  const squad = teamSquad(people, "a");
  assert.equal(squad.length, 9);
  assert.deepEqual(
    rosterGroups(squad, "de").map(group => [group.title, group.people.map(entry => entry.name)]),
    [
      ["tor", ["Tor 1", "Tor 12"]],
      ["Abwehr", ["Abwehr 2", "Abwehr ohne"]],
      ["Mittelfeld", ["Mitte 6", "Mitte 8"]],
      ["Sturm", ["Sturm 7", "Sturm 9"]],
      ["Ohne Position", ["Neu"]],
    ],
  );
});

test("a squad with a position for everyone, or none at all, stays one list", () => {
  const rugby = ["Prop", "Hooker", "Lock", "Flanker", "Number 8", "Scrum-half", "Fly-half"].map((position, index) =>
    person(position, position, index + 1),
  );
  assert.equal(rosterGroups(rugby, "en").length, 1);
  assert.deepEqual(rosterGroups([person("A", "", 2), person("B", "", 1)], "de"), [
    { title: "", people: [person("A", "", 2), person("B", "", 1)] },
  ]);
});
