import test from "node:test";
import assert from "node:assert/strict";
import { clubMonogram, firstName, nameLetter, personInitials, placeHref, splitName } from "../src/lib/club/names";

test("the crest carries the abbreviation a club already has, or its initials", () => {
  for (const [name, letters] of [
    ["TSV Musterstadt", "TSV"],
    ["FC Rot-Weiß Beispiel 1908 e. V.", "FC"],
    ["Ruderclub Beispielsee", "RB"],
    ["Turn- und Sportverein Musterstadt", "TSM"],
    ["Musterstudio", "M"],
    ["  ", "·"],
  ])
    assert.equal(clubMonogram(name), letters, name);
  assert.equal(personInitials("Maximilian von Hohenstein"), "MV");
  assert.equal(personInitials("Şahin"), "Ş");
  assert.equal(firstName(" Jonas  Reuter "), "Jonas");
});

test("only places a map can find become a route", () => {
  assert.match(placeHref("Sportplatz Am Mühlbach") ?? "", /destination=Sportplatz%20Am%20M%C3%BChlbach$/);
  assert(placeHref("Musterweg 3"));
  for (const place of ["Kunstrasen", "", "Platz 2", "Halle"]) assert.equal(placeHref(place), undefined, place);
});

test("the list of people is sorted by last name, with particles kept together", () => {
  assert.deepEqual(splitName("Jonas Reuter"), { first: "Jonas", last: "Reuter", sort: "Reuter" });
  assert.deepEqual(splitName("Anna von der Heide"), { first: "Anna", last: "von der Heide", sort: "Heide" });
  assert.deepEqual(splitName("Maria Clara dos Santos"), { first: "Maria Clara", last: "dos Santos", sort: "Santos" });
  assert.deepEqual(splitName("  Pelé "), { first: "", last: "Pelé", sort: "Pelé" });
  assert.deepEqual(splitName("anna schmidt"), { first: "anna", last: "schmidt", sort: "schmidt" });
  assert.equal(nameLetter("Özdemir"), "O");
  assert.equal(nameLetter("şahin"), "S");
  assert.equal(nameLetter("7Seas"), "#");
});
