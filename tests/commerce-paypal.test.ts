import test from "node:test";
import assert from "node:assert/strict";
import seed from "./fixtures/starter-content.json";
import { createCommerceService, type CommerceDependencies } from "../src/lib/commerce/engine";
import { CommerceError, emptyCommerceStore, type CommerceOrder } from "../src/lib/commerce/model";
import {
  createPayPalRequest,
  paymentCredentials,
  paymentProvider,
  paypalAccess,
  paypalAmountCents,
  type PayPalObject,
} from "../src/lib/commerce/paypal";
import type { CommerceMailDetails } from "../src/lib/commerce/email";
import type { SiteSettings, WebsiteContent } from "../src/lib/types";

/* A shop that takes money through PayPal alone. PayPal is played by the fixture; no account is involved. */

const euro = (cents: number) => ({ currency_code: "EUR", value: (cents / 100).toFixed(2) });
const signature = {
  auth_algo: "SHA256withRSA",
  cert_url: "https://api.sandbox.paypal.com/v1/notifications/certs/CERT-1",
  transmission_id: "transmission",
  transmission_sig: "signature",
  transmission_time: "2026-12-01T10:00:00Z",
};
const address = {
  name: { full_name: "Kim Beispiel" },
  address: {
    address_line_1: "Teststraße 1",
    address_line_2: "Hinterhaus",
    admin_area_2: "Musterstadt",
    postal_code: "12345",
    country_code: "DE",
  },
};
const billing = {
  name: "Kim Beispiel",
  street: "Teststraße 1",
  postalCode: "12345",
  city: "Musterstadt",
  country: "DE",
};

function fixture() {
  let clock = Date.parse("2026-12-01T10:00:00.000Z"),
    sequence = 0,
    state = emptyCommerceStore();
  const published = structuredClone(seed) as WebsiteContent;
  published.config.modules = {
    commerce: {
      enabled: true,
      currency: "EUR",
      shippingCents: 0,
      shippingZones: [{ id: "de", name: "Deutschland", countries: ["DE", "AT"], shippingCents: 490, active: true }],
      pickup: { place: "Musterweg 2, 12345 Musterstadt", note: "Bitte klingeln.", noteEn: "Please ring the bell." },
      products: [
        {
          id: "cup",
          slug: "cup",
          title: "Becher",
          titleEn: "Cup",
          description: "",
          kind: "physical",
          delivery: "both",
          priceCents: 2000,
          stock: 3,
          active: true,
        },
        {
          id: "file",
          slug: "file",
          title: "Anleitung",
          description: "",
          kind: "digital",
          priceCents: 1000,
          active: true,
        },
      ],
    },
  };
  const env: Record<string, string | undefined> = {
    NODE_ENV: "test",
    AUTH_SECRET: "fixture-access-secret-with-over-32-characters",
    COMMERCE_PAYMENT_PROVIDER: "paypal",
    COMMERCE_CHECKOUT_ENABLED: "1",
    PAYPAL_SANDBOX_CLIENT_ID: "fixture-client",
    PAYPAL_SANDBOX_CLIENT_SECRET: "fixture-secret",
    PAYPAL_SANDBOX_WEBHOOK_ID: "fixture-webhook",
    PRIVATE_COMMERCE_BLOB_READ_WRITE_TOKEN: "fixture-private-store",
  };
  const settings: SiteSettings = {
    smtp: {
      enabled: true,
      host: "mail.example.test",
      port: 465,
      secure: true,
      user: "",
      from: "shop@example.test",
      to: "owner@example.test",
    },
    retentionDays: 365,
    onboardingComplete: true,
    siteUrl: "https://shop.example.test",
    storageRegion: "test",
    databaseRegion: "test",
  };
  const records = new Map<string, unknown>([
    [
      "commerce-assets:file",
      {
        url: "https://fixture.private.blob.vercel-storage.com/commerce/file/file.pdf",
        filename: "file.pdf",
        contentType: "application/pdf",
        createdAt: new Date(clock).toISOString(),
        size: 20,
      },
    ],
  ]);
  const payments = new Map<string, PayPalObject>(),
    refunds = new Map<string, PayPalObject>();
  const calls: { path: string; body?: unknown; key?: string }[] = [],
    mails: CommerceMailDetails[] = [],
    notices: CommerceOrder[] = [];
  const play = { signature: "SUCCESS", capture: "COMPLETED", fail: "" };
  const byOrder = (path: string) => payments.get(path.split("/")[4])!;
  const deps: CommerceDependencies = {
    env: () => env,
    now: () => clock,
    uuid: () => "order-" + ++sequence,
    getPublished: async () => structuredClone(published),
    getDraftConfig: async () => structuredClone(published.config),
    getSettings: async () => structuredClone(settings),
    getRecord: async <T>(collection: string, id: string) =>
      (collection === "commerce" && id === "state"
        ? structuredClone(state)
        : structuredClone(records.get(collection + ":" + id) ?? null)) as T | null,
    setRecord: async (collection, id, data) => void records.set(collection + ":" + id, structuredClone(data)),
    mutate: async update => {
      state = structuredClone(update(structuredClone(state)));
      return structuredClone(state);
    },
    moveOrders: async () => {},
    findArchived: async () => null,
    searchArchived: async () => [],
    stripe: async () => assert.fail("Stripe must not be asked"),
    paypal: async (mode, path, body, key) => {
      assert.equal(mode, "test");
      calls.push({ path, body, key });
      if (play.fail && path.includes(play.fail)) throw new CommerceError("No answer", 502, "PROVIDER_UNAVAILABLE");
      if (path === "/v1/notifications/verify-webhook-signature") return { verification_status: play.signature };
      if (path === "/v2/checkout/orders") {
        const request = body as PayPalObject;
        const number = "PAYPALORDER" + key!.replace(/\D/g, "").padStart(4, "0");
        if (!payments.has(number))
          payments.set(number, {
            id: number,
            status: "PAYER_ACTION_REQUIRED",
            purchase_units: request.purchase_units.map((unit: PayPalObject) => ({ ...unit })),
            links: [{ rel: "payer-action", href: "https://www.sandbox.paypal.com/checkoutnow?token=" + number }],
          });
        return structuredClone(payments.get(number)!);
      }
      if (path.startsWith("/v2/payments/refunds/")) return structuredClone(refunds.get(path.split("/")[4])!);
      const payment = byOrder(path);
      if (path.endsWith("/capture")) {
        if (play.capture === "refused") throw new CommerceError("Declined", 409, "PAYPAL_DECLINED");
        const unit = payment.purchase_units[0];
        unit.payments = {
          captures: [
            {
              id: "CAPTURE" + payment.id.slice(-4),
              status: play.capture,
              amount: unit.amount,
              custom_id: unit.custom_id,
            },
          ],
        };
        if (play.capture === "COMPLETED") payment.status = "COMPLETED";
      }
      return structuredClone(payment);
    },
    putAsset: async () => assert.fail("no upload here"),
    getAsset: async () => null,
    sendMail: async message => void mails.push(message),
    notifyOwner: order => void notices.push(order),
  };
  const service = createCommerceService(deps);
  const only = () => structuredClone(state.orders[0]);
  /** The customer agrees to the payment at PayPal. */
  const approve = (order = only(), shipping: PayPalObject | null = order.pickup ? null : address) => {
    const payment = payments.get(order.paypalOrderId!)!;
    payment.status = "APPROVED";
    payment.payment_source = {
      paypal: { email_address: "kim@example.test", name: { given_name: "Kim", surname: "Beispiel" } },
    };
    if (shipping) payment.purchase_units[0].shipping = shipping;
    return payment;
  };
  const notice = (event_type: string, resource: PayPalObject, id = "WH-" + ++sequence) => {
    const body = JSON.stringify({ id, event_type, resource });
    return service.handlePayPalEvent(JSON.parse(body), signature, body);
  };
  const key = (name: string) => ("attempt-" + name).padEnd(20, "0");
  const access = (order = only()) =>
    new URLSearchParams(
      (payments.get(order.paypalOrderId!) as PayPalObject & { back?: string }).back ??
        (
          calls.find(call => call.path === "/v2/checkout/orders" && call.key === order.id)!.body as PayPalObject
        ).payment_source.paypal.experience_context.return_url.split("?")[1],
    ).get("key")!;
  const buy = async (name = "one", method: "shipping" | "pickup" = "shipping", language?: "de" | "en") => {
    const result = await service.createCheckout(
      [{ productId: "cup", quantity: 1 }],
      key(name),
      undefined,
      [],
      method === "shipping" ? "DE" : undefined,
      language,
      method,
    );
    return { result, order: only() };
  };
  const paid = async (name = "one", method: "shipping" | "pickup" = "shipping") => {
    await buy(name, method);
    approve();
    const order = only();
    await notice("CHECKOUT.ORDER.APPROVED", { id: order.paypalOrderId });
    return only();
  };
  const refund = (order: CommerceOrder, cents: number, total: number, id: string) => {
    const resource = {
      id,
      status: "COMPLETED",
      amount: euro(cents),
      custom_id: order.id,
      seller_payable_breakdown: { total_refunded_amount: euro(total) },
      links: [{ rel: "up", href: "https://api.sandbox.paypal.com/v2/payments/captures/" + order.paypalCaptureId }],
    };
    refunds.set(id, resource);
    return resource;
  };
  return {
    service,
    published,
    env,
    records,
    payments,
    refunds,
    calls,
    mails,
    notices,
    play,
    key,
    access,
    only,
    approve,
    notice,
    buy,
    paid,
    refund,
    advance: (ms: number) => {
      clock += ms;
    },
    captures: () => calls.filter(call => call.path.endsWith("/capture")).length,
  };
}
const code = (expected: string) => (error: unknown) => {
  assert(error instanceof CommerceError);
  assert.equal(error.code, expected);
  return true;
};

test("a shop without a word about it stays with Stripe", async () => {
  assert.equal(paymentProvider({}), "stripe");
  assert.equal(paymentProvider({ COMMERCE_PAYMENT_PROVIDER: "PayPal " }), "paypal");
  assert.equal(paymentProvider({ COMMERCE_PAYMENT_PROVIDER: "something" }), "stripe");
  const f = fixture();
  delete f.env.COMMERCE_PAYMENT_PROVIDER;
  const checks = (await f.service.adminSnapshot()).connection.checks!.map(check => check.id);
  assert(checks.includes("stripe") && !checks.includes("paypal-account"));
});

test("test and live access lie side by side and are never mixed", async () => {
  const env = {
    PAYPAL_SANDBOX_CLIENT_ID: "a",
    PAYPAL_SANDBOX_CLIENT_SECRET: "b",
    PAYPAL_SANDBOX_WEBHOOK_ID: "c",
    PAYPAL_LIVE_CLIENT_ID: "d",
    COMMERCE_PAYMENT_PROVIDER: "paypal",
  };
  assert.deepEqual(paypalAccess(env, "test"), { clientId: "a", clientSecret: "b", webhookId: "c" });
  assert.equal(paypalAccess(env, "live"), null, "the missing secret is not filled from the sandbox");
  assert.equal(paymentCredentials(env, "test"), true);
  assert.equal(paymentCredentials(env, "live"), false);
  for (const missing of ["CLIENT_ID", "CLIENT_SECRET", "WEBHOOK_ID"]) {
    const f = fixture();
    delete f.env["PAYPAL_SANDBOX_" + missing];
    f.env["PAYPAL_LIVE_" + missing] = "live-value";
    assert.equal((await f.service.adminSnapshot()).connection.checkout, false, missing);
    await assert.rejects(f.buy(), code("CHECKOUT_UNCONFIGURED"));
    assert.equal(f.calls.length, 0);
  }
});

test("shipping: PayPal gets the exact amounts, and its address is kept whole", async () => {
  const f = fixture();
  const { result, order } = await f.buy();
  assert.equal(result.url, "https://www.sandbox.paypal.com/checkoutnow?token=" + order.paypalOrderId);
  const request = f.calls[0].body as PayPalObject;
  assert.equal(f.calls[0].key, order.id, "a repeated request opens the same PayPal order");
  assert.equal(request.intent, "CAPTURE");
  assert.deepEqual(request.purchase_units[0].amount, {
    ...euro(2490),
    breakdown: { item_total: euro(2000), shipping: euro(490) },
  });
  const context = request.payment_source.paypal.experience_context;
  assert.equal(context.shipping_preference, "GET_FROM_FILE");
  assert.equal(context.user_action, "PAY_NOW");
  assert.match(context.return_url, /^https:\/\/shop\.example\.test\/checkout\/ergebnis\?.*returned=1/);
  assert.match(context.cancel_url, /canceled=1/);
  assert.equal(order.status, "pending");
  f.approve();
  const { order: seen } = await f.service.orderAction(order.id, f.access(), "refresh");
  assert.equal(seen.status, "paid");
  const saved = f.only();
  assert.deepEqual(saved.shipping, address);
  assert.equal(saved.email, "kim@example.test");
  assert.equal(saved.paymentProvider, "paypal");
  assert.equal(f.captures(), 1);
  assert.equal(f.mails.length, 1);
  assert.equal(f.notices.length, 1);
});

test("collection: no address is asked for, and the name of the payer tells who comes", async () => {
  const f = fixture();
  const { order } = await f.buy("one", "pickup", "en");
  const request = f.calls[0].body as PayPalObject;
  assert.equal(request.payment_source.paypal.experience_context.shipping_preference, "NO_SHIPPING");
  assert.equal(request.payment_source.paypal.experience_context.locale, "en-GB");
  assert.equal(order.totalCents, 2000);
  assert.deepEqual(order.pickup, { place: "Musterweg 2, 12345 Musterstadt", note: "Please ring the bell." });
  f.approve();
  await f.notice("CHECKOUT.ORDER.APPROVED", { id: order.paypalOrderId });
  assert.equal(f.only().status, "paid");
  assert.deepEqual(f.only().shipping, { name: "Kim Beispiel" });
});

test("ready for collection: the message goes out once, names the place, and can be taken back", async () => {
  const f = fixture();
  const order = await f.paid("one", "pickup");
  assert.equal(f.mails.length, 1);
  await f.service.fulfillOrder(order.id, "Regal 3");
  await f.service.fulfillOrder(order.id, "Regal 3");
  assert.equal(f.mails.length, 2);
  assert.equal(f.mails[1].ready?.note, "Regal 3");
  assert.equal(f.mails[1].pickup?.place, "Musterweg 2, 12345 Musterstadt");
  assert.equal(f.only().pickupMail?.status, "sent");
  await f.service.reopenOrder(order.id);
  assert.equal(f.only().pickupMail, undefined);
  const shipped = fixture();
  await shipped.paid();
  await shipped.service.fulfillOrder(shipped.only().id, "123");
  assert.equal(shipped.only().pickupMail, undefined);
});

test("duplicate and late notices take the money and send the message once", async () => {
  const f = fixture();
  const order = await f.paid();
  assert.equal(order.status, "paid");
  const event = { id: order.paypalCaptureId, custom_id: order.id, amount: euro(order.totalCents) };
  await f.notice("PAYMENT.CAPTURE.COMPLETED", event, "WH-same");
  await f.notice("PAYMENT.CAPTURE.COMPLETED", event, "WH-same");
  await f.notice("CHECKOUT.ORDER.APPROVED", { id: order.paypalOrderId });
  f.advance(48 * 3600000);
  await f.notice("PAYMENT.CAPTURE.COMPLETED", event, "WH-late");
  assert.equal(f.captures(), 1);
  assert.equal(f.mails.length, 1);
  assert.equal(f.notices.length, 1);
  assert.equal(f.only().status, "paid");
});

test("the way back and the notice at the same moment lead to one payment", async () => {
  const f = fixture();
  const { order } = await f.buy();
  f.approve();
  await Promise.allSettled([
    f.service.orderAction(order.id, f.access(), "refresh"),
    f.notice("CHECKOUT.ORDER.APPROVED", { id: order.paypalOrderId }),
  ]);
  await f.service.orderAction(order.id, f.access(), "refresh");
  assert.equal(f.only().status, "paid");
  const keys = new Set(f.calls.filter(call => call.path.endsWith("/capture")).map(call => call.key));
  assert.equal(keys.size, 1, "PayPal takes the money once for the same number");
  assert(([...keys][0] as string).length <= 38);
  assert.equal(f.mails.length, 1);
});

test("a cancelled checkout frees the stock, and agreeing later takes no money", async () => {
  const f = fixture();
  const { order } = await f.buy();
  assert.equal((await f.service.publicOrder(order.id, f.access())).status, "pending", "coming back alone ends nothing");
  await f.service.orderAction(order.id, f.access(), "cancel");
  assert.equal(f.only().status, "expired");
  assert.equal((await f.service.publicCatalog()).inventory[0].available, 3);
  f.approve(order);
  await f.notice("CHECKOUT.ORDER.APPROVED", { id: order.paypalOrderId });
  assert.equal(f.captures(), 0);
  assert.equal(f.only().status, "expired");
});

test("an unpaid checkout ends by itself after three hours", async () => {
  const f = fixture();
  const { order } = await f.buy();
  f.advance(3 * 3600000 + 60000);
  await f.service.orderAction(order.id, f.access(), "refresh");
  assert.equal(f.only().status, "expired");
});

test("a declined payment is shown as failed and can be started again", async () => {
  for (const kind of ["at once", "PAYMENT.CAPTURE.DECLINED", "PAYMENT.CAPTURE.DENIED"]) {
    const f = fixture();
    const { order } = await f.buy();
    f.approve();
    f.play.capture = kind === "at once" ? "refused" : "PENDING";
    await f.service.orderAction(order.id, f.access(), "refresh");
    if (kind !== "at once") {
      assert.equal(f.only().status, "processing");
      const capture = f.payments.get(order.paypalOrderId!)!.purchase_units[0].payments.captures[0];
      capture.status = "DECLINED";
      await f.notice(kind, { id: capture.id, custom_id: order.id });
    }
    assert.equal(f.only().status, "failed", kind);
    assert.equal(f.mails.length, 0);
    f.play.capture = "COMPLETED";
    assert.equal((await f.buy("two")).order.status, "pending");
  }
});

test("a payment that needs time is confirmed by a later notice", async () => {
  const f = fixture();
  f.play.capture = "PENDING";
  const order = await f.paid();
  assert.equal(order.status, "processing");
  const capture = f.payments.get(order.paypalOrderId!)!.purchase_units[0].payments.captures[0];
  capture.status = "COMPLETED";
  await f.notice("PAYMENT.CAPTURE.COMPLETED", { id: capture.id, custom_id: order.id });
  assert.equal(f.only().status, "paid");
});

test("a wrong signature changes nothing, and the notice goes to PayPal letter by letter", async () => {
  const f = fixture();
  const { order } = await f.buy();
  f.approve();
  f.play.signature = "FAILURE";
  await assert.rejects(
    f.notice("CHECKOUT.ORDER.APPROVED", { id: order.paypalOrderId }),
    code("PAYMENT_SIGNATURE_INVALID"),
  );
  assert.equal(f.only().status, "pending");
  assert.equal(f.captures(), 0);
  f.play.signature = "SUCCESS";
  // Spaces, escapes and numbers like 10.00 would not survive being parsed and written again.
  const body = `{ "id":"WH-1", "event_type":"CHECKOUT.ORDER.APPROVED",\n "resource":{"id":"${order.paypalOrderId}","note":"Stra\\u00dfe", "sum":10.00} }`;
  await f.service.handlePayPalEvent(JSON.parse(body), signature, body);
  const sent = f.calls.filter(call => call.path.endsWith("verify-webhook-signature")).at(-1)!.body as string;
  assert(sent.endsWith(',"webhook_event":' + body + "}"));
  assert.equal(JSON.parse(sent).webhook_id, "fixture-webhook");
  assert.equal(f.only().status, "paid");
});

test("another amount, currency or order number is never accepted", async () => {
  const changes: ((payment: PayPalObject) => void)[] = [
    payment => (payment.purchase_units[0].amount = euro(1)),
    payment => (payment.purchase_units[0].amount = { currency_code: "USD", value: "24.90" }),
    payment => (payment.purchase_units[0].custom_id = "somebody-else"),
    payment => (payment.id = "ANOTHERORDER"),
  ];
  for (const change of changes) {
    const f = fixture();
    const { order } = await f.buy();
    change(f.approve());
    await assert.rejects(f.service.orderAction(order.id, f.access(), "refresh"), code("PAYMENT_MISMATCH"));
    assert.equal(f.only().status, "pending");
    assert.equal(f.captures(), 0);
  }
  assert.equal(paypalAmountCents({ currency_code: "EUR", value: "24.9" }), 2490);
  for (const value of ["24,90", "-1.00", "1e3", 24.9, "24.901"])
    assert.equal(paypalAmountCents({ currency_code: "EUR", value }), null);
});

test("another delivery country than in the cart stops before the money is taken", async () => {
  const f = fixture();
  const { order } = await f.buy();
  f.approve(order, { ...address, address: { ...address.address, country_code: "AT" } });
  await assert.rejects(f.service.orderAction(order.id, f.access(), "refresh"), code("PAYMENT_SHIPPING_MISMATCH"));
  await f.notice("CHECKOUT.ORDER.APPROVED", { id: order.paypalOrderId });
  assert.equal(f.captures(), 0);
  await f.service.orderAction(order.id, f.access(), "cancel");
  assert.equal(f.only().status, "expired");
});

test("refunds come in parts, twice, and before the payment is known", async () => {
  const f = fixture();
  const order = await f.paid();
  await f.notice("PAYMENT.CAPTURE.REFUNDED", f.refund(order, 1000, 1000, "REFUND0001"));
  await f.notice("PAYMENT.CAPTURE.REFUNDED", f.refund(order, 1000, 1000, "REFUND0001"));
  assert.equal(f.only().refundedCents, 1000);
  assert.equal(f.only().status, "paid");
  await f.notice("PAYMENT.CAPTURE.REFUNDED", f.refund(order, 1490, 2490, "REFUND0002"));
  assert.equal(f.only().refundedCents, 2490);
  assert.equal(f.only().status, "refunded");

  const early = fixture();
  const { order: open } = await early.buy();
  const payment = early.approve();
  payment.status = "COMPLETED";
  payment.purchase_units[0].payments = {
    captures: [{ id: "CAPTUREEARLY", status: "PARTIALLY_REFUNDED", amount: euro(2490), custom_id: open.id }],
  };
  await early.notice(
    "PAYMENT.CAPTURE.REFUNDED",
    early.refund({ ...open, paypalCaptureId: "CAPTUREEARLY" }, 500, 500, "REFUND0003"),
  );
  assert.equal(early.only().status, "paid");
  assert.equal(early.only().refundedCents, 500);
});

test("a payment that is taken back closes the downloads", async () => {
  const f = fixture();
  await f.service.createCheckout([{ productId: "file", quantity: 1 }], f.key("file"));
  const request = f.calls[0].body as PayPalObject;
  assert.equal(request.payment_source.paypal.experience_context.shipping_preference, "NO_SHIPPING");
  assert.equal(request.purchase_units[0].items[0].category, "DIGITAL_GOODS");
  const order = f.only();
  f.approve(order, null);
  await f.notice("CHECKOUT.ORDER.APPROVED", { id: order.paypalOrderId });
  assert.equal((await f.service.publicOrder(order.id, f.access())).downloads[0].state, "ready");
  const { paypalCaptureId } = f.only();
  await f.notice("PAYMENT.CAPTURE.REVERSED", {
    id: "REVERSAL0001",
    amount: euro(1000),
    links: [{ rel: "up", href: "https://api.sandbox.paypal.com/v2/payments/captures/" + paypalCaptureId }],
  });
  assert.equal(f.only().status, "refunded");
  assert.equal((await f.service.publicOrder(order.id, f.access())).downloads[0].state, "revoked");
});

test("notices about other payments of the same account are left alone", async () => {
  const f = fixture();
  await f.paid();
  const before = f.only();
  await f.notice("PAYMENT.CAPTURE.COMPLETED", { id: "SOMETHINGELSE", custom_id: "invoice 12" });
  await f.notice("CHECKOUT.ORDER.APPROVED", { id: "SOMEOTHERORDER" });
  assert.deepEqual(f.only(), before);
});

test("no answer while the money is taken stays open and is settled by the next look", async () => {
  const f = fixture();
  const { order } = await f.buy();
  f.approve();
  f.play.fail = "/capture";
  await assert.rejects(f.service.orderAction(order.id, f.access(), "refresh"), code("PROVIDER_UNAVAILABLE"));
  assert.equal(f.only().status, "processing");
  await assert.rejects(f.service.releaseOrder(order.id), CommerceError);
  f.play.fail = "";
  await f.service.orderAction(order.id, f.access(), "refresh");
  assert.equal(f.only().status, "paid");
});

test("with invoices the shop asks for the billing address itself", async () => {
  const f = fixture();
  const commerce = f.published.config.modules!.commerce!;
  commerce.taxRules = [{ id: "normal", name: "Normal", rate: 19 }];
  for (const product of commerce.products) product.taxRuleId = "normal";
  commerce.shippingZones![0].taxRuleId = "normal";
  const { initialBusinessSettings } = await import("../src/lib/business/settings");
  const business = initialBusinessSettings(f.published.config);
  f.records.set("business-documents:settings", {
    ...business,
    invoiceEnabled: true,
    profile: {
      ...business.profile,
      name: "Beispielshop",
      address: "Musterweg 2\n12345 Musterstadt",
      email: "shop@example.test",
      taxId: "12/345/67890",
    },
  });
  assert.equal((await f.service.publicCatalog()).billingRequired, true);
  await assert.rejects(f.buy(), code("BILLING_REQUIRED"));
  await f.service.createCheckout(
    [{ productId: "cup", quantity: 1 }],
    f.key("billed"),
    undefined,
    [],
    "DE",
    "de",
    "shipping",
    billing,
  );
  assert.equal(f.only().billing?.name, "Kim Beispiel");
  assert.match(f.only().billing!.address, /Teststraße 1\n12345 Musterstadt/);
  f.approve();
  await f.notice("CHECKOUT.ORDER.APPROVED", { id: f.only().paypalOrderId });
  assert(f.only().documentNumber, "the invoice has its number");
});

test("the request signs in, sends the number of the request and explains itself without details", async () => {
  const env = { PAYPAL_SANDBOX_CLIENT_ID: "id", PAYPAL_SANDBOX_CLIENT_SECRET: "secret" };
  const seen: [string, RequestInit][] = [];
  const answers = (response: () => Response) =>
    createPayPalRequest(() => env, (async (url: string, options: RequestInit) => {
      seen.push([url, options]);
      return url.endsWith("/v1/oauth2/token") ? Response.json({ access_token: "token" }) : response();
    }) as typeof fetch);
  assert.deepEqual(await answers(() => Response.json({ id: "X" }))("test", "/v2/checkout/orders", { a: 1 }, "nr-1"), {
    id: "X",
  });
  const [url, options] = seen[1];
  const headers = options.headers as Record<string, string>;
  assert.equal(url, "https://api-m.sandbox.paypal.com/v2/checkout/orders");
  assert.equal(headers["PayPal-Request-Id"], "nr-1");
  assert.equal(options.body, '{"a":1}');
  assert.equal(options.redirect, "error");
  await answers(() => Response.json({}))("test", "/v1/notifications/verify-webhook-signature", '{ "raw": 1.00 }');
  assert.equal(seen.at(-1)![1].body, '{ "raw": 1.00 }', "text goes out as it is");
  const reject = (status: number, body: unknown, path: string, expected: string) =>
    assert.rejects(answers(() => Response.json(body, { status }))("test", path, {}), code(expected));
  await reject(422, {}, "/v2/checkout/orders", "CHECKOUT_PROVIDER_REJECTED");
  await reject(500, {}, "/v2/checkout/orders", "PROVIDER_UNAVAILABLE");
  await reject(
    422,
    { details: [{ issue: "INSTRUMENT_DECLINED" }] },
    "/v2/checkout/orders/A/capture",
    "PAYPAL_DECLINED",
  );
  await assert.rejects(answers(() => new Response("<html>"))("test", "/v2/x", {}), code("PROVIDER_UNAVAILABLE"));
  await assert.rejects(answers(() => Response.json({}))("live", "/v2/x"), code("CHECKOUT_UNCONFIGURED"));
});
