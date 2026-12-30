import assert from "node:assert/strict";
import test from "node:test";
import { wayOut, type WayOut } from "../src/lib/club/closing";
import { tapGuard, TAP_PAUSE } from "../src/lib/club/taps";

const ways: WayOut[] = ["cross", "escape", "beside", "pull"];
const all = (state: Parameters<typeof wayOut>[1]) => ways.map(way => wayOut(way, state));

test("an untouched dialog closes whichever way somebody leaves it", () => {
  assert.deepEqual(all({}), ["close", "close", "close", "close"]);
});

test("a form with entries asks first, on every way out", () => {
  assert.deepEqual(all({ dirty: true }), ["ask", "ask", "ask", "ask"]);
});

test("the question never answers itself", () => {
  // A second tap beside the window would otherwise throw away what the first one asked about.
  assert.deepEqual(all({ dirty: true, asking: true }), ["back", "back", "stay", "stay"]);
});

test("an invitation link leaves only through the cross, because nobody sees it a second time", () => {
  assert.deepEqual(all({ once: true }), ["close", "stay", "stay", "stay"]);
});

test("nothing closes while something is on its way", () => {
  assert.deepEqual(all({ busy: true, dirty: true }), ["stay", "stay", "stay", "stay"]);
  assert.deepEqual(all({ busy: true, once: true }), ["stay", "stay", "stay", "stay"]);
});

test("a double tap is one tap, and a change of mind a moment later still counts", () => {
  const taps = tapGuard();
  assert.equal(taps("monday", 1_000), true);
  assert.equal(taps("monday", 1_180), false, "the second half of a double tap");
  assert.equal(taps("monday", 1_000 + TAP_PAUSE - 1), false);
  assert.equal(
    taps("monday", 1_000 + TAP_PAUSE),
    true,
    "counted from the tap that went through, not from the last one",
  );
  assert.equal(taps("thursday", 1_620), true, "two trainings, two answers, however fast");
});
