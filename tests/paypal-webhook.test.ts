import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";

const empty = pathToFileURL(path.resolve("node_modules/server-only/empty.js")).href;
registerHooks({
  resolve: (specifier, context, next) =>
    specifier === "server-only" ? { url: empty, shortCircuit: true } : next(specifier, context),
});
let POST: (typeof import("../src/app/api/commerce/paypal/webhook/route"))["POST"];
test.before(async () => {
  ({ POST } = await import("../src/app/api/commerce/paypal/webhook/route"));
});

const send = (body: string, headers: Record<string, string> = {}) =>
  POST(
    new Request("https://shop.example.test/api/commerce/paypal/webhook", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body,
    }),
  );
const event = (event_type: string) =>
  JSON.stringify({ id: "WH-1", event_type, resource: { id: "X", payer: { email_address: "kim@example.test" } } });

test("a refused notice is logged with its kind and reason, never with customer data", async t => {
  const lines: string[] = [];
  t.mock.method(console, "error", (...values: unknown[]) => void lines.push(values.join(" ")));
  assert.equal((await send(event("PAYMENT.CAPTURE.COMPLETED"))).status, 400);
  const forged = {
    "paypal-auth-algo": "SHA256withRSA",
    "paypal-cert-url": "https://api.paypal.com.example.test/v1/notifications/certs/CERT-1",
    "paypal-transmission-id": "1",
    "paypal-transmission-sig": "1",
    "paypal-transmission-time": "2026-12-01T10:00:00Z",
  };
  assert.equal((await send(event("PAYMENT.CAPTURE.DECLINED"), forged)).status, 400, "a foreign certificate");
  assert.deepEqual(lines, [
    "[paypal-webhook] PAYMENT.CAPTURE.COMPLETED PAYMENT_SIGNATURE_INVALID",
    "[paypal-webhook] PAYMENT.CAPTURE.DECLINED PAYMENT_SIGNATURE_INVALID",
  ]);
});

test("other notices are accepted without doing anything, broken ones are refused", async () => {
  assert.equal((await send(event("CUSTOMER.DISPUTE.CREATED"))).status, 200);
  assert.equal((await send("{")).status, 400);
  assert.equal((await send("{}")).status, 400);
});
