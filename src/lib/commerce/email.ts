import { brandedEmail, type DocumentDesign } from "../business/design";
import { defaultEmailTemplates, pickupText, renderEmailTemplate, withPickup } from "../email-templates";
import type { EmailTemplates, SiteLanguage } from "../types";
import type { PickupPoint } from "./pricing";

export type CommerceMailKind = "order" | "refund" | "partialRefund" | "pickup";
export type CommerceMailDetails = {
  orderId: string;
  lines: string[];
  total: string;
  subtotal?: string;
  tax?: string;
  shipping?: string;
  refundedCents?: number;
  receiptUrl: string;
  language?: SiteLanguage;
  pickup?: PickupPoint;
  /** The order is ready for collection; the note is what the shop wrote about it. */
  ready?: { at: string; note?: string };
};
const englishDefaults = {
  orderSubject: "{brand} · Your order is confirmed",
  orderBody:
    "Thanks for your order. Your payment has been confirmed.\n\nOrder {orderId}\n{items}\nTotal {total}\n\nYou’ll find the order details and any available files in your order.",
  pickupSubject: "{brand} · Your order is ready for collection",
  pickupBody:
    "Your order {orderId} is ready for collection.\n\n{pickup}\n\n{items}\n\nYou can find the details in your order.",
  refundSubject: "{brand} · Your refund",
  refundBody:
    "Your refund has been confirmed for order {orderId}.\n\n{items}\nOriginal total {total}\nRefunded amount {refundAmount}\n\nYou can find the details in your order.",
  partialRefundSubject: "{brand} · Your partial refund",
  partialRefundBody:
    "We’ve refunded {refundAmount} for order {orderId}.\nOriginal total {total}\n\nYou can check the remaining items and downloads in your order.",
};

export function commerceEmail({
  kind,
  details,
  design,
  templates,
  fallbackTemplates,
  logoSrc,
  footer,
  language = details.language ?? "de",
}: {
  kind: CommerceMailKind;
  details: CommerceMailDetails;
  design: DocumentDesign;
  templates: EmailTemplates;
  fallbackTemplates?: EmailTemplates;
  logoSrc?: string;
  footer?: string;
  language?: SiteLanguage;
}) {
  const english = language === "en";
  const values = {
    brand: design.brandName,
    orderId: details.orderId,
    items: details.lines.join("\n"),
    total: details.total,
    subtotal: details.subtotal || details.total,
    tax: details.tax || (english ? "Included where applicable" : "Soweit enthalten"),
    shipping: details.shipping || (english ? "€0.00" : "0,00 €"),
    refundAmount: ((details.refundedCents ?? 0) / 100).toLocaleString(english ? "en-GB" : "de-DE", {
      style: "currency",
      currency: "EUR",
    }),
    receiptUrl: details.receiptUrl,
    pickup: details.pickup
      ? pickupText(details.pickup, english) + (details.ready?.note ? "\n" + details.ready.note : "")
      : "",
  };
  const subjectKey = `${kind}Subject` as const;
  const bodyKey = `${kind}Body` as const;
  const defaults = english ? englishDefaults : defaultEmailTemplates;
  // The templates in the CMS are written in German. An order placed in English gets the English wording.
  const own = (key: typeof subjectKey | typeof bodyKey) =>
    details.language === "en" ? undefined : templates[key] || fallbackTemplates?.[key];
  const subject = renderEmailTemplate(own(subjectKey) || defaults[subjectKey], values).replace(/[\r\n]+/g, " ");
  const template = own(bodyKey) || defaults[bodyKey];
  const named = details.pickup && (kind === "order" || kind === "pickup") ? withPickup(template) : template;
  const body = renderEmailTemplate(named, values);
  const text = body.includes(details.receiptUrl) ? body : body + "\n\n" + details.receiptUrl;
  const html = brandedEmail({
    subject,
    heading:
      kind === "order"
        ? english
          ? "Thanks for your order."
          : "Danke für deine Bestellung."
        : kind === "pickup"
          ? english
            ? "Your order is ready."
            : "Deine Bestellung liegt bereit."
          : english
            ? "Your refund is confirmed."
            : "Deine Rückerstattung ist bestätigt.",
    body: body.replace(details.receiptUrl, "").trim(),
    actionLabel: english ? "View your order" : "Bestellung ansehen",
    actionUrl: details.receiptUrl,
    design,
    logoSrc,
    footer,
    language,
  });
  return { subject, text, html };
}
