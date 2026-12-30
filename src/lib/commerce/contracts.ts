import type { CommerceOrder, OrderStatus } from "./model";
import type { DeliveryMethod, PickupPoint } from "./pricing";

export const COMMERCE_LIMITS = {
  productId: 150,
  variant: 100,
  minPriceCents: 50,
  maxTotalCents: 99999999,
  maxFileBytes: 4 * 1024 * 1024,
  checkoutAncestors: 20,
  /** Orders in the current stock; `ORDER_ARCHIVE` keeps it far below this. */
  maxOrders: 5000,
} as const;
/**
 * Settled orders older than `afterDays` move to the archive as soon as more than `keep` newer ones exist. Paid orders
 * somebody still has to work on stay, but at most `keepUnfinished`: then the oldest move as well.
 */
export const ORDER_ARCHIVE = { keep: 500, keepUnfinished: 2000, afterDays: 30, batch: 500, page: 50 } as const;
export type CommercePaymentProvider = "stripe" | "paypal";
/** The checkout page of a payment provider, or null for any other address. */
export function allowedCheckoutUrl(value: unknown): string | null {
  try {
    const url = new URL(String(value));
    const known = ["checkout.stripe.com", "www.paypal.com", "www.sandbox.paypal.com"].includes(url.hostname);
    return known && url.protocol === "https:" && !url.username && !url.password && !url.port ? url.href : null;
  } catch {
    return null;
  }
}
/** The address a customer gives in the cart when the payment provider does not hand one over for the invoice. */
export interface CommerceBillingAddress {
  name: string;
  street: string;
  postalCode: string;
  city: string;
  country: string;
}
export interface CommerceSetupCheck {
  id: string;
  label: string;
  state: "ready" | "missing" | "unverified" | "off";
  detail: string;
  required: boolean;
}
export interface CommerceConnectionStatus {
  provider: CommercePaymentProvider;
  checkout: boolean;
  card: boolean;
  paypal: boolean;
  privateDownloads: boolean;
  message: string;
  salesEnabled: boolean;
  draftEnabled: boolean;
  mailReady: boolean;
  paypalStatus: "off" | "unverified";
  checks: CommerceSetupCheck[];
}
export interface CommerceAssetStatus {
  productId: string;
  status: "ready" | "missing";
  filename?: string;
  contentType?: string;
  createdAt?: string;
  size?: number;
}
export interface CommerceInventory {
  productId: string;
  capacity?: number;
  allocated: number;
  available?: number;
}
export interface ArchivedOrdersQuery {
  search?: string;
  status?: OrderStatus;
  before?: { id: string; createdAt: string };
  limit: number;
}
export interface CommerceAdminSnapshot {
  orders: CommerceOrder[];
  /** Number of older orders in the archive; they are searched separately. */
  archivedOrders: number;
  connection: CommerceConnectionStatus;
  assets: CommerceAssetStatus[];
  inventory: CommerceInventory[];
}
export type CheckoutState = "open" | "processing" | "complete" | "terminal";
export interface CheckoutResult {
  state: CheckoutState;
  orderId: string;
  statusUrl: string;
  url?: string;
  expiresAt: string;
  canRestart: boolean;
}
export interface PublicCommerceOrder {
  statisticsProof?: string;
  documentUrl?: string;
  /** Correction documents for refunds of an invoiced order. */
  cancellations: { number: string; url: string }[];
  netCents?: number;
  taxCents?: number;
  id: string;
  status: OrderStatus;
  statusLabel: string;
  totalCents: number;
  subtotalCents: number;
  shippingCents: number;
  currency: "EUR";
  refundedCents: number;
  refundStatus: "none" | "partial" | "full";
  fulfillment: "pending" | "fulfilled";
  fulfilledAt?: string;
  tracking?: string;
  pickup?: PickupPoint;
  items: {
    productId: string;
    title: string;
    quantity: number;
    variant?: string;
    kind: "physical" | "digital" | "service";
    unitPriceCents: number;
  }[];
  downloads: {
    id: string;
    productId: string;
    title: string;
    state: "ready" | "expired" | "exhausted" | "revoked";
    url?: string;
    expiresAt: string;
    remaining: number;
  }[];
  checkout: { state: CheckoutState; canResume: boolean; canRestart: boolean };
  shopUrl: string;
}
export function commerceStatusLabel(order: Pick<CommerceOrder, "status" | "refundedCents" | "refundStatus">): string {
  if (order.status === "paid" && (order.refundedCents ?? 0) > 0) return "Teilweise erstattet";
  return (
    {
      pending: "Zahlung offen",
      processing: "Zahlung wird bestätigt",
      paid: "Bezahlt",
      expired: "Kasse abgelaufen",
      failed: "Zahlung fehlgeschlagen",
      refunded: "Vollständig erstattet",
    } as const
  )[order.status];
}
/** A download is released with the payment. It only waits for somebody when the message with the link did not arrive. */
export const waitsForUs = (order: Pick<CommerceOrder, "status" | "fulfillment" | "mail" | "items">) =>
  order.status === "paid" &&
  order.fulfillment !== "fulfilled" &&
  (order.mail.status === "failed" || !order.items.every(item => item.kind === "digital"));
/** The message that is due or was sent last: about the payment, afterwards that the order can be collected. */
export const latestMail = (order: Pick<CommerceOrder, "mail" | "pickupMail">) =>
  order.pickupMail && order.mail.status !== "failed" ? order.pickupMail : order.mail;
/** Refunded amount of an invoiced order that no correction document covers yet. */
export function uncorrectedRefund(order: CommerceOrder): number {
  if (!order.documentNumber) return 0;
  return (order.refundedCents ?? 0) - (order.cancellations ?? []).reduce((sum, entry) => sum + entry.amountCents, 0);
}
export function checkoutCartKey(
  items: { productId: string; variant?: string; quantity: number }[],
  country?: string,
  method?: DeliveryMethod,
): string {
  const key = JSON.stringify(
    items
      .map(i => ({ productId: i.productId, variant: i.variant || undefined, quantity: i.quantity }))
      .sort((a, b) => JSON.stringify([a.productId, a.variant]).localeCompare(JSON.stringify([b.productId, b.variant]))),
  );
  if (method === "pickup") return JSON.stringify({ items: JSON.parse(key), pickup: true });
  return country ? JSON.stringify({ items: JSON.parse(key), country }) : key;
}
export function commerceSiteOrigin(value: string, allowLocal = false): string | null {
  try {
    const url = new URL(value);
    if (url.username || url.password || url.search || url.hash || url.pathname !== "/") return null;
    if (url.protocol === "https:" && url.hostname && !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname))
      return url.origin;
    if (allowLocal && url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname)) return url.origin;
  } catch {}
  return null;
}
