"use client";
import "@/lib/zod-csp";

import { useEffect, useRef } from "react";
import { mountNewsletterShowcase } from "@/lib/workspace/newsletter-showcase";
import "@/lib/workspace/newsletter-showcase.css";
import { useSiteLanguage } from "./site-language";

export function NewsletterShowcase({ creators = false }: { creators?: boolean }) {
  const { language, say } = useSiteLanguage();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(
    () =>
      ref.current ? mountNewsletterShowcase(ref.current, creators ? "creators" : "standard", language) : undefined,
    [creators, language],
  );
  return (
    <div
      className="nl-showcase"
      ref={ref}
      aria-label={say(
        "Interaktives Beispiel für Newsletter und Webanalyse",
        "Interactive example of newsletter and web analytics",
      )}
    />
  );
}
