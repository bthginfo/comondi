import assert from "node:assert/strict";
import test from "node:test";
import { deliverAnswer, readHeldAnswers, worthRetrying, type AnswerOnItsWay } from "../src/lib/club/held-answers";
import type { ClubRsvp } from "../src/lib/club/model";

const now = Date.parse("2026-12-24T17:00:00Z");

test("answers without a connection wait on the device until the training begins", () => {
  const stored = JSON.stringify({
    ahead: { response: "yes", startsAt: "2026-12-24T17:30:00Z" },
    taken: { response: null, startsAt: "2026-12-29T18:00:00Z" },
    begun: { response: "no", startsAt: "2026-12-24T16:30:00Z" },
  });
  const { held, late } = readHeldAnswers(stored, now);
  assert.deepEqual(Object.keys(held), ["ahead", "taken"]);
  assert.equal(held.ahead.response, "yes");
  assert.equal(held.taken.response, null, "taking an answer back is an answer too");
  assert.equal(late, true, "somebody has to hear that an answer never arrived");
});

test("damaged entries on the device are ignored", () => {
  for (const text of [null, "", "{", "[]", "7", '{"a":null}', '{"a":{"response":"often","startsAt":"2027-01-01"}}'])
    assert.deepEqual(readHeldAnswers(text, now), { held: {}, late: false });
});

test("only a missing connection or a struggling server is tried again", () => {
  assert.deepEqual([0, 408, 429, 500, 503].map(worthRetrying), [true, true, true, true, true]);
  assert.deepEqual([400, 401, 403, 404, 409].map(worthRetrying), [false, false, false, false, false]);
});

/** A server that keeps one answer, and a connection that loses requests or replies. */
function server(first: ClubRsvp | null) {
  const trouble: ("request lost" | "reply lost" | number)[] = [];
  const state = { stored: first, asked: 0 };
  const fail = (status: number) => Object.assign(new Error("answer"), { status });
  return {
    state,
    trouble,
    async post(response: ClubRsvp | null) {
      state.asked++;
      const now = trouble.shift();
      if (now === "request lost") throw fail(0);
      if (typeof now === "number") throw fail(now);
      state.stored = response;
      if (now === "reply lost") throw fail(0);
    },
  };
}

test("going back to the old answer reaches the server after a reply got lost", async () => {
  const { state, trouble, post } = server("yes");
  const answer: AnswerOnItsWay = { wanted: "no", sent: "yes" };
  trouble.push("reply lost");
  await assert.rejects(deliverAnswer(answer, post));
  assert.equal(state.stored, "no", "stored, although the phone never heard of it");
  answer.wanted = "yes";
  await deliverAnswer(answer, post);
  assert.equal(state.stored, "yes", "the coach would otherwise read “no” from somebody who is coming");
  assert.deepEqual(answer, { wanted: "yes", sent: "yes", unsure: false });
});

test("an answer goes out once, and not at all if nothing has changed", async () => {
  const { state, post } = server("yes");
  await deliverAnswer({ wanted: "yes", sent: "yes" }, post);
  assert.equal(state.asked, 0);
  await deliverAnswer({ wanted: "no", sent: "yes" }, post);
  assert.deepEqual(state, { stored: "no", asked: 1 });
});

test("a change of mind on the way follows at once", async () => {
  const { state, post } = server(null);
  const answer: AnswerOnItsWay = { wanted: "yes", sent: null };
  await deliverAnswer(answer, async response => {
    await post(response);
    if (state.asked === 1) answer.wanted = "maybe";
  });
  assert.deepEqual(state, { stored: "maybe", asked: 2 });
});

test("a refusal says what the server has, silence does not", async () => {
  const { trouble, post } = server("yes");
  const refused: AnswerOnItsWay = { wanted: "no", sent: "yes" };
  trouble.push(409);
  await assert.rejects(deliverAnswer(refused, post));
  assert.equal(Boolean(refused.unsure), false, "the training has begun; the old answer still stands");
  const silent: AnswerOnItsWay = { wanted: "no", sent: "yes" };
  trouble.push("request lost", 409);
  await assert.rejects(deliverAnswer(silent, post));
  await assert.rejects(deliverAnswer(silent, post));
  assert.equal(silent.unsure, true, "the first attempt may have arrived, so the server has to be asked");
});
