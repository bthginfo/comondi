// Consent wording of the newsletter signup. The public signup form imports it; keep this module
// free of zod and server code (the request schemas live in model.ts).
export const consentCopy =
  "Ich möchte den Newsletter per E-Mail erhalten. Ich kann mich jederzeit über den Abmeldelink abmelden.";
export const consentVersion = "newsletter-de-v1";
const consentEnglish = {
  copy: "I’d like to receive the newsletter by email. I can unsubscribe at any time using the unsubscribe link.",
  version: "newsletter-en-v1",
};
/** The wording shown on German or English pages; the stored proof of consent keeps exactly this text. */
export const newsletterConsent = (language: "de" | "en") =>
  language === "en" ? consentEnglish : { copy: consentCopy, version: consentVersion };
