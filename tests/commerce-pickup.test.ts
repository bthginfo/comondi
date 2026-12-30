import test from "node:test";
import assert from "node:assert/strict";
import { buyerName, nextStep, orderState } from "../src/components/admin/shop/shop-text";
import { shippingAddressLines } from "../src/components/admin/commerce-admin-model";
import { commerceEmail } from "../src/lib/commerce/email";
import { checkoutCartKey } from "../src/lib/commerce/contracts";
import type { CommerceOrder } from "../src/lib/commerce/model";
import {
  catalogRuleIssues,
  deliveryConflict,
  deliveryMethods,
  PricingError,
  quoteCommerce,
} from "../src/lib/commerce/pricing";
import { basePriceNote, deliveryTimeNote, priceNote, shippingNote, taxNote } from "../src/lib/commerce/price-notes";
import { shopRequest, ShopRequestError } from "../src/lib/commerce/shop-request";
import { withPickup } from "../src/lib/email-templates";
import { modulesSchema } from "../src/lib/validation";
import { defaultDocumentDesign } from "../src/lib/business/design";
import type { CommerceProduct, EmailTemplates, SiteModules } from "../src/lib/types";

type Config = NonNullable<SiteModules["commerce"]>;
const product = (id: string, patch: Partial<CommerceProduct> = {}): CommerceProduct => ({
  id,
  slug: id,
  title: id,
  description: "",
  kind: "physical",
  priceCents: 2000,
  active: true,
  ...patch,
});
const config = (patch: Partial<Config> = {}): Config => ({
  enabled: true,
  currency: "EUR",
  shippingCents: 490,
  products: [
    product("old"),
    product("both", { delivery: "both" }),
    product("pickup", { delivery: "pickup" }),
    product("file", { kind: "digital" }),
  ],
  pickup: { place: "Musterweg 2" },
  ...patch,
});
const cart = (...ids: string[]) => ids.map(productId => ({ productId, quantity: 1 }));
const refusal = (code: string) => (error: unknown) => error instanceof PricingError && error.code === code;

test("products from before are shipped as ever, and their open checkouts stay valid", () => {
  const quote = quoteCommerce(config({ pickup: undefined }), cart("old"));
  assert.equal(quote.shippingCents, 490);
  assert.equal(quote.pickup, undefined);
  assert.deepEqual(deliveryMethods([product("old")]), ["shipping"]);
  const items = [{ productId: "old", quantity: 1 }];
  assert.equal(checkoutCartKey(items, "DE", "shipping"), checkoutCartKey(items, "DE"));
  assert.notEqual(checkoutCartKey(items, undefined, "pickup"), checkoutCartKey(items));
});

test("collection costs nothing and needs no country", () => {
  const zones = [{ id: "de", name: "DE", countries: ["DE"], shippingCents: 500, active: true }];
  const collected = quoteCommerce(config({ shippingZones: zones }), cart("both", "pickup"), undefined, "pickup");
  assert.equal(collected.shippingCents, 0);
  assert.equal(collected.totalCents, 4000);
  assert.equal(collected.pickup?.place, "Musterweg 2");
  assert.equal(collected.shippingCountry, undefined);
  assert.equal(quoteCommerce(config({ shippingZones: zones }), cart("both"), "DE").totalCents, 2500);
});

test("a mixed cart without a common way names both sides and is refused on the server", () => {
  const { products } = config();
  assert.deepEqual(deliveryMethods(products.slice(0, 3)), []);
  const conflict = deliveryConflict(products)!;
  assert.deepEqual(
    [conflict.pickupOnly.map(p => p.id), conflict.shipOnly.map(p => p.id)],
    [["pickup"], ["old"]],
    "the product with both ways is not in the way",
  );
  for (const method of ["shipping", "pickup"] as const)
    assert.throws(
      () => quoteCommerce(config(), cart("old", "pickup"), undefined, method),
      refusal("DELIVERY_UNAVAILABLE"),
    );
  assert.throws(() => quoteCommerce(config(), cart("old"), undefined, "pickup"), refusal("DELIVERY_UNAVAILABLE"));
  assert.throws(() => quoteCommerce(config(), cart("pickup")), refusal("DELIVERY_UNAVAILABLE"));
  assert.throws(
    () => quoteCommerce(config({ pickup: undefined }), cart("pickup"), undefined, "pickup"),
    refusal("PICKUP_UNCONFIGURED"),
  );
  assert.equal(quoteCommerce(config(), cart("file", "pickup"), undefined, "pickup").pickup?.place, "Musterweg 2");
  assert.equal(quoteCommerce(config(), cart("file"), undefined, "pickup").pickup, undefined);
});

test("a missing place is named in the workspace", () => {
  assert.equal(catalogRuleIssues(config({ pickup: { place: " " } })).length, 1);
  assert.deepEqual(catalogRuleIssues(config()), []);
});

test("the new fields are optional and checked", () => {
  const parse = (commerce: unknown) => modulesSchema.safeParse({ commerce });
  const before = config({ products: [product("old")] });
  delete before.pickup;
  const kept = parse(before);
  assert(kept.success);
  assert.deepEqual(kept.data.commerce, JSON.parse(JSON.stringify(before)), "nothing is added to old shops");
  const full = config({
    pickup: { place: "Ort", note: "Hinweis", noteEn: "Note" },
    deliveryDays: { min: 2, max: 4 },
    products: [product("x", { delivery: "both", manufacturer: "Werkstatt", measure: { amount: 250, unit: "g" } })],
  });
  assert(parse(full).success);
  assert(!parse({ ...full, deliveryDays: { min: 5, max: 4 } }).success);
  for (const patch of [
    { delivery: "drone" },
    { measure: { amount: 0, unit: "g" } },
    { measure: { amount: 1, unit: "oz" } },
  ])
    assert(!parse({ ...full, products: [{ ...full.products[0], ...patch }] }).success, JSON.stringify(patch));
});

test("the unit price is given per litre, kilogram, metre and square metre", () => {
  const note = (amount: number, unit: NonNullable<CommerceProduct["measure"]>["unit"], language: "de" | "en" = "de") =>
    basePriceNote(product("x", { priceCents: 1000, measure: { amount, unit } }), language).replace(/\s/g, " ");
  assert.equal(note(250, "ml"), "40,00 € pro l");
  assert.equal(note(250, "ml", "en"), "€40.00 per l");
  assert.equal(note(500, "g"), "20,00 € pro kg");
  assert.equal(note(2, "kg"), "5,00 € pro kg");
  assert.equal(note(50, "cm"), "20,00 € pro m");
  assert.equal(note(4, "m2"), "2,50 € pro m²");
  assert.equal(note(1, "l"), "", "the same as the price");
  assert.equal(note(1000, "g"), "");
  assert.equal(note(5, "ml"), "", "not required below 10 ml");
  assert.equal(note(Number.NaN, "g"), "");
  assert.equal(basePriceNote(product("x"), "de"), "");
});

test("tax, shipping and delivery time stand beside the price in both languages", () => {
  const text = (value: string) => value.replace(/\s/g, " ");
  const rules = [
    { id: "full", name: "Normal", rate: 19 },
    { id: "none", name: "Keine", rate: 0, note: "Gemäß § 19 UStG ohne Umsatzsteuer." },
  ];
  const shop = config({ taxRules: rules });
  assert.equal(text(priceNote(product("x", { taxRuleId: "full" }), shop, "de")), "inkl. MwSt., zzgl. 4,90 € Versand");
  assert.equal(text(priceNote(product("x", { taxRuleId: "full" }), shop, "en")), "incl. VAT, plus €4.90 shipping");
  assert.equal(taxNote(product("x", { taxRuleId: "none" }), shop, "de"), rules[1].note);
  assert.equal(taxNote(product("x", { taxRuleId: "none" }), shop, "en"), "total price");
  assert.equal(priceNote(product("x", { delivery: "pickup" }), config(), "de"), "Gesamtpreis");
  assert.equal(priceNote(product("x", { kind: "digital" }), config(), "de"), "Gesamtpreis");
  const zone = (id: string, shippingCents: number, active = true) => ({
    id,
    name: id,
    countries: ["DE"],
    shippingCents,
    active,
  });
  const zones = (...shippingZones: Config["shippingZones"] & object) => config({ shippingZones });
  assert.equal(text(shippingNote(zones(zone("a", 500), zone("b", 900)), "de")), "zzgl. Versand ab 5,00 €");
  assert.equal(text(shippingNote(zones(zone("a", 500), zone("b", 900, false)), "en")), "plus €5.00 shipping");
  assert.equal(shippingNote(zones(zone("a", 0)), "de"), "Versand kostenlos");
  assert.equal(deliveryTimeNote({ deliveryDays: { min: 3, max: 5 } }, "de"), "Lieferzeit: 3 bis 5 Werktage");
  assert.equal(deliveryTimeNote({ deliveryDays: { min: 1, max: 1 } }, "en"), "Delivery time: 1 working day");
  assert.equal(deliveryTimeNote({}, "de"), "");
});

test("the message names the place, also in a text written before there was one", () => {
  assert.equal(withPickup("Summe {total}\nVersand {shipping}\nDanke"), "Summe {total}\n{pickup}\nDanke");
  assert.equal(withPickup("Summe {total}\nDanke"), "Summe {total}\n\n{pickup}\nDanke");
  assert.equal(withPickup("Danke"), "Danke\n\n{pickup}");
  assert.equal(withPickup("Hier: {pickup}"), "Hier: {pickup}");
});

test("order and collection messages in both languages", () => {
  const design = { ...defaultDocumentDesign("Beispielshop"), brandName: "Beispielshop" };
  const details = {
    orderId: "A-1",
    lines: ["1 x Becher"],
    total: "20,00 €",
    subtotal: "20,00 €",
    shipping: "0,00 €",
    receiptUrl: "https://shop.example.test/checkout/ergebnis?order=A-1&key=k",
    pickup: { place: "Musterweg 2", note: "Bitte klingeln." },
  };
  const order = commerceEmail({ kind: "order", details, templates: {} as EmailTemplates, design });
  assert.match(order.text, /Abholung: Musterweg 2\nBitte klingeln\./);
  assert.doesNotMatch(order.text, /Versand/);
  const ready = { at: "2026-12-02T10:00:00Z", note: "Regal 3" };
  const german = commerceEmail({
    kind: "pickup",
    details: { ...details, ready },
    templates: {} as EmailTemplates,
    design,
  });
  assert.match(german.subject, /liegt zur Abholung bereit/);
  assert.match(german.text, /Bitte klingeln\.\nRegal 3/);
  const english = commerceEmail({
    kind: "pickup",
    details: { ...details, ready, language: "en" },
    templates: {} as EmailTemplates,
    design,
  });
  assert.match(english.subject, /ready for collection/);
  assert.match(english.text, /Collection: Musterweg 2/);
});

test("the workspace speaks of collection and reads the address of both providers", () => {
  const order = {
    status: "paid",
    fulfillment: "pending",
    pickup: { place: "Ort" },
    items: [{ kind: "physical" }],
    mail: { status: "sent", attempts: 1 },
    createdAt: "2026-12-01T10:00:00Z",
    shipping: { name: "Kim Beispiel" },
  } as unknown as CommerceOrder;
  const t = (text: string) => text;
  assert.equal(nextStep(order), "ready");
  assert.equal(orderState(order, "de", t), "Bezahlt, wird abgeholt.");
  assert.equal(buyerName(order), "Kim Beispiel");
  const ready = {
    ...order,
    fulfillment: "fulfilled",
    pickupMail: { status: "failed", attempts: 1 },
  } as unknown as CommerceOrder;
  assert.equal(nextStep(ready), "mail");
  assert.match(orderState(ready, "de", t), /Die Mail zur Abholung kam nicht an\./);
  const paypal = {
    name: { full_name: "Kim Beispiel" },
    address: {
      address_line_1: "Teststraße 1",
      address_line_2: "Hinterhaus",
      admin_area_2: "Musterstadt",
      postal_code: "12345",
      country_code: "DE",
    },
  };
  assert.deepEqual(shippingAddressLines(paypal), [
    "Kim Beispiel",
    "Teststraße 1",
    "Hinterhaus",
    "12345 Musterstadt",
    "DE",
  ]);
  assert.equal(buyerName({ ...order, shipping: paypal } as CommerceOrder), "Kim Beispiel");
});

test("a shop that does not answer never shows the browser's own words", async t => {
  const answer = (reply: () => Promise<Response>) => t.mock.method(globalThis, "fetch", reply as typeof fetch);
  const ask = () => shopRequest<{ id: string }>("order", { order: "A1" }, { "Idempotency-Key": "k" });
  for (const reply of [
    async () => {
      throw new TypeError("Failed to fetch");
    },
    async () => new Response("<html>Bad gateway</html>", { status: 502 }),
    async () => new Response("<html>Login</html>", { status: 200 }),
    async () => Response.json({}, { status: 500 }),
    async () => Response.json({ error: { odd: true } }, { status: 500 }),
  ]) {
    answer(reply);
    await assert.rejects(ask, (error: ShopRequestError) => {
      assert(error instanceof ShopRequestError);
      assert.equal(error.reason, undefined, "the page chooses its own sentence");
      return true;
    });
  }
  answer(async () =>
    Response.json({ error: "Davon ist nur noch ein Stück da.", code: "OUT_OF_STOCK" }, { status: 409 }),
  );
  await assert.rejects(ask, { reason: "Davon ist nur noch ein Stück da.", code: "OUT_OF_STOCK" });
  const call = answer(async () => Response.json({ id: "A1" }));
  assert.deepEqual(await ask(), { id: "A1" });
  const [url, options] = call.mock.calls[0].arguments as unknown as [string, RequestInit];
  assert.equal(url, "/api/commerce/order");
  assert.deepEqual(options.headers, { "Content-Type": "application/json", "Idempotency-Key": "k" });
});
