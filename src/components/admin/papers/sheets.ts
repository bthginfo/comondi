import type { BusinessSettings } from "@/lib/business/settings";
import { defaultEmailTemplates } from "@/lib/email-templates";
import { equal } from "@/lib/publication-changes";

/** What leaves the website on paper or by e-mail. The document is one sheet, each automatic message another. */
export const letterKinds = ["order", "pickup", "refund", "partialRefund", "contact"] as const;
export type LetterKind = (typeof letterKinds)[number];
export type SheetKind = "document" | LetterKind;
export const sheetKinds: readonly SheetKind[] = ["document", ...letterKinds];

/** The short name under the small sheet and the full one above its fields. */
export const sheetNames: Record<SheetKind, { short: string; name: string }> = {
  document: { short: "Beleg", name: "Beleg" },
  order: { short: "Bestellung", name: "Bestellbestätigung" },
  pickup: { short: "Abholung", name: "Bereit zur Abholung" },
  refund: { short: "Erstattung", name: "Vollständige Rückerstattung" },
  partialRefund: { short: "Teilerstattung", name: "Teilrückerstattung" },
  contact: { short: "Neue Anfrage", name: "Neue Kontaktanfrage" },
};

export type TemplateKey = keyof typeof defaultEmailTemplates;
export const subjectKey = (kind: LetterKind) => `${kind}Subject` as TemplateKey;
export const bodyKey = (kind: LetterKind) => `${kind}Body` as TemplateKey;
/** An empty text falls back to the standard text, on the server as well. */
export const written = (settings: BusinessSettings, key: TemplateKey) =>
  settings.templates[key] ?? defaultEmailTemplates[key];

/** What the server puts in when a message is sent, by the name people use for it. */
const order = [
  ["brand", "Markenname"],
  ["orderId", "Bestellnummer"],
  ["items", "Bestellte Artikel"],
  ["total", "Gesamtbetrag"],
  ["subtotal", "Zwischensumme"],
  ["shipping", "Versandkosten"],
  ["tax", "Umsatzsteuer"],
  ["receiptUrl", "Link zur Bestellung"],
  ["pickup", "Abholort und Hinweis"],
] as const;
export const insertable: Record<LetterKind, readonly (readonly [string, string])[]> = {
  order,
  pickup: order,
  refund: [...order, ["refundAmount", "Erstatteter Betrag"]],
  partialRefund: [...order, ["refundAmount", "Erstatteter Betrag"]],
  contact: [
    ["brand", "Markenname"],
    ["createdAt", "Eingang der Anfrage"],
    ["inquiryId", "Nummer der Anfrage"],
    ["adminUrl", "Link zur Verwaltung"],
  ],
};

/** A place on a sheet and the field that changes it. */
export type Place = "logo" | "brand" | "accent" | "sender" | "iban" | "closing" | "footer" | "subject" | "message";
export const placeNames: Record<Place, string> = {
  logo: "Logo ändern",
  brand: "Markennamen ändern",
  accent: "Akzentfarbe ändern",
  sender: "Absender ändern",
  iban: "IBAN ändern",
  closing: "Schlusstext ändern",
  footer: "Fußzeile ändern",
  subject: "Betreff ändern",
  message: "Nachricht ändern",
};

/** What a sender needs for complete receipts and invoices, in the order it is asked for. */
export const missingSender = (profile: BusinessSettings["profile"]) =>
  (
    [
      ["name", "Name"],
      ["address", "Anschrift"],
      ["email", "E-Mail-Adresse"],
      ["taxId", "Steuernummer"],
    ] as const
  ).filter(([key]) => !profile[key].trim());

/** The parts with changes, by the names on the screen, for the bar that saves them. */
export function changedParts(now: BusinessSettings, saved: BusinessSettings): string[] {
  const { footer, paymentNote, ...look } = now.design;
  const { footer: oldFooter, paymentNote: oldNote, ...oldLook } = saved.design;
  return [
    !equal(look, oldLook) && "Aussehen",
    !equal(now.profile, saved.profile) && "Absender",
    (footer !== oldFooter || paymentNote !== oldNote) && "Schluss",
    now.invoiceEnabled !== saved.invoiceEnabled && "Rechnungen",
    ...letterKinds.map(
      kind =>
        [subjectKey(kind), bodyKey(kind)].some(key => written(now, key) !== written(saved, key)) &&
        sheetNames[kind].name,
    ),
  ].filter((name): name is string => Boolean(name));
}
