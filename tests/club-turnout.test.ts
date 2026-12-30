import test, { before } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

// "12 von 18 kommen": members learn how many of their own team come to a training, and nothing about single people.
// Tested through the real route. As in club-access-reset.test.ts the server-only modules are stand-ins and the data lies
// in an empty temporary directory.

const serverOnly = pathToFileURL(path.resolve("node_modules/server-only/empty.js")).href;
const root = mkdtempSync(path.join(tmpdir(), "ws-club-turnout-"));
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
type Calendar = import("../src/lib/club/data").ClubCalendar;
type Workspace = import("../src/lib/club/model").ClubWorkspace;
type Role = import("../src/lib/club/model").ClubRole;
type Status = import("../src/lib/club/model").ClubStatus;
const jar = () => (globalThis as unknown as { __clubCookies: Map<string, string> }).__clubCookies;
const password = "vereins-passwort-1";
const [ours, foreign, tiny] = [randomUUID(), randomUUID(), randomUUID()];
let db: typeof import("../src/lib/db");
let route: typeof import("../src/app/api/club/[...action]/route");
let hash = "";

const account = (name: string, teamIds: string[], role: Role = "member", status: Status = "active") => ({
  id: randomUUID(),
  revision: 1,
  name,
  email: name.toLowerCase() + "@example.org",
  role,
  status,
  teamIds,
  position: "",
  jersey: null,
  bio: "",
  avatar: false,
  sessionVersion: randomUUID(),
  hash,
});
const team = (id: string, name: string, managerIds: string[] = []) => ({
  id,
  revision: 1,
  name,
  shortName: "",
  description: "",
  color: "#114422",
  managerIds,
});
const training = (teamId: string, responses: Record<string, "yes" | "no" | "maybe">) => ({
  id: randomUUID(),
  revision: 1,
  teamId,
  title: "Training",
  startsAt: new Date(Date.now() + 6 * 3_600_000).toISOString(),
  endsAt: new Date(Date.now() + 8 * 3_600_000).toISOString(),
  location: "",
  details: "",
  equipment: "",
  responses,
});
type Person = ReturnType<typeof account>;
let people: Record<"mila" | "ben" | "cem" | "dana" | "emil" | "invited" | "former" | "left", Person>;
let others: Record<"fritz" | "greta" | "hans" | "ida" | "solo" | "coach" | "board", Person>;

async function call(cookies: Map<string, string>, method: "GET" | "POST", target: string, body?: object) {
  jar().clear();
  cookies.forEach((value, name) => jar().set(name, value));
  const url = new URL("http://localhost/api/club/" + target);
  const request = new Request(url, {
    method,
    headers: { origin: "http://localhost", "content-type": "application/json" },
    body: body && JSON.stringify(body),
  });
  const action = url.pathname.replace("/api/club/", "").split("/");
  const response = await route[method](request, { params: Promise.resolve({ action }) });
  cookies.clear();
  jar().forEach((value, name) => cookies.set(name, value));
  return { status: response.status, body: await response.json() };
}
async function signIn(person: Person) {
  const cookies = new Map<string, string>();
  assert.equal((await call(cookies, "POST", "login", { email: person.email, password })).status, 200);
  return cookies;
}
async function workspace(cookies: Map<string, string>, mode: "member" | "manage" = "member") {
  const result = await call(cookies, "GET", "workspace?mode=" + mode);
  assert.equal(result.status, 200);
  return result.body.workspace as Workspace;
}

before(async () => {
  hash = await (await import("../src/lib/security")).hashPassword(password);
  db = await import("../src/lib/db");
  const state = await db.getState();
  const draft = structuredClone(state.draft);
  draft.config.modules = { ...draft.config.modules, clubManagement: { enabled: true } };
  await db.saveDraft(draft, state.revision);
  route = await import("../src/app/api/club/[...action]/route");
  people = {
    mila: account("Mila", [ours]),
    ben: account("Ben", [ours]),
    cem: account("Cem", [ours]),
    dana: account("Dana", [ours]),
    emil: account("Emil", [ours]),
    invited: account("Ivo", [ours], "member", "invited"),
    former: account("Frieda", [ours], "member", "disabled"),
    left: account("Lars", [foreign]),
  };
  others = {
    fritz: account("Fritz", [foreign]),
    greta: account("Greta", [foreign]),
    hans: account("Hans", [foreign]),
    ida: account("Ida", [tiny]),
    solo: account("Solveig", [tiny]),
    coach: account("Konrad", [], "coach"),
    board: account("Vera", [], "board"),
  };
  await db.setRecord("club", "directory", {
    people: [...Object.values(people), ...Object.values(others)],
    teams: [team(ours, "Erste", [others.coach.id]), team(foreign, "Zweite"), team(tiny, "Dritte")],
  } satisfies Directory);
  await db.setRecord("club", "calendar", {
    trainings: [
      // Two of five come. Answers of an invited, a former and a departed person stay in the record and do not count.
      training(ours, {
        [people.ben.id]: "yes",
        [people.cem.id]: "yes",
        [people.dana.id]: "no",
        [people.emil.id]: "maybe",
        [people.invited.id]: "yes",
        [people.former.id]: "yes",
        [people.left.id]: "yes",
      }),
      training(foreign, { [others.fritz.id]: "yes", [others.greta.id]: "yes" }),
      training(tiny, { [others.solo.id]: "yes" }),
    ],
    matches: [],
    news: [],
    assignments: [],
  } satisfies Calendar);
});

test("a member sees two numbers for the own team, and they follow the own answer", async () => {
  const cookies = await signIn(people.mila);
  const [entry, ...rest] = (await workspace(cookies)).trainings;
  assert.equal(rest.length, 0, "trainings of other teams are not part of the answer");
  assert.deepEqual([entry.teamId, entry.response, entry.going, entry.squad], [ours, null, 2, 5]);
  assert.equal((await call(cookies, "POST", `trainings/${entry.id}/rsvp`, { response: "yes" })).status, 200);
  const after = (await workspace(cookies)).trainings[0];
  assert.deepEqual([after.response, after.going, after.squad], ["yes", 3, 5]);
});

test("the answer carries no name and no id of anyone else next to the numbers", async () => {
  const result = await workspace(await signIn(people.mila));
  assert.equal("attendance" in result.trainings[0], false);
  assert.equal("responses" in result.trainings[0], false);
  const trainings = JSON.stringify(result.trainings);
  for (const person of [...Object.values(people), ...Object.values(others)]) {
    assert.equal(trainings.includes(person.id), false, person.name + ": id in the trainings");
    assert.equal(trainings.includes(person.name), false, person.name + ": name in the trainings");
  }
  // People outside the team do not appear anywhere, whatever they have answered.
  const everything = JSON.stringify(result);
  for (const person of [people.invited, people.former, people.left, others.fritz, others.ida, others.board])
    assert.equal(everything.includes(person.id) || everything.includes(person.name), false, person.name);
});

test("whoever sees every team gets numbers only for the own ones", async () => {
  const board = (await workspace(await signIn(others.board))).trainings;
  assert.equal(board.length, 3, "the board sees all trainings");
  for (const entry of board) assert.equal("going" in entry || "squad" in entry, false);
  const coach = (await workspace(await signIn(others.coach))).trainings;
  assert.deepEqual(
    coach.map(entry => [entry.teamId, entry.squad]),
    [[ours, 5]],
    "a coach belongs to the team without being part of the squad",
  );
});

test("a squad below four stays silent, because the number would name people", async () => {
  const [entry] = (await workspace(await signIn(others.ida))).trainings;
  assert.equal(entry.teamId, tiny);
  assert.equal("going" in entry || "squad" in entry, false);
  const { trainingTurnout, TURNOUT_MIN_SQUAD } = await import("../src/lib/club/records");
  assert.equal(TURNOUT_MIN_SQUAD, 4);
  assert.equal(trainingTurnout({ a: "yes" }, ["a", "b", "c"]), undefined);
  assert.deepEqual(trainingTurnout({ a: "yes", x: "yes" }, ["a", "b", "c", "d"]), { going: 1, squad: 4 });
});

test("the numbers are counted for each answer, never stored and never accepted", async () => {
  const cookies = await signIn(people.ben);
  const [entry] = (await workspace(cookies)).trainings;
  await call(cookies, "POST", `trainings/${entry.id}/rsvp`, { response: "maybe" });
  const stored = (await db.getRecord<Calendar>("club", "calendar"))!.trainings;
  for (const record of stored) assert.equal("going" in record || "squad" in record, false);
  const manager = await signIn(others.coach);
  const { startsAt, endsAt } = entry;
  const input = { teamId: ours, title: "Training", startsAt, endsAt, location: "", details: "", equipment: "" };
  assert.equal((await call(manager, "POST", "trainings", { ...input, going: 18, squad: 18 })).status, 400);
  const managed = (await workspace(manager, "manage")).trainings[0];
  assert.equal("going" in managed, false, "the team's management keeps the full list instead");
  assert.equal(managed.attendance?.length, 5);
});
