import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { isRepeatedContact } from "../src/lib/contact-limits";

// Limits that strangers can use up must never refuse real customers or staff: no site-wide buckets on public routes.
const read = (file: string) => readFileSync(file, "utf8");
const walk = (directory: string): string[] =>
  readdirSync(directory).flatMap(name => {
    const file = path.join(directory, name);
    return statSync(file).isDirectory() ? walk(file) : [file];
  });
// Mirrors rateLimit in db.ts: one attempt per call, status 429 once the maximum is exceeded.
function memoryLimit() {
  const counts = new Map<string, number>();
  return async (key: string, max: number) => {
    const count = (counts.get(key) ?? 0) + 1;
    counts.set(key, count);
    if (count > max)
      throw Object.assign(new Error("Bitte versuchen Sie es in einigen Minuten erneut."), { status: 429 });
  };
}
const inquiry = {
  email: "kundin@example.org",
  subject: "Allgemeine Anfrage",
  message: "Wir brauchen ein Angebot für die neue Website.",
};

test("only the same inquiry from the same address counts as a repeat", async () => {
  const count = memoryLimit();
  assert.equal(await isRepeatedContact(count, inquiry), false);
  assert.equal(
    await isRepeatedContact(count, {
      email: " Kundin@Example.org ",
      subject: "allgemeine  anfrage",
      message: "Wir  brauchen ein Angebot\nfür die neue Website. ",
    }),
    true,
  );
  assert.equal(
    await isRepeatedContact(count, { ...inquiry, message: "Und noch eine zweite Frage zur Website." }),
    false,
  );
  assert.equal(await isRepeatedContact(count, { ...inquiry, subject: "Kooperation · Allgemeine Anfrage" }), false);
  assert.equal(await isRepeatedContact(count, { ...inquiry, email: "kollege@example.org" }), false);
});

test("many different customers never share an allowance", async () => {
  const count = memoryLimit();
  for (let index = 0; index < 300; index++)
    assert.equal(
      await isRepeatedContact(count, {
        email: `kunde-${index}@example.org`,
        subject: "Allgemeine Anfrage",
        message: `Anfrage Nummer ${index} zur Website.`,
      }),
      false,
    );
});

test("a failing limit store is not mistaken for a repeat", async () => {
  await assert.rejects(
    isRepeatedContact(async () => {
      throw new Error("Die Datenbank ist nicht erreichbar.");
    }, inquiry),
    /nicht erreichbar/,
  );
});

test("sign-in and contact form have no site-wide limit; the contact form refuses only a repeat", () => {
  // A limit with a fixed key is shared by everyone: whoever uses it up locks out all staff or blocks every customer.
  for (const file of walk("src/app/api").filter(file => file.endsWith("route.ts")))
    // "newsletter-test" is counted for signed-in owners only (requireAdmin); nobody outside can use it up.
    assert.doesNotMatch(
      read(file).replace('rateLimit("newsletter-test", 5, 60 * 60)', ""),
      /rateLimit\(\s*['"`][^'"`$]*['"`]\s*,/,
      file,
    );
  const contact = read("src/app/api/contact/route.ts");
  assert.match(contact, /await rateLimit\(ipKey\(request, "contact"\), 5, 15 \* 60\);/);
  const repeat = contact.indexOf("isRepeatedContact(rateLimit, inquiry)");
  assert.ok(
    repeat > 0 && repeat < contact.indexOf('await setRecord("inquiries"'),
    "a repeat is refused before it is stored",
  );
  const admin = read("src/app/api/admin/[...action]/route.ts"),
    login = admin.slice(admin.indexOf('action === "login"'), admin.indexOf("await createSession("));
  // Starter 1.59: 18 attempts per network; wrong passwords count per account and network (tests/admin-login-limits.test.ts).
  assert.deepEqual(login.match(/rateLimit\([^;]*\)/g), ['rateLimit(ipKey(request, "login"), 18, 15 * 60)']);
});
