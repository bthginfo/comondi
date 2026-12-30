import type { OrderBusinessSnapshot } from "../business/settings";
import { quoteCommerce, PricingError, type DeliveryMethod, type PickupPoint } from "./pricing";
import { createHmac, timingSafeEqual } from "node:crypto";
import type { SiteModules } from "../types";
import { COMMERCE_LIMITS, ORDER_ARCHIVE, uncorrectedRefund, type CommercePaymentProvider } from "./contracts";
import type { StripeMode } from "./stripe-mode";

export interface CartLine {
  productId: string;
  variant?: string;
  quantity: number;
}
export interface OrderLine extends CartLine {
  title: string;
  kind: "physical" | "digital" | "service";
  taxRate?: number;
  taxNote?: string;
  unitPriceCents: number;
  stock?: number;
}
export type OrderStatus = "pending" | "processing" | "paid" | "expired" | "failed" | "refunded";
export interface CommerceOrder {
  paidAt?: string;
  business?: OrderBusinessSnapshot;
  billing?: { name: string; address: string };
  documentNumber?: string;
  documentIssuedAt?: string;
  /** Correction documents for refunds of an invoiced order, oldest first. Each keeps the amounts it was issued with. */
  cancellations?: OrderCancellation[];
  id: string;
  requestKey: string;
  requestDigest: string;
  createdAt: string;
  expiresAt: string;
  status: OrderStatus;
  currency: "EUR";
  items: OrderLine[];
  subtotalCents: number;
  shippingCents: number;
  totalCents: number;
  netCents?: number;
  taxCents?: number;
  taxGroups?: { rate: number; netCents: number; taxCents: number; grossCents: number }[];
  shippingTaxRate?: number;
  shippingCountry?: string;
  shippingZoneName?: string;
  /** The customer collects the order here. The place is kept as it was when the order was placed. */
  pickup?: PickupPoint;
  /** Orders without it were paid with Stripe. */
  paymentProvider?: CommercePaymentProvider;
  paypalOrderId?: string;
  paypalCaptureId?: string;
  paypalCaptureStartedAt?: string;
  stripeSessionId?: string;
  stripePaymentIntent?: string;
  checkoutUrl?: string;
  checkoutRequest?: string;
  checkoutAttemptedAt?: string;
  checkoutFirstAttempt?: string;
  paymentMode?: StripeMode;
  /** Language of the page the order was placed on. Orders without it are German. */
  language?: "en";
  /** "pending" from the payment until one request has claimed the message to the shop owner. */
  ownerNotice?: string;
  checkoutFailure?: "provider-rejected";
  email?: string;
  shipping?: unknown;
  refundedCents?: number;
  refundStatus?: "none" | "partial" | "full";
  fulfillment: "pending" | "fulfilled";
  fulfilledAt?: string;
  tracking?: string;
  mail: {
    status: "pending" | "sending" | "sent" | "failed" | "not-configured";
    kind: "paid" | "refunded" | "partial-refund";
    attempts: number;
    leaseUntil?: string;
    leaseId?: string;
    refundedCents?: number;
  };
  /** The message that the order is ready for collection. */
  pickupMail?: Omit<CommerceOrder["mail"], "kind" | "refundedCents">;
  grants: { id: string; productId: string; expiresAt: string; downloads: number }[];
}
export interface OrderCancellation {
  number: string;
  issuedAt: string;
  amountCents: number;
  /** Refunded gross amount per tax rate; together the amount above. */
  groups: { rate: number; grossCents: number }[];
}
export interface CommerceStore {
  documentNumbers?: Record<string, number>;
  orders: CommerceOrder[];
  events: Record<string, string>;
  /** Older orders, each in its own record. `moves` changes with every move; `stock` still counts their articles. */
  archived?: { count: number; moves: number; stock: Record<string, number> };
}
export const emptyCommerceStore = (): CommerceStore => ({ orders: [], events: {} });
export class CommerceError extends Error {
  constructor(
    message: string,
    public status = 400,
    public code = "COMMERCE_INVALID",
  ) {
    super(message);
  }
}
export function normalizeCart(cart: CartLine[]): CartLine[] {
  if (!cart.length || cart.length > 30) throw new CommerceError("Bitte wähle ein bis 30 Produkte.");
  const combined = new Map<string, CartLine>();
  for (const line of cart) {
    if (
      typeof line.productId !== "string" ||
      !line.productId ||
      line.productId.length > COMMERCE_LIMITS.productId ||
      (line.variant !== undefined &&
        (typeof line.variant !== "string" || line.variant.length > COMMERCE_LIMITS.variant)) ||
      !Number.isInteger(line.quantity) ||
      line.quantity < 1 ||
      line.quantity > 20
    )
      throw new CommerceError("Bitte prüfe Produkt, Variante und Menge.");
    const key = JSON.stringify([line.productId, line.variant || ""]);
    const current = combined.get(key);
    const quantity = (current?.quantity ?? 0) + line.quantity;
    if (quantity > 20) throw new CommerceError("Es sind höchstens 20 Exemplare pro Variante möglich.");
    combined.set(key, { productId: line.productId, variant: line.variant || undefined, quantity });
  }
  return [...combined.values()];
}
export function priceCart(
  config: NonNullable<SiteModules["commerce"]>,
  cart: CartLine[],
  country?: string,
  method?: DeliveryMethod,
) {
  if (!config.enabled)
    throw new CommerceError("Der Shop nimmt gerade keine neuen Bestellungen an.", 404, "SALES_DISABLED");
  try {
    return quoteCommerce(config, normalizeCart(cart), country, method);
  } catch (error) {
    if (error instanceof PricingError) throw new CommerceError(error.message, 409, error.code);
    throw error;
  }
}
/**
 * An open order that nobody can pay any more. The payment link reaches the customer only after its Stripe Session was
 * stored, and a repeated request is accepted for 23 hours; two more hours cover a request that is still running.
 * With PayPal only this server takes the money, and it no longer does so once the order has run out.
 */
export function abandonedOrder(order: CommerceOrder, now: number): boolean {
  if (order.status !== "pending" || order.stripeSessionId) return false;
  if (order.paymentProvider === "paypal") return Date.parse(order.expiresAt) <= now;
  return order.checkoutAttemptedAt
    ? now - Date.parse(order.checkoutAttemptedAt) >= 25 * 3600000
    : Date.parse(order.expiresAt) <= now;
}
/** Closes abandoned orders and removes unpaid ones after 3 days, so nobody can fill the order archive. */
function tidyOrders(orders: CommerceOrder[], now: number): CommerceOrder[] {
  return orders.flatMap(order => {
    const status = abandonedOrder(order, now) ? "expired" : order.status;
    if (status === "pending") return [order];
    const unpaid =
      ["expired", "failed"].includes(status) &&
      !order.paidAt &&
      !order.stripePaymentIntent &&
      !order.paypalCaptureId &&
      !order.documentNumber &&
      !order.refundedCents;
    if (unpaid && now - Date.parse(order.createdAt) > 3 * 86400000) return [];
    // Only an open order repeats its request to the payment provider.
    const { checkoutRequest: _request, ...rest } = order;
    return [{ ...rest, status }];
  });
}
export function allocatedStock(store: CommerceStore, productId: string, now = Date.now()): number {
  const live = store.orders
    .filter(
      o => (o.status === "pending" && !abandonedOrder(o, now)) || ["processing", "paid", "refunded"].includes(o.status),
    )
    .flatMap(o => o.items)
    .filter(i => i.productId === productId)
    .reduce((n, i) => n + i.quantity, 0);
  return live + (store.archived?.stock[productId] ?? 0);
}
function withArchived(store: CommerceStore, orders: CommerceOrder[], moved: CommerceOrder[], sign: 1 | -1) {
  const { count = 0, moves = 0, stock: before = {} } = store.archived ?? {};
  const stock = { ...before };
  for (const item of moved.flatMap(order => order.items)) {
    stock[item.productId] = (stock[item.productId] ?? 0) + sign * item.quantity;
    if (!stock[item.productId]) delete stock[item.productId];
  }
  return { ...store, orders, archived: { count: count + sign * moved.length, moves: moves + 1, stock } };
}
/** Takes the next older orders out of the current stock; null when there are none. */
export function archiveOrders(
  store: CommerceStore,
  now = Date.now(),
): { next: CommerceStore; put: Record<string, CommerceOrder> } | null {
  const orders = tidyOrders(store.orders, now);
  const oldest = new Date(now - ORDER_ARCHIVE.afterDays * 86400000).toISOString();
  const older = [...orders]
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0))
    .slice(ORDER_ARCHIVE.keep)
    .filter(order => order.status === "paid" || order.status === "refunded")
    .reverse();
  const settled = older.filter(
    order =>
      order.createdAt < oldest &&
      order.mail.status === "sent" &&
      (order.status === "refunded" ||
        order.fulfillment === "fulfilled" ||
        order.items.every(item => item.kind === "digital")),
  );
  const chosen = new Set(settled);
  for (const order of older) {
    if (orders.length - chosen.size <= ORDER_ARCHIVE.keepUnfinished) break;
    chosen.add(order);
  }
  const moved = [...chosen].slice(0, ORDER_ARCHIVE.batch);
  if (!moved.length) return null;
  const ids = new Set(moved.map(order => order.id));
  return {
    next: withArchived(
      store,
      orders.filter(order => !ids.has(order.id)),
      moved,
      1,
    ),
    put: Object.fromEntries(moved.map(order => [order.id, order])),
  };
}
/** Puts an archived order back into the current stock, for a refund or a correction. */
export const restoreOrder = (store: CommerceStore, order: CommerceOrder): CommerceStore =>
  withArchived(store, [...store.orders, order], [order], -1);
export function reserveOrder(store: CommerceStore, order: CommerceOrder, now = Date.now()): CommerceStore {
  const existing = store.orders.find(o => o.requestKey === order.requestKey);
  if (existing) {
    if (existing.requestDigest !== order.requestDigest)
      throw new CommerceError(
        "Dieser Bestellschlüssel gehört zu einem anderen Warenkorb.",
        409,
        "ATTEMPT_CART_MISMATCH",
      );
    return store;
  }
  store = { ...store, orders: tidyOrders(store.orders, now) };
  if (store.orders.length >= COMMERCE_LIMITS.maxOrders)
    throw new CommerceError("Bitte kontaktiere den Shop, bevor du bestellst.", 503, "ARCHIVE_FULL");
  for (const line of order.items) {
    if (line.stock === undefined) continue;
    const requested = order.items.filter(i => i.productId === line.productId).reduce((n, i) => n + i.quantity, 0);
    if (allocatedStock(store, line.productId, now) + requested > line.stock)
      throw new CommerceError(
        "Ein Produkt ist in dieser Menge nicht mehr verfügbar. Bitte aktualisiere den Warenkorb.",
        409,
        "OUT_OF_STOCK",
      );
  }
  return { ...store, orders: [order, ...store.orders] };
}
type DocumentNumbers = Record<string, number>;
/** Invoices and their corrections share one sequence per year. The counter is changed in place. */
function nextDocumentNumber(numbers: DocumentNumbers, now: number) {
  const year = new Intl.DateTimeFormat("en", { year: "numeric", timeZone: "Europe/Berlin" }).format(new Date(now)),
    next = (numbers[year] || 0) + 1;
  if (!Number.isSafeInteger(next) || next > 99999999)
    throw new CommerceError("Der Rechnungsnummernkreis muss geprüft werden.", 503);
  numbers[year] = next;
  return "SHOP-" + year + "-" + String(next).padStart(5, "0");
}
/**
 * Issues the correction for the part of a refund that no earlier one covers. The provider reports only an amount: if a
 * partial refund could belong to several tax rates, none is issued, because the split is the shop's decision. A later
 * full refund then covers everything that is still open.
 */
function withCancellation(order: CommerceOrder, numbers: DocumentNumbers, now: number): CommerceOrder {
  const amountCents = uncorrectedRefund(order);
  if (!order.documentNumber || amountCents <= 0) return order;
  const issued = order.cancellations ?? [];
  const left = new Map<number, number>();
  const add = (rate: number, cents: number) => left.set(rate, (left.get(rate) ?? 0) + cents);
  for (const item of order.items) add(item.taxRate ?? 0, item.quantity * item.unitPriceCents);
  if (order.shippingCents) add(order.shippingTaxRate ?? 0, order.shippingCents);
  for (const group of issued.flatMap(entry => entry.groups)) add(group.rate, -group.grossCents);
  const open = [...left].filter(([, cents]) => cents > 0).map(([rate, grossCents]) => ({ rate, grossCents }));
  const everything = open.reduce((sum, group) => sum + group.grossCents, 0) === amountCents;
  if (!everything && open.length !== 1) return order;
  return {
    ...order,
    cancellations: [
      ...issued,
      {
        number: nextDocumentNumber(numbers, now),
        issuedAt: new Date(now).toISOString(),
        amountCents,
        groups: everything ? open : [{ rate: open[0].rate, grossCents: amountCents }],
      },
    ],
  };
}
export interface VerifiedPaymentEvent {
  id: string;
  type: "paid" | "processing" | "expired" | "failed" | "refunded";
  orderId: string;
  sessionId?: string;
  paymentIntent?: string;
  paypalOrderId?: string;
  paypalCaptureId?: string;
  amountCents?: number;
  refundedCents?: number;
  currency?: string;
  email?: string;
  shipping?: unknown;
  grants?: CommerceOrder["grants"];
  billing?: { name: string; address: string };
}
export function applyPaymentEvent(store: CommerceStore, event: VerifiedPaymentEvent, now = Date.now()): CommerceStore {
  if (store.events[event.id]) return store;
  const order = store.orders.find(o => o.id === event.orderId);
  if (!order) throw new CommerceError("Die Bestellung wurde nicht gefunden.", 409);
  if (
    (event.sessionId && order.stripeSessionId && event.sessionId !== order.stripeSessionId) ||
    (event.paymentIntent && order.stripePaymentIntent && event.paymentIntent !== order.stripePaymentIntent) ||
    (event.paypalOrderId && order.paypalOrderId && event.paypalOrderId !== order.paypalOrderId) ||
    (event.paypalCaptureId && order.paypalCaptureId && event.paypalCaptureId !== order.paypalCaptureId)
  )
    throw new CommerceError("Die Zahlung gehört nicht zu dieser Bestellung.", 409, "PAYMENT_MISMATCH");
  if (
    event.type === "paid" &&
    (event.amountCents !== order.totalCents || event.currency?.toUpperCase() !== order.currency)
  )
    throw new CommerceError("Zahlbetrag oder Währung stimmen nicht überein.", 409, "PAYMENT_MISMATCH");
  if (
    event.type === "refunded" &&
    ((event.refundedCents !== undefined &&
      (!Number.isInteger(event.refundedCents) || event.refundedCents < 0 || event.refundedCents > order.totalCents)) ||
      (event.currency !== undefined && event.currency.toUpperCase() !== order.currency))
  )
    throw new CommerceError("Die Erstattung passt nicht zu dieser Bestellung.", 409, "PAYMENT_MISMATCH");
  // Payment providers repeat an event for a few days. Older entries only take up space; a payment is never refused because of them.
  const oldest = new Date(now - 90 * 86400000).toISOString();
  const recent = Object.entries(store.events)
    .filter(([, at]) => at >= oldest)
    .sort(([, a], [, b]) => (a < b ? -1 : a > b ? 1 : 0))
    .slice(-14999);
  const events = { ...Object.fromEntries(recent), [event.id]: new Date(now).toISOString() };
  const documentNumbers = { ...store.documentNumbers };
  return {
    ...store,
    events,
    documentNumbers,
    orders: store.orders.map(o => {
      if (o.id !== order.id) return o;
      const identity = {
        stripeSessionId: event.sessionId || o.stripeSessionId,
        stripePaymentIntent: event.paymentIntent || o.stripePaymentIntent,
        ...(event.paypalOrderId ? { paypalOrderId: event.paypalOrderId } : {}),
        ...(event.paypalCaptureId ? { paypalCaptureId: event.paypalCaptureId } : {}),
      };
      const customer = {
        email: event.email || o.email,
        shipping: event.shipping ?? o.shipping,
        billing: o.billing || event.billing,
      };
      if (event.type === "refunded") {
        const refundedCents = Math.max(
          o.refundedCents ?? (o.status === "refunded" ? o.totalCents : 0),
          event.refundedCents ?? o.totalCents,
        );
        const full = refundedCents >= o.totalCents;
        const changed = refundedCents > (o.refundedCents ?? 0);
        const refunded: CommerceOrder = {
          ...o,
          ...identity,
          ...customer,
          refundedCents,
          refundStatus: full ? "full" : "partial",
          status: full ? "refunded" : o.status,
          grants: full ? [] : o.grants,
          mail:
            changed && ["paid", "refunded"].includes(full ? "refunded" : o.status)
              ? { status: "pending", kind: full ? "refunded" : "partial-refund", attempts: 0, refundedCents }
              : o.mail,
        };
        return withCancellation(refunded, documentNumbers, now);
      }
      if (event.type === "paid") {
        if (o.status === "refunded" || o.status === "paid") return { ...o, ...identity, ...customer };
        const partial = (o.refundedCents ?? 0) > 0;
        let documentNumber = o.documentNumber,
          documentIssuedAt = o.documentIssuedAt;
        if (!documentNumber && o.business?.invoiceEnabled && customer.billing?.name && customer.billing.address) {
          documentNumber = nextDocumentNumber(documentNumbers, now);
          documentIssuedAt = new Date(now).toISOString();
        }
        const paid: CommerceOrder = {
          ...o,
          ...identity,
          ...customer,
          documentNumber,
          documentIssuedAt,
          paidAt: o.paidAt || new Date(now).toISOString(),
          status: "paid",
          ownerNotice: "pending",
          checkoutRequest: undefined,
          refundStatus: partial ? "partial" : "none",
          grants: event.grants || [],
          mail: {
            status: "pending",
            kind: partial ? "partial-refund" : "paid",
            attempts: 0,
            refundedCents: o.refundedCents,
          },
        };
        return withCancellation(paid, documentNumbers, now);
      }
      if (event.type === "processing" && o.status === "pending")
        return { ...o, ...identity, ...customer, status: "processing" };
      if (event.type === "expired" && o.status === "pending")
        return { ...o, status: "expired", checkoutRequest: undefined };
      if (event.type === "failed" && (o.status === "pending" || o.status === "processing"))
        return { ...o, status: "failed", checkoutRequest: undefined };
      return o;
    }),
  };
}
export function verifyStripeSignature(body: string, header: string, secret: string, now = Date.now()): boolean {
  const fields = header.split(",").map(s => s.split("="));
  const timestamp = fields.find(([key]) => key === "t")?.[1];
  if (!timestamp || !/^\d+$/.test(timestamp) || Math.abs(now / 1000 - Number(timestamp)) > 300) return false;
  const expected = createHmac("sha256", secret)
    .update(timestamp + "." + body)
    .digest();
  return fields.some(
    ([key, value]) =>
      key === "v1" && !!value && /^[a-f0-9]{64}$/i.test(value) && timingSafeEqual(expected, Buffer.from(value, "hex")),
  );
}
export function signAccess(value: string, secret: string) {
  return createHmac("sha256", secret).update(value).digest("base64url");
}
export function validAccess(value: string, signature: string, secret: string) {
  const expected = signAccess(value, secret);
  return (
    /^[a-zA-Z0-9_-]{43}$/.test(signature) &&
    signature.length === expected.length &&
    timingSafeEqual(Buffer.from(signature), Buffer.from(expected))
  );
}
