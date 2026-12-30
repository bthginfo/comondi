import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import {
  campaignInput,
  commandInput,
  defaultDesign,
  subscribeInput,
  type Mail,
  type State,
} from "../src/lib/newsletter/model";
import { createNewsletter } from "../src/lib/newsletter/service";
import { newsletterActionPage, renderCampaign } from "../src/lib/newsletter/render";
import { submittedToken } from "../src/lib/newsletter/http";
import { standsStill } from "../src/components/admin/newsletter/issues";

const brand = {
  name: "Beispielwerk",
  legalName: "Beispiel GmbH",
  origin: "https://example.test",
  address: "Musterweg 1, Musterstadt",
  email: "info@example.test",
};
function fixture({ ready = true } = {}) {
  let state: State | null = null,
    clock = new Date("2026-11-02T10:00:00Z");
  const mail: Mail[] = [];
  let transmit: ((message: Mail) => Promise<unknown>) | undefined;
  const newsletter = createNewsletter({
    read: async () => structuredClone(state),
    mutate: async change => {
      state = change(structuredClone(state));
      return structuredClone(state);
    },
    ready: async () => ready,
    brand: async () => brand,
    now: () => clock,
    mail: async message => {
      mail.push(message);
      return transmit?.(message);
    },
  });
  const subscribe = (email: string, groupId?: string, source = "/updates") =>
    newsletter.subscribe(subscribeInput.parse({ email, consent: true, source, groupId }));
  const token = () =>
    new URL(
      mail.at(-1)!.text.match(/https:\/\/example\.test\/api\/newsletter\/confirm\?token=[a-f0-9]{64}/)![0],
    ).searchParams.get("token")!;
  const enable = () =>
    newsletter.command({ action: "settings", settings: { revision: 0, enabled: true, provider: "Beispiel Mail" } });
  const draft = async (groupIds: string[] = []) => {
    const campaign = campaignInput.parse({
      id: randomUUID(),
      revision: 0,
      subject: "Neu aus dem Studio",
      preview: "Ein Update",
      design: defaultDesign,
      groupIds,
      tagLinks: true,
      blocks: [
        { id: randomUUID(), type: "text", heading: "Neuigkeiten", body: "Guten Tag!" },
        { id: randomUUID(), type: "button", label: "Ansehen", href: "/angebote" },
      ],
    });
    await newsletter.command({ action: "campaign", campaign });
    return campaign.id;
  };
  return {
    newsletter,
    mail,
    subscribe,
    token,
    enable,
    draft,
    get state() {
      return state;
    },
    advance: (hours: number) => (clock = new Date(+clock + hours * 3600_000)),
    setTransport: (callback: typeof transmit) => {
      transmit = callback;
    },
  };
}

test("Double-opt-in, group targeting, expiry and disclosure use only the configured site", async () => {
  const f = fixture();
  assert.equal(await f.newsletter.disclosure(), null);
  assert.equal((await f.newsletter.publicInfo()).enabled, false);
  await assert.rejects(f.subscribe("one@example.test"), /nicht verfügbar/);
  await f.enable();
  const group = randomUUID();
  await f.newsletter.command({
    action: "group",
    group: { id: group, name: "Studio-Updates", public: true, revision: 0 },
  });
  assert.deepEqual(await f.newsletter.publicInfo(group), { enabled: true, group: "Studio-Updates" });
  await f.subscribe("one@example.test", group);
  const token = f.token();
  assert.equal(f.mail.length, 1);
  assert.equal(f.mail[0].unsubscribe, undefined);
  assert.equal(f.state!.subscribers[0].status, "pending");
  assert(!JSON.stringify(f.state).includes(token));
  await f.subscribe("one@example.test", group);
  assert.equal(f.mail.length, 1);
  assert.equal(await f.newsletter.confirm(token), true);
  assert.equal(await f.newsletter.confirm(token), true);
  assert.deepEqual((await f.newsletter.workspace()).subscribers[0].groupIds, [group]);
  await f.subscribe("two@example.test");
  const expiring = f.token();
  f.advance(49);
  assert.equal(await f.newsletter.confirm(expiring), false);
  assert.equal(f.state!.subscribers.length, 1);
  assert((await f.newsletter.disclosure())?.paragraphs.join(" ").includes("Beispiel Mail"));
  const { totals } = await f.newsletter.stats("2026-11-02", "2026-11-02");
  assert.deepEqual(totals, { requested: 2, confirmed: 1, sent: 0, unsubscribed: 0 });
});

test("Delivery claims are exclusive, withdrawals invalidate snapshots and finished jobs retain aggregate status", async () => {
  const f = fixture();
  await f.enable();
  for (const email of ["one@example.test", "two@example.test", "three@example.test"]) {
    await f.subscribe(email);
    assert.equal(await f.newsletter.confirm(f.token()), true);
  }
  const id = await f.draft();
  const request = { action: "queue" as const, id, revision: 1, confirmedCount: 3 };
  await assert.rejects(f.newsletter.command({ ...request, confirmedCount: 2 }), /Empfängerkreis/);
  await f.newsletter.command(request);
  const second = f.state!.subscribers[1].unsubscribeKey!;
  assert.equal(await f.newsletter.unsubscribe(second), true);
  let signal!: () => void, release!: () => void;
  const started = new Promise<void>(resolve => {
    signal = resolve;
  });
  const gate = new Promise<void>(resolve => {
    release = resolve;
  });
  f.setTransport(async message => {
    if (message.to === "one@example.test") {
      signal();
      await gate;
    }
    if (message.to === "three@example.test") throw new Error("SMTP disconnected after DATA");
  });
  const first = f.newsletter.pump();
  await started;
  assert.deepEqual(await f.newsletter.pump(), { remaining: true, busy: true });
  release();
  assert.deepEqual(await first, { remaining: false, busy: false });
  const delivery = f.mail.filter(message => message.unsubscribe);
  assert.deepEqual(
    delivery.map(message => message.to),
    ["one@example.test", "three@example.test"],
  );
  assert(delivery[0].html.includes("utm_source=newsletter"));
  assert(delivery[0].html.includes("Newsletter abmelden"));
  const campaign = (await f.newsletter.workspace()).campaigns[0];
  assert.equal(campaign.status, "finished");
  assert.equal(campaign.audience, 3);
  assert.equal(campaign.counts.sent, 1);
  assert.equal(campaign.counts.skipped, 1);
  assert.equal(campaign.counts.uncertain, 1);
  assert.equal(f.state!.campaigns[0].deliveries.length, 0);
  assert(!JSON.stringify(await f.newsletter.workspace()).includes(second));
  assert.deepEqual((await f.newsletter.stats("2026-11-02", "2026-11-02")).totals, {
    requested: 3,
    confirmed: 3,
    sent: 1,
    unsubscribed: 1,
  });
});

test("Mail preview escapes copy, excludes non-owned image URLs and scanner GETs have no side effects", async () => {
  const campaign = campaignInput.parse({
    id: randomUUID(),
    revision: 0,
    subject: "<text>",
    preview: "A&B",
    design: defaultDesign,
    groupIds: [],
    tagLinks: true,
    blocks: [
      { id: randomUUID(), type: "text", heading: "<script>ignore</script>", body: "A&B" },
      { id: randomUUID(), type: "image", src: "https://tracker.example/one.png", alt: "Extern" },
      { id: randomUUID(), type: "button", href: "https://example.org/", label: "Auswärts" },
    ],
  });
  const token = "1".repeat(64),
    url = brand.origin + "/api/newsletter/unsubscribe?token=" + token;
  const email = renderCampaign(campaign, brand, url);
  assert(email.html.includes("&lt;script&gt;"));
  assert(!email.html.includes("<script>"));
  assert(!email.html.includes("tracker.example"));
  assert(!email.html.includes("utm_source="));
  const response = newsletterActionPage("unsubscribe", token);
  assert.equal(response.headers.get("Referrer-Policy"), "no-referrer");
  assert.match(await response.text(), /<form method="post">/);
  const request = () =>
    new Request(url, { method: "POST", body: new URLSearchParams({ "List-Unsubscribe": "One-Click" }) });
  assert.equal(await submittedToken(request(), true), token);
  assert.equal(await submittedToken(request(), false), "");
});

async function queued(f: ReturnType<typeof fixture>, emails: string[]) {
  await f.enable();
  for (const email of emails) {
    await f.subscribe(email);
    await f.newsletter.confirm(f.token());
  }
  const id = await f.draft();
  await f.newsletter.command({ action: "queue", id, revision: 1, confirmedCount: emails.length });
  f.mail.length = 0;
  return () => f.state!.campaigns.find(campaign => campaign.id === id)!;
}
const smtpError = (fields: object) => Object.assign(new Error("SMTP"), fields);

test("a mail server that is down pauses the issue, and every recipient still gets it exactly once", async () => {
  const f = fixture();
  const campaign = await queued(f, ["one@example.test", "two@example.test", "three@example.test"]);
  let failure: Error | undefined;
  f.setTransport(async message => {
    if (failure && message.to !== "one@example.test") throw failure;
  });
  failure = smtpError({ code: "ESOCKET", syscall: "connect", command: "CONN" });
  const first = await f.newsletter.pump();
  assert.deepEqual(first, { remaining: true, busy: false, delay: 300 });
  assert.deepEqual(
    campaign().deliveries.map(delivery => delivery.status),
    ["sent", "queued", "queued"],
  );
  assert((await f.newsletter.workspace()).pausedUntil);
  // Nobody is contacted before the pause ends.
  const attempts = f.mail.length;
  assert.equal((await f.newsletter.pump()).remaining, true);
  assert.equal(f.mail.length, attempts);
  failure = undefined;
  f.advance(1);
  assert.deepEqual(await f.newsletter.pump(), { remaining: false, busy: false });
  assert.equal(campaign().status, "finished");
  assert.equal(campaign().totals?.sent, 3);
  assert.equal(f.mail.filter(message => message.to === "one@example.test").length, 1);
});

test("an outage of several days costs no recipient the issue, one message refused at DATA does not block the rest", async () => {
  const f = fixture();
  const campaign = await queued(f, ["one@example.test", "two@example.test"]);
  let failure: Error | undefined = smtpError({ code: "EAUTH", responseCode: 535, command: "AUTH PLAIN" });
  f.setTransport(async () => {
    if (failure) throw failure;
  });
  const delays: (number | undefined)[] = [];
  for (let run = 0; run < 18; run++) {
    delays.push((await f.newsletter.pump()).delay);
    f.advance(4);
  }
  assert.deepEqual(delays.slice(0, 6), [300, 900, 3600, 14400, 14400, 14400]);
  assert.deepEqual(
    campaign().deliveries.map(delivery => delivery.status),
    ["queued", "queued"],
  );
  failure = undefined;
  await f.newsletter.pump();
  assert.equal(campaign().totals?.sent, 2);
  assert.equal(f.state!.pauses, undefined);

  const g = fixture();
  const refused = await queued(g, ["one@example.test", "two@example.test"]);
  g.setTransport(async message => {
    if (message.to === "one@example.test") throw smtpError({ code: "EMESSAGE", command: "DATA", responseCode: 451 });
  });
  for (let run = 0; run < 7; run++) {
    await g.newsletter.pump();
    g.advance(5);
  }
  assert.equal(refused().totals?.failed, 1);
  assert.equal(refused().totals?.sent, 1);
});

test("a temporarily refused address is retried on its own and fails after five attempts", async () => {
  const f = fixture();
  const campaign = await queued(f, ["busy@example.test", "gone@example.test", "fine@example.test"]);
  f.setTransport(async message => {
    if (message.to === "busy@example.test")
      throw smtpError({ code: "EENVELOPE", command: "RCPT TO", responseCode: 451 });
    if (message.to === "gone@example.test")
      throw smtpError({ code: "EENVELOPE", command: "RCPT TO", responseCode: 550 });
  });
  await f.newsletter.pump();
  assert.deepEqual(
    campaign().deliveries.map(delivery => delivery.status),
    ["queued", "failed", "sent"],
  );
  assert.equal((await f.newsletter.workspace()).pausedUntil, undefined);
  for (let run = 0; run < 6; run++) {
    f.advance(5);
    await f.newsletter.pump();
  }
  assert.equal(campaign().totals?.failed, 2);
  assert.equal(campaign().status, "finished");
  assert.equal(f.mail.filter(message => message.to === "busy@example.test").length, 5);
  assert.equal(f.mail.filter(message => message.to !== "busy@example.test").length, 2);
});

test("resuming in the CMS retries at once; an unclear result is never repeated", async () => {
  const f = fixture();
  const campaign = await queued(f, ["one@example.test"]);
  let failure: Error | undefined = smtpError({ code: "EAUTH", responseCode: 535, command: "AUTH PLAIN" });
  f.setTransport(async () => {
    if (failure) throw failure;
  });
  await f.newsletter.pump();
  await f.newsletter.resume();
  failure = smtpError({ code: "ECONNECTION", command: "CONN" });
  await f.newsletter.pump();
  assert.equal(campaign().totals?.uncertain, 1);
  failure = undefined;
  f.advance(24);
  await f.newsletter.resume();
  await f.newsletter.pump();
  assert.equal(f.mail.length, 2);
});

test("a run that broke off half way is recognised from its own times, and sending on reaches everybody once", async () => {
  const f = fixture();
  await f.enable();
  const emails = ["one", "two", "three", "four", "five"].map(name => name + "@example.test");
  for (const email of emails) {
    await f.subscribe(email);
    await f.newsletter.confirm(f.token());
  }
  const id = await f.draft();
  await f.newsletter.command({ action: "queue", id, revision: 1, confirmedCount: 5 });
  // The first run sends three mails; the call that should wake the next one never arrives.
  assert.equal((await f.newsletter.pump()).remaining, true);
  const issue = async () => (await f.newsletter.workspace()).campaigns[0];
  const released = await issue();
  assert.equal(released.counts.sent, 3);
  assert.equal(released.movedAt, "2026-11-02T10:00:00.000Z");
  assert.equal(released.dueAt, undefined, "the others wait for nothing but the next run");
  const later = (minutes: number) => Date.parse(released.movedAt!) + minutes * 60_000;
  assert.equal(standsStill([released], 0, later(5)), false);
  assert.equal(standsStill([released], 0, later(30)), true);
  f.advance(0.5);
  await f.newsletter.resume();
  await f.newsletter.pump();
  const done = await issue();
  assert.equal(done.status, "finished");
  assert.equal(done.movedAt, undefined, "only an issue on its way has a last move");
  assert.equal(standsStill([done], 0, later(60)), false);
  assert.deepEqual(
    f.mail
      .filter(message => message.unsubscribe)
      .map(message => message.to)
      .sort(),
    [...emails].sort(),
  );
});

test("a confirmed subscriber can join another group without a new subscription", async () => {
  const f = fixture();
  await f.enable();
  const [first, second] = [randomUUID(), randomUUID()];
  for (const [id, name] of [
    [first, "Studio"],
    [second, "Shop"],
  ])
    await f.newsletter.command({ action: "group", group: { id, name, public: true, revision: 0 } });
  await f.subscribe("one@example.test", first);
  await f.newsletter.confirm(f.token());
  const before = structuredClone(f.state!.subscribers[0]);
  // Already a member, or no group asked for: nothing to confirm.
  await f.subscribe("one@example.test", first);
  await f.subscribe("one@example.test");
  assert.equal(f.mail.length, 1);
  await f.subscribe("one@example.test", second);
  assert.equal(f.mail.length, 2);
  assert.deepEqual(f.state!.subscribers[0].groupIds, [first]);
  const token = f.token();
  assert.equal(await f.newsletter.confirm(token), true);
  assert.equal(await f.newsletter.confirm(token), true);
  const [person] = f.state!.subscribers;
  assert.deepEqual(person.groupIds, [first, second]);
  assert.deepEqual(person.consent, before.consent);
  assert.equal(person.unsubscribeKey, before.unsubscribeKey);
  assert.equal(person.groupConsents?.[0].groupId, second);
  const { totals } = await f.newsletter.stats("2026-11-02", "2026-11-02");
  assert.deepEqual(totals, { requested: 1, confirmed: 1, sent: 0, unsubscribed: 0 });
});

test("a signup on an English page gets its mails and link pages in English, a German one stays German", async () => {
  const f = fixture();
  await assert.rejects(f.subscribe("early@example.test", undefined, "/en/updates"), /currently not available/);
  await f.enable();
  await f.subscribe("german@example.test");
  assert.equal(f.mail[0].subject, "Newsletter-Anmeldung bestätigen");
  assert.match(f.mail[0].html, /<html lang="de">[\s\S]*Zur Bestätigung/);
  assert.doesNotMatch(f.mail[0].text, /lang=/);
  const german = f.token();
  assert.equal(await f.newsletter.languageFor(german), "de");
  await f.newsletter.confirm(german);

  await f.subscribe("english@example.test", undefined, "/en/updates");
  assert.equal(f.mail[1].subject, "Confirm your newsletter subscription");
  assert.match(f.mail[1].html, /<html lang="en">[\s\S]*Confirm subscription/);
  assert.match(f.mail[1].text, /confirm\?token=[a-f0-9]{64}&lang=en/);
  assert.doesNotMatch(f.mail[1].text, /Anmeldung|gültig/);
  const english = f.token();
  // Known before and after the confirmation, so links without the language parameter work as well.
  assert.equal(await f.newsletter.languageFor(english), "en");
  await f.newsletter.confirm(english);
  assert.equal(await f.newsletter.languageFor(english), "en");
  assert.equal(f.state!.subscribers[1].consent?.version, "newsletter-en-v1");
  assert.equal(await f.newsletter.languageFor(f.state!.subscribers[1].unsubscribeKey!), "en");
  assert.equal(await f.newsletter.languageFor("0".repeat(64)), "de");

  const id = await f.draft();
  await f.newsletter.command({ action: "queue", id, revision: 1, confirmedCount: 2 });
  await f.newsletter.pump();
  const issue = (to: string) => f.mail.find(message => message.to === to && message.unsubscribe)!;
  assert.match(issue("german@example.test").text, /Newsletter abmelden · /);
  assert.doesNotMatch(issue("german@example.test").unsubscribe!, /lang=/);
  assert.match(issue("english@example.test").html, />Unsubscribe from the newsletter<\/a>/);
  assert.match(issue("english@example.test").unsubscribe!, /&lang=en$/);
});

test("the pages behind newsletter links are complete in both languages", async () => {
  for (const action of ["confirm", "unsubscribe"] as const)
    for (const result of [undefined, true, false]) {
      const english = await newsletterActionPage(action, "1".repeat(64), result, "en").text();
      assert.match(english, /<html lang="en">/);
      assert.doesNotMatch(english, /[äöüß]|abmelden|abonnieren|Zur Website|Ihre|Link ist/);
      assert.match(
        await newsletterActionPage(action, "1".repeat(64), result).text(),
        /<html lang="de">[\s\S]*Zur Website/,
      );
    }
});

test("a test goes to the own stored address only and changes neither readers nor the issue", async () => {
  const f = fixture();
  // No address, text or recipient can be handed over from the browser.
  const id = await f.draft();
  assert.deepEqual(commandInput.parse({ action: "test", id, revision: 1, to: "other@example.test" }), {
    action: "test",
    id,
    revision: 1,
  });
  const before = structuredClone(f.state);
  let asked = 0;
  await f.newsletter.sendTest({ id, revision: 1 }, async () => void asked++);
  assert.equal(asked, 1);
  assert.equal(f.mail.length, 1);
  assert.equal(f.mail[0].to, brand.email);
  assert.equal(f.mail[0].subject, "Test: Neu aus dem Studio");
  assert.equal(f.mail[0].unsubscribe, undefined);
  assert.match(f.mail[0].html, /Guten Tag!/);
  assert.deepEqual(f.state, before);

  // An older version, an unfinished issue and a used up limit send nothing.
  await assert.rejects(f.newsletter.sendTest({ id, revision: 2 }), /inzwischen geändert/);
  await assert.rejects(
    f.newsletter.sendTest({ id, revision: 1 }, async () => {
      throw new Error("limit");
    }),
    /limit/,
  );
  const { subject, preview, design, groupIds, tagLinks } = before!.campaigns[0];
  const empty = { id: randomUUID(), revision: 0, subject, preview, design, groupIds, tagLinks, blocks: [] };
  await f.newsletter.command({ action: "campaign", campaign: empty });
  await assert.rejects(
    f.newsletter.sendTest({ id: empty.id, revision: 1 }, async () => void asked++),
    /mindestens einen Textblock/,
  );
  assert.equal(asked, 1);
  assert.equal(f.mail.length, 1);

  const closed = fixture({ ready: false });
  const waiting = await closed.draft();
  await assert.rejects(closed.newsletter.sendTest({ id: waiting, revision: 1 }), /zuerst den Mailversand/);
  assert.equal(closed.mail.length, 0);
});
