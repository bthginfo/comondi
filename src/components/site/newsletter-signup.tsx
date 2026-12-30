"use client";

import { useEffect, useRef } from "react";
import { useSiteLanguage } from "./site-language";
import { newsletterConsent } from "@/lib/newsletter/consent";
import { mountNewsletterSignup } from "@/lib/newsletter/signup";
import "@/lib/newsletter/signup.css";

export function NewsletterSignup({
  label,
  groupId,
  preview = false,
}: {
  label: string;
  groupId?: string;
  preview?: boolean;
}) {
  const { language, say } = useSiteLanguage();
  const ref = useRef<HTMLFormElement>(null);
  useEffect(
    () => (ref.current ? mountNewsletterSignup(ref.current, { groupId, preview, language }) : undefined),
    [groupId, preview, language],
  );
  return (
    <form className="nl-signup" ref={ref} aria-label={say("Newsletter-Anmeldung", "Newsletter signup")}>
      <fieldset disabled>
        <span data-signup-topic />
        <div className="nl-signup-main">
          <label>
            {say("E-Mail-Adresse", "Email address")}
            <input name="email" type="email" autoComplete="email" maxLength={254} required />
          </label>
          <button type="submit">{label || say("Anmelden", "Sign up")}</button>
        </div>
        <label className="nl-signup-consent">
          <input name="consent" type="checkbox" required />
          <span>
            {newsletterConsent(language).copy}{" "}
            <a href={say("/datenschutz#newsletter", "/en/privacy#newsletter")}>{say("Datenschutz", "Privacy")}</a>
          </span>
        </label>
        <label className="nl-signup-hp" aria-hidden="true">
          Website
          <input name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </fieldset>
      <span role="status" aria-live="polite" data-signup-status />
    </form>
  );
}
