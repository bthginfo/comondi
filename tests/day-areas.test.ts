import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test, { mock } from "node:test";
import { holdOpen } from "../src/components/admin/day/hold-open";
import { holding, HOLD_MS, missedIn, onLeaving } from "../src/components/admin/day/use-held";
import { noteLine, signsOf, signText } from "../src/components/admin/day/menu-signs";
import { holdText } from "../src/components/admin/day/reservations";
import { keepNote, noteOf } from "../src/components/admin/shop/parcel-note";
import { nextStep, productsHeadline, waitsForUs } from "../src/components/admin/shop/shop-text";
import type { CommerceOrder } from "../src/lib/commerce/model";
import type { Booking } from "../src/lib/reservations/model";
import type { CommerceProduct } from "../src/lib/types";

const t = (text: string, values: Record<string, unknown> = {}) =>
  text.replace(/\{(\w+)\}/g, (_, key: string) => String(values[key]));
const now = new Date("2026-12-24T12:00:00Z");
const order = (kind: "physical" | "digital" | "service", values: Partial<CommerceOrder> = {}) =>
  ({
    createdAt: "2026-12-24T09:00:00Z",
    status: "paid",
    fulfillment: "unfulfilled",
    items: [{ kind }],
    mail: { status: "sent" },
    ...values,
  }) as unknown as CommerceOrder;

/** Writes into the note of a dish letter by letter, as the panel beside the card does, and then leaves the field. */
function noted(details: string, text: string) {
  const entered = signsOf(details);
  let line = details;
  for (let end = 1; end <= text.length; end += 1) {
    const typed = text.slice(0, end);
    line = noteLine(signsOf(line, entered), typed);
    assert.deepEqual(signsOf(line, entered), { ...entered, rest: typed }, `the signs moved at "${typed}"`);
  }
  return signText(signsOf(line));
}

test("a note on the card never turns into an allergen while it is written", () => {
  for (const text of ["Auf Vorbestellung", "Jahrgang 2022", "vegane Soße möglich", "Mandeln extra"]) {
    assert.equal(noted("", text), text);
    assert.deepEqual(signsOf(noted("", text)), { letters: [], words: [], rest: text });
    assert.equal(noted("a, g, vegetarisch", text), `a, g, vegetarisch, ${text}`);
  }
  assert.equal(noted("g", ", Natur"), "g, Natur", "a comma at the beginning is no text");
  assert.equal(
    noted("", "Kräuter, vegan"),
    "vegan, Kräuter",
    "a sign that was written out counts once the field is left",
  );
});

test("an order offers the one step that helps the buyer next", () => {
  const failed = { mail: { status: "failed" } } as Partial<CommerceOrder>;
  const step = (entry: CommerceOrder) => nextStep(entry, now.getTime());
  assert.equal(step(order("physical")), "send");
  assert.equal(step(order("physical", failed)), "send", "the parcel comes before the message");
  assert.equal(step(order("service")), "done");
  assert.equal(step(order("digital")), "document", "a download is released with the payment");
  assert.equal(step(order("digital", failed)), "mail", "the message carries the download");
  assert.equal(step(order("physical", { ...failed, fulfillment: "fulfilled" })), "mail");
  assert.equal(step(order("physical", { fulfillment: "fulfilled" })), "document");
  assert.equal(step(order("physical", { status: "pending" })), "open", "somebody may still be paying");
  assert.equal(step(order("physical", { status: "pending", createdAt: "2026-12-22T09:00:00Z" })), "release");
});

test("a table that is held beyond the evening is held without a time", () => {
  const clock = (instant: string) => ({
    date: instant.slice(0, 10),
    time: Number(instant.slice(11, 13)) * 60 + Number(instant.slice(14, 16)),
  });
  const say = (holdUntil: string) =>
    holdText(
      { status: "pending", date: "2026-12-24", time: "19:00", tableName: "Fenster 1", holdUntil } as Booking,
      now,
      clock,
      "de",
      t,
    );
  assert.equal(say("2026-12-24T17:30:00Z"), "Fenster 1 ist bis heute um 17:30 freigehalten.");
  assert.equal(say("2026-12-24T22:51:00Z"), "Fenster 1 ist dafür freigehalten.");
  assert.equal(say("2026-12-24T11:00:00Z"), "Fenster 1 ist nicht mehr freigehalten.");
});

test("samples are named as such above the products", () => {
  const product = (values: Partial<CommerceProduct>) =>
    ({ id: "1", title: "Vase", kind: "service", active: true, ...values }) as CommerceProduct;
  const state = (list: CommerceProduct[]) => productsHeadline(list, () => undefined, "de", t).state;
  assert.equal(state([product({}), product({ id: "2" })]), "");
  assert.match(state([product({ sample: true })]), /^Das sind Beispiele/);
  assert.match(state([product({ sample: true }), product({ id: "2" })]), /^Eins davon ist ein Beispiel/);
});

test("a decision still reaches the guest when the phone is locked or the view is left", async () => {
  const page = Object.assign(new EventTarget(), { visibilityState: "visible" });
  const said: string[] = [];
  const frame = new EventTarget();
  frame.addEventListener("cms:announce", event => said.push((event as CustomEvent<string>).detail));
  Object.assign(globalThis, { document: page, window: frame });
  mock.timers.enable({ apis: ["setTimeout"] });
  try {
    const sent: string[] = [];
    const answer: { lost?: string } = {};
    const hold = holding<string>(
      "area",
      async (id, decision, leaving) => {
        sent.push(`${id} ${decision}${leaving ? " leaving" : ""}`);
        return answer.lost;
      },
      () => undefined,
    );
    const stop = onLeaving(() => hold.flush(true));
    hold.decide("1", "confirm");
    hold.decide("2", "confirm");
    hold.undo("2");
    mock.timers.tick(HOLD_MS - 1);
    assert.deepEqual(sent, [], "it can still be taken back");
    page.dispatchEvent(new Event("visibilitychange"));
    assert.deepEqual(sent, [], "coming back is no decision");
    page.visibilityState = "hidden";
    page.dispatchEvent(new Event("visibilitychange"));
    assert.deepEqual(sent, ["1 confirm leaving"], "a locked phone does not get a second chance");
    frame.dispatchEvent(new Event("pagehide"));
    mock.timers.tick(HOLD_MS);
    assert.equal(sent.length, 1, "it is sent once");

    hold.decide("3", "decline");
    mock.timers.tick(HOLD_MS);
    assert.equal(sent[1], "3 decline");
    answer.lost = "Nicht gesendet.";
    hold.decide("4", "decline");
    hold.close();
    stop();
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(sent[2], "4 decline", "whoever leaves the view has decided");
    assert.deepEqual(said, ["Nicht gesendet."], "nobody is looking at the view any more");
    assert.equal(missedIn("area"), "Nicht gesendet.", "it stands there when somebody comes back");
    assert.equal(missedIn("area"), undefined, "but only once");
  } finally {
    mock.timers.reset();
    for (const name of ["document", "window"]) Reflect.deleteProperty(globalThis, name);
  }
});

test("a line of the card stays open until the click has arrived, so the button under the pointer does not move", t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const page = new EventTarget();
  const attributes = new Set<string>();
  const line = {
    setAttribute: (name: string) => attributes.add(name),
    removeAttribute: (name: string) => attributes.delete(name),
  };
  let written = [line];
  const root = { ownerDocument: page, querySelectorAll: () => written } as unknown as HTMLElement;
  const stop = holdOpen(root, ":focus-within");
  const say = (name: string) => page.dispatchEvent(new Event(name));
  const open = () => attributes.has("data-held");

  say("pointerdown");
  written = []; // the press takes the focus away
  assert.ok(open());
  say("pointerup");
  assert.ok(open(), "the click comes after the pointer is lifted");
  say("click");
  assert.ok(!open());

  written = [line];
  say("pointerdown");
  say("pointerup");
  t.mock.timers.tick(500);
  assert.ok(!open(), "a press without a click ends as well");
  say("pointerdown");
  say("pointercancel");
  assert.ok(!open(), "a finger that scrolls holds nothing");
  say("pointerdown");
  stop();
  assert.ok(!open());
  say("pointerdown");
  assert.ok(!open(), "nothing listens once the card is gone");

  const styles = readFileSync("src/components/admin/day/menu-paper.module.css", "utf8");
  assert.equal(styles.match(/focus-within[^{]*\.about,[^{]*focus-within[^{]*\.intro \{/g)?.length, 2);
  for (const rule of styles.match(/focus-within[^{]*\.about,[^{]*focus-within[^{]*\.intro \{/g)!)
    assert.equal(rule.match(/\[data-held\]/g)?.length, 2, rule);
});

test("only what somebody still has to do counts as waiting in the shop", () => {
  assert.equal(waitsForUs(order("physical")), true);
  assert.equal(waitsForUs(order("service")), true);
  assert.equal(waitsForUs(order("digital")), false, "nobody has to send a download");
  assert.equal(waitsForUs(order("digital", { mail: { status: "failed" } } as Partial<CommerceOrder>)), true);
  assert.equal(
    waitsForUs(order("digital", { items: [{ kind: "digital" }, { kind: "physical" }] } as Partial<CommerceOrder>)),
    true,
    "the parcel beside the download has to go out",
  );
  assert.equal(waitsForUs(order("physical", { fulfillment: "fulfilled" })), false);
});

test("a tracking number that was typed is still there when the order is opened again", () => {
  const parcel = order("physical", { id: "parcel" });
  assert.equal(noteOf(parcel), "");
  keepNote("parcel", "00340 1234");
  assert.equal(noteOf(parcel), "00340 1234");
  assert.equal(noteOf(order("physical", { id: "other", tracking: "7" })), "7", "each order has its own");
  keepNote("parcel", "");
  assert.equal(noteOf({ ...parcel, tracking: "old" }), "", "an emptied field stays empty");
  keepNote("parcel");
  assert.equal(noteOf({ ...parcel, tracking: "old" }), "old", "once it is sent, the order knows it");
});

test("the assistant counts the orders that wait as the shop does", () => {
  for (const file of ["src/lib/server/assistant/service.ts", "src/lib/server/agents/help.ts"])
    assert.match(readFileSync(file, "utf8"), /unfulfilledPaid: store\?\.orders\?\.filter\(waitsForUs\)\.length/, file);
});

test("what visitors see in the calendar and the installed apps speak the language of the website", () => {
  // A German website may have "en" in `defaultWebsiteLanguage`: the field only orders two languages.
  for (const file of [
    "src/components/admin/day/visitor-window.tsx",
    "src/components/admin/day/visitor-table.tsx",
    "src/app/admin/manifest.webmanifest/route.ts",
    "src/app/members/manifest.webmanifest/route.ts",
  ]) {
    const source = readFileSync(file, "utf8");
    assert.match(source, /studioLanguage\(config\)/, file);
    assert.doesNotMatch(source, /defaultWebsiteLanguage/, file);
  }
});
