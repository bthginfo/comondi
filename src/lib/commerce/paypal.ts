import { CommerceError, type CommerceOrder } from "./model";
import { allowedCheckoutUrl, type CommercePaymentProvider } from "./contracts";
import type { StripeMode } from "./stripe-mode";

type Environment = Record<string, string | undefined>;
export type PayPalObject = Record<string, any>;
/** A string body goes out as it is: PayPal checks webhook signatures against the exact text it sent. */
export type PayPalRequest = (
  mode: StripeMode,
  path: string,
  body?: unknown,
  requestId?: string,
) => Promise<PayPalObject>;
export interface PayPalAccess {
  clientId: string;
  clientSecret: string;
  webhookId: string;
}
export const payPalId = (value: unknown): value is string =>
  typeof value === "string" && /^[A-Z0-9]{8,36}$/i.test(value);

/**
 * The access for tests and for real payments lie next to each other, so nothing has to be entered again when the shop
 * goes live. The mode alone decides which one is used; a missing part is never filled from the other one.
 */
export function paypalAccess(env: Environment, mode: StripeMode): PayPalAccess | null {
  const prefix = mode === "live" ? "PAYPAL_LIVE_" : "PAYPAL_SANDBOX_";
  const [clientId, clientSecret, webhookId] = ["CLIENT_ID", "CLIENT_SECRET", "WEBHOOK_ID"].map(
    name => env[prefix + name]?.trim() ?? "",
  );
  return clientId && clientSecret ? { clientId, clientSecret, webhookId } : null;
}

/** Stripe is the default. A shop that takes money through PayPal alone says so on its server. */
export const paymentProvider = (env: Environment): CommercePaymentProvider =>
  env.COMMERCE_PAYMENT_PROVIDER?.trim().toLowerCase() === "paypal" ? "paypal" : "stripe";
/** Whether everything the chosen provider needs is stored. It does not say that the provider accepts it. */
export const paymentCredentials = (env: Environment, mode: StripeMode): boolean =>
  paymentProvider(env) === "paypal"
    ? Boolean(paypalAccess(env, mode)?.webhookId)
    : Boolean(env.STRIPE_SECRET_KEY?.trim() && env.STRIPE_WEBHOOK_SECRET?.trim());

/** PayPal refused to take the money. The customer can start again, for example with another way to pay. */
const DECLINED = new Set([
  "INSTRUMENT_DECLINED",
  "PAYER_CANNOT_PAY",
  "TRANSACTION_REFUSED",
  "PAYER_ACCOUNT_RESTRICTED",
  "PAYER_ACCOUNT_LOCKED_OR_CLOSED",
  "PAYEE_BLOCKED_TRANSACTION",
  "TRANSACTION_BLOCKED_BY_PAYEE",
  "COMPLIANCE_VIOLATION",
  "MAX_NUMBER_OF_PAYMENT_ATTEMPTS_EXCEEDED",
  "REDIRECT_PAYER_FOR_ALTERNATE_FUNDING",
  "PAYER_ACTION_REQUIRED",
  "ORDER_EXPIRED",
]);

export function createPayPalRequest(getEnv: () => Environment, request: typeof fetch = fetch): PayPalRequest {
  return async (mode, path, body, requestId) => {
    const access = paypalAccess(getEnv(), mode);
    if (!access)
      throw new CommerceError(
        "Das PayPal-Händlerkonto ist für diese Umgebung noch nicht verbunden.",
        503,
        "CHECKOUT_UNCONFIGURED",
      );
    const base = mode === "live" ? "https://api-m.paypal.com" : "https://api-m.sandbox.paypal.com";
    const options = { signal: AbortSignal.timeout(20000), cache: "no-store", redirect: "error" } as const;
    try {
      const tokenResponse = await request(base + "/v1/oauth2/token", {
        method: "POST",
        headers: {
          Authorization: "Basic " + Buffer.from(access.clientId + ":" + access.clientSecret).toString("base64"),
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: "grant_type=client_credentials",
        ...options,
      });
      if (tokenResponse.status === 401 || tokenResponse.status === 403)
        throw new CommerceError("PayPal konnte den Händlerzugang nicht bestätigen.", 503, "CHECKOUT_UNCONFIGURED");
      const token = await tokenResponse.json();
      if (!tokenResponse.ok || typeof token.access_token !== "string") throw new Error("PayPal gave no access");
      const response = await request(base + path, {
        method: body === undefined ? "GET" : "POST",
        headers: {
          Authorization: "Bearer " + token.access_token,
          Accept: "application/json",
          Prefer: "return=representation",
          ...(body === undefined ? {} : { "Content-Type": "application/json" }),
          ...(requestId ? { "PayPal-Request-Id": requestId } : {}),
        },
        body: body === undefined || typeof body === "string" ? body : JSON.stringify(body),
        ...options,
      });
      const data = await response.json();
      if (response.ok) return data;
      const issues: unknown[] = Array.isArray(data?.details)
        ? data.details.map((detail: PayPalObject) => detail?.issue)
        : [];
      if (path === "/v2/checkout/orders" && [400, 401, 403, 422].includes(response.status))
        throw new CommerceError(
          "PayPal hat die Kasse abgelehnt. Bitte prüfen Sie das Händlerkonto und die Shop-Einrichtung.",
          502,
          "CHECKOUT_PROVIDER_REJECTED",
        );
      if (path.endsWith("/capture") && response.status === 422) {
        // Another request was faster. The order itself says what happened.
        if (issues.includes("ORDER_ALREADY_CAPTURED")) return {};
        if (issues.some(issue => DECLINED.has(String(issue))))
          throw new CommerceError("PayPal hat die Zahlung abgelehnt.", 409, "PAYPAL_DECLINED");
      }
      throw new Error("PayPal rejected the request");
    } catch (error) {
      if (error instanceof CommerceError) throw error;
      throw new CommerceError(
        "Der PayPal-Status konnte noch nicht bestätigt werden. Bitte öffne dieselbe Bestellung erneut.",
        502,
        "PROVIDER_UNAVAILABLE",
      );
    }
  };
}

const amount = (cents: number) => ({ currency_code: "EUR", value: (cents / 100).toFixed(2) });
/** An amount in cents, or null for anything that is not a plain amount in euros. */
export function paypalAmountCents(value: unknown): number | null {
  const { currency_code: currency, value: text } = (value ?? {}) as PayPalObject;
  if (currency !== "EUR" || typeof text !== "string" || !/^\d{1,8}(?:\.\d{1,2})?$/.test(text)) return null;
  const [euros, cents = ""] = text.split(".");
  return Number(euros) * 100 + Number(cents.padEnd(2, "0"));
}
export function paypalOrderPayload(order: CommerceOrder, returnUrl: string, cancelUrl: string) {
  const shipped = !order.pickup && order.items.some(item => item.kind === "physical");
  return {
    intent: "CAPTURE",
    purchase_units: [
      {
        reference_id: order.id,
        custom_id: order.id,
        amount: {
          ...amount(order.totalCents),
          breakdown: { item_total: amount(order.subtotalCents), shipping: amount(order.shippingCents) },
        },
        items: order.items.map(item => ({
          name: (item.title + (item.variant ? " - " + item.variant : "")).slice(0, 127),
          quantity: String(item.quantity),
          unit_amount: amount(item.unitPriceCents),
          ...(item.kind === "service"
            ? {}
            : { category: item.kind === "physical" ? "PHYSICAL_GOODS" : "DIGITAL_GOODS" }),
        })),
      },
    ],
    payment_source: {
      paypal: {
        experience_context: {
          user_action: "PAY_NOW",
          shipping_preference: shipped ? "GET_FROM_FILE" : "NO_SHIPPING",
          locale: order.language === "en" ? "en-GB" : "de-DE",
          return_url: returnUrl,
          cancel_url: cancelUrl,
        },
      },
    },
  };
}
/** The one part of a PayPal order, after its number, amount and currency were compared with the own order. */
export function verifiedPayPalUnit(order: CommerceOrder, payment: PayPalObject): PayPalObject {
  const units = Array.isArray(payment.purchase_units) ? payment.purchase_units : [];
  const unit = units.length === 1 ? units[0] : null;
  if (
    !payPalId(payment.id) ||
    (order.paypalOrderId && payment.id !== order.paypalOrderId) ||
    unit?.reference_id !== order.id ||
    unit.custom_id !== order.id ||
    paypalAmountCents(unit.amount) !== order.totalCents
  )
    throw new CommerceError("Die PayPal-Bestätigung passt nicht zur Bestellung.", 409, "PAYMENT_MISMATCH");
  return unit;
}
export function paypalApprovalUrl(payment: PayPalObject, mode: StripeMode): string {
  const links: PayPalObject[] = Array.isArray(payment.links) ? payment.links : [];
  const url = allowedCheckoutUrl(links.find(link => link.rel === "payer-action" || link.rel === "approve")?.href);
  if (!url || new URL(url).hostname !== (mode === "live" ? "www.paypal.com" : "www.sandbox.paypal.com"))
    throw new CommerceError("Die PayPal-Kasse konnte nicht geöffnet werden.", 502, "PROVIDER_UNAVAILABLE");
  return url;
}
/** The payment a refund belongs to. */
export function paypalRefundCaptureId(resource: PayPalObject): string | null {
  const related = resource.supplementary_data?.related_ids?.capture_id;
  if (payPalId(related)) return related;
  const links: PayPalObject[] = Array.isArray(resource.links) ? resource.links : [];
  const up = links.find(link => link.rel === "up" && typeof link.href === "string");
  return up?.href.match(/\/v2\/payments\/captures\/([A-Z0-9]{8,36})$/i)?.[1] ?? null;
}
