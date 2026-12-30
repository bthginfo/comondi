import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { registerHooks } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import seed from "./fixtures/starter-content.json";
import {
  allocatedStock,
  archiveOrders,
  emptyCommerceStore,
  signAccess,
  type CommerceOrder,
  type CommerceStore,
} from "../src/lib/commerce/model";
import { COMMERCE_LIMITS, ORDER_ARCHIVE } from "../src/lib/commerce/contracts";
import { createCommerceService, type CommerceDependencies } from "../src/lib/commerce/engine";
import { safeBackupSnapshot } from "../scripts/lib/backup-format";

// Older orders leave the current stock, but nothing about them gets lost: stock, order links, refunds and the list.
// The storage is the real local one, in a folder of its own.
const root = mkdtempSync(path.join(tmpdir(), "ws-archive-"));
process.on("exit", () => rmSync(root, { recursive: true, force: true }));
const serverOnly = pathToFileURL(path.resolve("node_modules/server-only/empty.js")).href;
registerHooks({
  resolve: (specifier, context, next) =>
    specifier === "server-only" ? { url: serverOnly, shortCircuit: true } : next(specifier, context),
});
process.chdir(root);

const now = Date.parse("2026-12-01T12:00:00.000Z");
const day = 86400000;
const secret = "fixture-access-secret-with-over-32-characters";
const order = (index: number, change: Partial<CommerceOrder> = {}): CommerceOrder => ({
  id: "order-" + String(index).padStart(5, "0"),
  requestKey: "key-" + index,
  requestDigest: "digest",
  createdAt: new Date(now - (60 + index) * day).toISOString(),
  expiresAt: new Date(now - (60 + index) * day).toISOString(),
  status: "paid",
  paidAt: new Date(now - (60 + index) * day).toISOString(),
  items: [
    { productId: "shirt", title: index % 2 ? "Shirt" : "Tasse", kind: "physical", quantity: 2, unitPriceCents: 1000 },
  ],
  subtotalCents: 2000,
  shippingCents: 0,
  totalCents: 2000,
  currency: "EUR",
  email: `buyer-${index}@example.test`,
  fulfillment: "fulfilled",
  mail: { status: "sent", kind: "paid", attempts: 1 },
  grants: [],
  ...change,
});
const many = (count: number, change?: Partial<CommerceOrder>) =>
  Array.from({ length: count }, (_, index) => order(index, change));

test("only settled older orders beyond the newest ones move, and sold articles still count", () => {
  assert.equal(archiveOrders({ ...emptyCommerceStore(), orders: many(ORDER_ARCHIVE.keep) }, now), null);
  const orders = many(ORDER_ARCHIVE.keep + 5);
  orders[ORDER_ARCHIVE.keep + 1].fulfillment = "pending";
  orders[ORDER_ARCHIVE.keep + 2].mail.status = "failed";
  orders[ORDER_ARCHIVE.keep + 3].status = "processing";
  const store: CommerceStore = { ...emptyCommerceStore(), orders };
  const moved = archiveOrders(store, now)!;
  assert.deepEqual(Object.keys(moved.put).sort(), ["order-00500", "order-00504"]);
  assert.equal(moved.next.orders.length, ORDER_ARCHIVE.keep + 3);
  assert.deepEqual(moved.next.archived, { count: 2, moves: 1, stock: { shirt: 4 } });
  assert.equal(allocatedStock(moved.next, "shirt", now), allocatedStock(store, "shirt", now));
});

test("orders nobody marks as delivered do not fill up the shop either; open payments always stay", () => {
  const orders = many(COMMERCE_LIMITS.maxOrders, { fulfillment: "pending" });
  orders.at(-1)!.status = "processing";
  let store: CommerceStore = { ...emptyCommerceStore(), orders };
  for (let moved; (moved = archiveOrders(store, now));) {
    assert(Object.keys(moved.put).length <= ORDER_ARCHIVE.batch);
    store = moved.next;
  }
  assert.equal(store.orders.length, ORDER_ARCHIVE.keepUnfinished);
  assert.equal(store.archived!.count, COMMERCE_LIMITS.maxOrders - ORDER_ARCHIVE.keepUnfinished);
  assert(store.orders.some(item => item.status === "processing"));
  assert.equal(allocatedStock(store, "shirt", now), COMMERCE_LIMITS.maxOrders * 2);
});

test("archived orders keep their link, are found in the list and come back for a refund", async () => {
  const db = await import("../src/lib/db");
  const content = structuredClone(seed) as never;
  const mails: unknown[] = [];
  const service = createCommerceService({
    env: () => ({ NODE_ENV: "test", AUTH_SECRET: secret, STRIPE_SECRET_KEY: "sk_test_fixture" }),
    now: () => now,
    getPublished: async () => content,
    getDraftConfig: async () => (content as { config: never }).config,
    getSettings: async () => ({ siteUrl: "https://shop.example.test", smtp: { enabled: true } }) as never,
    getRecord: db.getRecord,
    setRecord: db.setRecord,
    mutate: update => db.mutateRecord("commerce", "state", emptyCommerceStore(), update),
    moveOrders: update => db.moveRecords<CommerceStore, CommerceOrder>("commerce", "state", "commerce-archive", update),
    findArchived: db.findArchivedOrder,
    searchArchived: db.searchArchivedOrders,
    stripe: async () => ({}),
    putAsset: async () => ({ url: "" }),
    getAsset: async () => null,
    sendMail: async message => void mails.push(message),
  } satisfies CommerceDependencies);
  const state = () => db.getRecord<CommerceStore>("commerce", "state");
  await db.setRecord("commerce", "state", { ...emptyCommerceStore(), orders: many(ORDER_ARCHIVE.keep + 120) });

  await service.archiveOldOrders();
  assert.equal((await state())!.orders.length, ORDER_ARCHIVE.keep);
  assert.equal((await service.adminSnapshot()).archivedOrders, 120);

  const old = "order-00610";
  assert.equal((await service.publicOrder(old, signAccess("order:" + old, secret))).status, "paid");
  assert.equal((await state())!.archived!.count, 120, "looking at an order does not move it");

  const first = await service.archivedOrders({});
  assert.equal(first.orders.length, ORDER_ARCHIVE.page);
  assert.equal(first.orders[0].id, "order-00500");
  assert.equal(first.more, true);
  assert(!("requestKey" in first.orders[0]));
  const next = await service.archivedOrders({ before: first.orders.at(-1) });
  assert.equal(next.orders[0].id, "order-00550");
  assert.equal((await service.archivedOrders({ before: next.orders.at(-1) })).more, false);
  assert.deepEqual(
    (await service.archivedOrders({ search: "BUYER-555@" })).orders.map(item => item.id),
    ["order-00555"],
  );
  assert.equal((await service.archivedOrders({ search: "tasse", status: "refunded" })).orders.length, 0);

  const event = {
    id: "evt_refund",
    type: "charge.refunded",
    livemode: false,
    data: { object: { metadata: { orderId: old }, amount: 2000, amount_refunded: 2000, currency: "eur" } },
  };
  await Promise.all([service.handleStripeEvent(event), service.handleStripeEvent(event)]);
  const refunded = (await state())!;
  assert.equal(refunded.orders.find(item => item.id === old)?.status, "refunded");
  assert.equal(refunded.orders.filter(item => item.id === old).length, 1);
  assert.equal(await db.getRecord("commerce-archive", old), null);
  assert.equal(refunded.archived!.count, 119);
  assert.equal(refunded.archived!.stock.shirt, 238);
  assert.equal(mails.length, 1);

  await service.archiveOldOrders();
  assert.equal((await db.getRecord<CommerceOrder>("commerce-archive", old))?.status, "refunded");
  assert.equal(allocatedStock((await state())!, "shirt", now), (ORDER_ARCHIVE.keep + 120) * 2);

  await Promise.all([service.fulfillOrder("order-00600", "x"), service.reopenOrder("order-00601")]);
  assert.equal((await state())!.orders.find(item => item.id === "order-00601")?.fulfillment, "pending");
  await assert.rejects(service.fulfillOrder("unknown"), { status: 404 });
});

test("a backup contains archived orders without access to a checkout", () => {
  const snapshot = safeBackupSnapshot({
    state: {
      draft: seed,
      published: seed,
      revision: 1,
      updatedAt: "2026-12-01T12:00:00.000Z",
      publishedAt: "2026-12-01T12:00:00.000Z",
      revisions: [],
    },
    records: { "commerce-archive:order-1": { ...order(1), checkoutUrl: "https://checkout.stripe.com/x" } },
  } as never);
  const saved = snapshot.records["commerce-archive:order-1"];
  assert.equal(saved.requestKey, "");
  assert(!("checkoutUrl" in saved));
  assert.equal(saved.email, "buyer-1@example.test");
});
