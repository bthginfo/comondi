import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { goneOut, openPoints, standsStill } from "../src/components/admin/newsletter/issues";
import { adminWorkspaceEnglish } from "../src/lib/admin-i18n/workspace.en";
import { appointmentWallTime } from "../src/lib/consultations/format";
import { campaignInput, defaultDesign, type CampaignView } from "../src/lib/newsletter/model";
import {
  emptyReservationSettings,
  reservationSettingsProblems,
  type ReservationSettings,
} from "../src/lib/reservations/model";
import { reservationsSchema } from "../src/lib/reservations/schema";
import { resolveWallTime } from "../src/lib/social/publishing/time";
import type { WebsiteContent } from "../src/lib/types";

const source = (path: string) => readFileSync(new URL(`../src/${path}`, import.meta.url), "utf8");
/** As the workspace looks a text up: the first dictionary that knows it. */
const english = (message: string) =>
  adminWorkspaceEnglish.find(dictionary => Object.hasOwn(dictionary, message))?.[message];
/** The rules of the last block that starts with `opening`, e.g. the touch media query at the end of a stylesheet. */
const lastBlock = (css: string, opening: string) => css.slice(css.lastIndexOf(opening));

const settings: ReservationSettings = {
  ...emptyReservationSettings,
  tables: [{ id: "window", name: "Fenster 1", capacity: 2, active: true }],
  windows: [{ id: "fri", day: "fri", start: "17:30", end: "22:00", duration: 90 }],
  closures: [{ id: "holiday", from: "2027-08-02", to: "2027-08-15", name: "Sommerpause" }],
};

test("the public reservation form reads the published tables and windows, not the public snapshot without them", () => {
  // The public snapshot keeps only { enabled } of the reservation module (tests/hospitality.test.ts), so a route that
  // reads it finds no table and offers no time.
  const route = source("app/api/reservations/route.ts");
  assert.doesNotMatch(route, /publishedContent|modules\?\.reservations/);
  assert.match(route, /source === "cache" \? \(\(await cachedReservationSettings\(\)\) \?\? undefined\)/);
  const server = source("lib/server/reservations.ts");
  const cached = server.slice(server.indexOf("export const cachedReservationSettings"));
  assert.match(
    server,
    /publishedReservationSettings\(\)[\s\S]*?await getPublishedConfig\(\)\)\.modules\?\.reservations/,
  );
  assert.match(cached, /^export const cachedReservationSettings = unstable_cache\(/);
  // Publishing expires the tag, so guests see new tables and windows without a database read per visit.
  assert.match(cached.slice(0, cached.indexOf(");")), /tags: \["ws-published"\]/);
});

test("reservation settings name each problem by entry and field, and agree with the schema that saves them", () => {
  assert.deepEqual(reservationSettingsProblems(emptyReservationSettings), []);
  assert.deepEqual(reservationSettingsProblems(settings), []);
  const broken: [string, ReservationSettings, string, string | undefined, string][] = [
    ["a cleared number", { ...settings, interval: Number.NaN }, "rules", undefined, "interval"],
    ["a notice above the limit", { ...settings, minNotice: 1441 }, "rules", undefined, "minNotice"],
    [
      "a table without a name",
      { ...settings, tables: [{ ...settings.tables[0], name: " " }] },
      "tables",
      "window",
      "name",
    ],
    [
      "a table without seats",
      { ...settings, tables: [{ ...settings.tables[0], capacity: 0 }] },
      "tables",
      "window",
      "capacity",
    ],
    [
      "a window without an end",
      { ...settings, windows: [{ ...settings.windows[0], end: "" }] },
      "windows",
      "fri",
      "end",
    ],
    [
      "a visit longer than its window",
      { ...settings, windows: [{ ...settings.windows[0], end: "18:00" }] },
      "windows",
      "fri",
      "end",
    ],
    [
      "two windows at the same time",
      {
        ...settings,
        windows: [settings.windows[0], { ...settings.windows[0], id: "again", start: "21:00", end: "23:30" }],
      },
      "windows",
      "again",
      "start",
    ],
    [
      "a closure that ends before it starts",
      { ...settings, closures: [{ ...settings.closures[0], to: "2027-08-01" }] },
      "closures",
      "holiday",
      "to",
    ],
    ["an unknown time zone", { ...settings, timeZone: "Berlin" }, "rules", undefined, "timeZone"],
  ];
  for (const [name, value, section, id, field] of broken) {
    const problems = reservationSettingsProblems(value);
    assert(
      problems.some(problem => problem.section === section && problem.id === id && problem.field === field),
      `${name}: ${JSON.stringify(problems)}`,
    );
    assert.equal(reservationsSchema.safeParse({ enabled: true, settings: value }).success, false, name);
    for (const problem of problems) assert(english(problem.message), `English text for "${problem.message}"`);
  }
  assert.equal(reservationsSchema.safeParse({ enabled: true, settings }).success, true);
});

test("the reservation settings mark the field, say what is wrong below it and hold the save until it is corrected", () => {
  const form = source("components/admin/reservation-settings.tsx");
  assert.match(form, /reservationSettingsProblems\(/);
  assert.match(form, /"aria-invalid": true/);
  assert.match(form, /"aria-describedby":/);
  assert.match(form, /className="cms-hospitality-problem"[\s\S]{0,160}t\(/);
  assert.match(form, /inputMode="numeric"/);
  const manager = source("components/admin/reservations-manager.tsx");
  assert.match(
    manager,
    /if \(!problems\) return actions\.onSave\(\);\s*setSaveBlocked\(true\)[\s\S]*?\[aria-invalid="true"\][\s\S]*?\.focus\(\)/,
  );
  assert.match(manager, /<HospitalityDraftActions \{\.\.\.guardedActions\} waiting=\{unpublished\} \/>/);
  // A decision removes the pressed button: the entry takes the focus, or the first one that is left.
  assert.match(manager, /finally \{\s*refocus\(id\);/);
  for (const list of ["day/reservation-requests.tsx", "day/all-reservations.tsx"])
    assert.match(source(`components/admin/${list}`), /data-reservation=\{booking\.id\}\s*tabIndex=\{-1\}/);
  const refocus = source("components/admin/day/use-refocus.ts");
  assert.match(refocus, /if \(active && active !== document\.body && active\.isConnected\) return;/);
  assert.match(refocus, /entry\?\.focus\(/);
  // The mail to the guest waits, so a slip can be taken back; leaving the page sends it instead of losing it.
  const held = source("components/admin/day/use-held.ts");
  assert.match(held, /export const HOLD_MS = 6000;/);
  assert.match(held, /addEventListener\("pagehide"/);
  assert.match(source("styles/hospitality-admin.css"), /\.cms-hospitality-problem \{[^}]*color:/);
  assert.match(
    lastBlock(source("components/admin/day/reservation-detail.module.css"), "@media"),
    /\.mail \{\s*min-height: 44px/,
  );
  assert(english("Bitte korrigieren Sie die markierten Angaben. Danach lässt sich der Entwurf speichern."));
  // A category without a name still has a label in the "move to category" menu.
  assert.match(
    source("components/admin/restaurant-menu-manager.tsx"),
    /\{entry\.name \|\| t\("Unbenannte Kategorie"\)\}/,
  );
});

test("slot times are written and read as Berlin wall-clock time, also around the clock changes", () => {
  assert.equal(appointmentWallTime("2027-01-15T09:00:00Z"), "2027-01-15T10:00");
  assert.equal(appointmentWallTime("2027-07-01T10:30:00Z"), "2027-07-01T12:30");
  assert.equal(appointmentWallTime(Date.parse("2027-03-28T01:00:00Z")), "2027-03-28T03:00");
  // Putting a removed slot back sends its wall-clock time: the server resolves it to the same instant.
  for (const instant of ["2027-03-15T08:00:00.000Z", "2027-03-28T07:00:00.000Z", "2027-10-31T12:15:00.000Z"]) {
    const matches = resolveWallTime(appointmentWallTime(instant), "Europe/Berlin");
    assert.deepEqual(
      matches.map(match => new Date(match.instant).toISOString()),
      [instant],
    );
  }
});

test("the appointment manager reports next to the action, keeps the focus and lets a removed slot return", () => {
  const manager = source("components/admin/appointments-manager.tsx"),
    form = source("components/admin/day/add-time.tsx");
  assert.match(form, /type="datetime-local"[\s\S]{0,120}min=\{appointmentWallTime\(/);
  assert.match(form, /aria-errormessage=\{problem \? problemId : undefined\}/);
  assert.match(form, /id=\{problemId\}[\s\S]{0,80}role="alert"[\s\S]{0,40}\{problem\}/);
  assert.match(
    manager,
    /problem=\{problem\?\.place === "form" \? problem\.text : undefined\}\s*timeInput=\{timeInput\}/,
  );
  assert.match(manager, /problem\?\.place === "slots" && <Notice tone="error">\{problem\.text\}/);
  assert.match(manager, /problem\?\.place === "bookings" && !problem\.id && <Notice tone="error">\{problem\.text\}/);
  assert.match(manager, /problem=\{problem\?\.place === "bookings" \? problem : undefined\}/);
  // A time that was taken away comes back through the shared hint, one or a whole day at once.
  assert.match(manager, /undo\.show\([\s\S]{0,260}\(\) => void addAll\(slots\.map\(planned\)\)/);
  assert.match(manager, /<UndoHint entry=\{undo\.entry\} onClose=\{undo\.close\} \/>/);
  assert.match(manager, /timeInput\.current\?\.focus\(/);
  for (const message of [
    "Wählen Sie eine eindeutige Uhrzeit in der Zukunft.",
    "Es können bis zu 180 kommende Termine freigegeben werden.",
    "Dieses Zeitfenster überschneidet sich mit einem anderen Termin.",
    "Dieser Termin ist bereits gebucht.",
    "Aktivieren Sie zuerst die Terminbuchung.",
  ]) {
    assert.match(
      source("lib/consultations/service.ts") + source("app/api/admin/consultations/route.ts"),
      new RegExp(message.replace(/[.?]/g, "\\$&")),
    );
    assert(english(message), `English text for "${message}"`);
  }
});

test("guests keep their appointment unless they confirm, and the consent link looks like a link", () => {
  const widget = source("components/site/appointment-booking.tsx");
  assert.match(widget, /response\.json\(\)\.catch\(\(\) => \(\{\}\)\)/);
  const keep = widget.indexOf("Termin behalten"),
    confirm = widget.indexOf("Absage bestätigen");
  assert(keep > 0 && keep < confirm, "the harmless choice takes the place of the button that was just pressed");
  const css = source("components/site/appointment-booking.module.css");
  assert.match(css, /\.form \.agreement a \{[^}]*text-decoration: underline/);
  assert.match(css, /@media \(pointer: coarse\) \{\s*\.form \.agreement \{[^}]*min-height: 44px/);
});

test("newsletter links say which addresses work, in both workspace languages", () => {
  const draft = {
    id: "0d7c7a0e-51a5-4c0e-9d5c-2f5f0c0e6a01",
    revision: 0,
    subject: "Neues aus dem Haus",
    preview: "",
    design: defaultDesign,
    blocks: [
      {
        id: "0d7c7a0e-51a5-4c0e-9d5c-2f5f0c0e6a02",
        type: "button" as const,
        label: "Mehr lesen",
        href: "www.example.test",
      },
    ],
    groupIds: [],
    tagLinks: false,
  };
  const result = campaignInput.safeParse(draft);
  assert.equal(result.success, false);
  const message = result.error!.issues[0].message;
  assert.match(message, /https:\/\/.*Schrägstrich/);
  assert(english(message));
  for (const href of ["https://example.test/angebot", "/kontakt", ""])
    assert.equal(campaignInput.safeParse({ ...draft, blocks: [{ ...draft.blocks[0], href }] }).success, true, href);
});

test("every released issue can be sent on, and the page promises no more than the server does", () => {
  const at = Date.parse("2026-11-02T10:00:00Z");
  const ago = (minutes: number) => new Date(at - minutes * 60_000).toISOString();
  const issue = (status: CampaignView["status"], sent: number, minutes: number, moved?: number, due?: number) =>
    ({
      status,
      counts: { queued: 3 - sent, sending: 0, sent, skipped: 0, failed: 0, uncertain: 0 },
      queuedAt: ago(minutes),
      movedAt: moved === undefined ? undefined : ago(moved),
      dueAt: due === undefined ? undefined : ago(due),
    }) as CampaignView;
  const still = (...issues: CampaignView[]) => standsStill(issues, 0, at);
  assert.equal(still(issue("queued", 0, 2)), false, "just released");
  assert.equal(still(issue("queued", 0, 30)), true, "half an hour without a mail");
  assert.equal(still(issue("queued", 0, 30), issue("queued", 2, 40, 1)), false, "waits behind another issue");
  assert.equal(still(issue("queued", 2, 40, 1)), false, "a mail a minute ago");
  assert.equal(still(issue("queued", 2, 40, 30)), true, "two are out, and nothing for half an hour");
  assert.equal(still(issue("queued", 2, 40, 30, -20)), false, "the next try is still ahead");
  assert.equal(standsStill([issue("queued", 2, 40, 30)], at - 5000, at), false, "started again a moment ago");
  assert.equal(still(issue("finished", 0, 30), issue("draft", 0, 30)), false, "nothing on its way");
  assert.equal(goneOut([issue("queued", 2, 1), issue("queued", 1, 1), issue("finished", 3, 90)]), 3);

  const page = source("components/admin/newsletter/issue-sent.tsx");
  // Only an issue the server would not send at all has another way out; every other one can be sent on.
  assert.match(
    page,
    /\{off \? \([\s\S]{0,400}onClick=\{\(\) => void act\("pump"\)\}[\s\S]{0,60}t\("Jetzt weitersenden"\)/,
  );
  assert.match(page, /const off = !data\.mailReady \|\| !data\.settings\.enabled;/);
  // The answer to "Jetzt weitersenden" says whether it worked, and the page keeps knowing it.
  assert.match(page, /wakePending \? t\("Der Versand ließ sich nicht anstoßen\."\) : t\("Versand angestoßen\."\)/);
  const area = source("components/admin/newsletter/newsletter-view.tsx");
  assert.match(area, /setAsleep\(next\.wakePending \? goneOut\(next\.campaigns\) : null\)/);
  for (const file of ["issue-sent", "issue-editor", "issue-list", "newsletter-view"])
    assert.doesNotMatch(
      source(`components/admin/newsletter/${file}.tsx`),
      /in ein paar Minuten|gerade verschickt/,
      file,
    );
});

test("the heading of the newsletter setup counts exactly what is open on the page", () => {
  const ready = {
    brand: {
      name: "Beispielwerk",
      legalName: "Beispiel GmbH",
      origin: "https://example.test",
      address: "Musterweg 1, Musterstadt",
      email: "info@example.test",
    },
    mailReady: true,
    settings: { revision: 1, enabled: true, everEnabled: true, provider: "Beispiel Mail" },
  };
  const site = (...types: string[]) =>
    ({ pages: [{ id: "contact", sections: types.map(type => ({ type })) }] }) as unknown as WebsiteContent;
  const signup = site("newsletter-signup");
  assert.deepEqual(openPoints(ready, { content: signup, published: signup }), []);
  assert.deepEqual(openPoints(ready, { content: site("hero"), published: site("hero") }), ["signup"]);
  assert.deepEqual(openPoints(ready, { content: signup, published: site() }), ["signup"], "only in the draft");
  assert.deepEqual(
    openPoints({ ...ready, mailReady: false, settings: { ...ready.settings, enabled: false } }, null),
    ["mail", "switch"],
    "unknown without the website",
  );
  const area = source("components/admin/newsletter/newsletter-view.tsx");
  assert.match(area, /const undone = openPoints\(data, site\);/);
  assert.match(area, /undone\.length === 0\s*\? t\("Alles ist eingerichtet\."\)/);
});

test("an issue is sent only after a look at its readers, and a removed block stays within reach", () => {
  const editor = source("components/admin/newsletter/issue-editor.tsx");
  // The third step opens the last question only for the list of readers that was confirmed, and names its number.
  assert.match(editor, /kind === "send"\) return agreed \? setAsking\(true\) : setPanel\("readers"\)/);
  assert.match(editor, /const agreed = confirmed\?\.groups === groups && confirmed\.count === count && count > 0;/);
  assert.match(editor, /action: "queue",[\s\S]{0,120}confirmedCount: count/);
  // Every change of the letter can be taken back, and what is not saved is said before the window goes.
  assert.match(editor, /t\("\{0\} entfernt\."[\s\S]{0,200}blocks\.splice\(index, 0, block\)/);
  const area = source("components/admin/newsletter/newsletter-view.tsx");
  assert.match(area, /addEventListener\("beforeunload", stay\)/);
  assert.match(area, /t\("Erneut versuchen"\)/);
  assert.doesNotMatch(area + editor, /setInterval/);
  const css = source("components/admin/newsletter/newsletter.module.css");
  assert.match(
    lastBlock(css, "@media (pointer: coarse)"),
    /\.back,\s*\.add > button,\s*\.chips > button \{\s*min-height: 44px/,
  );
  assert.match(
    lastBlock(source("lib/workspace/newsletter-showcase.css"), "@media (max-width: 620px)"),
    /\.nl-showcase-options select \{[^}]*font-size: 16px/,
  );
});

test("the English workspace has a text for what the modules report", () => {
  for (const message of [
    "Eintrag ausblenden",
    "Neuer Eintrag",
    "E-Mail senden",
    "Entfernten Block wiederherstellen",
    "Das Reservierungsmodul ist nicht eingerichtet.",
    "Die IDs müssen eindeutig sein.",
    "Kategorien, Einträge und Preise benötigen eindeutige IDs.",
    "Die Karte kann bis zu 500 Einträge enthalten.",
    "Die Antwort konnte nicht gelesen werden. Bitte laden Sie die Seite neu.",
    "Jeder Inhaltsblock braucht eine eigene Kennung.",
  ])
    assert(english(message), `English text for "${message}"`);
  // What the reservation list and the newsletter report after an action. Texts for guests and subscribers are shown
  // on the public site in its own language and are not part of the workspace dictionaries.
  const reported = (path: string, from: string, to?: string) => {
    const text = source(path);
    const part = text.slice(text.indexOf(from), to ? text.indexOf(to) : undefined);
    return [...part.matchAll(/(?:AppError|NewsletterError|fail|conflict)\(\s*"([^"]+)"/g)].map(match => match[1]);
  };
  const decisions = reported("lib/server/reservations.ts", "export async function decideBooking");
  assert(decisions.length >= 5, "the decisions of the reservation list report their problems");
  for (const message of decisions) assert(english(message), `English text for "${message}"`);
});

test("club workspace, member area and mailbox give touch controls the height of a finger", () => {
  // Buttons, segments, icon buttons and the search of the administration share one measure, a thumb high on touch.
  const admin = source("components/club/admin/club-admin.module.css");
  const adminTouch = lastBlock(admin, "@media (max-width: 899px), (pointer: coarse)");
  assert.match(adminTouch, /\.workspace \{\s*--club-control: 48px/);
  assert.match(admin, /\.workspace \.button \{\s*min-height: var\(--club-control\)/);
  assert.match(
    admin,
    /\.workspace \.iconButton \{\s*width: var\(--club-control\);\s*min-height: var\(--club-control\)/,
  );
  assert.match(admin, /\.workspace \.segments button \{\s*min-height: calc\(var\(--club-control\) - 2px\)/);
  assert.match(admin, /\.search > input \{[^}]*min-height: calc\(var\(--club-control\) \+ 2px\)[^}]*font-size: 16px/);
  assert.match(
    admin,
    /\.teamSelect,\s*\.field :is\(input, select, textarea\) \{[^}]*min-height: 46px[^}]*font-size: 16px/,
  );
  assert.match(adminTouch, /\.squad :is\(a, \.squadRest\) \{\s*min-height: 44px/);
  // What is missing on a day of the week, and the board of large touch screens.
  const week = source("components/club/admin/club-admin-week.module.css");
  assert.match(week, /\n\.gap \{[^}]*min-height: 44px/);
  assert.match(
    lastBlock(week, "@media (min-width: 900px) and (pointer: coarse)"),
    /\.gap,\s*\.more \{\s*min-height: 44px/,
  );
  // Plus and minus of a result are pressed at the edge of the pitch.
  const result = source("components/club/admin/club-admin-result.module.css");
  assert.match(result, /\.side > div > button \{[^}]*height: 60px/);
  const appearance = source("components/club/admin/club-appearance-panel.module.css");
  assert.match(
    lastBlock(appearance, "@media (max-width: 899px), (pointer: coarse)"),
    /\.order li > button \{\s*width: 48px;\s*height: 48px/,
  );
  const member = lastBlock(source("components/club/member/member.css"), "@media (max-width: 640px), (pointer: coarse)");
  assert.match(member, /\.club-member-more-link,[^}]*\.club-member-auth-foot a \{\s*min-height: 44px/);
  assert.match(member, /\.club-member-icon-button,[^}]*width: 48px;\s*min-height: 48px/);
  const mailbox = lastBlock(
    source("components/club/messages/club-messages.module.css"),
    "@media (max-width: 760px), (pointer: coarse)",
  );
  assert.match(mailbox, /\.button,[^}]*min-height: 48px/);
  // A field below 16 px makes the iPhone zoom into the page.
  assert.match(mailbox, /\.writer textarea,[^}]*font-size: 17px/);
});
