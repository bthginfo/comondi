import test from "node:test";
import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import { defaultDocumentDesign } from "../src/lib/business/design";
import * as fonts from "../src/lib/business/font-data";
import { renderBusinessPdf } from "../src/lib/business/pdf";
import { orderBusinessDocument, orderCancellationDocument } from "../src/lib/commerce/document";
import { uncorrectedRefund } from "../src/lib/commerce/contracts";
import { COMMERCE_MESSAGES_EN } from "../src/lib/commerce/messages-en";
import { applyPaymentEvent, type CommerceOrder, type CommerceStore } from "../src/lib/commerce/model";

const design = defaultDocumentDesign("Testshop");
const paidAt = Date.parse("2026-12-20T10:00:00.000Z");
const order = (patch: Partial<CommerceOrder> = {}): CommerceOrder => ({
  id: "order-1",
  requestKey: "k",
  requestDigest: "d",
  createdAt: "2026-12-20T09:00:00.000Z",
  expiresAt: "2026-12-21T09:00:00.000Z",
  status: "pending",
  currency: "EUR",
  items: [
    { productId: "shirt", title: "Shirt", kind: "physical", quantity: 3, unitPriceCents: 333, taxRate: 19 },
    { productId: "book", title: "Buch", kind: "physical", quantity: 1, unitPriceCents: 1001, taxRate: 7 },
  ],
  subtotalCents: 2000,
  shippingCents: 499,
  shippingTaxRate: 19,
  totalCents: 2499,
  taxCents: 300,
  business: {
    designId: "x",
    invoiceEnabled: true,
    profile: {
      name: "Testshop",
      address: "Weg 1",
      email: "a@b.test",
      phone: "",
      taxId: "T",
      iban: "DE00",
      taxMode: "vat",
    },
  } as CommerceOrder["business"],
  billing: { name: "Alex Muster", address: "Weg 2" },
  fulfillment: "pending",
  mail: { status: "pending", kind: "paid", attempts: 0 },
  grants: [],
  ...patch,
});
/** An order whose lines and shipping share one tax rate. */
const singleRate = (patch: Partial<CommerceOrder> = {}) =>
  order({ items: order().items.slice(0, 1), subtotalCents: 999, totalCents: 1498, ...patch });
const pay = (value: CommerceOrder, store: Partial<CommerceStore> = {}) =>
  applyPaymentEvent(
    { orders: [value], events: {}, ...store },
    { id: "paid", type: "paid", orderId: value.id, amountCents: value.totalCents, currency: "eur" },
    paidAt,
  );
const refund = (store: CommerceStore, cents: number, at = paidAt + 86400000) =>
  applyPaymentEvent(store, { id: "refund-" + cents, type: "refunded", orderId: "order-1", refundedCents: cents }, at);

test("an invoice names the day of payment and, once known, the day of delivery", () => {
  const paid = pay(order()).orders[0];
  const open = orderBusinessDocument(paid, design);
  assert.equal(open.serviceDate, undefined);
  assert.match(open.notes!.join(" "), /bestätigt am 20\.12\.2026.*Vorauszahlung/);
  const delivered = orderBusinessDocument({ ...paid, fulfilledAt: "2026-12-22T23:30:00.000Z" }, design);
  assert.equal(delivered.serviceDate, "23.12.2026");
  assert.doesNotMatch(delivered.notes!.join(" "), /Vorauszahlung/);
  const files = orderBusinessDocument({ ...paid, items: paid.items.map(i => ({ ...i, kind: "digital" })) }, design);
  assert.equal(files.serviceDate, "20.12.2026");
});

test("a partial refund is corrected only where its tax rate is certain", () => {
  // Two rates: the split is unknown, so the correction waits until everything has been refunded.
  let store = refund(pay(order()), 500);
  assert.equal(store.orders[0].cancellations, undefined);
  assert.equal(uncorrectedRefund(store.orders[0]), 500);
  store = refund(store, 2499);
  assert.deepEqual(
    store.orders[0].cancellations!.map(entry => [entry.amountCents, entry.groups]),
    [
      [
        2499,
        [
          { rate: 19, grossCents: 1498 },
          { rate: 7, grossCents: 1001 },
        ],
      ],
    ],
  );
  assert.equal(uncorrectedRefund(store.orders[0]), 0);
  // One rate: every refund gets its own document.
  store = pay(singleRate());
  for (const cents of [1, 500, 1498]) store = refund(store, cents);
  assert.deepEqual(
    store.orders[0].cancellations!.map(entry => entry.amountCents),
    [1, 499, 998],
  );
});

test("a full refund cancels the whole invoice in the numbers of its own year", async () => {
  const store = refund(pay(order()), 2499, Date.parse("2027-01-02T10:00:00.000Z"));
  const [entry] = store.orders[0].cancellations!;
  assert.equal(entry.number, "SHOP-2027-00001");
  const input = orderCancellationDocument(store.orders[0], entry, design);
  assert.equal(input.partial, false);
  assert.equal(input.items.length, 3);
  assert.equal(input.supplier.iban, undefined);
  const bytes = await renderBusinessPdf(input, design, {
    regular: new Uint8Array(Buffer.from(fonts.outfit400, "base64")),
    bold: new Uint8Array(Buffer.from(fonts.outfit600, "base64")),
  });
  if (process.env.PDF_OUT) await writeFile(process.env.PDF_OUT, bytes);
  assert.equal(Buffer.from(bytes.slice(0, 5)).toString(), "%PDF-");
});

test("orders without an invoice get no correction; a refund before the payment event is caught up", () => {
  const plain = refund(pay(order({ business: undefined })), 2499);
  assert.equal(plain.orders[0].cancellations, undefined);
  const early = pay(refund({ orders: [singleRate()], events: {} }, 100).orders[0]);
  assert.equal(early.orders[0].documentNumber, "SHOP-2026-00001");
  assert.deepEqual(
    early.orders[0].cancellations!.map(entry => [entry.number, entry.amountCents]),
    [["SHOP-2026-00002", 100]],
  );
});

test("documents of English orders are in English", () => {
  const store = refund(pay(singleRate({ language: "en" })), 100);
  const [value] = store.orders;
  const invoice = orderBusinessDocument(value, design);
  const correction = orderCancellationDocument(value, value.cancellations![0], design);
  assert.equal(invoice.language, "en");
  assert.match(invoice.notes![0], /Online payment confirmed on 20\/12\/2026/);
  assert.match(correction.title, /^For invoice SHOP-2026-00001 dated 20\/12\/2026$/);
  assert.equal(correction.items[0].description, "Partial refund");
});

test("every message of the price calculation has an English version", async () => {
  const source = await readFile("src/lib/commerce/pricing.ts", "utf8");
  const messages = [...source.matchAll(/new PricingError\(\s*"([^"]+)"/g)].map(match => match[1]);
  assert(messages.length >= 8);
  for (const message of messages) assert(COMMERCE_MESSAGES_EN[message], message);
});
