import { studioLanguage } from "@/lib/site-languages";
import type { SiteConfig, SiteLanguage } from "@/lib/types";

/**
 * The language of the finished slides. The CMS knows the website from the first picture on and reads it by the same
 * rule as the server, so no slide changes its language when the list of presentations arrives.
 */
export function deckLanguage(
  config: Pick<SiteConfig, "defaultWebsiteLanguage" | "locales"> | undefined,
  loaded: SiteLanguage | undefined,
  fallback: SiteLanguage,
): SiteLanguage {
  return config ? studioLanguage(config) : (loaded ?? fallback);
}
