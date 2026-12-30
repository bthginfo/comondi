import type { Inquiry, SiteLanguage } from "../types";

export const WITHDRAWAL_PATH = "/shop/widerruf";
export const WITHDRAWAL_PATH_EN = "/en/shop/withdrawal";
export const withdrawalPath = (language: SiteLanguage) => (language === "en" ? WITHDRAWAL_PATH_EN : WITHDRAWAL_PATH);
/** Button wording and declaration. The English labels follow the consumer rights directive (EU) 2023/2673. */
export const WITHDRAWAL_LABEL = "Vertrag widerrufen";
export const WITHDRAWAL_LABEL_EN = "Withdraw from contract here";
export const WITHDRAWAL_DECLARATION = "Ich widerrufe den unten bezeichneten Vertrag oder Vertragsteil.";
export const WITHDRAWAL_DECLARATION_EN = "I hereby withdraw from the contract or part of the contract named below.";

export const withdrawalReceiptSubject = (language?: SiteLanguage) =>
  language === "en" ? "Confirmation of receipt of your withdrawal" : "Eingangsbestätigung für Ihren Widerruf";

export function withdrawalReceipt(
  inquiry: Pick<Inquiry, "id" | "name" | "email" | "message" | "createdAt" | "language">,
) {
  const english = inquiry.language === "en";
  const when = new Intl.DateTimeFormat(english ? "en-GB" : "de-DE", {
    dateStyle: "full",
    timeStyle: "long",
    timeZone: "Europe/Berlin",
  }).format(new Date(inquiry.createdAt));
  return [
    withdrawalReceiptSubject(inquiry.language),
    "",
    (english ? "Received: " : "Eingang: ") + when,
    (english ? "Reference: " : "Vorgang: ") + inquiry.id,
    "Name: " + inquiry.name,
    (english ? "Email: " : "E-Mail: ") + inquiry.email,
    "",
    english ? WITHDRAWAL_DECLARATION_EN : WITHDRAWAL_DECLARATION,
    inquiry.message,
  ].join("\n");
}
