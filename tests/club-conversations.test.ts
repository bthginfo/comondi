import test from "node:test";
import assert from "node:assert/strict";
import {
  clubConversations,
  completeMessages,
  firstWords,
  joinNewest,
  joinOlder,
  spokenSubject,
  threadDays,
} from "../src/lib/club/conversations";
import type { ClubMessage } from "../src/lib/club/messages-model";

let counter = 0;
const message = (more: Partial<ClubMessage>): ClubMessage => {
  counter++;
  return {
    id: "m" + String(counter).padStart(3, "0"),
    senderId: "markus",
    senderName: "Markus Feld",
    audienceLabel: "Jonas Reuter",
    subject: "Knie",
    body: "Alles gut?",
    createdAt: new Date(Date.UTC(2026, 11, 1, 8, counter)).toISOString(),
    read: true,
    sent: false,
    replyToPerson: { id: "markus", name: "Markus Feld" },
    ...more,
  };
};
const sent = (more: Partial<ClubMessage>) =>
  message({
    senderId: "jonas",
    senderName: "Jonas Reuter",
    audienceLabel: "Markus Feld",
    sent: true,
    recipientCount: 1,
    ...more,
  });
const own = { ownName: "Jonas Reuter", teamNames: ["Erste Mannschaft"] };

test("received and sent messages with one person form one conversation in order", () => {
  const list = [message({}), sent({}), message({ read: false }), message({ senderId: "felix", senderName: "Felix" })];
  const [felix, markus, ...rest] = clubConversations([...list].reverse(), own);
  assert.equal(rest.length, 0);
  assert.equal(felix.name, "Markus Feld", "the current name of the account wins over the name at sending time");
  assert.deepEqual(
    markus.messages.map(entry => entry.id),
    list.slice(0, 3).map(entry => entry.id),
  );
  assert.deepEqual([markus.key, markus.kind, markus.unread, markus.personId], ["person:markus", "person", 1, "markus"]);
});

test("announcements have a notice board of their own, answers to them are private", () => {
  const conversations = clubConversations(
    [
      message({ audienceLabel: "Erste Mannschaft", subject: "Heute auf dem kleinen Feld" }),
      message({ audienceLabel: "Gesamter Verein", senderId: "cms-owner", senderName: "Vereinsbüro" }),
      message({ audienceLabel: "Whole club", senderId: "cms-owner", senderName: "Club office" }),
      sent({ replyTo: "x", subject: "Re: Heute auf dem kleinen Feld" }),
    ],
    own,
  );
  assert.deepEqual(conversations.map(entry => entry.key).sort(), [
    "group:Erste Mannschaft",
    "group:Gesamter Verein",
    "group:Whole club",
    "person:markus",
  ]);
  const coach = clubConversations(
    [sent({ audienceLabel: "Erste Mannschaft", recipientCount: 17, replyToPerson: undefined })],
    { ownName: "Markus Feld", teamNames: [] },
  );
  assert.equal(coach[0].kind, "group", "the number of recipients tells a group even if the team was renamed");
});

test("a former member keeps the conversation, but cannot be answered any more", () => {
  const conversations = clubConversations(
    [
      message({ senderId: "old", senderName: "Lars Weg", replyToPerson: undefined }),
      sent({ audienceLabel: "Lars Weg", replyToPerson: undefined }),
      sent({ audienceLabel: "Nie Geantwortet", replyToPerson: undefined }),
    ],
    own,
  );
  const lars = conversations.find(entry => entry.name === "Lars Weg");
  assert.deepEqual([lars?.key, lars?.messages.length, lars?.personId], ["person:old", 2, undefined]);
  assert.equal(conversations.find(entry => entry.name === "Nie Geantwortet")?.key, "name:Nie Geantwortet");
});

test("older messages wait until both sides of the conversation are loaded", () => {
  const inbox = [message({}), message({}), message({})].reverse();
  const outbox = [sent({}), sent({})].reverse();
  const early = sent({ createdAt: "2026-01-01T00:00:00.000Z" });
  const both = completeMessages({ messages: inbox, nextBefore: inbox.at(-1)!.id }, { messages: [...outbox, early] });
  assert.equal(both.messages.includes(early), false);
  assert.equal(both.older, "inbox");
  const all = completeMessages({ messages: inbox }, { messages: [...outbox, early] });
  assert.equal(all.messages.length, 6);
  assert.equal(all.older, undefined);
});

test("subjects appear only where somebody wrote one", () => {
  assert.equal(firstWords("  Kannst du mich\nmitnehmen?"), "Kannst du mich");
  const long = firstWords("Ich habe leider meine Schuhe im Bus vergessen und komme deshalb etwas später");
  assert(Array.from(long).length <= 60 && long.endsWith("…"));
  assert.equal(spokenSubject(message({ subject: "Fahrgemeinschaft", body: "Fährst du selbst?" })), "Fahrgemeinschaft");
  assert.equal(spokenSubject(message({ subject: "Re: Knie", replyTo: "x" })), "");
  assert.equal(
    spokenSubject(
      message({ subject: long, body: "Ich habe leider meine Schuhe im Bus vergessen und komme deshalb etwas später" }),
    ),
    "",
  );
  assert.equal(spokenSubject(message({ subject: "Knie" }), message({ subject: "Knie" })), "");
});

test("a refreshed page keeps older messages and never hides a gap", () => {
  const [a, b, c, d] = [message({ id: "a" }), message({ id: "b" }), message({ id: "c" }), message({ id: "d" })];
  const ids = (list: { messages: readonly ClubMessage[] }) => list.messages.map(entry => entry.id).join("");
  const loaded = joinOlder({ messages: [c, b], nextBefore: "b" }, { messages: [b, a] });
  assert.equal(ids(loaded), "cba");
  assert.equal(loaded.nextBefore, undefined);
  const fresh = joinNewest({ ...loaded, nextBefore: "a" }, { messages: [d, { ...c, read: false }], nextBefore: "c" });
  assert.equal(ids(fresh), "dcba");
  assert.equal(fresh.messages[1].read, false, "the answer of the server is newer than the list");
  assert.equal(fresh.nextBefore, "a");
  // More new messages than one page holds: what lies between is unknown, so the list starts over.
  assert.equal(ids(joinNewest({ messages: [b, a] }, { messages: [d], nextBefore: "d" })), "d");
  assert.equal(ids(joinNewest({ messages: [b, a] }, { messages: [d, c] })), "dc", "without a next page it is complete");
});

test("a conversation is read by days and by who is talking", () => {
  const at = (time: string, more: Partial<ClubMessage> = {}) =>
    message({ createdAt: `2026-12-${time}:00.000Z`, ...more });
  const days = threadDays([
    at("23T22:50"),
    at("23T22:58"),
    // Midnight in the club, not in London.
    at("23T23:01"),
    at("24T08:00", { senderId: "jonas", sent: true }),
    at("24T08:02", { senderId: "jonas", sent: true }),
    at("24T08:04"),
  ]);
  assert.deepEqual(
    days.map(day => day.entries.map(entry => Number(entry.first) + "" + Number(entry.last)).join(" ")),
    ["11 11", "11 10 01 11"],
  );
});
