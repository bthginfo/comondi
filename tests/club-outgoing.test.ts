import assert from "node:assert/strict";
import test from "node:test";
import type { ClubMessage } from "../src/lib/club/messages-model";
import { clubPost, type ClubLetter } from "../src/lib/club/outgoing";

// The post without a server: a list of what arrived, and a connection that can break before or after the message.
type Trouble = "lost on the way" | "answer lost" | "refused";
class Refused extends Error {}
function club(start = Date.parse("2026-12-24T17:00:00Z")) {
  const arrived: ClubMessage[] = [];
  const trouble: (Trouble | undefined)[] = [];
  const names: Record<string, string> = { first: "Erste Mannschaft", youth: "U13" };
  let clock = start;
  let offline = false;
  let asked = 0;
  const once = clubPost(
    problem => problem instanceof Refused,
    () => clock,
  );
  async function sent() {
    asked++;
    if (offline) throw new Error("offline");
    return [...arrived].reverse();
  }
  async function send({ subject, body, audience, replyTo }: ClubLetter) {
    const now = trouble.shift();
    if (offline || now === "lost on the way") throw new Error("offline");
    if (now === "refused") throw new Refused();
    const person = audience.kind === "person";
    const message: ClubMessage = {
      id: "m" + (arrived.length + 1),
      senderId: "me",
      senderName: "Markus Feld",
      audienceLabel: person ? "Jonas Reuter" : audience.kind === "team" ? names[audience.id] : "Gesamter Verein",
      subject,
      body,
      createdAt: new Date(clock).toISOString(),
      read: true,
      sent: true,
      ...(replyTo ? { replyTo } : {}),
      ...(person ? { replyToPerson: { id: audience.id, name: "Jonas Reuter" } } : { recipientCount: 12 }),
    };
    arrived.push(message);
    if (now === "answer lost") throw new Error("offline");
    return message;
  }
  return {
    post: (letter: ClubLetter) => once(letter, { send: () => send(letter), sent }),
    arrived,
    trouble,
    wait: (minutes: number) => (clock += minutes * 60_000),
    connection: (works: boolean) => (offline = !works),
    asked: () => asked,
  };
}
const off = (team: "first" | "youth", group: string): ClubLetter => ({
  subject: "Training fällt aus",
  body: "Der Platz ist gesperrt.",
  audience: { kind: "team", id: team },
  group,
});
const first = off("first", "Erste Mannschaft");

test("a message goes out once and nobody asks for the list as long as everything works", async () => {
  const { post, arrived, asked } = club();
  assert.equal((await post(first)).id, "m1");
  assert.equal(arrived.length, 1);
  assert.equal(asked(), 0);
});

test("a message whose answer got lost is found instead of sent again", async () => {
  const { post, arrived, trouble } = club();
  trouble.push("answer lost");
  assert.equal((await post(first)).id, "m1");
  assert.equal(arrived.length, 1);
});

test("“send again” looks into the sent messages first", async () => {
  const { post, arrived, trouble, connection, wait } = club();
  trouble.push("answer lost");
  // The answer is lost and the connection with it: nobody knows whether the message arrived.
  const attempt = post(first);
  connection(false);
  await assert.rejects(attempt, /offline/u);
  assert.equal(arrived.length, 1, "it did arrive");
  await assert.rejects(post(first), /offline/u);
  wait(4);
  connection(true);
  assert.equal((await post(first)).id, "m1");
  assert.equal(arrived.length, 1, "the whole team would have got it twice");
});

test("a message that never arrived goes out with the next attempt", async () => {
  const { post, arrived, trouble, wait } = club();
  trouble.push("lost on the way");
  await assert.rejects(post(first), /offline/u);
  wait(2);
  assert.equal((await post(first)).id, "m1");
  assert.equal(arrived.length, 1);
});

test("the same words to another team are another message", async () => {
  const { post, arrived, trouble } = club();
  await post(first);
  trouble.push("lost on the way");
  await assert.rejects(post(off("youth", "U13")), /offline/u, "the first team’s message must not count for the U13");
  assert.equal((await post(off("youth", "U13"))).audienceLabel, "U13");
  assert.equal(arrived.length, 2);
});

test("the same short answer twice on purpose goes out twice", async () => {
  const { post, arrived, trouble } = club();
  const yes: ClubLetter = { subject: "Re: Knie", body: "Ja", audience: { kind: "person", id: "jonas" } };
  await post(yes);
  trouble.push("lost on the way");
  await assert.rejects(post(yes), /offline/u, "the first “Ja” is no proof for the second one");
  await post(yes);
  assert.equal(arrived.length, 2);
});

test("a refusal is final and is not looked up", async () => {
  const { post, arrived, trouble, asked } = club();
  trouble.push("refused");
  await assert.rejects(post(first), Refused);
  assert.equal(asked(), 0);
  assert.equal(arrived.length, 0);
});
