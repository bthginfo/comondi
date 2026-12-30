import test, { before } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

// A forgotten club password and a play deleted in the Coach Studio, tested through the real routes. As in
// club-login-limits.test.ts the server-only modules are stand-ins and the data lies in an empty temporary directory.

const serverOnly = pathToFileURL(path.resolve("node_modules/server-only/empty.js")).href;
const root = mkdtempSync(path.join(tmpdir(), "ws-club-reset-"));
process.on("exit", () => rmSync(root, { recursive: true, force: true }));
process.env.WS_LOCAL_DATA_DIR = root;
const stub = (name: string, code: string) => {
  writeFileSync(path.join(root, name), code);
  return pathToFileURL(path.join(root, name)).href;
};
const nextHeaders = stub(
  "next-headers.cjs",
  "const jar=globalThis.__clubCookies=new Map();exports.cookies=async()=>({get:name=>jar.has(name)?{name,value:jar.get(name)}:undefined,set:(name,value)=>{jar.set(name,value);},delete:name=>{jar.delete(name);}});exports.headers=async()=>new Headers();",
);
const nextCache = stub(
  "next-cache.cjs",
  "exports.unstable_cache=fn=>fn;exports.revalidateTag=()=>{};exports.revalidatePath=()=>{};",
);
registerHooks({
  resolve: (specifier, context, next) =>
    specifier === "server-only"
      ? { url: serverOnly, shortCircuit: true }
      : specifier === "next/headers"
        ? { url: nextHeaders, shortCircuit: true }
        : specifier === "next/cache"
          ? { url: nextCache, shortCircuit: true }
          : next(specifier, context),
});

type Directory = import("../src/lib/club/data").ClubDirectory;
const jar = () => (globalThis as unknown as { __clubCookies: Map<string, string> }).__clubCookies;
const password = "vereins-passwort-1";
let db: typeof import("../src/lib/db");
let club: typeof import("../src/app/api/club/[...action]/route");
let coach: typeof import("../src/app/api/coach/plays/[id]/route");
let hash = "";

const account = (name: string, role: "admin" | "member") => ({
  id: randomUUID(),
  revision: 1,
  name,
  email: name.toLowerCase() + "@example.org",
  role,
  status: "active" as const,
  teamIds: [],
  position: "Flügel",
  jersey: 11,
  bio: "",
  avatar: false,
  sessionVersion: randomUUID(),
  hash,
});
const directory = async () => (await db.getRecord<Directory>("club", "directory"))!;
const person = async (id: string) => (await directory()).people.find(entry => entry.id === id)!;

async function call(cookies: Map<string, string>, method: "GET" | "POST" | "PATCH", action: string[], body?: object) {
  jar().clear();
  cookies.forEach((value, name) => jar().set(name, value));
  const request = new Request("http://localhost/api/club/" + action.join("/"), {
    method,
    headers: { origin: "http://localhost", "content-type": "application/json" },
    body: body && JSON.stringify(body),
  });
  const response = await club[method](request, { params: Promise.resolve({ action }) });
  cookies.clear();
  jar().forEach((value, name) => cookies.set(name, value));
  return { status: response.status, body: await response.json() };
}
async function signIn(email: string, secret = password) {
  const cookies = new Map<string, string>();
  return { cookies, status: (await call(cookies, "POST", ["login"], { email, password: secret })).status };
}
async function ownerCookies() {
  const { authConfig, createSession } = await import("../src/lib/auth");
  jar().clear();
  await createSession(await authConfig());
  return new Map(jar());
}

before(async () => {
  hash = await (await import("../src/lib/security")).hashPassword(password);
  process.env.ADMIN_INITIAL_PASSWORD_HASH = hash;
  db = await import("../src/lib/db");
  const state = await db.getState();
  const draft = structuredClone(state.draft);
  draft.config.modules = { ...draft.config.modules, clubManagement: { enabled: true }, coachStudio: { enabled: true } };
  await db.saveDraft(draft, state.revision);
  club = await import("../src/app/api/club/[...action]/route");
  coach = await import("../src/app/api/coach/plays/[id]/route");
});

test("an admin resets a member's access: password and sessions end, a new link sets the next password", async () => {
  const admin = account("Anna", "admin"),
    member = account("Mila", "member");
  await db.setRecord("club", "directory", { people: [admin, member], teams: [] } satisfies Directory);
  const adminSession = await signIn(admin.email),
    memberSession = await signIn(member.email);
  assert.deepEqual([adminSession.status, memberSession.status], [200, 200]);
  const reset = ["people", member.id, "reset"];

  assert.equal((await call(memberSession.cookies, "POST", ["people", admin.id, "reset"], { revision: 1 })).status, 403);
  assert.equal((await call(adminSession.cookies, "POST", reset, { revision: 9 })).status, 409, "stale view");
  const result = await call(adminSession.cookies, "POST", reset, { revision: 1 });
  assert.equal(result.status, 201);
  assert.equal(result.body.delivery, "link");
  const stored = await person(member.id);
  assert.deepEqual([stored.status, stored.hash, stored.jersey], ["invited", undefined, 11]);
  assert.equal((await call(memberSession.cookies, "GET", ["workspace"])).status, 401, "the old session has ended");
  assert.equal((await signIn(member.email)).status, 401, "the old password has ended");

  const token = new URL(result.body.link, "http://localhost").hash.slice(1);
  const joined = await call(new Map(), "POST", ["join"], { token, password: "neues-passwort-22" });
  assert.equal(joined.status, 200);
  assert.equal((await signIn(member.email, "neues-passwort-22")).status, 200);
  assert.equal((await call(new Map(), "POST", ["join"], { token, password })).status, 404, "single use");
});

test("one active admin always remains; only the CMS owner may reset the last one", async () => {
  const first = account("Bea", "admin"),
    second = account("Cem", "admin");
  await db.setRecord("club", "directory", { people: [first, second], teams: [] } satisfies Directory);
  const a = await signIn(first.email),
    b = await signIn(second.email);
  assert.equal((await call(a.cookies, "POST", ["people", first.id, "reset"], { revision: 1 })).status, 409);
  assert.equal((await call(a.cookies, "POST", ["people", second.id, "reset"], { revision: 1 })).status, 201);
  assert.equal((await call(b.cookies, "POST", ["people", first.id, "reset"], { revision: 1 })).status, 401);
  assert.equal((await person(first.id)).status, "active");
  const owner = await ownerCookies();
  assert.equal((await call(owner, "POST", ["people", first.id, "reset"], { revision: 1 })).status, 201);
  assert.equal((await person(first.id)).status, "invited");
});

test("the last active admin keeps role and access when a profile is edited", async () => {
  const first = account("Dana", "admin"),
    second = account("Emil", "admin");
  await db.setRecord("club", "directory", { people: [first, second], teams: [] } satisfies Directory);
  const session = await signIn(first.email);
  const patch = (id: string, input: object) => call(session.cookies, "PATCH", ["people", id], input);
  assert.equal((await patch(second.id, { revision: 1, role: "member" })).status, 200);
  for (const change of [{ role: "coach" }, { status: "disabled" }]) {
    const result = await patch(first.id, { revision: 1, ...change });
    assert.equal(result.status, 409);
    assert.match(result.body.error, /at least one active admin/);
  }
  assert.equal((await patch(first.id, { revision: 1, name: "Dana Neu" })).status, 200);
  assert.equal((await person(first.id)).role, "admin");
  assert.equal(
    (await call(await ownerCookies(), "PATCH", ["people", first.id], { revision: 2, role: "coach" })).status,
    200,
  );
});

test("deleting a play in the Coach Studio removes its assignments and writes nothing for an unused club", async () => {
  const { createCoachPlay } = await import("../src/lib/coach/store");
  const { makeCoachPlay } = await import("../src/lib/coach/model");
  const remove = async (id: string) => {
    const owner = await ownerCookies();
    jar().clear();
    owner.forEach((value, name) => jar().set(name, value));
    const request = new Request("http://localhost/api/coach/plays/" + id, {
      method: "DELETE",
      headers: { origin: "http://localhost", "content-type": "application/json" },
      body: JSON.stringify({ revision: 1 }),
    });
    return (await coach.DELETE(request, { params: Promise.resolve({ id }) })).status;
  };
  const [unassigned, play, other] = [
    await createCoachPlay(makeCoachPlay("de")),
    await createCoachPlay(makeCoachPlay("de")),
    await createCoachPlay(makeCoachPlay("de")),
  ];
  assert.equal(await remove(unassigned.id), 200);
  assert.equal(await db.getRecord("club", "calendar"), null);
  const assignment = (playId: string) => ({ id: randomUUID(), revision: 1, playId });
  await db.setRecord("club", "calendar", {
    trainings: [],
    matches: [],
    news: [],
    assignments: [assignment(play.id), assignment(other.id)],
  });
  assert.equal(await remove(play.id), 200);
  const calendar = await db.getRecord<{ assignments: { playId: string }[] }>("club", "calendar");
  assert.deepEqual(
    calendar?.assignments.map(entry => entry.playId),
    [other.id],
  );
});
