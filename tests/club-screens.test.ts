import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import test, { before } from "node:test";
import { pathToFileURL } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { DEFAULT_CLUB_APPEARANCE } from "../src/lib/club/appearance-model";
import type { ClubActor, ClubMatch, ClubPerson, ClubTeam, ClubTraining, ClubWorkspace } from "../src/lib/club/model";
import type { ClubRecordRef } from "../src/lib/club/records";

// The screens of the club the way the server sends them, with stand-ins for the font loader and the class names of the
// CSS modules. The administration offers everyone exactly what the server lets them do (src/lib/club/data.ts): coaches
// edit their own teams, the board edits every team but invites nobody, admins do all of it.
const root = mkdtempSync(path.join(tmpdir(), "ws-club-screens-"));
process.on("exit", () => rmSync(root, { recursive: true, force: true }));
const stub = (name: string, code: string) => {
  writeFileSync(path.join(root, name), code);
  return pathToFileURL(path.join(root, name)).href;
};
const font = stub("font.cjs", 'module.exports=()=>({className:"",variable:"",style:{fontFamily:""}});');
const classes = stub(
  "classes.cjs",
  'module.exports=new Proxy({},{get:(_,name)=>name==="__esModule"?false:String(name)});',
);
registerHooks({
  resolve: (specifier, context, next) =>
    specifier === "next/font/local"
      ? { url: font, shortCircuit: true }
      : specifier.endsWith(".css")
        ? { url: classes, shortCircuit: true }
        : next(specifier, context),
});
let ClubAdmin: typeof import("../src/components/club/admin/club-admin").ClubAdmin;
let EditForm: typeof import("../src/components/club/admin/club-admin-forms").EditForm;
let MemberAuth: typeof import("../src/components/club/member/member-auth").MemberAuth;
before(async () => {
  ({ ClubAdmin } = await import("../src/components/club/admin/club-admin"));
  ({ EditForm } = await import("../src/components/club/admin/club-admin-forms"));
  ({ MemberAuth } = await import("../src/components/club/member/member-auth"));
});

const now = Date.parse("2026-12-24T11:00:00Z");
const team = (id: string, managerIds: string[]): ClubTeam => ({
  id,
  revision: 1,
  name: "Team " + id,
  shortName: id,
  color: "#114422",
  description: "",
  managerIds,
});
const person = (id: string, role: ClubPerson["role"], teamIds: string[] = []): ClubPerson => ({
  id,
  revision: 1,
  name: "Person " + id,
  email: id + "@example.org",
  status: "active",
  role,
  teamIds,
  position: "",
  jersey: null,
  bio: "",
  avatar: false,
});
const training = (id: string, teamId: string): ClubTraining => ({
  id,
  revision: 1,
  teamId,
  title: "Training " + id,
  startsAt: "2026-12-26T17:00:00Z",
  endsAt: "2026-12-26T18:30:00Z",
  location: "Kunstrasen",
  details: "",
  equipment: "",
  attendance: [],
});
const match = (id: string, teamId: string, more: Partial<ClubMatch> = {}): ClubMatch => ({
  id,
  revision: 1,
  teamId,
  opponent: "Gegner " + id,
  startsAt: "2026-12-20T13:00:00Z",
  venue: "Sportplatz",
  home: true,
  status: "scheduled",
  ourScore: null,
  theirScore: null,
  public: false,
  notes: "",
  ...more,
});

/** What the server hands out for each role; the capabilities follow src/lib/club/data.ts. */
function club(role: "owner" | ClubActor["role"], more: Partial<ClubWorkspace> = {}): ClubWorkspace {
  const admin = role === "owner" || role === "admin";
  return {
    brandName: "TSV Musterstadt",
    actor: { id: role, owner: role === "owner", name: "Person " + role, role: admin ? "admin" : role, teamIds: [] },
    people: [
      person("admin", "admin"),
      person("board", "board"),
      person("coach", "coach"),
      person("one", "member", ["A"]),
    ],
    teams: [team("A", ["coach"]), team("B", [])],
    trainings: [training("own", "A"), training("other", "B")],
    matches: [match("own", "A"), match("other", "B")],
    news: [],
    assignments: [],
    plays: [],
    invites: [],
    mailAvailable: false,
    appearance: DEFAULT_CLUB_APPEARANCE,
    capabilities: {
      manage: true,
      invite: admin,
      assign: false,
      news: true,
      design: admin,
      coachStudio: false,
    },
    ...more,
  };
}
const page = (workspace: ClubWorkspace, view?: string, initialDetail?: ClubRecordRef) =>
  renderToStaticMarkup(
    createElement(ClubAdmin, {
      initial: workspace,
      initialView: view,
      initialDetail,
      loadedAt: now,
      timeZone: "Europe/Berlin",
      scheme: "auto",
    } as Parameters<typeof ClubAdmin>[0]),
  );
/** The texts of all buttons and links, the way a screen reader reads them out. */
const controls = (html: string) =>
  [...html.matchAll(/<(button|a)\b([^>]*)>(.*?)<\/\1>/gsu)].map(
    ([, , attributes, content]) =>
      attributes!.match(/aria-label="([^"]*)"/u)?.[1] ?? content!.replace(/<[^>]*>/gu, "").trim(),
  );
const rail = (html: string) => controls(html.match(/<nav\b.*?<\/nav>/su)![0]).map(label => label.replace(/,.*$/su, ""));

test("the rail shows the areas a role can use", () => {
  const everyone = ["Woche", "Spiele", "Trainings", "Teams", "Personen", "Nachrichten", "Neuigkeiten"];
  for (const role of ["owner", "admin"] as const)
    for (const area of [...everyone, "Darstellung"])
      assert.ok(rail(page(club(role))).includes(area), role + ": " + area);
  for (const role of ["board", "coach"] as const) {
    const areas = rail(page(club(role)));
    for (const area of everyone) assert.ok(areas.includes(area), role + ": " + area);
    assert.equal(areas.includes("Darstellung"), false, role);
    // An address from somebody else's bookmark ends in the week, not on an empty page.
    assert.equal(page(club(role), "appearance"), page(club(role)), role);
  }
  assert.equal(rail(page(club("admin"))).includes("Taktiken"), false);
  const studio = club("coach");
  studio.capabilities = { ...studio.capabilities, coachStudio: true, assign: true };
  assert.ok(rail(page(studio)).includes("Taktiken"));
});

test("only admins invite people and reset an access", () => {
  const invites = [
    {
      id: "new",
      name: "Mina Beispiel",
      email: "mina@example.org",
      role: "member" as const,
      expiresAt: "2026-12-28T11:00:00Z",
    },
  ];
  for (const role of ["owner", "admin"] as const) {
    const people = page(club(role, { invites }), "people");
    assert.ok(controls(people).includes("Einladen"), role);
    assert.match(people, /Mina Beispiel/u, role);
    const one = page(club(role), "people", { kind: "people", id: "one" });
    assert.ok(controls(one).includes("Zugang zurücksetzen"), role);
  }
  // Nobody locks themselves out: the own page has no such button.
  assert.equal(
    controls(page(club("admin"), "people", { kind: "people", id: "admin" })).includes("Zugang zurücksetzen"),
    false,
  );
  for (const role of ["board", "coach"] as const) {
    assert.equal(controls(page(club(role), "people")).includes("Einladen"), false, role);
    const one = page(club(role), "people", { kind: "people", id: "one" });
    assert.equal(controls(one).includes("Zugang zurücksetzen"), false, role);
  }
});

test("coaches enter results and trainings for their own teams only", () => {
  // Two teams on the page, one of them hers: possible while a change of the server is on its way to the screen.
  const mixed = club("coach");
  mixed.actor = { ...mixed.actor, teamIds: ["A"] };
  const own = page(mixed, "fixtures", { kind: "matches", id: "own" });
  const other = page(mixed, "fixtures", { kind: "matches", id: "other" });
  assert.ok(controls(own).includes("Ergebnis eintragen"));
  assert.ok(controls(own).includes("Ändern"));
  assert.equal(controls(other).includes("Ergebnis eintragen"), false);
  assert.equal(controls(other).includes("Ändern"), false);
  assert.ok(controls(page(mixed, "trainings", { kind: "trainings", id: "own" })).includes("Ändern"));
  assert.equal(controls(page(mixed, "trainings", { kind: "trainings", id: "other" })).includes("Ändern"), false);
  // The board does it for everyone.
  for (const id of ["own", "other"])
    assert.ok(controls(page(club("board"), "fixtures", { kind: "matches", id })).includes("Ergebnis eintragen"), id);
});

test("a new match starts on the website only if its own team is there already", () => {
  const matches = [match("shown", "A", { public: true }), match("private", "B")];
  const shown = (dialog: object) => {
    const html = renderToStaticMarkup(
      createElement(EditForm, {
        dialog: { kind: "matches", ...dialog },
        workspace: club("admin", { matches }),
        save: () => undefined,
        t: (de: string) => de,
        language: "de",
        now,
        busy: false,
        problem: null,
        close: () => undefined,
      } as Parameters<typeof EditForm>[0]),
    );
    const toggle = html.match(/<label\b(?:(?!<\/label>).)*Auf der Website zeigen(?:(?!<\/label>).)*<\/label>/su);
    assert.ok(toggle, "the switch is part of the form");
    return / checked=""/u.test(toggle[0]);
  };
  assert.equal(shown({ teamId: "A" }), true);
  assert.equal(shown({ teamId: "B" }), false, "what another team shows is no reason to put the children online");
  assert.equal(shown({}), false, "as long as nobody has chosen a team");
  assert.equal(shown({ item: matches[0] }), true, "a match that is there stays there");
  assert.equal(shown({ item: match("kept", "A") }), false, "a match that was kept in the club stays there");
});

test("every page has one heading, filled or empty, and no loose ends", () => {
  const nothing = { people: [], teams: [], trainings: [], matches: [] };
  const views = ["overview", "fixtures", "trainings", "teams", "people", "news", "messages", "appearance"];
  for (const role of ["owner", "admin", "board", "coach"] as const)
    for (const content of [{}, nothing])
      for (const view of views) {
        const html = page(club(role, content), view);
        const where = [role, view, content === nothing ? "empty" : "filled"].join(" ");
        assert.equal(html.match(/<h1\b/gu)?.length, 1, where);
        assert.doesNotMatch(html.replace(/<[^>]*>/gu, " "), /undefined|NaN|\[object|Invalid Date/u, where);
      }
  for (const [kind, id] of [
    ["teams", "A"],
    ["people", "one"],
    ["trainings", "own"],
    ["matches", "own"],
    ["matches", "gone"],
  ] as const)
    assert.equal(page(club("admin"), undefined, { kind, id }).match(/<h1\b/gu)?.length, 1, kind + " " + id);
});

test("the sign-in of the members waits for its script and never puts a password into the address", () => {
  const html = renderToStaticMarkup(createElement(MemberAuth, { mode: "login", brandName: "TSV Musterstadt" }));
  assert.match(html, /<form\b[^>]*\bmethod="post"/u);
  assert.match(html.match(/<button type="submit"[^>]*>/u)![0], /\bdisabled=""/u);
  assert.match(html, /<noscript>.*JavaScript.*<\/noscript>/su);
  // Both fields stand in the form from the start, so a password manager fills them together.
  assert.match(html, /<input[^>]*autoComplete="username"/iu);
  assert.match(html, /<input[^>]*autoComplete="current-password"/iu);
  assert.equal(html.match(/<h1\b/gu)?.length, 1);
  // An invitation shows its form as soon as the code from the address is there; without it nobody can type into a void.
  const join = renderToStaticMarkup(createElement(MemberAuth, { mode: "join", brandName: "TSV Musterstadt" }));
  assert.doesNotMatch(join, /<form\b/u);
  assert.match(join, /role="status"/u);
});
