import test, { before, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import type { Inquiry, SiteSettings } from "../src/lib/types";

// Settings, contact form, mail errors and the daily cleanup through their real routes and the local store. Stand-ins
// replace Next.js request APIs, name resolution and the mail transport; data lives in a temporary folder, never .data.
const serverOnly = pathToFileURL(path.resolve("node_modules/server-only/empty.js")).href;
const root = mkdtempSync(path.join(tmpdir(), "ws-core-routes-"));
process.on("exit", () => rmSync(root, { recursive: true, force: true }));
const stub = (name: string, code: string) => {
  writeFileSync(path.join(root, name), code);
  return pathToFileURL(path.join(root, name)).href;
};
const stubs: Record<string, string> = {
  "server-only": serverOnly,
  "next/headers": stub(
    "next-headers.cjs",
    "const jar=new Map();exports.cookies=async()=>({has:name=>jar.has(name),get:name=>jar.has(name)?{name,value:jar.get(name)}:undefined,set:(name,value)=>{jar.set(name,value);},delete:name=>{jar.delete(name);}});exports.headers=async()=>new Headers();",
  ),
  "next/cache": stub(
    "next-cache.cjs",
    "exports.unstable_cache=fn=>fn;exports.revalidateTag=()=>{};exports.revalidatePath=()=>{};",
  ),
  "next/server": stub(
    "next-server.cjs",
    "exports.after=task=>globalThis.__core.after.push(task);exports.NextResponse=class extends Response{};",
  ),
  "node:dns/promises": stub("dns.cjs", "exports.lookup=async()=>globalThis.__core.lookup();"),
  nodemailer: stub(
    "nodemailer.cjs",
    "exports.default={createTransport:()=>({sendMail:message=>globalThis.__core.sendMail(message),close(){}})};exports.__esModule=true;",
  ),
};
// One failing step of the daily cleanup.
const analyticsStore = stub(
  "analytics-store.cjs",
  "exports.analytics={cleanup:async()=>{if(globalThis.__core.cleanupFails)throw new Error('fixture');}};",
);
registerHooks({
  resolve: (specifier, context, next) =>
    stubs[specifier]
      ? { url: stubs[specifier], shortCircuit: true }
      : specifier === "@/lib/server/analytics/store" && context.parentURL?.endsWith("/internal/cleanup/route.ts")
        ? { url: analyticsStore, shortCircuit: true }
        : next(specifier, context),
});
process.chdir(root);
process.env.ENCRYPTION_SECRET = "fixture-secret-for-core-routes-0000000000";
process.env.AUTH_SECRET = "fixture-secret-for-core-routes-0000000000";
process.env.CRON_SECRET = "fixture-cron-secret";
process.env.ADMIN_INITIAL_PASSWORD_HASH = "scrypt:v1:fixture:fixture";

const core = {
  after: [] as (() => Promise<unknown>)[],
  sent: [] as unknown[],
  cleanupFails: false,
  lookup: async () => [{ address: "203.0.113.10", family: 4 }],
  sendMail: async (message: unknown): Promise<{ accepted: string[] }> => {
    core.sent.push(message);
    return { accepted: ["ok"] };
  },
};
const defaults = { ...core };
(globalThis as unknown as { __core: typeof core }).__core = core;

type Route = typeof import("../src/app/api/admin/[...action]/route");
let admin: Route;
let db: typeof import("../src/lib/db");
before(async () => {
  db = await import("../src/lib/db");
  admin = await import("../src/app/api/admin/[...action]/route");
  const { authConfig, createSession } = await import("../src/lib/auth");
  await createSession(await authConfig());
});
beforeEach(async () => {
  Object.assign(core, defaults, { after: [], sent: [] });
  delete process.env.SMTP_ENABLED;
  await db.deleteCollection("settings");
  await db.deleteCollection("limit");
});
const send = async (method: "GET" | "PUT" | "POST", action: string, body?: unknown) => {
  const response = await admin[method](
    new Request("http://localhost/api/admin/" + action, {
      method,
      headers: { origin: "http://localhost", "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
  );
  return { status: response.status, body: await response.json() };
};
const smtp = {
  enabled: true,
  host: "smtp.example.org",
  port: 465,
  secure: true,
  user: "post@example.org",
  from: "post@example.org",
  to: "buero@example.org",
};
const put = (settings: SiteSettings) => send("PUT", "settings", { settings });
async function configured(): Promise<SiteSettings> {
  const { settings } = (await send("GET", "settings")).body;
  const saved = await put({ ...settings, smtp: { ...smtp, password: "geheim" } });
  assert.equal(saved.status, 200, JSON.stringify(saved.body));
  return saved.body.settings;
}

test("two open settings forms cannot overwrite each other", async () => {
  const opened = await configured();
  assert.equal(opened.smtp.passwordSet, true);
  const first = await put({ ...opened, retentionDays: 90 });
  assert.equal(first.status, 200);
  const second = await put({ ...opened, siteUrl: "https://example.org" });
  assert.equal(second.status, 409);
  assert.match(second.body.error, /inzwischen geändert/);
  assert.equal((await db.getSettings()).retentionDays, 90);
  // The answer of a save carries the revision for the next one; a form from before this version sends none.
  assert.equal((await put({ ...first.body.settings, retentionDays: 91 })).status, 200);
  const { revision: _revision, ...older } = first.body.settings;
  assert.equal((await put({ ...older, retentionDays: 92 })).status, 200);
});

test("the stored SMTP password stays with its server and account", async () => {
  const opened = await configured();
  const stored = (await db.getSettings()).smtp.password;
  for (const change of [{ host: "smtp.example.net" }, { user: "andere@example.org" }]) {
    const { status, body } = await put({ ...opened, smtp: { ...opened.smtp, ...change } });
    assert.equal(status, 400);
    assert.match(body.error, /SMTP-Passwort neu ein/);
  }
  assert.equal((await db.getSettings()).smtp.host, "smtp.example.org");
  const port = await put({ ...opened, smtp: { ...opened.smtp, port: 587, secure: false } });
  assert.equal(port.status, 200);
  assert.equal((await db.getSettings()).smtp.password, stored);
  const moved = await put({
    ...port.body.settings,
    smtp: { ...opened.smtp, host: "smtp.example.net", password: "neu" },
  });
  assert.equal(moved.status, 200);
  assert.notEqual((await db.getSettings()).smtp.password, stored);
  const removed = await put({
    ...moved.body.settings,
    smtp: { ...opened.smtp, enabled: false, host: "", user: "" },
  });
  assert.equal(removed.status, 200);
  assert.equal(removed.body.settings.smtp.passwordSet, false);
});

test("a test mail names the problem in plain words", async () => {
  await configured();
  const failing = async (code: string, stage: "lookup" | "sendMail") => {
    Object.assign(core, defaults, {
      [stage]: async () => {
        throw Object.assign(new Error("fixture"), { code });
      },
    });
    await db.deleteCollection("limit");
    return send("POST", "settings/test", {});
  };
  for (const [code, stage, status, message] of [
    ["ENOTFOUND", "lookup", 422, /nicht gefunden.*SMTP-Hostnamen/],
    ["EAI_AGAIN", "lookup", 503, /antwortet nicht/],
    ["EAUTH", "sendMail", 422, /Anmeldung abgelehnt/],
    ["ETIMEDOUT", "sendMail", 503, /antwortet nicht/],
    ["ESOCKET", "sendMail", 502, /Port und Verschlüsselung/],
  ] as const) {
    const result = await failing(code, stage);
    assert.equal(result.status, status, code);
    assert.match(result.body.error, message);
  }
});

test("SMTP_ENABLED=false stops every kind of mail", async () => {
  await configured();
  process.env.SMTP_ENABLED = "false";
  const mail = await import("../src/lib/mail");
  const inquiry = { id: "a", email: "a@example.org", createdAt: new Date().toISOString() } as Inquiry;
  assert.equal(await mail.notifyInquiry(inquiry), "not-configured");
  assert.equal(await mail.sendWithdrawalReceipt(inquiry), "not-configured");
  await assert.rejects(mail.sendCommerceMail({} as never), { status: 503 });
  await assert.rejects(mail.sendReservationMail({ to: "a@example.org", subject: "", text: "" }), { status: 503 });
  assert.match((await send("POST", "settings/test", {})).body.error, /SMTP_ENABLED=false/);
  assert.deepEqual(core.sent, []);
});

// co:mondi refuses the same message twice within an hour (src/lib/contact-limits.ts), so each one is its own.
let messages = 0;
async function contact() {
  const { POST } = await import("../src/app/api/contact/route");
  const response = await POST(
    new Request("http://localhost/api/contact", {
      method: "POST",
      headers: { origin: "http://localhost", "content-type": "application/json" },
      body: JSON.stringify({
        name: "Rosa Testperson",
        email: "rosa@example.org",
        phone: "",
        subject: "Anfrage",
        message: `Bitte melden Sie sich bei mir (${++messages}).`,
        consent: true,
        elapsedMs: 5000,
      }),
    }),
  );
  assert.equal(response.status, 201, await response.clone().text());
}
const status = async () => (await db.listRecords<Inquiry>("inquiries")).map(entry => entry.emailStatus);

test("an inquiry is stored and confirmed before the mail server is contacted", async () => {
  await configured();
  await contact();
  assert.deepEqual(core.sent, []);
  assert.deepEqual(await status(), ["pending"]);
  for (const task of core.after) await task();
  assert.equal(core.sent.length, 1);
  assert.deepEqual(await status(), ["sent"]);

  await db.deleteCollection("inquiries");
  Object.assign(core, { after: [], lookup: () => Promise.reject(new Error("fixture")) });
  await contact();
  for (const task of core.after) await task();
  assert.deepEqual(await status(), ["failed"]);

  await db.deleteCollection("inquiries");
  process.env.SMTP_ENABLED = "false";
  await contact();
  assert.deepEqual(await status(), ["not-configured"]);
});

test("one failing cleanup step does not stop the others and is reported at the end", async () => {
  const { GET } = await import("../src/app/api/internal/cleanup/route");
  const run = async () => {
    await db.setRecord("mcp-operations", "old", { createdAt: "2020-01-01T00:00:00.000Z" });
    await db.setRecord("mcp-operations", "new", { createdAt: new Date().toISOString() });
    await db.setRecord("mcp-audit", "old", { at: "2020-01-01T00:00:00.000Z" });
    return GET(
      new Request("http://localhost/api/internal/cleanup", {
        headers: { authorization: "Bearer fixture-cron-secret" },
      }),
    );
  };
  core.cleanupFails = true;
  const failed = await run();
  assert.equal(failed.status, 500);
  assert.equal((await failed.json()).ok, false);
  assert.equal(await db.getRecord("mcp-operations", "old"), null);
  assert.ok(await db.getRecord("mcp-operations", "new"));
  assert.equal(await db.getRecord("mcp-audit", "old"), null);
  core.cleanupFails = false;
  const done = await run();
  assert.equal(done.status, 200);
  assert.deepEqual(await done.json(), { ok: true });
});
