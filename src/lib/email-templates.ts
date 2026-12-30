import type { EmailTemplates } from "./types";
import type { PickupPoint } from "./commerce/pricing";

export const defaultEmailTemplates: Required<EmailTemplates> = {
  partialRefundSubject: "{brand} · Deine Teilrückerstattung",
  partialRefundBody:
    "{brand}\n\nWir haben dir für die Bestellung {orderId} insgesamt {refundAmount} erstattet. Der ursprüngliche Gesamtbetrag ist {total}.\n\nDeine übrigen bezahlten Leistungen und Downloadrechte bleiben bestehen. Den aktuellen Stand findest du hier:\n{receiptUrl}",
  orderSubject: "{brand} · Deine Bestellung",
  orderBody:
    "{brand}\n\nDanke für deine Bestellung. Deine Zahlung wurde bestätigt.\nBestellnummer: {orderId}\n\n{items}\nGesamt: {total}\n\nBestellstatus und freigegebene Downloads:\n{receiptUrl}",
  pickupSubject: "{brand} · Deine Bestellung liegt zur Abholung bereit",
  pickupBody:
    "{brand}\n\nDeine Bestellung {orderId} liegt zur Abholung bereit.\n\n{pickup}\n\n{items}\n\nDen aktuellen Stand findest du hier:\n{receiptUrl}",
  refundSubject: "{brand} · Rückerstattung",
  refundBody:
    "{brand}\n\nFür deine Bestellung wurde eine Rückerstattung gemeldet. Digitale Download-Zugänge wurden gesperrt.\nBestellnummer: {orderId}\n\n{items}\nUrsprüngliche Bestellsumme: {total}\n\nBestellstatus:\n{receiptUrl}",
  contactSubject: "{brand} · Neue Kontaktanfrage",
  contactBody:
    "Eine neue Kontaktanfrage ist in der geschützten Website-Verwaltung eingegangen.\n\nEingang: {createdAt}\nAnfrage: {inquiryId}\n\nBitte melden Sie sich in der Website-Verwaltung an, um die Nachricht zu lesen.\n{adminUrl}",
};

/** Place and note of a collection as they stand in a message. */
export const pickupText = ({ place, note }: PickupPoint, english = false) =>
  (english ? "Collection: " : "Abholung: ") + place + (note ? "\n" + note : "");
/**
 * Names the place of collection in a message whose text was written before there was one: in place of the line about
 * shipping, otherwise below the total or at the end.
 */
export function withPickup(template: string): string {
  if (template.includes("{pickup}")) return template;
  if (/^.*\{shipping\}.*$/m.test(template)) return template.replace(/^.*\{shipping\}.*$/m, "{pickup}");
  if (/^.*\{total\}.*$/m.test(template)) return template.replace(/^.*\{total\}.*$/m, line => line + "\n\n{pickup}");
  return template + "\n\n{pickup}";
}

/** Plain-text substitutions only. No evaluation, HTML, secrets or arbitrary object lookup. */
export function renderEmailTemplate(template: string, values: Record<string, string>): string {
  return template.replace(/\{([a-zA-Z]+)\}/g, (match, key: string) =>
    Object.hasOwn(values, key) ? values[key] : match,
  );
}
