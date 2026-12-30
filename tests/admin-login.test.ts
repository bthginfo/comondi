import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { adminCoreEnglish } from "../src/lib/admin-i18n/core.en";

test("sign-in accepts fields a password manager filled before the page was interactive", () => {
  const login = readFileSync("src/components/admin/admin-login.tsx", "utf8");
  assert.match(login, /const form = new FormData\(event\.currentTarget\);/);
  assert.match(
    login,
    /const value = String\(form\.get\("password"\) \|\| password\),\s+user = String\(form\.get\("username"\) \|\| login\)\.trim\(\);/,
  );
  assert.match(
    login,
    /body: JSON\.stringify\(\{\s*password: value,\s*login: team \? user : undefined,\s*code: needCode \? code\.trim\(\) : undefined,?\s*\}\)/,
  );
  // The button waits for the code of the page (tests/sign-in-forms.test.ts), never until React sees typing.
  const submit = login.match(/<Button\s+type="submit"[\s\S]*?\n\s*>/)?.[0] ?? "";
  assert.match(submit, /busy=\{busy\}/);
  assert.match(submit, /disabled=\{!ready \|\| Boolean\(pause\.until\)\}/);
  assert.doesNotMatch(submit, /password|login/);
  for (const text of [
    "Bitte geben Sie Ihr Passwort ein.",
    "Bitte geben Sie Ihren Benutzernamen ein.",
    "Inhaber-Zugang",
    "Team-Zugang",
  ])
    assert.ok(Object.hasOwn(adminCoreEnglish, text), text);
  // The menu under the name of the website says what kind of access is signed in.
  assert.match(
    readFileSync("src/components/admin/admin-app.tsx", "utf8"),
    /access: owner \? adminText\("Inhaber-Zugang"\) : adminText\("Team-Zugang"\),/,
  );
});
