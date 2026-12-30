import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { AdminLogin } from "../src/components/admin/admin-login";
import { adminWorkspaceEnglish } from "../src/lib/admin-i18n/workspace.en";
import { signInWait, waitLabel, waitUntil } from "../src/lib/sign-in-wait";

const read = (file: string) => readFileSync(file, "utf8");
const sources = (directory: string): string[] =>
  readdirSync(directory, { withFileTypes: true }).flatMap(entry =>
    entry.isDirectory()
      ? sources(path.join(directory, entry.name))
      : entry.name.endsWith(".tsx")
        ? [path.join(directory, entry.name)]
        : [],
  );
/** The opening tags of the forms in a file; an arrow function in an attribute does not end the tag. */
const forms = (source: string) => source.match(/<form\b(?:=>|[^>])*>/gu) ?? [];

test("a password never travels in the address: the sign-in forms are sent as post", () => {
  // A form without a method is a GET form. If the browser sends it by itself (Enter before the code has arrived), every
  // field stands in the address, in the history and in the server log.
  const named = ["admin-login.tsx", "session-dialog.tsx", "second-factor.tsx"].map(
    file => "src/components/admin/" + file,
  );
  for (const file of named) assert.ok(forms(read(file)).length, file);
  for (const file of [...named, ...sources("src/components/club/member")])
    if (/current-password|new-password/.test(read(file)))
      for (const form of forms(read(file))) assert.match(form, /\bmethod="post"/, `${file}: ${form}`);
});

/** The form around a place in a file, "" outside of every form. */
const formAround = (source: string, place: number) => {
  const open: string[] = [];
  for (const tag of source.matchAll(/<form\b(?:=>|[^>])*>|<\/form>/gu)) {
    if (tag.index > place) break;
    if (tag[0] === "</form>") open.pop();
    else open.push(tag[0]);
  }
  return open.at(-1) ?? "";
};

test("the same holds for every password and key anywhere: its form is sent as post", () => {
  // Without a form around it the browser never sends a field by itself. These are saved with a button of their own;
  // the field of second-factor.tsx is a component that stands in the forms of that file (tested above).
  const withoutForm = ["admin/area/setting-mail.tsx", "admin/second-factor.tsx", "social/post-planner.tsx"];
  const seen: string[] = [];
  for (const file of sources("src")) {
    const source = read(file);
    for (const field of source.matchAll(/type=(?:"password"|\{[^}]*"password"[^}]*\})/gu)) {
      const form = formAround(source, field.index);
      const short = path.relative("src/components", file).replaceAll(path.sep, "/");
      seen.push(short);
      if (form) assert.match(form, /\bmethod="post"/, `${file}: ${form}`);
      else assert.ok(withoutForm.includes(short), `${file}: a password field needs <form method="post"> around it`);
    }
  }
  for (const file of ["admin/admin-login.tsx", "social/connector-setup.tsx", ...withoutForm])
    assert.ok(seen.includes(file), file);
});

test("the sign-in button waits for the code of the page, and nothing typed until then is lost", () => {
  const html = renderToString(createElement(AdminLogin, { siteName: "Beispiel" }));
  assert.match(html, /<form method="post">/);
  // A form whose only submit button is off ignores Enter (HTML, implicit submission).
  const submit = html.match(/<button\b[^>]*type="submit"[^>]*>/)?.[0] ?? "";
  assert.match(submit, /\bdisabled=""/);
  assert.match(html, /<noscript>.*JavaScript.*<\/noscript>/s);

  const source = read("src/components/admin/admin-login.tsx");
  const takeOver = source.match(/useLayoutEffect\(\(\) => \{([\s\S]*?)\n {2}\}, \[\]\);/)?.[1] ?? "";
  // Fields and button change in the same step. A render in between would write the empty state back into the fields.
  for (const step of [
    'setPassword(current => typed("password") || current);',
    'setLogin(current => typed("username") || current);',
    "setReady(true);",
  ])
    assert.ok(takeOver.includes(step), step);
  assert.match(source, /disabled=\{!ready \|\| Boolean\(pause\.until\)\}/);
});

test("too many attempts: the page names the time it goes on and keeps what was typed", () => {
  // That the server sends the time along is tested in admin-login-limits.test.ts.
  assert.equal(signInWait(429, { error: "…", retryAfter: 840.2 }), 841);
  assert.equal(signInWait(401, { retryAfter: 20 }), 0);
  for (const unusable of [undefined, "", {}, { retryAfter: "bald" }, { retryAfter: -4 }, { retryAfter: Infinity }])
    assert.equal(signInWait(429, unusable), 60);
  assert.deepEqual(waitLabel(841), { message: "Noch {p1} Minuten", values: { p1: 15 } });
  assert.deepEqual(waitLabel(60), { message: "Noch 1 Minute" });
  assert.deepEqual(waitLabel(59), { message: "Noch {p1} Sekunden", values: { p1: 59 } });
  assert.deepEqual(waitLabel(1), { message: "Noch 1 Sekunde" });
  const until = new Date(2027, 0, 11, 10, 25, 20).getTime();
  assert.equal(waitUntil(until, "de"), "10:26");
  assert.equal(waitUntil(new Date(2027, 0, 11, 9, 5, 0).getTime(), "en"), "09:05");

  for (const file of ["admin-login.tsx", "session-dialog.tsx"]) {
    const source = read("src/components/admin/" + file);
    assert.match(source, /if \(pause\.begin\((?:error|reason)\)\) return;/, file);
    assert.match(source, /\{pause\.label \?\? /, file);
    // Nothing empties the fields after a refused attempt.
    assert.equal(
      source.match(/catch \((?:error|reason)\) \{[\s\S]*?\n {4}\}/)?.[0].includes("setPassword("),
      false,
      file,
    );
  }
  for (const text of [
    "Noch 1 Sekunde",
    "Noch {p1} Sekunden",
    "Noch 1 Minute",
    "Noch {p1} Minuten",
    "Zum Anmelden muss JavaScript in Ihrem Browser eingeschaltet sein.",
    "Das waren zu viele Versuche. Ab {p1} Uhr können Sie sich wieder anmelden, Ihre Eingabe bleibt stehen.",
  ])
    assert.ok(
      adminWorkspaceEnglish.some(dictionary => Object.hasOwn(dictionary, text)),
      text,
    );
});
