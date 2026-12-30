import test, { before } from "node:test";
import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire, registerHooks } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

// Appointments, reservations and proposals through their real routes and services, with a recording mail module and an
// empty temporary data directory (see withdrawal-limits.test.ts). Work passed to after() is collected and run here.
const serverOnly = pathToFileURL(path.resolve("node_modules/server-only/empty.js")).href;
const nextServerFile = createRequire(import.meta.url).resolve("next/server");
const root = mkdtempSync(path.join(tmpdir(), "ws-owner-notices-"));
process.on("exit", () => rmSync(root, { recursive: true, force: true }));
const stub = (name: string, source: string) => {
  writeFileSync(path.join(root, name), source);
  return pathToFileURL(path.join(root, name)).href;
};
const stubs: Record<string, string> = {
  "server-only": serverOnly,
  "next/cache": stub(
    "next-cache.cjs",
    "const tags=globalThis.__tags=[];exports.unstable_cache=fn=>fn;exports.revalidateTag=tag=>{tags.push(tag)};exports.revalidatePath=()=>{};",
  ),
  "next/server": stub(
    "next-server.cjs",
    `const real=require(${JSON.stringify(nextServerFile)});const jobs=globalThis.__after=[];exports.NextResponse=real.NextResponse;exports.NextRequest=real.NextRequest;exports.after=job=>{jobs.push(job)};`,
  ),
};
const mailStub = stub(
  "mail.cjs",
  "const sent=globalThis.__mails=[];exports.sendReservationMail=async mail=>{if(globalThis.__mailFails)throw new Error('SMTP');sent.push(mail)};",
);
registerHooks({
  resolve(specifier, context, next) {
    if (stubs[specifier]) return { url: stubs[specifier], shortCircuit: true };
    const resolved = next(specifier, context);
    return resolved.url.endsWith("/src/lib/mail.ts") ? { url: mailStub, shortCircuit: true } : resolved;
  },
});
process.chdir(root);

const shared = globalThis as unknown as {
  __mails: { to: string; subject: string; text: string }[];
  __after: (() => unknown)[];
  __tags: string[];
  __mailFails?: boolean;
};
const settle = async () => {
  for (const job of shared.__after.splice(0)) await job();
};
const post = (route: { POST: (request: Request) => Promise<Response> }, body: unknown) =>
  route.POST(
    new Request("http://localhost/api", {
      method: "POST",
      body: JSON.stringify(body),
      headers: {
        origin: "http://localhost",
        "content-type": "application/json",
        "x-vercel-forwarded-for": "203.0.113.9",
      },
    }),
  );
let db: typeof import("../src/lib/db");

before(async () => {
  db = await import("../src/lib/db");
  const { RESERVATION_DAYS } = await import("../src/lib/reservations/model");
  await db.getState();
  const file = path.join(root, ".data", "cms.json");
  const store = JSON.parse(readFileSync(file, "utf8"));
  store.state.published.config.modules = {
    ...store.state.published.config.modules,
    consultations: { enabled: true },
    reservations: {
      enabled: true,
      settings: {
        timeZone: "Europe/Berlin",
        interval: 30,
        minNotice: 60,
        advanceDays: 45,
        holdHours: 12,
        tables: [{ id: "t1", name: "Tisch 1", capacity: 4, active: true }],
        windows: RESERVATION_DAYS.map((day, index) => ({
          id: "w" + index,
          day,
          start: "12:00",
          end: "20:00",
          duration: 60,
        })),
        closures: [],
      },
    },
  };
  writeFileSync(file, JSON.stringify(store));
  const settings = await db.getSettings();
  await db.setRecord("settings", "site", {
    ...settings,
    siteUrl: "https://example.test",
    smtp: { ...settings.smtp, enabled: true, from: "web@example.test", to: "owner@example.test" },
  });
});

test("a reservation request reaches the owner once, without the guest's details", async () => {
  const route = await import("../src/app/api/reservations/route");
  const date = new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10);
  const body = {
    requestId: randomUUID(),
    date,
    time: "13:00",
    party: 2,
    name: "Rosa Testperson",
    email: "rosa@example.org",
    note: "Fensterplatz",
    language: "de",
  };
  const first = await post(route, body);
  assert.equal(first.status, 201, JSON.stringify(await first.clone().json()));
  assert.equal((await post(route, body)).status, 201);
  await settle();
  const mails = shared.__mails.splice(0);
  assert.equal(mails.length, 1);
  assert.equal(mails[0].to, "owner@example.test");
  assert.match(mails[0].text, /13:00 Uhr/);
  assert.match(mails[0].text, /https:\/\/example\.test\/admin\?view=reservations/);
  assert.doesNotMatch(mails[0].text, /Rosa|rosa@|Fensterplatz/);
  // A mail server that is down does not touch the request.
  shared.__mailFails = true;
  assert.equal((await post(route, { ...body, requestId: randomUUID(), time: "15:00" })).status, 201);
  await settle();
  shared.__mailFails = false;
});

test("the host can cancel a booking; the guest is told and the slot is gone", async () => {
  const service = await import("../src/lib/consultations/service");
  const publicRoute = await import("../src/app/api/consultations/route");
  const slot = (minutes: number) => ({
    id: randomUUID(),
    start: new Date(Date.now() + minutes * 60000).toISOString(),
    minutes: 20,
  });
  const [booked, open] = [slot(1440), slot(2880)];
  await db.setRecord("consultations", "main", { slots: [booked, open], bookings: [] });
  await service.bookAppointment({
    slotId: booked.id,
    name: "Rosa Testperson",
    email: "rosa@example.org",
    language: "en",
    consent: true,
    website: "",
  } as unknown as Parameters<typeof service.bookAppointment>[0]);
  await settle();
  shared.__mails.length = 0;
  const [booking] = (await service.adminAppointments()).bookings;
  await assert.rejects(service.cancelAppointment(booking.id, booking.version + 1), /geändert/);
  await service.cancelAppointment(booking.id, booking.version);
  const after = await service.adminAppointments();
  assert.equal(after.bookings[0].status, "cancelled");
  assert.equal(after.bookings[0].delivery.guest, "sent");
  assert.deepEqual(
    after.slots.map(entry => entry.id),
    [open.id],
  );
  assert.deepEqual(
    shared.__mails.map(mail => mail.to),
    ["rosa@example.org"],
  );
  assert.match(shared.__mails[0].text, /Your appointment was cancelled/);
  assert.doesNotMatch(shared.__mails[0].text, /https?:/);
  await assert.rejects(service.cancelAppointment(booking.id, booking.version + 1), /geändert/);
  shared.__mails.length = 0;
  const slots = (await (await publicRoute.GET(new Request("http://localhost/api"))).json()).slots as { id: string }[];
  assert.deepEqual(
    slots.map(entry => entry.id),
    [open.id],
  );
});

test("a decided proposal stays readable after its deadline and the owner hears about the decision once", async () => {
  const route = await import("../src/app/api/proposals/route");
  const { digest } = await import("../src/lib/security");
  const id = randomUUID(),
    secret = randomBytes(32).toString("base64url");
  const proposal = {
    kind: "offer",
    status: "offered",
    revision: 1,
    title: "Neue Website",
    description: "Gestaltung und Umsetzung",
    priceCents: 100000,
    expiresAt: new Date(Date.now() + 60000).toISOString(),
    tokenHash: digest(secret),
  };
  await db.setRecord("inquiries", id, {
    id,
    name: "Rosa",
    status: "new",
    createdAt: new Date().toISOString(),
    proposal,
  });
  const key = id + "." + secret;
  for (let click = 0; click < 2; click++) assert.equal((await post(route, { key, action: "accept" })).status, 200);
  await settle();
  assert.deepEqual(
    shared.__mails.splice(0).map(mail => mail.subject),
    ["Vorschlag angenommen"],
  );
  const past = new Date(Date.now() - 60000).toISOString();
  const stored = (await db.getRecord<{ proposal: object }>("inquiries", id))!;
  await db.setRecord("inquiries", id, { ...stored, proposal: { ...stored.proposal, expiresAt: past } });
  const read = await post(route, { key, action: "read" });
  assert.equal(read.status, 200);
  assert.equal((await read.json()).proposal.status, "accepted");
  await db.setRecord("inquiries", id, { ...stored, proposal: { ...proposal, expiresAt: past } });
  assert.equal((await post(route, { key, action: "read" })).status, 410);
});
